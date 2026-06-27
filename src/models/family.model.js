import mongoose from "mongoose";

const familySchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
    },
    name: String,
    relationship: String,
    age: Number,
    gender: String,
    medicalHistory: [String],
    allergies: [String],
  },
  { timestamps: true },
);

export const Family = mongoose.model("Family", familySchema);  