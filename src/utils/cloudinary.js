import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadToCloudinary = (fileBuffer, options = {}) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder || "medivault",

        resource_type: options.resource_type || "auto",

        ...options,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );

    uploadStream.end(Buffer.from(fileBuffer));
  });
};

export const deleteFromCloudinary = async (publicId, resourceType = "auto") => {
  return await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
  });
};
