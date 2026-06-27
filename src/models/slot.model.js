import mongoose from "mongoose";

const slotSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    date: {
      type: Date,
      required: true,
    },

    time: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, "Time must be in HH:MM format"],
    },

    status: {
      type: String,
      enum: ["available", "booked"],
      default: "available",
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
  },
  { timestamps: true },
);

slotSchema.index({ doctor: 1, date: 1, time: 1 }, { unique: true });

slotSchema.index({ doctor: 1, date: 1, status: 1 });

export const Slot = mongoose.model("Slot", slotSchema);
