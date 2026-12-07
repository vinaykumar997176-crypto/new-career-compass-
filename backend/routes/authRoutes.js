const express = require('express');
const { login, logout, getMe } = require('../controllers/authController');
const { protectAdmin } = require('../middleware/authMiddleware');
const { requireAuthDatabase } = require('../middleware/dbMiddleware');
const { authRateLimiter } = require('../middleware/rateLimiter');
const { validateLoginInput } = require('../middleware/validateMiddleware');

const router = express.Router();

router.post('/login', authRateLimiter, validateLoginInput, requireAuthDatabase, login);
router.post('/logout', protectAdmin, logout);
router.get('/me', protectAdmin, getMe);

module.exports = router;
