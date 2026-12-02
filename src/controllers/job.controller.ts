import { Request, Response } from "express";
import { pool } from "../config/db";

const allowedStatuses = ["Applied", "Interview", "Rejected", "Offer"];

const parseJobId = (id: string): number | null => {
    if (!/^[1-9]\d*$/.test(id)) {
        return null;
    }

    const jobId = Number(id);

    if (!Number.isSafeInteger(jobId) || jobId > 2147483647) {
        return null;
    }

    return jobId;
}

export const getAllJobApplications = async (req: Request, res: Response) => {
    try {

        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const rawPage = req.query.page ?? "1";
        const rawLimit = req.query.limit ?? "10";
        const rawStatus = req.query.status;
        const rawSearch = req.query.search;
        const rawSortBy = req.query.sortBy ?? "created_at";
        const rawOrder = req.query.order ?? "desc";

        const allowedSortColumns = ["created_at", "company_name"];
        const allowedSortOrders = ["asc", "desc"];

        if (typeof rawSortBy !== "string" || !allowedSortColumns.includes(rawSortBy) || typeof rawOrder !== "string" || !allowedSortOrders.includes(rawOrder)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sorting parameters"
            });
        }

        let search: string | undefined;

        if (rawSearch !== undefined) {
            if (typeof rawSearch !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid search parameter"
                });
            }

            search = rawSearch.trim();

            if (search.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Search cannot exceed 100 characters"
                });
            }
        }


        let status: string | undefined;

        if (rawStatus !== undefined) {
            if (typeof rawStatus !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status"
                });
            }

            status = allowedStatuses.find((item) => item.toLowerCase() === rawStatus.trim().toLowerCase());

            if (!status) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status"
                });
            }
        }

        if (typeof rawPage !== "string" || !/^[1-9]\d*$/.test(rawPage)) {
            return res.status(400).json({
                success: false,
                message: "Page must be a positive integer"
            });
        }

        if (typeof rawLimit !== "string" || !/^[1-9]\d*$/.test(rawLimit)) {
            return res.status(400).json({
                success: false,
                message: "Limit must be a positive integer"
            });
        }

        const page = Number(rawPage);
        const limit = Number(rawLimit);

        if (!Number.isSafeInteger(page) || page <= 0) {
            return res.status(400).json({
                success: false,
                message: "Page must be a positive integer"
            });
        }

        if (!Number.isSafeInteger(limit) || limit <= 0) {
            return res.status(400).json({
                success: false,
                message: "Limit must be a positive integer"
            });
        }

        if (limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Limit cannot exceed 100"
            });
        }

        const offset = (page - 1) * limit;

        if (!Number.isSafeInteger(offset)) {
            return res.status(400).json({
                success: false,
                message: "Requested page is too large"
            });
        }

        const countResult = await pool.query("SELECT COUNT(*) FROM job_applications WHERE user_id = $1 AND ($2::text IS NULL OR status = $2) AND ($3::text IS NULL OR company_name ILIKE '%' || $3 || '%' OR job_title ILIKE '%' || $3 || '%')", [userId, status ?? null, search || null]);

        const totalRecords = Number(countResult.rows[0].count);
        const totalPages = Math.ceil(totalRecords / limit);

        if (totalRecords > 0 && page > totalPages) {
            return res.status(400).json({
                success: false,
                message: "Requested page does not exist"
            });
        }

        const result = await pool.query(`SELECT * FROM job_applications WHERE user_id = $1 AND ($2::text IS NULL OR status = $2) AND ($3::text IS NULL OR company_name ILIKE '%' || $3 || '%' OR job_title ILIKE '%' || $3 || '%') ORDER BY ${rawSortBy} ${rawOrder.toUpperCase()}, id DESC LIMIT $4 OFFSET $5`, [userId, status ?? null, search || null, limit, offset]);


        const hasNextPage = page < totalPages;
        const hasPreviousPage = page > 1;



        return res.status(200).json({
            success: true,
            data: result.rows,
            pagination: {
                currentPage: page,
                limit,
                totalRecords,
                totalPages,
                hasNextPage,
                hasPreviousPage
            }
        });

    } catch (err) {
        console.error("Error fetching jobs", err);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch job applications",
        })
    }

};

