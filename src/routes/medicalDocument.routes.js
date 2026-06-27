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

router.get("/", verifyPatient, getMyDocuments);

router.get("/:id", verifyPatient, getDocumentById);

router.post(
  "/doctor/upload/:patientId",
  verifyDoctor,
  upload.single("file"),
  uploadDocumentForPatient,
);

router.get(
  "/doctor/patient/:patientId",
  verifyDoctor,
  getPatientDocumentsAsDoctor,
);

router.delete("/doctor/:id", verifyDoctor, deleteDocumentAsDoctor);

export default router;
