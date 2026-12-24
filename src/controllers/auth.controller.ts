import { Request, Response } from "express";
import bcrypt from "bcrypt";
import { pool } from "../config/db";
import { generateToken } from "../utils/jwt";
import { generateRefreshToken, hashRefreshToken } from "../utils/refresh-token.utils";
import { randomUUID } from "node:crypto";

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
        const refreshToken = generateRefreshToken();
        const hashedRefreshToken = hashRefreshToken(refreshToken);
        const familyId = randomUUID();

        const expiresAt = new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
        );
        
        await pool.query(`INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at) VALUES($1, $2, $3, $4)`, [user.id, hashedRefreshToken, familyId, expiresAt])

        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 15 * 60  * 1000,
            path: "/"
        });

        res.cookie("refreshToken", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000,
            path: "/api/auth"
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
        
        const refreshToken = req.cookies.refreshToken;

        if (refreshToken) {
            const hashedRefreshToken = hashRefreshToken(refreshToken);

            await pool.query(
                `UPDATE refresh_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE token_hash = $1
                 AND revoked_at IS NULL`,
                 [hashedRefreshToken]
            )
       }


        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        });

        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/api/auth"
        })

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

export const refreshToken = async (req: Request, res: Response) => {
    let client;

    try{
        const refreshToken = req.cookies.refreshToken;
        if (!refreshToken) {
            return res.status(401).json({
                success: false,
                message: "Refresh token missing"
            });
        }

        const hashedRefreshToken = hashRefreshToken(refreshToken);

        const result = await pool.query(`SELECT id, user_id, family_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1`, [hashedRefreshToken]);

        const tokenRecord = result.rows[0];

        if (!tokenRecord) {
            return res.status(401).json({
                success: false,
                message: "Invalid refresh token"
            });
        }

        if (tokenRecord.revoked_at !== null) {

            await pool.query(
                `UPDATE refresh_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE family_id = $1
                 AND revoked_at IS NULL`,
                 [tokenRecord.family_id]
            );

            return res.status(401).json({
                success: false,
                message: "Refresh token has been revoked"
            });            
        }

        if (new Date(tokenRecord.expires_at).getTime() <= Date.now()) {
            return res.status(401).json({
                success: false,
                message: "Refresh token has expired"
            });
        }

        const newAccessToken = generateToken(tokenRecord.user_id);

        const newRefreshToken = generateRefreshToken();

        const hashedNewRefreshToken = hashRefreshToken(newRefreshToken);

        const newExpiresAt = new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
        );

        client = await pool.connect();

        await client.query("BEGIN");

        const revokeResult = await client.query(`
            UPDATE refresh_tokens
            SET revoked_at = CURRENT_TIMESTAMP
            WHERE id = $1 AND revoked_at IS NULL`, [tokenRecord.id]);

        if (revokeResult.rowCount !== 1) {
            await client.query("ROLLBACK");

            await pool.query(
                `UPDATE refresh_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE family_id = $1
                 AND revoked_at IS NULL`,
                 [tokenRecord.family_id]
            );

            return res.status(401).json({
                success: false,
                message: "Refresh token has already been used"
            });
        }

        const insertResult = await client.query(`
            INSERT INTO refresh_tokens
            (user_id, token_hash, family_id, expires_at)
            VALUES ($1, $2, $3, $4)
            RETURNING id`, [
                tokenRecord.user_id,
                hashedNewRefreshToken,
                tokenRecord.family_id,
                newExpiresAt
            ]);

        await client.query(
            `UPDATE refresh_tokens
             SET replaced_by_token_id = $1
             WHERE id = $2`,
             [insertResult.rows[0].id, tokenRecord.id]
        );

        await client.query("COMMIT");

        res.cookie("token", newAccessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 15 * 60  * 1000,
            path: "/"
        });

        res.cookie("refreshToken", newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000,
            path: "/api/auth"
        });

        res.status(200).json({
            success: true,
            message: "Tokens refreshed successfully"
        });

    } catch(err) {

        if (client) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("Rollback failed", rollbackError);
            }
        }

        console.error("Refresh token failed", err);

        return res.status(500).json({
            success: false,
            message: "Failed to refresh token"
        });
    } finally {
        client?.release();
    }

};