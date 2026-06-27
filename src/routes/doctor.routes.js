import { Router } from "express";
import {
  getAllDoctors,
  getDoctorById,
  getMyProfile,
  updateMyProfile,
  changePassword,
  setAvailability,
  getDoctorAvailability,
} from "../controllers/doctor.controller.js";
import { verifyDoctor } from "../middlewares/auth.middleware.js";

const router = Router();

// ─── Public Routes (login ki zaroorat nahi) ────────────────────────────────────
router.get("/", getAllDoctors);

// ─── Protected Routes (Doctor login hona chahiye) ─────────────────────────────
// IMPORTANT: /me pehle aana chahiye — warna Express "me" ko :id samajh leta hai
router.get("/me", verifyDoctor, getMyProfile);
router.patch("/me", verifyDoctor, updateMyProfile);
router.patch("/change-password", verifyDoctor, changePassword);

// PATCH /api/v1/doctor/availability → Doctor sets their weekly schedule
router.patch("/availability", verifyDoctor, setAvailability);

// ─── Public — Single Doctor (ID se) ───────────────────────────────────────────
router.get("/:id", getDoctorById);
// GET  /api/v1/doctor/:id/availability → Public view of doctor's availability
router.get("/:id/availability", getDoctorAvailability);

export default router;
