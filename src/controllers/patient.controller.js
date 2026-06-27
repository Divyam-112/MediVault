import { Patient } from "../models/patient.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";

// ════════════════════════════════════════════════════════════════════════════════
//  PATIENT PROFILE CONTROLLERS
// ════════════════════════════════════════════════════════════════════════════════

// GET /api/v1/patient/me
// Apna profile dekho (login hona zaroori)
export const getMyProfile = asyncHandler(async (req, res) => {
  // req.user middleware se aata hai (verifyPatient)
  const patient = await Patient.findById(req.user._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, patient, "Profile fetched successfully"));
});

// PATCH /api/v1/patient/me
// Apna profile update karo
export const updateMyProfile = asyncHandler(async (req, res) => {
  // Sirf yeh fields update ho sakti hain — email/password alag routes se handle honge
  const {
    name,
    phone,
    address,
    dateOfBirth,
    gender,
    bloodGroup,
    allergies,
    medicalHistory,
    profileImage,
  } = req.body;

  // Jo bhi field aayi sirf woh update karo (spread trick)
  const updatedPatient = await Patient.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        ...(name && { name }),
        ...(phone && { phone }),
        ...(address && { address }),
        ...(dateOfBirth && { dateOfBirth }),
        ...(gender && { gender }),
        ...(bloodGroup && { bloodGroup }),
        ...(allergies && { allergies }),
        ...(medicalHistory && { medicalHistory }),
        ...(profileImage && { profileImage }),
      },
    },
    { new: true, runValidators: true },
  ).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  if (!updatedPatient) {
    throw new ApiError(404, "Patient not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, updatedPatient, "Profile updated successfully"));
});

// PATCH /api/v1/patient/change-password
// Password change karo — purana verify karke naya set karo
export const changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    throw new ApiError(400, "Old password and new password are required");
  }

  if (newPassword.length < 6) {
    throw new ApiError(400, "New password must be at least 6 characters");
  }

  // Password field explicitly select karo (model mein select: false nahi hai, par safe practice)
  const patient = await Patient.findById(req.user._id).select("+password");

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  // Purana password match karo
  const isOldPasswordCorrect = await patient.isPasswordCorrect(oldPassword);
  if (!isOldPasswordCorrect) {
    throw new ApiError(401, "Incorrect old password");
  }

  // Naya password set karo — pre-save hook automatically bcrypt karega
  patient.password = newPassword;
  await patient.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully"));
});
