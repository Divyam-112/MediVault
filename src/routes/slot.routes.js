import { Router } from "express";
import {
  getDoctorSlots,
  getAvailableDates,
} from "../controllers/slot.controller.js";

const router = Router();

router.get("/doctor/:doctorId/dates", getAvailableDates);

router.get("/doctor/:doctorId", getDoctorSlots);

export default router;
