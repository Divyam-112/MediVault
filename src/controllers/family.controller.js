import { Family } from "../models/family.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";

// ════════════════════════════════════════════════════════════════════════════════
//  PATIENT — FAMILY MEMBER MANAGEMENT
// ════════════════════════════════════════════════════════════════════════════════

// POST /api/v1/patient/family
// Apne family member add karo
export const addFamilyMember = asyncHandler(async (req, res) => {
  const { name, relationship, age, gender, medicalHistory, allergies } = req.body;

  if (!name || !relationship) {
    throw new ApiError(400, "Name and relationship are required");
  }

  // Ek patient ke maximum 20 family members
  const existingCount = await Family.countDocuments({ patient: req.user._id });
  if (existingCount >= 20) {
    throw new ApiError(400, "Maximum 20 family members allowed");
  }

  const member = await Family.create({
    patient: req.user._id,
    name: name.trim(),
    relationship,
    age: age || undefined,
    gender: gender || undefined,
    medicalHistory: medicalHistory || [],
    allergies: allergies || [],
  });

  return res
    .status(201)
    .json(new ApiResponse(201, member, "Family member added successfully"));
});

// GET /api/v1/patient/family
// Apni family list dekho
export const getMyFamily = asyncHandler(async (req, res) => {
  const family = await Family.find({ patient: req.user._id }).sort({ createdAt: 1 });

  return res
    .status(200)
    .json(new ApiResponse(200, family, "Family members fetched successfully"));
});

// PATCH /api/v1/patient/family/:id
// Kisi family member ki info update karo
export const updateFamilyMember = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, relationship, age, gender, medicalHistory, allergies } = req.body;

  // Pehle verify karo ki yeh is patient ka hi member hai
  const member = await Family.findOne({ _id: id, patient: req.user._id });

  if (!member) {
    throw new ApiError(404, "Family member not found or access denied");
  }

  const updated = await Family.findByIdAndUpdate(
    id,
    {
      $set: {
        ...(name && { name: name.trim() }),
        ...(relationship && { relationship }),
        ...(age !== undefined && { age }),
        ...(gender && { gender }),
        ...(medicalHistory && { medicalHistory }),
        ...(allergies && { allergies }),
      },
    },
    { new: true, runValidators: true },
  );

  return res
    .status(200)
    .json(new ApiResponse(200, updated, "Family member updated successfully"));
});

// DELETE /api/v1/patient/family/:id
// Family member remove karo
export const deleteFamilyMember = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const member = await Family.findOne({ _id: id, patient: req.user._id });

  if (!member) {
    throw new ApiError(404, "Family member not found or access denied");
  }

  await Family.findByIdAndDelete(id);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Family member removed successfully"));
});
