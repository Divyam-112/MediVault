import { Review } from "../models/review.model.js";
import { Doctor } from "../models/doctor.model.js";
import { Appointment } from "../models/appointment.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";

// ════════════════════════════════════════════════════════════════════════════════
//  PATIENT CONTROLLERS
// ════════════════════════════════════════════════════════════════════════════════

// POST /api/v1/review
// Patient doctor ko review deta hai — sirf agar appointment hui ho
export const addReview = asyncHandler(async (req, res) => {
  const { doctorId, rating, comment } = req.body;

  if (!doctorId || !rating) {
    throw new ApiError(400, "doctorId and rating are required");
  }

  if (rating < 1 || rating > 5) {
    throw new ApiError(400, "Rating must be between 1 and 5");
  }

  // Doctor exist karta hai?
  const doctor = await Doctor.findById(doctorId);
  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  // Patient aur doctor ke beech mein koi completed/confirmed appointment hai?
  const hasAppointment = await Appointment.findOne({
    patient: req.user._id,
    doctor: doctorId,
    status: { $in: ["confirmed", "completed"] },
  });

  if (!hasAppointment) {
    throw new ApiError(
      403,
      "You can only review a doctor after a confirmed appointment",
    );
  }

  // Patient ne pehle se review diya hai?
  const existingReview = await Review.findOne({
    patient: req.user._id,
    doctor: doctorId,
  });

  if (existingReview) {
    throw new ApiError(409, "You have already reviewed this doctor");
  }

  const review = await Review.create({
    patient: req.user._id,
    doctor: doctorId,
    rating: Number(rating),
    comment: comment?.trim() || "",
  });

  // Doctor ka average rating update karo
  const allReviews = await Review.find({ doctor: doctorId });
  const avgRating = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;

  await Doctor.findByIdAndUpdate(doctorId, {
    rating: Math.round(avgRating * 10) / 10, // 1 decimal tak
    totalReviews: allReviews.length,
  });

  const populated = await Review.findById(review._id).populate(
    "patient",
    "name profileImage",
  );

  return res
    .status(201)
    .json(new ApiResponse(201, populated, "Review submitted successfully"));
});

// DELETE /api/v1/review/:id
// Patient apna review delete kare
export const deleteReview = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const review = await Review.findById(id);

  if (!review) {
    throw new ApiError(404, "Review not found");
  }

  if (review.patient.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "You can only delete your own reviews");
  }

  await Review.findByIdAndDelete(id);

  // Doctor ka rating recalculate karo
  const remainingReviews = await Review.find({ doctor: review.doctor });
  const newAvg =
    remainingReviews.length > 0
      ? remainingReviews.reduce((sum, r) => sum + r.rating, 0) /
        remainingReviews.length
      : 0;

  await Doctor.findByIdAndUpdate(review.doctor, {
    rating: Math.round(newAvg * 10) / 10,
    totalReviews: remainingReviews.length,
  });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Review deleted successfully"));
});

// ════════════════════════════════════════════════════════════════════════════════
//  PUBLIC CONTROLLERS
// ════════════════════════════════════════════════════════════════════════════════

// GET /api/v1/review/doctor/:doctorId
// Kisi doctor ke saare reviews — public
export const getDoctorReviews = asyncHandler(async (req, res) => {
  const { doctorId } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const doctor = await Doctor.findById(doctorId).select("name rating totalReviews");
  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  const skip = (page - 1) * limit;

  const reviews = await Review.find({ doctor: doctorId })
    .populate("patient", "name profileImage")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Number(limit));

  const total = await Review.countDocuments({ doctor: doctorId });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        doctor: { name: doctor.name, rating: doctor.rating, totalReviews: doctor.totalReviews },
        reviews,
        total,
        page: Number(page),
        totalPages: Math.ceil(total / limit),
      },
      "Reviews fetched successfully",
    ),
  );
});
