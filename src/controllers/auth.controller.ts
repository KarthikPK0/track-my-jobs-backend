import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { pool } from "../config/db";
import { generateToken } from "../utils/jwt";

export const registerUser = async (req: Request, res: Response) => {

    try {
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Request body must be a valid JSON object"
            })
        }

        const { full_name, email, password } = req.body;

        if (typeof full_name !== "string") {
            return res.status(400).json({
                success: false,
                message: "Fullname must be a string"
            })
        }

        if (!full_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Fullname is required"
            })
        }

        if (typeof email !== "string") {
            return res.status(400).json({
                success: false,
                message: "Email must be a string"
            })
        }

        if (!email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            })
        }

        if (typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Password must be a string"
            })
        }

        if (!password.trim()) {
            return res.status(400).json({
                success: false,
                message: "Password is required"
            })
        }

        const normalizedFullName = full_name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (normalizedFullName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Fullname cannot exceed 100 characters"
            })

        }

        if (normalizedEmail.length > 255) {
            return res.status(400).json({
                success: false,
                message: "Email cannot exceed 255 characters"
            })

        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters"
            });
        }

        if (Buffer.byteLength(password, "utf-8") > 72) {
            return res.status(400).json({
                success: false,
                message: "Password cannot exceed 72 bytes"
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.query("INSERT INTO users(full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING full_name, email, created_at", [normalizedFullName, normalizedEmail, passwordHash]);

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: result.rows[0]
        })

    } catch (err) {

        console.error(`Failed to register the user`, err);


        if (typeof err === "object" && err !== null && "code" in err && err.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists"
            })
        }

        return res.status(500).json({
            success: false,
            message: "Failed to register the user"
        })

    }
}

export const loginUser = async (req: Request, res: Response) => {
    try {
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Request body must be a valid JSON object"
            });
        }

        const { email, password } = req.body;

        if (typeof email !== "string") {
            return res.status(400).json({
                success: false,
                message: "Email must be a string"
            });
        }

        if (!email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        if (typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Password must be a string"
            })
        }

        if (password.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Password is required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        const result = await pool.query("SELECT id, email, password_hash FROM users WHERE email = $1", [normalizedEmail]);

        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const isValid = await bcrypt.compare(password, user.password_hash);

        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = generateToken(user.id);

        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 15 * 60 * 1000,
            path: "/"
        });

        return res.status(200).json({
            success: true,
            message: "Logged in successfully"
        })

    } catch (err) {

        console.error("Login failed", err);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        })

    }

}

export const logoutUser = async (req: Request, res: Response) => {
    try {
        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        });

        return res.status(200).json({
            success: true,
            message: "Logged out successfully"
        })

    } catch (err) {
        console.error("Logout failed", err);
        return res.status(500).json({
            success: false,
            message: "Log out failed"
        })


    }
}

export const getCurrentUser = async (req: Request, res: Response) => {
    const userId = req.user?.userId;

    try {

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });

        }

        const result = await pool.query("SELECT id, full_name, email FROM users WHERE id = $1", [userId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: result.rows[0]
        })
    }

    catch (err) {
    console.error("Failed to fetch current user", err);

    return res.status(500).json({
        success: false,
        message: "Failed to fetch current user"
    });

}

};