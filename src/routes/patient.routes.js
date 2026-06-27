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

router.use(verifyPatient);

router.get("/me", getMyProfile);
router.patch("/me", updateMyProfile);
router.patch("/change-password", changePassword);

router.get("/family", getMyFamily);
router.post("/family", addFamilyMember);
router.patch("/family/:id", updateFamilyMember);
router.delete("/family/:id", deleteFamilyMember);

export default router;
