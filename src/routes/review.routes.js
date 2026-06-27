import { Router } from "express";
import {
  addReview,
  deleteReview,
  getDoctorReviews,
} from "../controllers/review.controller.js";
import { verifyPatient } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/doctor/:doctorId", getDoctorReviews);

router.post("/", verifyPatient, addReview);
router.delete("/:id", verifyPatient, deleteReview);

export default router;
