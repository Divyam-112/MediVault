// ─── Cloudinary Utility ───────────────────────────────────────────────────────
//
// CONCEPT: Third-party SDK configuration
// Most cloud SDKs (Cloudinary, AWS, Firebase) follow this pattern:
//   1. Import the SDK
//   2. Configure it once with your API keys (from .env)
//   3. Export helper functions that the rest of your app can call
//
// This file is the single place where Cloudinary is set up.
// No other file should import from 'cloudinary' directly.
// ─────────────────────────────────────────────────────────────────────────────

import { v2 as cloudinary } from "cloudinary";

// Configure Cloudinary with credentials from environment variables.
// NEVER hardcode API keys directly in code — always use process.env.
// These values come from your .env file.
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ─── uploadToCloudinary ───────────────────────────────────────────────────────
// Uploads a file Buffer to Cloudinary and returns the result.
//
// CONCEPT: Why a Buffer and not a file path?
// When Multer uses memoryStorage, the uploaded file is never saved to disk.
// Instead, it lives as a Buffer in req.file.buffer (RAM only).
// Cloudinary can accept a Buffer via an "upload stream" (pipe the buffer in).
//
// @param {Buffer}  fileBuffer  - The raw file data from req.file.buffer
// @param {Object}  options     - Cloudinary upload options
//   options.folder   : Cloudinary folder to organize files (e.g. "medivault/documents")
//   options.resource_type : "image" | "raw" | "video" | "auto"
//                           Use "raw" for PDFs, "image" for images, "auto" to let Cloudinary decide
// @returns {Promise<Object>} - Cloudinary upload result: { secure_url, public_id, ... }
// ─────────────────────────────────────────────────────────────────────────────
export const uploadToCloudinary = (fileBuffer, options = {}) => {
  // We return a Promise because the upload is asynchronous (takes time over network).
  // The Promise resolves when Cloudinary finishes uploading and replies.
  return new Promise((resolve, reject) => {
    // cloudinary.uploader.upload_stream() creates an upload "pipe".
    // Think of it like a water pipe — you open the pipe (upload_stream),
    // then you pour the water (file data) into it, and it flows to Cloudinary.
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        // folder organizes your files inside Cloudinary's Media Library
        folder: options.folder || "medivault",

        // resource_type tells Cloudinary what kind of file this is.
        // "auto" means Cloudinary figures it out (image, PDF, etc.)
        resource_type: options.resource_type || "auto",

        // Any additional options passed in (e.g. public_id for custom names)
        ...options,
      },
      // This callback runs when the upload finishes:
      //   error  → something went wrong (network issue, invalid file, etc.)
      //   result → success! Contains secure_url, public_id, format, etc.
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );

    // Pour the Buffer into the upload stream.
    // Buffer.from() ensures it is a proper Buffer object.
    // .end() signals that we have sent all the data.
    uploadStream.end(Buffer.from(fileBuffer));
  });
};

// ─── deleteFromCloudinary ─────────────────────────────────────────────────────
// Deletes a file from Cloudinary using its public_id.
//
// CONCEPT: public_id
// Every file you upload to Cloudinary gets a unique identifier called a public_id.
// Example: "medivault/documents/abc123xyz"
// You MUST store this public_id in your database when uploading,
// so you can delete the file from Cloudinary later (e.g. when user deletes a document).
//
// @param {string} publicId        - The Cloudinary public_id of the file to delete
// @param {string} resourceType    - "image" | "raw" | "video" (default: "auto")
// @returns {Promise<Object>}      - Cloudinary deletion result
// ─────────────────────────────────────────────────────────────────────────────
export const deleteFromCloudinary = async (publicId, resourceType = "auto") => {
  return await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
  });
};
