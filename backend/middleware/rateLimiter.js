const rateLimit = require('express-rate-limit');

const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        ok: false,
        error: 'Too many login attempts. Please wait 15 minutes and try again.'
    }
});

const enquiryRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        ok: false,
        error: 'Too many enquiry submissions from this device. Please try again shortly.'
    }
});

const contactRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        ok: false,
        error: 'Too many contact submissions. Please wait a while and try again.'
    }
});

const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        ok: false,
        error: 'Rate limit exceeded. Please slow down your requests.'
    }
});

module.exports = {
    authRateLimiter,
    enquiryRateLimiter,
    contactRateLimiter,
    apiRateLimiter
};
