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
const PORT = Number.parseInt(process.env.PORT || '5050', 10);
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
    cors({
        origin(origin, callback) {
            const isLocalDevOrigin =
                process.env.NODE_ENV !== 'production' &&
                typeof origin === 'string' &&
                /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

            if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin) || isLocalDevOrigin) {
                return callback(null, true);
            }
            return callback(Object.assign(new Error('Origin not allowed by CORS.'), { statusCode: 403 }));
        },
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization']
    })
);

app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

// General API rate limit
app.use('/api', apiRateLimiter);

// Health check
app.get('/api/health', (_req, res) => {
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

// Serve static frontend files
app.use(express.static(frontendDir));

app.get('/admin', (req, res) => {
    if (req.path.endsWith('/')) {
        return res.redirect(301, '/admin');
    }
    return res.sendFile(path.join(frontendDir, 'admin.html'));
});

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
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

module.exports = { app, startServer };
