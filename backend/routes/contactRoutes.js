const express = require('express');
const { createContact } = require('../controllers/contactController');
const { contactRateLimiter } = require('../middleware/rateLimiter');
const { validateContactInput } = require('../middleware/contactValidation');

const router = express.Router();

router.post('/', contactRateLimiter, validateContactInput, createContact);

module.exports = router;
