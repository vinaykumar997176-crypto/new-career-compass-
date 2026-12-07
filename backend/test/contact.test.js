const assert = require('node:assert/strict');
const test = require('node:test');
const { validateContactInput } = require('../middleware/contactValidation');
const { buildContactEmail, sendContactEmail } = require('../services/emailService');
const { app } = require('../server');

function runValidation(body) {
    const req = { body };
    const result = { statusCode: null, body: null, calledNext: false };
    const res = {
        status(statusCode) {
            result.statusCode = statusCode;
            return this;
        },
        json(responseBody) {
            result.body = responseBody;
            return this;
        }
    };

    validateContactInput(req, res, () => {
        result.calledNext = true;
    });

    return { req, result };
}

const validContact = {
    fullName: '  Asha Sharma ',
    email: ' ASHA@example.com ',
    phone: '+91 98765 43210',
    subject: 'Course details',
    message: 'Please share more information about the upcoming course.'
};

test('contact validation trims fields and normalizes email', () => {
    const { req, result } = runValidation(validContact);

    assert.equal(result.calledNext, true);
    assert.deepEqual(req.validatedContact, {
        fullName: 'Asha Sharma',
        email: 'asha@example.com',
        phone: '+91 98765 43210',
        subject: 'Course details',
        message: 'Please share more information about the upcoming course.'
    });
});

test('contact validation rejects invalid fields and populated honeypots', () => {
    const invalid = runValidation({
        ...validContact,
        email: 'not-an-email',
        phone: '123',
        message: 'short'
    });
    assert.equal(invalid.result.statusCode, 400);
    assert.deepEqual(Object.keys(invalid.result.body.errors).sort(), ['email', 'message', 'phone']);

    const bot = runValidation({ ...validContact, website: 'spam.example' });
    assert.equal(bot.result.statusCode, 400);
    assert.equal(bot.result.calledNext, false);
});

test('contact email includes submitted fields and escapes HTML content', () => {
    const message = 'Please include <script>alert(1)</script> in the response.';
    const mail = buildContactEmail(
        {
            ...validContact,
            fullName: '<Asha>',
            email: 'asha@example.com',
            message
        },
        {
            from: 'sender@example.com',
            to: 'owner@example.com',
            submittedAt: new Date('2026-12-06T09:30:00.000Z')
        }
    );

    assert.equal(mail.to, 'owner@example.com');
    assert.equal(mail.replyTo, validContact.email.trim().toLowerCase());
    assert.match(mail.text, /Asha@example\.com/i);
    assert.match(mail.text, /\+91 98765 43210/);
    assert.match(mail.text, /Course details/);
    assert.ok(mail.text.includes(message));
    assert.match(mail.text, /2026/);
    assert.match(mail.html, /&lt;Asha&gt;/);
    assert.ok(mail.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.doesNotMatch(mail.html, /<script>/);
});

test('email delivery requires server-side SMTP credentials', async () => {
    await assert.rejects(
        sendContactEmail(validContact, { env: {} }),
        { code: 'EMAIL_CONFIG_MISSING' }
    );
});

test('email delivery passes the configured recipient and message to SMTP', async () => {
    let capturedOptions;
    let capturedMail;
    const result = { messageId: 'test-message-id' };

    const sent = await sendContactEmail(validContact, {
        env: {
            SMTP_HOST: 'smtp.example.com',
            SMTP_PORT: '465',
            SMTP_USER: 'sender@example.com',
            SMTP_PASS: 'not-a-real-password',
            CONTACT_EMAIL: 'owner@example.com'
        },
        submittedAt: new Date('2026-12-06T09:30:00.000Z'),
        createTransport(options) {
            capturedOptions = options;
            return {
                async sendMail(mail) {
                    capturedMail = mail;
                    return result;
                }
            };
        }
    });

    assert.equal(sent, result);
    assert.equal(capturedOptions.host, 'smtp.example.com');
    assert.equal(capturedOptions.secure, true);
    assert.equal(capturedMail.to, 'owner@example.com');
    assert.match(capturedMail.text, /Course details/);
});

test('contact API reports an email configuration error without claiming delivery', async () => {
    const envKeys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'CONTACT_EMAIL'];
    const priorValues = envKeys.map((key) => process.env[key]);
    envKeys.forEach((key) => delete process.env[key]);
    const server = app.listen(0, '127.0.0.1');

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const response = await fetch(`http://127.0.0.1:${server.address().port}/api/contact`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(validContact)
        });
        const data = await response.json();

        assert.equal(response.status, 503);
        assert.equal(data.ok, false);
        assert.match(data.error, /temporarily unavailable/i);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
        envKeys.forEach((key, index) => {
            if (priorValues[index] === undefined) delete process.env[key];
            else process.env[key] = priorValues[index];
        });
    }
});
