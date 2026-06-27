import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
    },
    rating: {
      type: Number,
      required: true,
    },
    comment: String,
  },
  { timestamps: true },
);

export const Review = mongoose.model("Review", reviewSchema);  