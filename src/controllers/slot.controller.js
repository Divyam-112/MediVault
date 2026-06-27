import mongoose from "mongoose";
import { Slot } from "../models/slot.model.js";
import { Doctor } from "../models/doctor.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";

// ─── Constants ─────────────────────────────────────────────────────────────────
const SLOT_DURATION_MIN = 30; // Har slot 30 minute ka
const SLOT_WINDOW_DAYS = 30; // Aage kitne din tak slots generate karne hain

// ─── Helpers ───────────────────────────────────────────────────────────────────

const timeToMinutes = (timeStr) => {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
};

const minutesToTime = (mins) => {
  const h = Math.floor(mins / 60).toString().padStart(2, "0");
  const m = (mins % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
};

const getDayName = (date) =>
  date.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();

// ─── Core: Slot Generation ─────────────────────────────────────────────────────

/**
 * Doctor ki availability ke basis pe agle SLOT_WINDOW_DAYS ke liye
 * Slot documents generate karta hai.
 *
 * Safe to call multiple times — bulkWrite + upsert ensure karta hai ki
 * existing booked slots overwrite na hon. Sirf naye "available" slots insert hote hain.
 *
 * @param {string|ObjectId} doctorId
 */
export const generateSlotsForDoctor = async (doctorId) => {
  const doctor = await Doctor.findById(doctorId).select("availability");

  if (!doctor || !doctor.availability || doctor.availability.length === 0) {
    return; // Availability set nahi hai — kuch karne ki zaroorat nahi
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Pehle: is doctor ke future "available" slots delete karo
  // (doctor ne availability change ki ho sakti hai)
  // "booked" slots ko TOUCH mat karo — woh appointments se linked hain
  await Slot.deleteMany({
    doctor: doctorId,
    status: "available",
    date: { $gte: today },
  });

  // Naye slots build karo
  const slotsToInsert = [];

  for (let dayOffset = 0; dayOffset < SLOT_WINDOW_DAYS; dayOffset++) {
    const checkDate = new Date(today);
    checkDate.setDate(today.getDate() + dayOffset);

    const dayName = getDayName(checkDate);

    const avail = doctor.availability.find(
      (a) => a.day.toLowerCase() === dayName,
    );
    if (!avail) continue; // Is din doctor available nahi

    const startMins = timeToMinutes(avail.startTime);
    const endMins = timeToMinutes(avail.endTime);

    // Date ka midnight version (pure date, no time component)
    const slotDate = new Date(checkDate);
    slotDate.setHours(0, 0, 0, 0);

    for (
      let slotStart = startMins;
      slotStart + SLOT_DURATION_MIN <= endMins;
      slotStart += SLOT_DURATION_MIN
    ) {
      slotsToInsert.push({
        doctor: doctorId,
        date: slotDate,
        time: minutesToTime(slotStart),
        status: "available",
        appointment: null,
      });
    }
  }

  if (slotsToInsert.length === 0) return;

  // bulkWrite with upsert — safe idempotent operation
  // Agar same doctor+date+time ka slot already hai (booked), wo skip hoga
  const ops = slotsToInsert.map((slot) => ({
    updateOne: {
      filter: { doctor: slot.doctor, date: slot.date, time: slot.time },
      update: { $setOnInsert: slot }, // Sirf naye documents insert hote hain
      upsert: true,
    },
  }));

  await Slot.bulkWrite(ops, { ordered: false });
};

// ════════════════════════════════════════════════════════════════════════════════
//  ROUTE HANDLER
// ════════════════════════════════════════════════════════════════════════════════

// GET /api/v1/slots/doctor/:doctorId
// Patient ko doctor ke available slots dikhao (optional date filter)
// Query params: ?date=YYYY-MM-DD
export const getDoctorSlots = asyncHandler(async (req, res) => {
  const { doctorId } = req.params;
  const { date } = req.query;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const filter = {
    doctor: doctorId,
    status: "available",
    date: { $gte: today },
  };

  // Agar specific date diya hai toh sirf us din ke slots
  if (date) {
    const targetDate = new Date(date);
    if (isNaN(targetDate.getTime())) {
      throw new ApiError(400, "Invalid date format. Use YYYY-MM-DD");
    }
    targetDate.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    filter.date = { $gte: targetDate, $lte: endOfDay };
  }

  const slots = await Slot.find(filter).sort({ date: 1, time: 1 }).lean();

  return res
    .status(200)
    .json(new ApiResponse(200, slots, "Available slots fetched successfully"));
});

// ════════════════════════════════════════════════════════════════════════════════
//  GET /api/v1/slots/doctor/:doctorId/dates
//  Patient ko woh distinct dates dikhao jis par slots available hain
//  (Date-picker ke liye useful — sirf enable dates highlight karo)
// ════════════════════════════════════════════════════════════════════════════════
export const getAvailableDates = asyncHandler(async (req, res) => {
  const { doctorId } = req.params;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // MongoDB aggregation: agle 30 din mein kitni dates hain jis par available slots hain
  const result = await Slot.aggregate([
    {
      $match: {
        doctor: new mongoose.Types.ObjectId(doctorId),
        status: "available",
        date: { $gte: today },
      },
    },
    {
      // Har date ke liye ek group — count bhi nikalo
      $group: {
        _id: "$date",
        availableSlotCount: { $sum: 1 },
      },
    },
    {
      $sort: { _id: 1 }, // Date ascending
    },
    {
      $project: {
        _id: 0,
        date: "$_id",
        availableSlotCount: 1,
      },
    },
  ]);

  return res
    .status(200)
    .json(
      new ApiResponse(200, result, "Available dates fetched successfully"),
    );
});

