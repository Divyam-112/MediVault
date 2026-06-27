// ─── Medical Document Routes ──────────────────────────────────────────────────
//
// Documents ke liye 2 type ke users hain:
//
// PATIENT (view only):
//   - Apne documents ki list dekh sakta hai
//   - Ek specific document dekh sakta hai
//   - Upload ya delete NAHI kar sakta
//
// DOCTOR:
//   - Patient ke liye document upload kar sakta hai
//   - Patient ke documents dekh sakta hai
//   - Apne upload kiye document ko delete kar sakta hai
//
// Hinglish Concept — Route Order Matters:
// Express routes upar se neeche match hoti hain.
// Agar "/doctor/patient/:patientId" aur "/:id" dono hain,
// toh "/doctor/patient/abc" galti se "/:id" se match ho sakti hai
// agar doctor waali route neeche ho.
// ISLIYE: specific routes (jaise /doctor/...) hamesha generic /:id se UPAR rakho.
// ─────────────────────────────────────────────────────────────────────────────

import { Router } from "express";
import {
  getMyDocuments,
  getDocumentById,
  uploadDocumentForPatient,
  getPatientDocumentsAsDoctor,
  deleteDocumentAsDoctor,
} from "../controllers/medicalDocument.controller.js";
import { verifyPatient, verifyDoctor } from "../middlewares/auth.middleware.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

// ─── Patient Routes (View Only) ────────────────────────────────────────────────

// GET /api/v1/documents
// Patient apne saare documents dekhta hai
// Query params: ?documentType=lab_report&page=1&limit=20&search=blood
router.get("/", verifyPatient, getMyDocuments);

// GET /api/v1/documents/:id
// Patient ya doctor ek specific document dekhta hai
router.get("/:id", verifyPatient, getDocumentById);

// ─── Doctor Routes ─────────────────────────────────────────────────────────────

// POST /api/v1/documents/doctor/upload/:patientId
// Doctor kisi patient ke liye document upload karta hai
// upload.single("file") → Multer ek hi file process karta hai, field name "file" hona chahiye
router.post(
  "/doctor/upload/:patientId",
  verifyDoctor,
  upload.single("file"),
  uploadDocumentForPatient,
);

// GET /api/v1/documents/doctor/patient/:patientId
// Doctor kisi patient ke saare documents dekhta hai
router.get(
  "/doctor/patient/:patientId",
  verifyDoctor,
  getPatientDocumentsAsDoctor,
);

// DELETE /api/v1/documents/doctor/:id
// Doctor apna uploaded document delete karta hai (soft delete)
router.delete("/doctor/:id", verifyDoctor, deleteDocumentAsDoctor);

export default router;
