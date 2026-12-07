const { sendContactEmail } = require('../services/emailService');

const SUCCESS_MESSAGE =
    'Thank you for contacting Career Compass! Your message has been successfully submitted. Our team will contact you soon.';

async function createContact(req, res) {
    try {
        await sendContactEmail(req.validatedContact);
        return res.status(200).json({ ok: true, message: SUCCESS_MESSAGE });
    } catch (error) {
        const configurationError =
            error.code === 'EMAIL_CONFIG_MISSING' || error.code === 'EMAIL_CONFIG_INVALID';
        console.error(
            'Contact email delivery failed:',
            error.code || 'SMTP_ERROR',
            error.message
        );
        return res.status(configurationError ? 503 : 502).json({
            ok: false,
            error: configurationError
                ? 'The contact form is temporarily unavailable. Please email career360compass@gmail.com or call +91 9259193317.'
                : 'We could not deliver your message. Please try again or contact us by email or phone.'
        });
    }
}

module.exports = { createContact, SUCCESS_MESSAGE };
