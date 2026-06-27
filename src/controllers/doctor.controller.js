import { Doctor } from "../models/doctor.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";
import { generateSlotsForDoctor } from "./slot.controller.js";

export const getAllDoctors = asyncHandler(async (req, res) => {
  const { specialization, search } = req.query;

  const filter = {};

  if (specialization) {
    filter.specialization = { $regex: specialization, $options: "i" };
  }

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { specialization: { $regex: search, $options: "i" } },
    ];
  }

  const doctors = await Doctor.find(filter)
    .select(
      "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
    )
    .sort({ rating: -1 });

  return res
    .status(200)
    .json(new ApiResponse(200, doctors, "Doctors fetched successfully"));
});

export const getDoctorById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const doctor = await Doctor.findById(id)
    .select(
      "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
    )
    .populate("clinic");

  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, doctor, "Doctor fetched successfully"));
});

export const getMyProfile = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.user._id)
    .select(
      "name email phone specialization experience qualification licenseNumber clinic rating totalReviews profileImage bio availability consultationFee role isVerified isEmailVerified createdAt updatedAt",
    )
    .populate({
      path: "clinic",
      select: "name address city state phone timings facilities images",
    })
    .lean();

  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, doctor, "Profile fetched successfully"));
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const {
    name,
    phone,
    specialization,
    experience,
    qualification,
    bio,
    profileImage,
    availability,
    consultationFee,
  } = req.body;

  const updatedDoctor = await Doctor.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        ...(name && { name }),
        ...(phone && { phone }),
        ...(specialization && { specialization }),
        ...(experience !== undefined && { experience }),
        ...(qualification && { qualification }),
        ...(bio && { bio }),
        ...(profileImage && { profileImage }),
        ...(availability && { availability }),
        ...(consultationFee !== undefined && { consultationFee }),
      },
    },
    { new: true, runValidators: true },
  ).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  if (!updatedDoctor) {
    throw new ApiError(404, "Doctor not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, updatedDoctor, "Profile updated successfully"));
});

export const changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    throw new ApiError(400, "Old password and new password are required");
  }

  if (newPassword.length < 6) {
    throw new ApiError(400, "New password must be at least 6 characters");
  }

  const doctor = await Doctor.findById(req.user._id).select("+password");

  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  const isOldPasswordCorrect = await doctor.isPasswordCorrect(oldPassword);
  if (!isOldPasswordCorrect) {
    throw new ApiError(401, "Incorrect old password");
  }

  doctor.password = newPassword;
  await doctor.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully"));
});

export const setAvailability = asyncHandler(async (req, res) => {
  const { availability } = req.body;

  if (!availability || !Array.isArray(availability)) {
    throw new ApiError(
      400,
      "availability must be an array of schedule objects",
    );
  }

  const validDays = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
  ];
  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

  for (const slot of availability) {
    if (!slot.day || !slot.startTime || !slot.endTime) {
      throw new ApiError(400, "Each slot needs: day, startTime, endTime");
    }
    if (!validDays.includes(slot.day.toLowerCase())) {
      throw new ApiError(
        400,
        `Invalid day: "${slot.day}". Use full lowercase name e.g. "monday"`,
      );
    }
    if (!timeRegex.test(slot.startTime) || !timeRegex.test(slot.endTime)) {
      throw new ApiError(400, 'Time format must be HH:MM e.g. "09:00"');
    }
    if (slot.startTime >= slot.endTime) {
      throw new ApiError(
        400,
        `startTime must be before endTime for ${slot.day}`,
      );
    }
  }

  const normalized = availability.map((s) => ({
    day: s.day.toLowerCase(),
    startTime: s.startTime,
    endTime: s.endTime,
  }));

  const updated = await Doctor.findByIdAndUpdate(
    req.user._id,
    { $set: { availability: normalized } },
    { new: true },
  ).select("name availability");

  generateSlotsForDoctor(req.user._id).catch((err) =>
    console.error(`[Slot Generation] Failed for doctor ${req.user._id}:`, err),
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        updated,
        "Availability updated and slots regenerated successfully",
      ),
    );
});

export const getDoctorAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const doctor = await Doctor.findById(id).select(
    "name specialization availability consultationFee",
  );

  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, doctor, "Doctor availability fetched successfully"),
    );
});
