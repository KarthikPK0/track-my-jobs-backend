import { Router } from "express";
import { loginUser, logoutUser, registerUser } from "../controllers/auth.controller";

const router = Router();

router.post("/auth/register", registerUser);
router.post("/auth/login", loginUser);
router.post("/auth/logout", logoutUser);

export default router;