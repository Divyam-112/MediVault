import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

// ─── Routes ────────────────────────────────────────────────────────────────────
import authRouter from "./routes/auth.routes.js";
import patientRouter from "./routes/patient.routes.js";
import doctorRouter from "./routes/doctor.routes.js";
import appointmentRouter from "./routes/appointment.routes.js";
import documentRouter from "./routes/medicalDocument.routes.js";
import reviewRouter from "./routes/review.routes.js";
import slotRouter from "./routes/slot.routes.js";
import errorHandler from "./middlewares/error.middleware.js";

const app = express();

// ─── Middlewares ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// ─── CORS ─────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// ─── Health Check ──────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({ message: "MediVault API running ✅", version: "1.0.0" });
});

// ─── API Routes ────────────────────────────────────────────────────────────────
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/patient", patientRouter);
app.use("/api/v1/doctor", doctorRouter);
app.use("/api/v1/appointment", appointmentRouter);
app.use("/api/v1/documents", documentRouter);
app.use("/api/v1/review", reviewRouter);
app.use("/api/v1/slots", slotRouter);

// ─── Global Error Handler (sabse last mein) ───────────────────────────────────
app.use(errorHandler);

export default app;

