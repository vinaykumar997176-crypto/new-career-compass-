function validateContactInput(req, res, next) {
    const body = req.body || {};

    if (typeof body.website === 'string' && body.website.trim()) {
        return res.status(400).json({
            ok: false,
            error: 'Unable to submit this message. Please try again.'
        });
    }

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const errors = {};

    if (fullName.length < 2 || fullName.length > 100 || /[\u0000-\u001f\u007f]/.test(fullName)) {
        errors.fullName = 'Please enter your full name (2–100 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        errors.email = 'Please enter a valid email address.';
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 8 || phoneDigits.length > 15 || phone.length > 25) {
        errors.phone = 'Please enter a valid mobile number (8–15 digits).';
    }
    if (subject.length < 3 || subject.length > 150 || /[\u0000-\u001f\u007f]/.test(subject)) {
        errors.subject = 'Please enter a subject (3–150 characters).';
    }
    if (
        message.length < 10 ||
        message.length > 5000 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message)
    ) {
        errors.message = 'Please enter a message (10–5,000 characters).';
    }

    if (Object.keys(errors).length) {
        return res.status(400).json({
            ok: false,
            error: 'Please check the highlighted fields.',
            errors
        });
    }

    req.validatedContact = { fullName, email, phone, subject, message };
    return next();
}

module.exports = { validateContactInput };
