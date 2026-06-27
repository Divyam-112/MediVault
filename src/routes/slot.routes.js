import { Router } from "express";
import {
  getDoctorSlots,
  getAvailableDates,
} from "../controllers/slot.controller.js";

const router = Router();

// GET /api/v1/slots/doctor/:doctorId/dates
// Woh distinct dates return karta hai jis par available slots hain (date-picker ke liye)
// NOTE: Yeh route /doctor/:doctorId se pehle register hona chahiye (specific before general)
router.get("/doctor/:doctorId/dates", getAvailableDates);

// GET /api/v1/slots/doctor/:doctorId?date=YYYY-MM-DD
// Specific date (ya aaj ke baad) ke available time slots
router.get("/doctor/:doctorId", getDoctorSlots);

export default router;
