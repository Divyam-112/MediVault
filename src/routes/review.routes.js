import { Router } from "express";
import {
  addReview,
  deleteReview,
  getDoctorReviews,
} from "../controllers/review.controller.js";
import { verifyPatient } from "../middlewares/auth.middleware.js";

const router = Router();

// ─── Public ────────────────────────────────────────────────────────────────────
// GET  /api/v1/review/doctor/:doctorId   → Kisi doctor ke saare reviews (public)
router.get("/doctor/:doctorId", getDoctorReviews);

// ─── Patient Only ──────────────────────────────────────────────────────────────
// POST   /api/v1/review                  → Review submit (appointment honi chahiye)
// DELETE /api/v1/review/:id             → Apna review delete karo
router.post("/", verifyPatient, addReview);
router.delete("/:id", verifyPatient, deleteReview);

export default router;