export const createJobApplication = async (req: Request, res: Response) => {
    try {

        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required"
            });
        }

        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Request body must be a valid JSON object"
            })
        }

        const { company_name, job_title, job_location, status, applied_date, job_url, notes } = req.body;

        if (typeof company_name !== "string") {
            return res.status(400).json({
                success: false,
                message: "Company name must be a string"
            });
        }

        if (!company_name?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Company name is required"
            })
        }

        if (typeof job_title !== "string") {
            return res.status(400).json({
                success: false,
                message: "Job title must be a string"
            })
        }

        if (!job_title?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Job title is required"
            })
        }

        if (typeof status !== "string") {
            return res.status(400).json({
                success: false,
                message: "Status must be a string"
            })
        }

        if (!status?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Status is required"
            })
        }

        if (typeof applied_date !== "string") {
            return res.status(400).json({
                success: false,
                message: "Applied date must be a string"
            })
        }

        if (!applied_date?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Applied date is required"
            })
        }

        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        if (!datePattern.test(applied_date)) {
            return res.status(400).json({
                success: false,
                message: "Date must follow YYYY-MM-DD format"
            });
        }

        const [year, month, day] = applied_date.split("-").map(Number);

        const date = new Date(Date.UTC(year, month - 1, day));

        if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid applied date"
            });
        }

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "The status must be either Applied/ Interview/ Rejected/ Offer"
            })
        }

        if (job_location !== undefined && job_location !== null && typeof job_location !== "string") {
            return res.status(400).json({
                success: false,
                message: "Job location must be a string"
            })
        }

        if (job_url !== undefined && job_url !== null && typeof job_url !== "string") {
            return res.status(400).json({
                success: false,
                message: "Job url must be a string"
            })
        }

        if (notes !== undefined && notes !== null && typeof notes !== "string") {
            return res.status(400).json({
                success: false,
                message: "Notes must be a string"
            })
        }

        if (company_name.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Company name cannot exceed 150 characters"
            });
        }

        if (job_title.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Job title cannot exceed 150 characters"
            });
        }

        if (typeof job_location === "string" && job_location.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Job location cannot exceed 150 characters"
            });
        }

        if (status.trim().length > 30) {
            return res.status(400).json({
                success: false,
                message: "Status cannot exceed 30 characters"
            });
        }

        const normalizedCompanyName = company_name.trim();
        const normalizedJobTitle = job_title.trim();

        const normalizedJobLocation = job_location?.trim() || null;
        const normalizedJobUrl = job_url?.trim() || null;
        const normalizedNotes = notes?.trim() || null;

        const result = await pool.query("INSERT INTO job_applications (company_name, job_title, job_location, status, applied_date, job_url, notes, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *", [normalizedCompanyName, normalizedJobTitle, normalizedJobLocation, status, applied_date, normalizedJobUrl, normalizedNotes, userId]);

        return res.status(201).json({
            success: true,
            message: "Job application created successfully",
            data: result.rows[0]
        })

    } catch (err) {
        console.error("Failed to create the job", err);
        return res.status(500).json({
            success: false,
            message: "Failed to create the job",
        })
    }

};

export const getSingleJobApplicationById = async (req: Request<{ id: string }>, res: Response) => {
    try {

        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required"
            });
        }

        const jobId = parseJobId(req.params.id);

        if (jobId === null) {
            return res.status(400).json({
                success: false,
                message: "Invalid job application ID"
            });
        }
        const result = await pool.query("SELECT * FROM job_applications WHERE id = $1 AND user_id = $2", [jobId, userId]);

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Job application not found"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Job application fetched successfully",
            data: result.rows[0]
        })


    } catch (err) {
        console.error("Failed to fetch the job application", err);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch the job application"
        })

    }
};

