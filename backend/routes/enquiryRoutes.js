const express = require('express');
const {
    createEnquiry,
    getEnquiries,
    getEnquiryById,
    updateEnquiry,
    deleteEnquiry
} = require('../controllers/enquiryController');
const { protectAdmin } = require('../middleware/authMiddleware');
const { requireDatabase } = require('../middleware/dbMiddleware');
const { enquiryRateLimiter } = require('../middleware/rateLimiter');
const { validateEnquiryInput, validateStatusUpdate } = require('../middleware/validateMiddleware');

const router = express.Router();

// Public enquiry submission
router.post('/', enquiryRateLimiter, validateEnquiryInput, requireDatabase, createEnquiry);

// Protected admin management routes
router.get('/', protectAdmin, getEnquiries);
router.get('/:id', protectAdmin, getEnquiryById);
router.patch('/:id', protectAdmin, validateStatusUpdate, updateEnquiry);
router.delete('/:id', protectAdmin, deleteEnquiry);

module.exports = router;
