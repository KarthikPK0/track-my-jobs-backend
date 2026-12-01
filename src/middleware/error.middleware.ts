import { ErrorRequestHandler } from "express";

const errorMiddleware : ErrorRequestHandler = async(err, req, res, next) => {
    console.error(err);
    
    if(err instanceof SyntaxError && "status" in err && err.status === 400 && "type" in err && err.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request body"
        });
    }

    return next(err);

}

export default errorMiddleware;