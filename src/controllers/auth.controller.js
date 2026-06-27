import crypto from "crypto";
import { Patient } from "../models/patient.model.js";
import { Doctor } from "../models/doctor.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/AsyncHandler.js";
import {
  sendEmail,
  emailVerificationMailgenContent,
} from "../utils/mail.js";
import jwt from "jsonwebtoken";

// ─── Cookie Options ────────────────────────────────────────────────────────────
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
};

// ─── Helper: Tokens generate karo aur DB mein save karo ──────────────────────
const generateTokens = async (userId, Model) => {
  const user = await Model.findById(userId);
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  user.refreshToken = refreshToken;
  await user.save({ validateBeforeSave: false });

  return { accessToken, refreshToken };
};

// ─── Helper: Verification token generate + email bhejo ───────────────────────
const sendVerificationEmail = async (user, req) => {
  // Crypto se random token banao
  const unhashedToken = crypto.randomBytes(32).toString("hex");

  // Token ko hash karke DB mein store karo (plain token email mein bhejo)
  const hashedToken = crypto
    .createHash("sha256")
    .update(unhashedToken)
    .digest("hex");

  user.emailVerificationToken = hashedToken;
  user.emailVerificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  await user.save({ validateBeforeSave: false });

  // Verification URL — plain (unhashed) token URL mein bhejo
  const verificationUrl = `${req.protocol}://${req.get("host")}/api/v1/auth/verify-email/${unhashedToken}`;

  await sendEmail({
    email: user.email,
    subject: "Verify your MediVault email",
    mailgenContent: emailVerificationMailgenContent(user.name, verificationUrl),
  });
};

// ════════════════════════════════════════════════════════════════════════════════
//  PATIENT CONTROLLERS
// ════════════════════════════════════════════════════════════════════════════════

// POST /api/v1/auth/patient/register
export const registerPatient = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    throw new ApiError(400, "All fields are required");
  }

  const existingPatient = await Patient.findOne({ email });
  if (existingPatient) {
    throw new ApiError(409, "User already exists");
  }

  // 3. Create patient
  const patient = await Patient.create({ name, email, password, phone });

  // Verification email bhejo
  await sendVerificationEmail(patient, req);

  const createdPatient = await Patient.findById(patient._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        createdPatient,
        "Registration successful! Please verify your email.",
      ),
    );
});

// POST /api/v1/auth/patient/login
export const loginPatient = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  const patient = await Patient.findOne({ email });
  if (!patient) {
    throw new ApiError(404, "No account found with this email");
  }

  const isPasswordValid = await patient.isPasswordCorrect(password);
  if (!isPasswordValid) {
    throw new ApiError(401, "Incorrect password");
  }

  // Email verified check
  if (!patient.isEmailVerified) {
    // Verification email dobara bhejo
    await sendVerificationEmail(patient, req);
    throw new ApiError(
      403,
      "Email not verified. A new verification link has been sent to your email.",
    );
  }

  const { accessToken, refreshToken } = await generateTokens(patient._id, Patient);

  const loggedInPatient = await Patient.findById(patient._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  return res
    .status(200)
    .cookie("accessToken", accessToken, cookieOptions)
    .cookie("refreshToken", refreshToken, cookieOptions)
    .json(
      new ApiResponse(200, { user: loggedInPatient, accessToken }, "Login successful"),
    );
});

// POST /api/v1/auth/patient/logout
export const logoutPatient = asyncHandler(async (req, res) => {
  await Patient.findByIdAndUpdate(
    req.user._id,
    { $unset: { refreshToken: 1 } },
    { new: true },
  );

  return res
    .status(200)
    .clearCookie("accessToken", cookieOptions)
    .clearCookie("refreshToken", cookieOptions)
    .json(new ApiResponse(200, {}, "Logout successful"));
});

// ════════════════════════════════════════════════════════════════════════════════
//  DOCTOR CONTROLLERS
// ════════════════════════════════════════════════════════════════════════════════

