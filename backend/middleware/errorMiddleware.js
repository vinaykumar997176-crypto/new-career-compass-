function notFoundHandler(req, res, next) {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({
            ok: false,
            error: `API endpoint not found: ${req.method} ${req.originalUrl}`
        });
    }
    return next();
}

function errorHandler(err, req, res, _next) {
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal server error.';
    let errors = err.errorsMap || undefined;

    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = 'Please check the highlighted fields.';
        errors = {};
        for (const [key, val] of Object.entries(err.errors || {})) {
            errors[key] = val.message;
        }
    } else if (err.name === 'CastError') {
        statusCode = 400;
        message = 'Invalid resource identifier.';
    } else if (err.code === 11000) {
        statusCode = 409;
        message = 'A duplicate record already exists.';
    } else if (err.type === 'entity.parse.failed') {
        statusCode = 400;
        message = 'Invalid JSON request payload.';
    }

    if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
        console.error('Unhandled error:', err);
    }

    res.status(statusCode).json({
        ok: false,
        error: message,
        ...(errors ? { errors } : {})
    });
}

module.exports = { notFoundHandler, errorHandler };
