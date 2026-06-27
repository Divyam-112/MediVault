import mongoose from "mongoose";

const clinicSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    address: String,
    city: String,
    state: String,

    location: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: [Number],
    },

    doctors: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Doctor",
      },
    ],

    phone: String,
    email: String,

    consultationFee: Number,

    timings: [
      {
        day: String,
        open: String,
        close: String,
      },
    ],

    facilities: [String],

    images: [String],

    rating: {
      type: Number,
      default: 0,
    },

    totalReviews: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

clinicSchema.index({ location: "2dsphere" });

export const Clinic = mongoose.model("Clinic", clinicSchema);
