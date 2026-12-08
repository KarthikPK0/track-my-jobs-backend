import express from "express";
import cors from "cors";
import jobRoutes from "./routes/job.routes.js";
import errorMiddleware from "./middleware/error.middleware.js";
import authRoutes from  "./routes/auth.routes.js";
import cookieParser from "cookie-parser";


const app = express();
app.use(express.json());
app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost/3000",
    credentials: true,
}));
app.use(cookieParser());

app.use('/api', jobRoutes);
app.use('/api', authRoutes);

app.get("/api/health", (req, res) => {
    res.status(200).json({
         success: true,
         message: "TrackMyJobs Backend is running"
    })
});

app.use(errorMiddleware);



export default app;
