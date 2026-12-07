const nodemailer = require('nodemailer');

const DEFAULT_CONTACT_EMAIL = 'career360compass@gmail.com';

function buildContactEmail(contact, { from, to, submittedAt = new Date() }) {
    const escapeHtml = (value) =>
        String(value).replace(/[&<>"']/g, (character) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[character]);
    const submittedAtText = submittedAt.toLocaleString('en-IN', {
        dateStyle: 'full',
        timeStyle: 'long',
        timeZone: 'Asia/Kolkata'
    });

    return {
        from: { name: 'Career Compass Website', address: from },
        to,
        replyTo: contact.email,
        subject: `New Career Compass contact: ${contact.subject}`,
        text: [
            'New message from the Career Compass website',
            '',
            `Full name: ${contact.fullName}`,
            `Email address: ${contact.email}`,
            `Mobile number: ${contact.phone}`,
            `Subject: ${contact.subject}`,
            '',
            'Message:',
            contact.message,
            '',
            `Submitted at: ${submittedAtText}`
        ].join('\n'),
        html: `<h1>New message from the Career Compass website</h1>
<p><strong>Full name:</strong> ${escapeHtml(contact.fullName)}</p>
<p><strong>Email address:</strong> ${escapeHtml(contact.email)}</p>
<p><strong>Mobile number:</strong> ${escapeHtml(contact.phone)}</p>
<p><strong>Subject:</strong> ${escapeHtml(contact.subject)}</p>
<p><strong>Message:</strong><br>${escapeHtml(contact.message).replace(/\r?\n/g, '<br>')}</p>
<p><strong>Submitted at:</strong> ${escapeHtml(submittedAtText)} (India Standard Time)</p>`
    };
}

async function sendContactEmail(contact, options = {}) {
    const env = options.env || process.env;
    const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter((key) => !env[key]);

    if (missing.length) {
        const error = new Error(`Contact email is not configured. Missing: ${missing.join(', ')}.`);
        error.code = 'EMAIL_CONFIG_MISSING';
        throw error;
    }

    const port = Number.parseInt(env.SMTP_PORT || '465', 10);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        const error = new Error('SMTP_PORT must be a valid port number.');
        error.code = 'EMAIL_CONFIG_INVALID';
        throw error;
    }

    const secure =
        env.SMTP_SECURE === undefined || env.SMTP_SECURE === ''
            ? port === 465
            : env.SMTP_SECURE === 'true';
    const transporter = (options.createTransport || nodemailer.createTransport)({
        host: env.SMTP_HOST,
        port,
        secure,
        auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
    });
    const mail = buildContactEmail(contact, {
        from: env.SMTP_USER,
        to: env.CONTACT_EMAIL || DEFAULT_CONTACT_EMAIL,
        submittedAt: options.submittedAt || new Date()
    });

    return transporter.sendMail(mail);
}

module.exports = { buildContactEmail, sendContactEmail };
