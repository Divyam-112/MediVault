import jwt from "jsonwebtoken";
import { ApiError } from "../utils/ApiError.js";
import asyncHandler from "../utils/AsyncHandler.js";
import { Patient } from "../models/patient.model.js";
import { Doctor } from "../models/doctor.model.js";

// Patient ke liye auth verify
export const verifyPatient = asyncHandler(async (req, res, next) => {
  // Token cookie ya Authorization header se lo
  const token =
    req.cookies?.accessToken ||
    req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    throw new ApiError(401, "Unauthorized request — token missing");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }

  const patient = await Patient.findById(decoded._id).select(
    "-password -refreshToken",
  );

  if (!patient) {
    throw new ApiError(401, "Patient not found");
  }

  req.user = patient;
  next();
});

// Doctor ke liye auth verify
export const verifyDoctor = asyncHandler(async (req, res, next) => {
  const token =
    req.cookies?.accessToken ||
    req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    throw new ApiError(401, "Unauthorized request — token missing");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }

  const doctor = await Doctor.findById(decoded._id).select(
    "-password -refreshToken",
  );

  if (!doctor) {
    throw new ApiError(401, "Doctor not found");
  }

  req.user = doctor;
  next();
});

// Patient ya Doctor — dono mein se koi bhi
// Prescription detail jaise shared routes ke liye
export const verifyAny = asyncHandler(async (req, res, next) => {
  const token =
    req.cookies?.accessToken ||
    req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    throw new ApiError(401, "Unauthorized request — token missing");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }

  // Pehle patient check karo, phir doctor
  const patient = await Patient.findById(decoded._id).select("-password -refreshToken");
  if (patient) {
    req.user = patient;
    return next();
  }

  const doctor = await Doctor.findById(decoded._id).select("-password -refreshToken");
  if (doctor) {
    req.user = doctor;
    return next();
  }

  throw new ApiError(401, "User not found — invalid token");
});
