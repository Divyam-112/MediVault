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

router.post("/patient/register", registerPatient);
router.post("/patient/login", loginPatient);
router.post("/patient/logout", verifyPatient, logoutPatient);

router.post("/doctor/register", registerDoctor);
router.post("/doctor/login", loginDoctor);
router.post("/doctor/logout", verifyDoctor, logoutDoctor);

router.get("/verify-email/:token", verifyEmail);
router.post("/resend-verification", resendVerificationEmail);

router.post("/refresh-token", refreshAccessToken);

export default router;
