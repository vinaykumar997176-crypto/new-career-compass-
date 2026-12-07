const serverless = require('serverless-http');
const app = require('../../server');
const connectDB = require('../../config/db');
const { ensureSeedAdmin } = require('../../controllers/authController');

const run = serverless(app);
let seeded = false;

module.exports.handler = async (event, context) => {
    context.callbackWaitsForEmptyEventLoop = false;
    if (!seeded) {
        try {
            await connectDB();
            await ensureSeedAdmin();
            seeded = true;
        } catch (err) {
            console.error('Startup failed:', err.message);
        }
    }
    return run(event, context);
};
