import mongoose from "mongoose";

const medicalDocumentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    uploaderRole: {
      type: String,
      enum: ["patient", "doctor"],
      required: true,
    },

    documentType: {
      type: String,
      enum: [
        "lab_report",
        "prescription",
        "scan",
        "diet_chart",
        "consultation_note",
        "other",
      ],
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    fileUrl: {
      type: String,
      required: true,
    },

    cloudinaryPublicId: {
      type: String,
    },

    fileMimeType: String,
    fileSize: Number,

    documentDate: {
      type: Date,
      default: Date.now,
    },

    associatedDoctor: String,
    associatedHospital: String,

    notes: String,

    tags: [String],

    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletedAt: Date,
  },
  { timestamps: true },
);

medicalDocumentSchema.pre(/^find/, function () {
  if (!this.getOptions().includeSoftDeleted) {
    this.where({ isDeleted: false });
  }
});

export const MedicalDocument = mongoose.model(
  "MedicalDocument",
  medicalDocumentSchema,
);