// POST /api/v1/auth/doctor/register
export const registerDoctor = asyncHandler(async (req, res) => {
  const { name, email, password, phone, specialization, licenseNumber } = req.body;

  if (!name || !email || !password || !specialization || !licenseNumber) {
    throw new ApiError(400, "All fields are required");
  }

  const existingDoctor = await Doctor.findOne({ email });
  if (existingDoctor) {
    throw new ApiError(409, "User already exists");
  }

  const doctor = await Doctor.create({
    name,
    email,
    password,
    phone,
    specialization,
    licenseNumber,
  });

  // Verification email bhejo
  await sendVerificationEmail(doctor, req);

  const createdDoctor = await Doctor.findById(doctor._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        createdDoctor,
        "Registration successful! Please verify your email.",
      ),
    );
});

// POST /api/v1/auth/doctor/login
export const loginDoctor = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  const doctor = await Doctor.findOne({ email });
  if (!doctor) {
    throw new ApiError(404, "No account found with this email");
  }

  const isPasswordValid = await doctor.isPasswordCorrect(password);
  if (!isPasswordValid) {
    throw new ApiError(401, "Incorrect password");
  }

  // Email verified check
  if (!doctor.isEmailVerified) {
    await sendVerificationEmail(doctor, req);
    throw new ApiError(
      403,
      "Email not verified. A new verification link has been sent to your email.",
    );
  }

  const { accessToken, refreshToken } = await generateTokens(doctor._id, Doctor);

  const loggedInDoctor = await Doctor.findById(doctor._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  return res
    .status(200)
    .cookie("accessToken", accessToken, cookieOptions)
    .cookie("refreshToken", refreshToken, cookieOptions)
    .json(
      new ApiResponse(200, { user: loggedInDoctor, accessToken }, "Login successful"),
    );
});

// POST /api/v1/auth/doctor/logout
export const logoutDoctor = asyncHandler(async (req, res) => {
  await Doctor.findByIdAndUpdate(
    req.user._id,
    { $unset: { refreshToken: 1 } },
    { new: true },
  );

  return res
    .status(200)
    .clearCookie("accessToken", cookieOptions)
    .clearCookie("refreshToken", cookieOptions)
    .json(new ApiResponse(200, {}, "Logout successful"));
});

// ─── Email Verification ────────────────────────────────────────────────────────
// GET /api/v1/auth/verify-email/:token
export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;

  if (!token) {
    throw new ApiError(400, "Verification token missing");
  }

  // URL se aaye plain token ko hash karo — DB mein hashed token hai
  const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  // Pehle Patient mein dhundo, nahi toh Doctor mein
  let user =
    await Patient.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpiry: { $gt: Date.now() },
    }) ||
    await Doctor.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpiry: { $gt: Date.now() },
    });

  if (!user) {
    throw new ApiError(400, "Token invalid or expired. Please register again.");
  }

  // Mark as verified aur token remove karo
  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpiry = undefined;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Email verified successfully! You can now log in."));
});

// ─── Resend Verification Email ─────────────────────────────────────────────────
// POST /api/v1/auth/resend-verification
export const resendVerificationEmail = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new ApiError(400, "Email is required");
  }

  let user = await Patient.findOne({ email }) || await Doctor.findOne({ email });

  if (!user) {
    throw new ApiError(404, "No account found with this email");
  }

  if (user.isEmailVerified) {
    throw new ApiError(400, "Email is already verified");
  }

  await sendVerificationEmail(user, req);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Verification email sent successfully"));
});

// ─── Refresh Token ─────────────────────────────────────────────────────────────
// POST /api/v1/auth/refresh-token
export const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.refreshToken || req.body.refreshToken;

  if (!incomingToken) {
    throw new ApiError(401, "Refresh token missing");
  }

  let decoded;
  try {
    decoded = jwt.verify(incomingToken, process.env.REFRESH_TOKEN_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  // Patient ya Doctor dono mein dhundo
  let user = await Patient.findById(decoded._id);
  let Model = Patient;
  if (!user) {
    user = await Doctor.findById(decoded._id);
    Model = Doctor;   
  }

  if (!user || user.refreshToken !== incomingToken) {
    throw new ApiError(401, "Refresh token invalid or expired");
  }

  const { accessToken, refreshToken } = await generateTokens(user._id, Model);

  return res
    .status(200)
    .cookie("accessToken", accessToken, cookieOptions)
    .cookie("refreshToken", refreshToken, cookieOptions)
    .json(new ApiResponse(200, { accessToken }, "Access token refreshed"));
});
