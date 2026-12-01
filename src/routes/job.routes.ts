import { Router } from "express";
import { createJobApplication, getAllJobApplications, getSingleJobApplicationById, updateSingleJobApplicationById, deleteJobApplication } from "../controllers/job.controller";
import authMiddleware from "../middleware/auth.middleware";

const router = Router();

router.get("/job-applications", authMiddleware,getAllJobApplications);
router.post("/job-applications", authMiddleware,  createJobApplication);
router.get("/job-applications/:id", authMiddleware, getSingleJobApplicationById);
router.put("/job-applications/:id", authMiddleware, updateSingleJobApplicationById);
router.delete("/job-applications/:id", authMiddleware, deleteJobApplication);


export default router;