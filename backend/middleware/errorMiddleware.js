function notFoundHandler(req, res, next) {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({
            ok: false,
            error: `API endpoint not found: ${req.method} ${req.originalUrl}`
        });
    }
    if (req.method === 'GET' && req.accepts('html')) {
        return res.status(404).send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Page Not Found | Career Compass Academy</title>
    <style>
        body { font-family: Inter, -apple-system, sans-serif; background: #f8fafc; color: #0b192c; margin: 0; display: grid; place-items: center; min-height: 100vh; padding: 1.5rem; }
        .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 1rem; padding: 2rem; max-width: 28rem; text-align: center; box-shadow: 0 10px 25px rgba(11,25,44,.06); }
        h1 { margin: 0 0 .5rem; font-size: 1.5rem; }
        p { color: #475569; margin: 0 0 1.5rem; line-height: 1.5; }
        a { display: inline-block; background: #f59e0b; color: #070f1e; font-weight: 700; text-decoration: none; padding: .75rem 1.25rem; border-radius: .75rem; }
    </style>
</head>
<body>
    <div class="card">
        <h1>Page Not Found</h1>
        <p>The page you requested does not exist on Career Compass Academy.</p>
        <a href="/">Return to Home</a>
    </div>
</body>
</html>`);
    }
    return res.status(404).json({
        ok: false,
        error: `Route not found: ${req.method} ${req.originalUrl}`
    });
}

function errorHandler(err, req, res, _next) {
    let statusCode = err.statusCode || err.status || 500;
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
    } else if (err.type === 'entity.too.large') {
        statusCode = 413;
        message = 'Request payload is too large.';
    }

    if (statusCode >= 500) {
        console.error('Unhandled error:', err);
        if (process.env.NODE_ENV === 'production') {
            message = 'Internal server error. Please try again later.';
        }
    }

    res.status(statusCode).json({
        ok: false,
        error: message,
        ...(errors ? { errors } : {})
    });
}

module.exports = { notFoundHandler, errorHandler };
