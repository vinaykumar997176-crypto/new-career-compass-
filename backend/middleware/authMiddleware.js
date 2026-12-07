const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const connectDB = require('../config/db');

async function protectAdmin(req, res, next) {
    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

        if (!token) {
            return res.status(401).json({
                ok: false,
                error: 'Authentication required. Please sign in.'
            });
        }

        const secret = process.env.JWT_SECRET;
        if (!secret) {
            throw new Error('JWT_SECRET is not configured.');
        }

        const decoded = jwt.verify(token, secret);
        await connectDB();
        const admin = await Admin.findById(decoded.id).select('-password');
        if (!admin || admin.role !== 'admin') {
            return res.status(401).json({
                ok: false,
                error: 'Session invalid or account no longer exists.'
            });
        }

        req.admin = admin;
        return next();
    } catch (err) {
        if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
            return res.status(401).json({
                ok: false,
                error: 'Session expired or invalid. Please sign in again.'
            });
        }
        return next(err);
    }
}

module.exports = { protectAdmin };
