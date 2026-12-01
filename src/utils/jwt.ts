import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
}

export interface JwtPayload {
    userId: number;
}

export const generateToken = (userId: number): string => {
    return jwt.sign({ userId }, JWT_SECRET, { algorithm: "HS256", expiresIn: "15m" });
};

export const verifyToken = (token: string): JwtPayload => {
    const decoded = jwt.verify( token , JWT_SECRET, { algorithms: [ "HS256" ] });

    if (typeof decoded !== "object" || decoded === null || typeof decoded.userId !== "number" || !Number.isSafeInteger(decoded.userId) || decoded.userId <= 0) {
        throw new Error("Invalid JWT payload");
    }

    return {
        userId: decoded.userId
    };

};
