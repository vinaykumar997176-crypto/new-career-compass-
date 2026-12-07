const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const {
    validateEnquiryInput,
    validateStatusUpdate,
    validateLoginInput
} = require('../middleware/validateMiddleware');
const { notFoundHandler, errorHandler } = require('../middleware/errorMiddleware');
const serverModule = require('../server');
const { app } = serverModule;

test('server module exports an Express application handler directly for serverless runtimes', () => {
    assert.equal(typeof serverModule, 'function');
    assert.equal(serverModule, app);
    assert.equal(typeof serverModule.startServer, 'function');
});

function runMiddleware(middleware, reqOverrides = {}) {
    const req = { body: {}, ...reqOverrides };
    const result = { statusCode: null, body: null, calledNext: false, nextArg: undefined };
    const res = {
        status(code) {
            result.statusCode = code;
            return this;
        },
        json(payload) {
            result.body = payload;
            return this;
        }
    };

    middleware(req, res, (arg) => {
        result.calledNext = true;
        result.nextArg = arg;
    });

    return { req, result };
}

test('enquiry validation trims fields, normalizes email, and accepts valid input', () => {
    const { req, result } = runMiddleware(validateEnquiryInput, {
        body: {
            fullName: '  Rohan Verma ',
            email: ' ROHAN@Example.COM ',
            phone: '+91 98765 43210',
            currentStage: 'fresh-grad',
            enquiryType: 'guidance',
            goals: '  Improve HR interview answers  '
        }
    });

    assert.equal(result.calledNext, true);
    assert.deepEqual(req.validatedEnquiry, {
        fullName: 'Rohan Verma',
        email: 'rohan@example.com',
        phone: '+91 98765 43210',
        currentStage: 'fresh-grad',
        enquiryType: 'guidance',
        goals: 'Improve HR interview answers'
    });
});

test('enquiry validation returns field-keyed errors for invalid payloads', () => {
    const { result } = runMiddleware(validateEnquiryInput, {
        body: {
            fullName: 'A',
            email: 'bad-email',
            phone: '123',
            currentStage: 'invalid-stage',
            enquiryType: 'unknown',
            goals: 'ok'
        }
    });

    assert.equal(result.calledNext, false);
    assert.equal(result.statusCode, 400);
    assert.equal(result.body.ok, false);
    assert.deepEqual(Object.keys(result.body.errors).sort(), [
        'current-stage',
        'email',
        'enquiry-type',
        'full-name',
        'phone'
    ]);
});

test('status update validation checks status, adminNotes, and non-empty updates', () => {
    const empty = runMiddleware(validateStatusUpdate, { body: {} });
    assert.equal(empty.result.statusCode, 400);

    const badStatus = runMiddleware(validateStatusUpdate, { body: { status: 'archived' } });
    assert.equal(badStatus.result.statusCode, 400);

    const badNotes = runMiddleware(validateStatusUpdate, {
        body: { adminNotes: 'bad\u0000notes' }
    });
    assert.equal(badNotes.result.statusCode, 400);

    const valid = runMiddleware(validateStatusUpdate, {
        body: { status: 'contacted', adminNotes: '  Scheduled call for tomorrow.  ' }
    });
    assert.equal(valid.result.calledNext, true);
    assert.deepEqual(valid.req.validatedUpdate, {
        status: 'contacted',
        adminNotes: 'Scheduled call for tomorrow.'
    });
});

test('login validation normalizes email and rejects missing or oversized credentials', () => {
    const missing = runMiddleware(validateLoginInput, { body: { email: 'admin@example.com', password: '' } });
    assert.equal(missing.result.statusCode, 400);

    const oversized = runMiddleware(validateLoginInput, {
        body: { email: 'admin@example.com', password: 'x'.repeat(129) }
    });
    assert.equal(oversized.result.statusCode, 400);

    const valid = runMiddleware(validateLoginInput, {
        body: { email: ' ADMIN@example.com ', password: 'secret-password' }
    });
    assert.equal(valid.result.calledNext, true);
    assert.deepEqual(valid.req.validatedLogin, {
        email: 'admin@example.com',
        password: 'secret-password'
    });
});

test('error and notFound middleware format API errors consistently', () => {
    const api404 = runMiddleware(notFoundHandler, {
        path: '/api/missing',
        method: 'GET',
        originalUrl: '/api/missing'
    });
    assert.equal(api404.result.statusCode, 404);
    assert.equal(api404.result.body.ok, false);

    const post404 = runMiddleware(notFoundHandler, {
        path: '/missing-page',
        method: 'POST',
        originalUrl: '/missing-page',
        accepts: () => false
    });
    assert.equal(post404.result.statusCode, 404);
    assert.equal(post404.result.body.ok, false);

    const castRes = { statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
    errorHandler({ name: 'CastError' }, {}, castRes, () => {});
    assert.equal(castRes.statusCode, 400);
    assert.equal(castRes.body.error, 'Invalid resource identifier.');

    const largeRes = { statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
    errorHandler({ type: 'entity.too.large' }, {}, largeRes, () => {});
    assert.equal(largeRes.statusCode, 413);

    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
        const prod500Res = { statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
        errorHandler(new Error('sensitive internal secret failure'), {}, prod500Res, () => {});
        assert.equal(prod500Res.statusCode, 500);
        assert.doesNotMatch(prod500Res.body.error, /sensitive internal secret failure/);
    } finally {
        if (prevEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = prevEnv;
    }
});

test('API endpoints reject unauthorized admin calls and invalid enquiries cleanly', async () => {
    const server = app.listen(0, '127.0.0.1');

    try {
        await new Promise((resolve) => server.once('listening', resolve));
        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        const healthRes = await fetch(`${baseUrl}/api/health`);
        const healthBody = await healthRes.json();
        assert.equal(typeof healthBody.ok, 'boolean');
        assert.ok(['healthy', 'degraded'].includes(healthBody.status));

        const adminPageRes = await fetch(`${baseUrl}/admin`);
        assert.equal(adminPageRes.status, 200);
        assert.match(await adminPageRes.text(), /Administrator Sign In/);

        const unauthRes = await fetch(`${baseUrl}/api/enquiries`);
        assert.equal(unauthRes.status, 401);

        const unauthMeRes = await fetch(`${baseUrl}/api/auth/me`);
        assert.equal(unauthMeRes.status, 401);

        const badEnquiryRes = await fetch(`${baseUrl}/api/enquiries`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fullName: 'X', email: 'bad', phone: '12' })
        });
        const badEnquiryBody = await badEnquiryRes.json();
        assert.equal(badEnquiryRes.status, 400);
        assert.equal(badEnquiryBody.ok, false);
        assert.ok(badEnquiryBody.errors);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
        if (mongoose.connection.readyState !== 0) {
            await mongoose.connection.close();
        }
    }
});

