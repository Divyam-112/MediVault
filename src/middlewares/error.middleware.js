import { ApiError } from "../utils/ApiError.js";

const errorHandler = (err, req, res, next) => {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      statusCode: err.statusCode,
      message: err.message,
      success: false,
      errors: err.errors,
    });
  }

  if (err.name === "ValidationError") {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      statusCode: 400,
      message: "Validation failed",
      success: false,
      errors,
    });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({
      statusCode: 409,
      message: `${field} already exists`,
      success: false,
      errors: [],
    });
  }

  if (err.name === "JsonWebTokenError") {
    return res.status(401).json({
      statusCode: 401,
      message: "Invalid token",
      success: false,
      errors: [],
    });
  }

  if (err.name === "TokenExpiredError") {
    return res.status(401).json({
      statusCode: 401,
      message: "Token expired",
      success: false,
      errors: [],
    });
  }

  console.error("Unhandled Error:", err);
  return res.status(500).json({
    statusCode: 500,
    message: err.message || "Internal Server Error",
    success: false,
    errors: [],
  });
};

export default errorHandler;
