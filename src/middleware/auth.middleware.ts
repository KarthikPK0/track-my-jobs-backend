import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
    if(!req.cookies || !req.cookies.token) {
        return res.status(401).json({
            success: false,
            message: "Authentication is required"
        });
    }

    try{

        const decoded = verifyToken(req.cookies.token);

        req.user = {
            userId: decoded.userId
        };

        next();

    }catch(error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token"
        });
    }

};

export default authMiddleware;