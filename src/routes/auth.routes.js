import { Router } from "express";
import {
  registerPatient,
  loginPatient,
  logoutPatient,
  registerDoctor,
  loginDoctor,
  logoutDoctor,
  verifyEmail,
  resendVerificationEmail,
  refreshAccessToken,
} from "../controllers/auth.controller.js";
import { verifyPatient, verifyDoctor } from "../middlewares/auth.middleware.js";

const router = Router();

// ─── Patient Auth ──────────────────────────────────────────────────────────────
router.post("/patient/register", registerPatient);
router.post("/patient/login", loginPatient);
router.post("/patient/logout", verifyPatient, logoutPatient);

// ─── Doctor Auth ───────────────────────────────────────────────────────────────
router.post("/doctor/register", registerDoctor);
router.post("/doctor/login", loginDoctor);
router.post("/doctor/logout", verifyDoctor, logoutDoctor);

// ─── Email Verification ────────────────────────────────────────────────────────
router.get("/verify-email/:token", verifyEmail);
router.post("/resend-verification", resendVerificationEmail);

// ─── Common ────────────────────────────────────────────────────────────────────
router.post("/refresh-token", refreshAccessToken);

export default router;
