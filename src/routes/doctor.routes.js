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

router.get("/", getAllDoctors);

router.get("/me", verifyDoctor, getMyProfile);
router.patch("/me", verifyDoctor, updateMyProfile);
router.patch("/change-password", verifyDoctor, changePassword);

router.patch("/availability", verifyDoctor, setAvailability);

router.get("/:id", getDoctorById);
router.get("/:id/availability", getDoctorAvailability);

export default router;
