const connectDB = require('../config/db');
const { ensureSeedAdmin } = require('../controllers/authController');

async function requireDatabase(_req, _res, next) {
    try {
        await connectDB();
        return next();
    } catch (err) {
        return next(err);
    }
}

async function requireAuthDatabase(_req, _res, next) {
    try {
        await connectDB();
        await ensureSeedAdmin();
        return next();
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    requireDatabase,
    requireAuthDatabase
};
