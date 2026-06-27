// ─── Multer Middleware ────────────────────────────────────────────────────────
//
// CONCEPT: What is Multer?
// HTTP requests normally carry JSON or text in their body.
// When a user uploads a file, the browser sends it as "multipart/form-data"
// (a different encoding that can carry binary data like images and PDFs).
// Express cannot parse this format by itself — Multer is the middleware that does it.
//
// CONCEPT: memoryStorage vs diskStorage
// diskStorage → Multer saves the file to a folder on your server's hard drive.
//               Problem: files persist on server, gets full, lost on restart.
// memoryStorage → Multer holds the file in RAM as a Buffer (req.file.buffer).
//                 We then pipe this Buffer directly to Cloudinary.
//                 No file is ever saved to disk. Clean and production-ready.
// ─────────────────────────────────────────────────────────────────────────────

import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

// memoryStorage: keeps the uploaded file in RAM as req.file.buffer
// We pass this buffer to Cloudinary in our controllers.
const storage = multer.memoryStorage();

// Allowed MIME types — only these file types are accepted.
// MIME type is the file type identifier (e.g. "image/jpeg", "application/pdf").
// The browser sends this header with the file so the server knows what it is.
const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",                                                        // .doc
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",   // .docx
];

// fileFilter runs for every upload request.
// cb(null, true)  → accept the file
// cb(error, false) → reject the file with an error
const fileFilter = (req, file, cb) => {
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new ApiError(
        415, // 415 = Unsupported Media Type (the correct HTTP code for this)
        "Unsupported file type. Allowed: JPEG, PNG, WebP, PDF, DOC, DOCX",
      ),
      false,
    );
  }
};

// Export the configured multer instance.
// Usage in routes:  upload.single("file")   → for one file
//                   upload.array("files", 5) → for multiple files (max 5)
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB max per file
  },
});
