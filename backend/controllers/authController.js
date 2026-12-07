const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

function signToken(adminId) {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET is not configured.');
    }
    return jwt.sign({ id: adminId }, secret, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });
}

let seedPromise = null;

async function ensureSeedAdmin() {
    if (seedPromise) {
        return seedPromise;
    }

    seedPromise = (async () => {
        const count = await Admin.countDocuments();
        if (count > 0) return;

        const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
        const password = (process.env.ADMIN_PASSWORD || '').trim();
        const name = (process.env.ADMIN_NAME || 'Academy Admin').trim();

        if (!email || !password) {
            console.warn('No admin user exists and ADMIN_EMAIL / ADMIN_PASSWORD are not set.');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
            console.warn('Skipping initial admin seed: ADMIN_EMAIL must be valid and ADMIN_PASSWORD at least 8 characters.');
            return;
        }

        try {
            await Admin.create({ name, email, password });
            console.log(`Seeded initial admin account: ${email}`);
        } catch (err) {
            if (err && err.code === 11000) {
                return;
            }
            throw err;
        }
    })().catch((err) => {
        seedPromise = null;
        throw err;
    });

    return seedPromise;
}

async function login(req, res, next) {
    try {
        const { email, password } = req.validatedLogin;
        const admin = await Admin.findOne({ email }).select('+password');

        if (!admin || !(await admin.comparePassword(password))) {
            return res.status(401).json({
                ok: false,
                error: 'Invalid email or password.'
            });
        }

        admin.lastLoginAt = new Date();
        await admin.save({ validateBeforeSave: false });

        const token = signToken(admin._id);

        return res.status(200).json({
            ok: true,
            token,
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role,
                lastLoginAt: admin.lastLoginAt
            }
        });
    } catch (err) {
        return next(err);
    }
}

async function logout(_req, res) {
    return res.status(200).json({
        ok: true,
        message: 'Signed out successfully.'
    });
}

async function getMe(req, res) {
    return res.status(200).json({
        ok: true,
        admin: {
            id: req.admin._id,
            name: req.admin.name,
            email: req.admin.email,
            role: req.admin.role,
            lastLoginAt: req.admin.lastLoginAt
        }
    });
}

module.exports = {
    ensureSeedAdmin,
    login,
    logout,
    getMe
};
