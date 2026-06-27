import { Appointment } from "../models/appointment.model.js";
import { Doctor } from "../models/doctor.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";

const SLOT_DURATION_MIN = 30;

const timeToMinutes = (timeStr) => {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
};

const minutesToTime = (mins) => {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, "0");
  const m = (mins % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
};

const getDayName = (date) => {
  return date.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
};

const getDayBoundaries = (date) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

const findNextAvailableSlot = async (doctor, preferredDate) => {
  const startDate = preferredDate ? new Date(preferredDate) : new Date();
  startDate.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (startDate < today) startDate.setTime(today.getTime());

  for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
    const checkDate = new Date(startDate);
    checkDate.setDate(startDate.getDate() + dayOffset);

    const dayName = getDayName(checkDate);

    const avail = doctor.availability?.find(
      (a) => a.day.toLowerCase() === dayName,
    );
    if (!avail) continue;

    const { start, end } = getDayBoundaries(checkDate);
    const existingAppointments = await Appointment.find({
      doctor: doctor._id,
      date: { $gte: start, $lte: end },
      status: { $ne: "cancelled" },
    });

    const bookedTimes = new Set(existingAppointments.map((a) => a.time));

    const startMins = timeToMinutes(avail.startTime);
    const endMins = timeToMinutes(avail.endTime);

    for (
      let slotStart = startMins;
      slotStart + SLOT_DURATION_MIN <= endMins;
      slotStart += SLOT_DURATION_MIN
    ) {
      const slotTime = minutesToTime(slotStart);
      if (!bookedTimes.has(slotTime)) {
        return { date: checkDate, time: slotTime };
      }
    }
  }

  return null;
};

export const requestAppointment = asyncHandler(async (req, res) => {
  const { doctorId, preferredDate, reason } = req.body;

  if (!doctorId) {
    throw new ApiError(400, "Doctor ID required");
  }

  const doctor = await Doctor.findById(doctorId);
  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  if (!doctor.availability || doctor.availability.length === 0) {
    throw new ApiError(400, "This doctor has not set their availability yet");
  }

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

export const cancelAppointment = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const updated = await Appointment.findOneAndUpdate(
    {
      _id: id,
      patient: req.user._id,
      status: { $in: ["pending", "confirmed"] },
    },
    { status: "cancelled" },
    { new: true },
  );

  if (updated) {
    return res
      .status(200)
      .json(
        new ApiResponse(200, updated, "Appointment cancelled successfully"),
      );
  }

  const existing = await Appointment.findOne({
    _id: id,
    patient: req.user._id,
  });

  if (!existing) {
    throw new ApiError(404, "Appointment not found");
  }

  throw new ApiError(
    400,
    `Appointment cannot be cancelled. Current status: ${existing.status}`,
  );
});

export const getMyAppointmentsAsDoctor = asyncHandler(async (req, res) => {
  const appointments = await Appointment.find({ doctor: req.user._id })
    .populate("patient", "name email phone bloodGroup")
    .sort({ date: 1 });

  return res
    .status(200)
    .json(
      new ApiResponse(200, appointments, "Appointments fetched successfully"),
    );
});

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