export const updateSingleJobApplicationById = async (req: Request<{ id: string }>, res: Response) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required"
            })
        }

        const jobId = parseJobId(req.params.id);

        if (jobId === null) {
            return res.status(400).json({
                success: false,
                message: "Invalid job application ID"
            })
        }

        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Request body must be a valid JSON object"
            })
        }

        const { company_name, job_title, job_location, status, applied_date, job_url, notes } = req.body;

        if (typeof company_name !== "string") {
            return res.status(400).json({
                success: false,
                message: "Company name must be a string"
            })
        }

        if (!company_name?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Company name is required"
            })
        }

        if (typeof job_title !== "string") {
            return res.status(400).json({
                success: false,
                message: "Job title must be a string"
            })
        }

        if (!job_title?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Job title is required"
            })
        }

        if (typeof status !== "string") {
            return res.status(400).json({
                success: false,
                message: "Status must be a string"
            })
        }

        if (!status?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Status is required"
            })
        }

        if (typeof applied_date !== "string") {
            return res.status(400).json({
                success: false,
                message: "Applied date must be a string"
            })
        }

        if (!applied_date?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Applied date is required"
            })
        }

        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        if (!datePattern.test(applied_date)) {
            return res.status(400).json({
                success: false,
                message: "Date must follow YYYY-MM-DD format"
            });
        }

        const [year, month, day] = applied_date.split("-").map(Number);

        const date = new Date(Date.UTC(year, month - 1, day));

        if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid applied date"
            })
        }

        const allowedStatuses = ["Applied", "Interview", "Rejected", "Offer"];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "The status must be either Applied/ Interview/ Rejected/ Offer"
            })
        }

        if (job_location !== undefined && job_location !== null && typeof job_location !== "string") {
            return res.status(400).json({
                success: false,
                message: "Job location must be a string"
            })
        }

        if (job_url !== undefined && job_url !== null && typeof job_url !== "string") {
            return res.status(400).json({
                success: false,
                message: "Job url must be a string"
            })
        }

        if (notes !== undefined && notes !== null && typeof notes !== "string") {
            return res.status(400).json({
                success: false,
                message: "Notes must be a string"
            })
        }
        if (company_name.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Company name cannot exceed 150 characters"
            });
        }
        if (job_title.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Job title cannot exceed 150 characters"
            });
        }

        if (typeof job_location === "string" && job_location.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Job location cannot exceed 150 characters"
            });
        }

        if (status.trim().length > 30) {
            return res.status(400).json({
                success: false,
                message: "Status cannot exceed 30 characters"
            });
        }

        const normalizedCompanyName = company_name.trim();
        const normalizedJobTitle = job_title.trim();
        const normalizedJobLocation = job_location?.trim() || null;
        const normalizedJobUrl = job_url?.trim() || null;
        const normalizedNotes = notes?.trim() || null;

        const result = await pool.query("UPDATE job_applications SET company_name = $1, job_title = $2, job_location = $3, status = $4, applied_date = $5, job_url = $6, notes = $7, updated_at = NOW() WHERE id = $8 AND user_Id = $9 RETURNING *", [normalizedCompanyName, normalizedJobTitle, normalizedJobLocation, status, applied_date, normalizedJobUrl, normalizedNotes, jobId, userId]);

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Job application not found"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Job application updated successfully",
            data: result.rows[0]
        })

    } catch (err) {
        console.error("Failed to update the job application", err);
        return res.status(500).json({
            success: false,
            message: "Failed to update the job application"
        })

    }
};

export const deleteJobApplication = async (req: Request<{ id: string }>, res: Response) => {
    try {

        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required"
            });
        }

        const jobId = parseJobId(req.params.id);

        if (jobId === null) {
            return res.status(400).json({
                success: false,
                message: "Invalid job application ID"
            })
        }

        const result = await pool.query("DELETE FROM job_applications WHERE id = $1 AND user_id = $2", [jobId, userId]);

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Job application not found"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Job application deleted successfully"
        })

    } catch (err) {
        console.error("Failed to delete the job application", err);

        return res.status(500).json({
            success: false,
            message: "Failed to delete the job application"
        })

    }

};