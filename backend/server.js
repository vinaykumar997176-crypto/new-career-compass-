const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const connectDB = require('./config/db');
const { ensureSeedAdmin } = require('./controllers/authController');
const authRoutes = require('./routes/authRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');
const contactRoutes = require('./routes/contactRoutes');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const app = express();
const parsedPort = Number.parseInt(process.env.PORT || '', 10);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5050;
const frontendDir = path.resolve(__dirname, '../frontend');

// Trust the first reverse proxy (Render, Railway, Fly.io, Nginx) for accurate rate-limit IPs
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

// Security headers (CSP disabled so Tailwind Play CDN & Google Fonts load smoothly)
app.use(
    helmet({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false
    })
);

app.use(
    cors((req, callback) => {
        const origin = req.headers.origin;
        const host = req.get('host');
        const requestOrigin = host ? `${req.protocol}://${host}` : '';
        const isSameOrigin = Boolean(origin && requestOrigin && origin === requestOrigin);
        const renderExternalUrl = (process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
        const isRenderOrigin = Boolean(origin && renderExternalUrl && origin === renderExternalUrl);
        const isLocalDevOrigin =
            process.env.NODE_ENV !== 'production' &&
            typeof origin === 'string' &&
            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

        if (
            !origin ||
            isSameOrigin ||
            isRenderOrigin ||
            allowedOrigins.length === 0 ||
            allowedOrigins.includes(origin) ||
            isLocalDevOrigin
        ) {
            return callback(null, {
                origin: true,
                methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
                allowedHeaders: ['Content-Type', 'Authorization']
            });
        }

        return callback(Object.assign(new Error('Origin not allowed by CORS.'), { statusCode: 403 }));
    })
);

app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

// General API rate limit and no-cache headers
app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
});
app.use('/api', apiRateLimiter);

// Health check
app.get('/api/health', async (_req, res) => {
    if (mongoose.connection.readyState !== 1 && process.env.MONGODB_URI) {
        const dbConnect = connectDB();
        dbConnect.catch(() => {});
        let timer;
        try {
            await Promise.race([
                dbConnect,
                new Promise((_, reject) => {
                    timer = setTimeout(() => reject(new Error('Database health check timed out.')), 3000);
                })
            ]);
        } catch (_err) {
            // Report degraded health below instead of failing the health check
        } finally {
            clearTimeout(timer);
        }
    }

    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
        ok: dbReady,
        status: dbReady ? 'healthy' : 'degraded',
        database: dbReady ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString()
    });
});

// REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/contact', contactRoutes);

// Serve static frontend files when present (monorepo / local dev)
const hasFrontend = fs.existsSync(path.join(frontendDir, 'index.html'));
if (hasFrontend) {
    app.use(express.static(frontendDir));
}

app.get('/', (_req, res, next) => {
    if (hasFrontend) {
        return next();
    }
    return res.status(200).json({
        ok: true,
        service: 'Career Compass Academy API',
        health: '/api/health'
    });
});

app.get('/admin', (req, res, next) => {
    if (req.path.endsWith('/')) {
        return res.redirect(301, '/admin');
    }
    const adminPath = path.join(frontendDir, 'admin.html');
    if (!fs.existsSync(adminPath)) {
        return next();
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(adminPath);
});

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
        throw new Error('JWT_SECRET must be configured with at least 16 characters.');
    }

    await connectDB();
    await ensureSeedAdmin();

    return new Promise((resolve, reject) => {
        const server = app.listen(PORT, () => {
            server.off('error', reject);
            console.log(`Career Compass Academy server running at http://localhost:${PORT}`);
            console.log(`Admin Dashboard: http://localhost:${PORT}/admin`);
            resolve(server);
        });
        server.once('error', reject);
    });
}

if (require.main === module) {
    let activeServer;

    const shutdown = (signal) => {
        console.log(`Received ${signal}. Shutting down gracefully...`);
        const closeDb = () =>
            mongoose.connection
                .close(false)
                .then(() => process.exit(0))
                .catch(() => process.exit(1));

        if (activeServer) {
            activeServer.close(() => closeDb());
        } else {
            closeDb();
        }
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    startServer()
        .then((server) => {
            activeServer = server;
        })
        .catch((err) => {
            console.error('Failed to start server:', err.message);
            process.exit(1);
        });
}

app.app = app;
app.startServer = startServer;

module.exports = app;
