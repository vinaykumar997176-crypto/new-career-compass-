const { STAGES, INTENTS, STATUSES } = require('../models/Enquiry');

function validateEnquiryInput(req, res, next) {
    const body = req.body || {};
    const errors = {};

    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const currentStage = typeof body.currentStage === 'string' ? body.currentStage.trim() : '';
    const enquiryType = typeof body.enquiryType === 'string' ? body.enquiryType.trim() : 'guidance';
    const goals = typeof body.goals === 'string' ? body.goals.trim() : '';

    if (fullName.length < 2 || fullName.length > 100 || /[\u0000-\u001f\u007f]/.test(fullName)) {
        errors['full-name'] = 'Please enter your full name (2–100 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
        errors.email = 'Please enter a valid email address.';
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15 || phone.length > 25) {
        errors.phone = 'Please enter a valid phone or WhatsApp number (8–15 digits).';
    }
    if (!STAGES.includes(currentStage)) {
        errors['current-stage'] = 'Please select your current stage.';
    }
    if (!INTENTS.includes(enquiryType)) {
        errors['enquiry-type'] = 'Please select a valid enquiry option.';
    }
    if (goals.length > 1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(goals)) {
        errors.goals = 'Please keep your message under 1000 characters.';
    }

    if (Object.keys(errors).length > 0) {
        return res.status(400).json({
            ok: false,
            error: 'Please check the highlighted fields.',
            errors
        });
    }

    req.validatedEnquiry = {
        fullName,
        email,
        phone,
        currentStage,
        enquiryType,
        goals
    };
    return next();
}

function validateStatusUpdate(req, res, next) {
    const body = req.body || {};
    const updates = {};

    if (body.status !== undefined) {
        const status = typeof body.status === 'string' ? body.status.trim() : '';
        if (!STATUSES.includes(status)) {
            return res.status(400).json({
                ok: false,
                error: 'Status must be one of: pending, contacted, enrolled.'
            });
        }
        updates.status = status;
    }

    if (body.adminNotes !== undefined) {
        if (
            typeof body.adminNotes !== 'string' ||
            body.adminNotes.trim().length > 1000 ||
            /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body.adminNotes)
        ) {
            return res.status(400).json({
                ok: false,
                error: 'Admin notes must be valid text up to 1000 characters.'
            });
        }
        updates.adminNotes = body.adminNotes.trim();
    }

    if (Object.keys(updates).length === 0) {
        return res.status(400).json({
            ok: false,
            error: 'Provide status or adminNotes to update.'
        });
    }

    req.validatedUpdate = updates;
    return next();
}

function validateLoginInput(req, res, next) {
    const body = req.body || {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1 || password.length > 128) {
        return res.status(400).json({
            ok: false,
            error: 'Valid email and password are required.'
        });
    }

    req.validatedLogin = { email, password };
    return next();
}

module.exports = {
    validateEnquiryInput,
    validateStatusUpdate,
    validateLoginInput
};
