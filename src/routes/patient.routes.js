import { Router } from "express";
import {
  getMyProfile,
  updateMyProfile,
  changePassword,
} from "../controllers/patient.controller.js";
import {
  addFamilyMember,
  getMyFamily,
  updateFamilyMember,
  deleteFamilyMember,
} from "../controllers/family.controller.js";
import { verifyPatient } from "../middlewares/auth.middleware.js";

const router = Router();

// Sab routes ke liye login (verifyPatient) zaroori hai
router.use(verifyPatient);

// ─── Profile ───────────────────────────────────────────────────────────────────
router.get("/me", getMyProfile);
router.patch("/me", updateMyProfile);
router.patch("/change-password", changePassword);

// ─── Family Members ────────────────────────────────────────────────────────────
// GET    /api/v1/patient/family        → Apni family list dekho
// POST   /api/v1/patient/family        → Family member add karo
// PATCH  /api/v1/patient/family/:id    → Update karo
// DELETE /api/v1/patient/family/:id    → Remove karo
router.get("/family", getMyFamily);
router.post("/family", addFamilyMember);
router.patch("/family/:id", updateFamilyMember);
router.delete("/family/:id", deleteFamilyMember);


export default router;
