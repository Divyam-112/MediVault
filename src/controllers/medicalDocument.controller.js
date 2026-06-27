// ─── Medical Document Controller ──────────────────────────────────────────────
//
// Is controller mein sirf doctor-side ka kaam hai.
// Patient apne documents upload nahi kar sakta — yeh doctor ka kaam hai.
//
// Doctor kya kar sakta hai:
//   1. Patient ke liye document upload karna (lab report, scan, etc.)
//   2. Patient ke saare documents dekhna (history panel mein)
//
// Patient kya kar sakta hai (view only):
//   1. Apne documents ki list dekhna
//   2. Ek specific document dekhna
// ─────────────────────────────────────────────────────────────────────────────

import { MedicalDocument } from "../models/medicalDocument.model.js";
import { Patient } from "../models/patient.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinary.js";

// Allowed document types — yeh values database mein store honge
// Agar koi aur value aayi toh hum reject kar denge
const ALLOWED_DOCUMENT_TYPES = [
  "lab_report",
  "prescription",
  "scan",
  "diet_chart",
  "consultation_note",
  "other",
];

// ════════════════════════════════════════════════════════════════════════════════
//  PATIENT — VIEW ONLY (upload nahi kar sakta)
// ════════════════════════════════════════════════════════════════════════════════

// GET /api/v1/documents
// Patient apne saare documents dekhta hai — filtering aur pagination ke saath.
//
// Hinglish Concept — Pagination:
// Agar ek patient ke 200 documents hain, toh saare ek saath bhejne se API slow ho jaati hai.
// Isliye hum "pages" mein bhejte hain — ?page=1&limit=20 matlab pehle 20 documents.
// Yeh pattern almost har production API mein use hota hai.
export const getMyDocuments = asyncHandler(async (req, res) => {
  const { documentType, from, to, search, page = 1, limit = 20 } = req.query;

  // Filter object banao — sirf is patient ke documents
  const filter = { patient: req.user._id };

  if (documentType) {
    filter.documentType = documentType;
  }

  // Date range filter
  // $gte = greater than or equal (is date se baad)
  // $lte = less than or equal  (is date se pehle)
  if (from || to) {
    filter.documentDate = {};
    if (from) filter.documentDate.$gte = new Date(from);
    if (to) filter.documentDate.$lte = new Date(to);
  }

  // Search — title, doctor name, hospital name ya tags mein search karo
  // $or matlab: in mein se koi bhi match kare toh document return karo
  // $regex matlab: "partial match" — like SQL ka LIKE operator
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: "i" } },             // i = case insensitive
      { associatedDoctor: { $regex: search, $options: "i" } },
      { associatedHospital: { $regex: search, $options: "i" } },
      { tags: { $in: [new RegExp(search, "i")] } },
    ];
  }

  // Pagination math:
  // Page 1 → skip 0,  limit 20 → documents 1 to 20
  // Page 2 → skip 20, limit 20 → documents 21 to 40
  const skip = (Number(page) - 1) * Number(limit);

  // Promise.all — dono queries ek saath chalao (parallel) taaki time bachaye
  const [documents, total] = await Promise.all([
    MedicalDocument.find(filter)
      .sort({ documentDate: -1 })   // Newest first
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

// GET /api/v1/documents/:id
// Patient ya doctor ek specific document dekhta hai.
//
// Access control — sirf yeh log dekh sakte hain:
//   1. Woh patient jiska document hai
//   2. Woh doctor jisne document upload kiya
export const getDocumentById = asyncHandler(async (req, res) => {
  const document = await MedicalDocument.findById(req.params.id);

  if (!document) {
    throw new ApiError(404, "Document nahi mila");
  }

  // .toString() zaroori hai kyunki MongoDB ObjectId aur string directly compare nahi hote
  const isOwnerPatient = document.patient.toString() === req.user._id.toString();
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

// ════════════════════════════════════════════════════════════════════════════════
//  DOCTOR — UPLOAD & MANAGE
// ════════════════════════════════════════════════════════════════════════════════

// POST /api/v1/documents/doctor/upload/:patientId
// Doctor kisi patient ke liye document upload karta hai.
// Use case: lab report, scan, consultation note jo doctor ne order ki.
//
// Hinglish Concept — req.file:
// Jab doctor ek file attach karke request bhejta hai, Multer middleware
// pehle us file ko process karta hai aur usse req.file mein rakh deta hai.
// req.file.buffer → file ka raw binary data (RAM mein)
// Hum yeh buffer directly Cloudinary ko bhejte hain — disk pe save nahi hota.
export const uploadDocumentForPatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;

  if (!req.file) {
    throw new ApiError(400, "Koi file attach nahi ki. Please file lagao.");
  }

  // Check karo ki patient exist karta hai ya nahi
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

  // Cloudinary pe upload karo
  // req.file.buffer → RAM mein stored file data
  // folder → Cloudinary ke andar organization ke liye
  // resource_type: "auto" → Cloudinary khud detect karega image hai ya PDF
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
    fileUrl: cloudinaryResult.secure_url,       // Permanent Cloudinary URL
    cloudinaryPublicId: cloudinaryResult.public_id, // Future deletion ke liye store karo
    fileMimeType: req.file.mimetype,
    fileSize: req.file.size,
    documentDate: documentDate ? new Date(documentDate) : new Date(),
    associatedDoctor: req.user.name,            // Logged-in doctor ka naam auto-fill
    associatedHospital: associatedHospital || "",
    notes: notes || "",
    tags: tags
      ? Array.isArray(tags)
        ? tags
        : tags.split(",").map((t) => t.trim())
      : [],
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      document,
      `Document ${patient.name} ke record mein upload ho gaya`,
    ),
  );
});

// GET /api/v1/documents/doctor/patient/:patientId
// Doctor kisi specific patient ke saare documents dekhta hai.
// Doctor ka history panel is endpoint pe depend karta hai.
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

// DELETE /api/v1/documents/doctor/:id
// Doctor kisi document ko delete karta hai (soft delete + Cloudinary se bhi hatao).
//
// Hinglish Concept — Soft Delete:
// Database se record permanently delete karne ki jagah hum isDeleted: true set karte hain.
// Medical records kabhi permanently delete nahi karni chahiye — legal aur clinical reasons ke liye.
// Model mein ek pre-find hook hai jo automatically isDeleted: true waale records
// normal queries mein nahi dikhata. Woh "invisible" ho jaate hain.
export const deleteDocumentAsDoctor = asyncHandler(async (req, res) => {
  const document = await MedicalDocument.findById(req.params.id);

  if (!document) {
    throw new ApiError(404, "Document nahi mila");
  }

  // Sirf wahi doctor delete kar sakta hai jisne upload kiya tha
  if (document.uploadedBy.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "Tum sirf apne upload kiye documents delete kar sakte ho");
  }

  // Cloudinary se bhi file hatao taaki storage waste na ho
  if (document.cloudinaryPublicId) {
    await deleteFromCloudinary(document.cloudinaryPublicId);
  }

  // Soft delete — permanently remove nahi, sirf flag set karo
  document.isDeleted = true;
  document.deletedAt = new Date();
  await document.save();

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Document delete ho gaya"));
});
