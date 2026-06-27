import { MedicalDocument } from "../models/medicalDocument.model.js";
import { Patient } from "../models/patient.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinary.js";

const ALLOWED_DOCUMENT_TYPES = [
  "lab_report",
  "prescription",
  "scan",
  "diet_chart",
  "consultation_note",
  "other",
];

export const getMyDocuments = asyncHandler(async (req, res) => {
  const { documentType, from, to, search, page = 1, limit = 20 } = req.query;

  const filter = { patient: req.user._id };

  if (documentType) {
    filter.documentType = documentType;
  }

  if (from || to) {
    filter.documentDate = {};
    if (from) filter.documentDate.$gte = new Date(from);
    if (to) filter.documentDate.$lte = new Date(to);
  }

  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { associatedDoctor: { $regex: search, $options: "i" } },
      { associatedHospital: { $regex: search, $options: "i" } },
      { tags: { $in: [new RegExp(search, "i")] } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [documents, total] = await Promise.all([
    MedicalDocument.find(filter)
      .sort({ documentDate: -1 })
      .skip(skip)
      .limit(Number(limit)),
    MedicalDocument.countDocuments(filter),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        documents,
        total,
        page: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
      },
      "Documents fetch ho gaye",
    ),
  );
});

export const getDocumentById = asyncHandler(async (req, res) => {
  const document = await MedicalDocument.findById(req.params.id);

  if (!document) {
    throw new ApiError(404, "Document nahi mila");
  }

  const isOwnerPatient =
    document.patient.toString() === req.user._id.toString();
  const isUploaderDoctor =
    document.uploaderRole === "doctor" &&
    document.uploadedBy.toString() === req.user._id.toString();

  if (!isOwnerPatient && !isUploaderDoctor) {
    throw new ApiError(403, "Access denied — yeh document tumhara nahi hai");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, document, "Document mil gaya"));
});

export const uploadDocumentForPatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;

  if (!req.file) {
    throw new ApiError(400, "Koi file attach nahi ki. Please file lagao.");
  }

  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, "Yeh patient nahi mila");
  }

  const { documentType, title, documentDate, associatedHospital, notes, tags } =
    req.body;

  if (!documentType || !title) {
    throw new ApiError(400, "documentType aur title zaroori hain");
  }

  if (!ALLOWED_DOCUMENT_TYPES.includes(documentType)) {
    throw new ApiError(
      400,
      `documentType in mein se hona chahiye: ${ALLOWED_DOCUMENT_TYPES.join(", ")}`,
    );
  }

  const cloudinaryResult = await uploadToCloudinary(req.file.buffer, {
    folder: "medivault/documents",
    resource_type: "auto",
  });

  const document = await MedicalDocument.create({
    patient: patientId,
    uploadedBy: req.user._id,
    uploaderRole: "doctor",
    documentType,
    title: title.trim(),
    fileUrl: cloudinaryResult.secure_url,
    cloudinaryPublicId: cloudinaryResult.public_id,
    fileMimeType: req.file.mimetype,
    fileSize: req.file.size,
    documentDate: documentDate ? new Date(documentDate) : new Date(),
    associatedDoctor: req.user.name,
    associatedHospital: associatedHospital || "",
    notes: notes || "",
    tags: tags
      ? Array.isArray(tags)
        ? tags
        : tags.split(",").map((t) => t.trim())
      : [],
  });

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        document,
        `Document ${patient.name} ke record mein upload ho gaya`,
      ),
    );
});

export const getPatientDocumentsAsDoctor = asyncHandler(async (req, res) => {
  const { patientId } = req.params;

  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, "Patient nahi mila");
  }

  const { documentType, page = 1, limit = 20 } = req.query;

  const filter = { patient: patientId };
  if (documentType) filter.documentType = documentType;

  const skip = (Number(page) - 1) * Number(limit);

  const [documents, total] = await Promise.all([
    MedicalDocument.find(filter)
      .sort({ documentDate: -1 })
      .skip(skip)
      .limit(Number(limit)),
    MedicalDocument.countDocuments(filter),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        documents,
        total,
        page: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
      },
      "Patient ke documents fetch ho gaye",
    ),
  );
});

export const deleteDocumentAsDoctor = asyncHandler(async (req, res) => {
  const document = await MedicalDocument.findById(req.params.id);

  if (!document) {
    throw new ApiError(404, "Document nahi mila");
  }

  if (document.uploadedBy.toString() !== req.user._id.toString()) {
    throw new ApiError(
      403,
      "Tum sirf apne upload kiye documents delete kar sakte ho",
    );
  }

  if (document.cloudinaryPublicId) {
    await deleteFromCloudinary(document.cloudinaryPublicId);
  }

  document.isDeleted = true;
  document.deletedAt = new Date();
  await document.save();

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Document delete ho gaya"));
});
