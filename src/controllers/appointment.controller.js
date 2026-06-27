import { Appointment } from "../models/appointment.model.js";
import { Doctor } from "../models/doctor.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";

// ─── Helper: Slot auto-assign logic ───────────────────────────────────────────
// Doctor ki availability aur existing appointments check karke
// sabse pehla free slot return karta hai (aaj se agle 30 din tak)

const SLOT_DURATION_MIN = 30; // Har appointment 30 minute ki

// "09:00" string ko minutes mein convert karo
const timeToMinutes = (timeStr) => {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
};

// Minutes ko "09:00" format mein wapas convert karo
const minutesToTime = (mins) => {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, "0");
  const m = (mins % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
};

// JS Date ka day name nikalo (lowercase Monday → "monday")
const getDayName = (date) => {
  return date.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
};

// Kisi date ke liye start-of-day aur end-of-day UTC boundaries
const getDayBoundaries = (date) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

// Core algorithm: doctor ke liye next available slot dhundo
const findNextAvailableSlot = async (doctor, preferredDate) => {
  // Aaj ya preferred date se shuru karo
  const startDate = preferredDate ? new Date(preferredDate) : new Date();
  startDate.setHours(0, 0, 0, 0);

  // Agar preferred date past mein hai toh aaj se shuru karo
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (startDate < today) startDate.setTime(today.getTime());

  // 30 din tak try karo
  for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
    const checkDate = new Date(startDate);
    checkDate.setDate(startDate.getDate() + dayOffset);

    const dayName = getDayName(checkDate); // e.g., "monday"

    // Doctor is din available hai?
    const avail = doctor.availability?.find(
      (a) => a.day.toLowerCase() === dayName,
    );
    if (!avail) continue; // Is din doctor available nahi → next day

    // Is din ke saare existing (non-cancelled) appointments lo
    const { start, end } = getDayBoundaries(checkDate);
    const existingAppointments = await Appointment.find({
      doctor: doctor._id,
      date: { $gte: start, $lte: end },
      status: { $ne: "cancelled" },
    });

    // Already booked slots ka set banao
    const bookedTimes = new Set(existingAppointments.map((a) => a.time));

    // Doctor ki availability window ke andar saare 30-min slots generate karo
    const startMins = timeToMinutes(avail.startTime);
    const endMins = timeToMinutes(avail.endTime);

    for (
      let slotStart = startMins;
      slotStart + SLOT_DURATION_MIN <= endMins;
      slotStart += SLOT_DURATION_MIN
    ) {
      const slotTime = minutesToTime(slotStart);
      if (!bookedTimes.has(slotTime)) {
        // Free slot mila!
        return { date: checkDate, time: slotTime };
      }
    }
    // Is din koi slot nahi → next day try karo
  }

  return null; // 30 din mein koi slot nahi mila
};

// ════════════════════════════════════════════════════════════════════════════════
//  PATIENT CONTROLLERS
// ════════════════════════════════════════════════════════════════════════════════

// POST /api/v1/appointment
// Patient sirf doctorId bhejta hai — server slot auto-assign karta hai
export const requestAppointment = asyncHandler(async (req, res) => {
  const { doctorId, preferredDate, reason } = req.body;

  if (!doctorId) {
    throw new ApiError(400, "Doctor ID required");
  }

  const doctor = await Doctor.findById(doctorId);
  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  // Doctor ke paas availability set hai?
  if (!doctor.availability || doctor.availability.length === 0) {
    throw new ApiError(400, "This doctor has not set their availability yet");
  }

  // Next available slot dhundo
  const slot = await findNextAvailableSlot(doctor, preferredDate);

  if (!slot) {
    throw new ApiError(
      503,
      "No available slots found in the next 30 days. Please try later.",
    );
  }

  const appointment = await Appointment.create({
    patient: req.user._id,
    doctor: doctorId,
    date: slot.date,
    time: slot.time,
    reason: reason || "",
    status: "pending",
  });

  const populated = await Appointment.findById(appointment._id)
    .populate("doctor", "name specialization consultationFee")
    .populate("patient", "name email phone");

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        populated,
        `Appointment scheduled on ${slot.date.toDateString()} at ${slot.time}`,
      ),
    );
});

