import mongoose from "mongoose";

const medicalDocumentSchema = new mongoose.Schema(
  {
    // Yeh document kis patient ka hai
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },

    // Kisne upload kiya — patient khud ya doctor
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    uploaderRole: {
      type: String,
      enum: ["patient", "doctor"],
      required: true,
    },

    // Document ka type
    documentType: {
      type: String,
      enum: ["lab_report", "prescription", "scan", "diet_chart", "consultation_note", "other"],
      required: true,
    },

    // Document ka naam / title
    title: {
      type: String,
      required: true,
      trim: true,
    },

    // File storage URL — this is the permanent Cloudinary HTTPS URL
    // Example: https://res.cloudinary.com/dxrumycgh/raw/upload/v123/medivault/documents/abc.pdf
    fileUrl: {
      type: String,
      required: true,
    },

    // Cloudinary public_id — needed to delete the file from Cloudinary later.
    // Example: "medivault/documents/abc123xyz"
    // IMPORTANT: Always store this alongside fileUrl. Without it, you cannot delete
    // the file from Cloudinary when the user removes the document.
    cloudinaryPublicId: {
      type: String,
    },

    // File metadata
    fileMimeType: String,  // e.g., "application/pdf", "image/jpeg"
    fileSize: Number,      // bytes mein

    // Report ki actual date (upload date nahi)
    documentDate: {
      type: Date,
      default: Date.now,
    },

    // Doctor / Hospital info (manually entered)
    associatedDoctor: String,
    associatedHospital: String,

    // Patient ke notes
    notes: String,

    // Search ke liye tags
    tags: [String],

    // Soft delete support
    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletedAt: Date,
  },
  { timestamps: true },
);

// Soft delete ke liye default filter — deleted documents hide karo
medicalDocumentSchema.pre(/^find/, function () {
  if (!this.getOptions().includeSoftDeleted) {
    this.where({ isDeleted: false });
  }
});

export const MedicalDocument = mongoose.model("MedicalDocument", medicalDocumentSchema);
