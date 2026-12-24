import { Router } from "express";
import { getCurrentUser, loginUser, logoutUser, refreshToken, registerUser } from "../controllers/auth.controller";
import authMiddleware from "../middleware/auth.middleware";

const router = Router();

router.post("/auth/register", registerUser);
router.post("/auth/login", loginUser);
router.post("/auth/logout", logoutUser);
router.get("/auth/me", authMiddleware, getCurrentUser);
router.post("/auth/refresh", refreshToken);

export default router;