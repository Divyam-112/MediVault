import mongoose from "mongoose";

// ─── Slot Schema ───────────────────────────────────────────────────────────────
// Har document ek bookable 30-minute window represent karta hai.
// Doctor availability set karne pe yeh collection pre-populate hoti hai.
// Booking ke waqt atomic findOneAndUpdate use hota hai — no race conditions.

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

    // Slot start time — "HH:MM" format (e.g. "09:00")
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

    // Booked hone ke baad appointment ka reference yahan store hoga
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
  },
  { timestamps: true },
);

// ─── Indexes ───────────────────────────────────────────────────────────────────

// Unique compound index — ek doctor ke liye same date+time pe duplicate slot nahi
slotSchema.index({ doctor: 1, date: 1, time: 1 }, { unique: true });

// Fast lookup: "doctor X ke liye date Y pe available slots dhundo"
slotSchema.index({ doctor: 1, date: 1, status: 1 });

export const Slot = mongoose.model("Slot", slotSchema);
