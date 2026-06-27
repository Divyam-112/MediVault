import { Router } from "express";
import {
  requestAppointment,
  getMyAppointmentsAsPatient,
  cancelAppointment,
  getMyAppointmentsAsDoctor,
  updateAppointmentStatus,
} from "../controllers/appointment.controller.js";
import { verifyPatient, verifyDoctor } from "../middlewares/auth.middleware.js";

const router = Router();

// ─── Patient Routes ────────────────────────────────────────────────────────────
router.post("/", verifyPatient, requestAppointment);
router.get("/my", verifyPatient, getMyAppointmentsAsPatient);
router.delete("/:id", verifyPatient, cancelAppointment);

// ─── Doctor Routes ─────────────────────────────────────────────────────────────
router.get("/doctor", verifyDoctor, getMyAppointmentsAsDoctor);
router.patch("/:id/status", verifyDoctor, updateAppointmentStatus);

export default router;