// GET /api/v1/appointment/my
// Patient apni saari appointments dekhe
export const getMyAppointmentsAsPatient = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  const skip = (page - 1) * limit;

  const [appointments, totalAppointments] = await Promise.all([
    Appointment.find({ patient: req.user._id })
      .populate("doctor", "name specialization consultationFee profileImage")
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    // .lean() unwanted populated data remove karta hai aur sirf raw data return karta hai
    // but without lean populated data bhi return karta hai
    // for better performance use lean
    // note use lean only when you don't need populated data
    // lean use karne ke baad .save .ismodified jaise methods work nahi karte

    Appointment.countDocuments({
      patient: req.user._id,
    }),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        appointments,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(totalAppointments / limit),
          totalAppointments,
          limit,
        },
      },
      "Appointments fetched successfully",
    ),
  );
});

// DELETE /api/v1/appointment/:id
// Patient apni appointment cancel karta hai
export const cancelAppointment = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Smart approach: findOne + .save() ke bajaye findOneAndUpdate use karo.
  //
  // Query mein hi teen conditions daal di:
  //   1. _id match karo
  //   2. patient match karo (ownership check)
  //   3. status "pending" ya "confirmed" hona chahiye
  //
  // Agar yeh sab match kiya toh ek hi DB operation mein:
  //   - Document find hoga
  //   - Status "cancelled" ho jaayega
  //   - Updated document return hoga ({ new: true })
  //
  // .save() se fark:
  //   - .save() → Mongoose ke saare pre/post hooks aur validators chalata hai (heavy)
  //   - findOneAndUpdate → Seedha DB pe jaata hai, koi hooks nahi (lighter + atomic)
  const updated = await Appointment.findOneAndUpdate(
    {
      _id: id,
      patient: req.user._id,
      status: { $in: ["pending", "confirmed"] }, // Sirf yeh statuses cancel ho sakte hain
    },
    { status: "cancelled" },
    { new: true }, // Updated document return karo (na ki purana)
  );

  // Happy path: updated mil gaya — kaam ho gaya, 1 DB call mein
  if (updated) {
    return res
      .status(200)
      .json(
        new ApiResponse(200, updated, "Appointment cancelled successfully"),
      );
  }

  // Agar updated null hai, teen reasons ho sakte hain:
  //   1. Appointment exist hi nahi karti
  //   2. Patient ka nahi hai
  //   3. Status already "cancelled" ya "completed" hai
  //
  // Specific error message ke liye ek aur query karo
  // (Yeh sirf error path pe hoga — normal use mein nahi aayega)
  const existing = await Appointment.findOne({
    _id: id,
    patient: req.user._id,
  });

  if (!existing) {
    // Security note: "not found" aur "not yours" — dono ke liye same error.
    // Agar alag error do toh attacker confirm kar sakta hai ki ID valid hai.
    throw new ApiError(404, "Appointment not found");
  }

  // Ab hum jaante hain appointment exist karti hai — status issue hai
  throw new ApiError(
    400,
    `Appointment cannot be cancelled. Current status: ${existing.status}`,
  );
});

// ════════════════════════════════════════════════════════════════════════════════
//  DOCTOR CONTROLLERS
// ════════════════════════════════════════════════════════════════════════════════

// GET /api/v1/appointment/doctor
// Doctor apni saari incoming appointments dekhe
export const getMyAppointmentsAsDoctor = asyncHandler(async (req, res) => {
  const appointments = await Appointment.find({ doctor: req.user._id })
    .populate("patient", "name email phone bloodGroup")
    .sort({ date: 1 }); // Aane wali pehle

  return res
    .status(200)
    .json(
      new ApiResponse(200, appointments, "Appointments fetched successfully"),
    );
});

// PATCH /api/v1/appointment/:id/status
// Doctor appointment confirm ya cancel kar sakta hai
export const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const allowedStatuses = ["confirmed", "cancelled"];
  if (!status || !allowedStatuses.includes(status)) {
    throw new ApiError(
      400,
      `Status must be one of: ${allowedStatuses.join(", ")}`,
    );
  }

  const appointment = await Appointment.findById(id);

  if (!appointment) {
    throw new ApiError(404, "Appointment not found");
  }

  // Sirf apne appointment update kar sakta hai doctor
  if (appointment.doctor.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You can only manage your own appointments");
  }

  appointment.status = status;
  await appointment.save();

  const updated = await Appointment.findById(id)
    .populate("patient", "name email phone")
    .populate("doctor", "name specialization");

  return res
    .status(200)
    .json(new ApiResponse(200, updated, `Appointment ${status} successfully`));
});
