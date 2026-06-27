import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    // Server auto-assign karta hai yeh dono
    date: {
      type: Date,
      required: true,
    },
    time: {
      type: String,
      required: true,
    },

    // Patient optional reason de sakta hai
    reason: {
      type: String,
      trim: true,
    },

    // Slot jis pe yeh appointment book hui hai
    slot: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Slot",
      default: null,
    },

    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "completed"],
      default: "pending",
    },
  },
  { timestamps: true },
);

// Compound Indexing for Appointment
appointmentSchema.index({
  patient: 1,
  date: -1,
});

appointmentSchema.index({
  doctor: 1,
  date: -1,
});

export const Appointment = mongoose.model("Appointment", appointmentSchema);
