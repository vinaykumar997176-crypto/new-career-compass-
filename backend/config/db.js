const mongoose = require('mongoose');

let connectionPromise = null;

async function connectDB() {
    if (mongoose.connection.readyState === 1) {
        return mongoose;
    }

    if (!connectionPromise || mongoose.connection.readyState === 0 || mongoose.connection.readyState === 3) {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error('MONGODB_URI is not defined in environment variables.');
        }

        mongoose.set('strictQuery', true);

        connectionPromise = mongoose
            .connect(uri, {
                serverSelectionTimeoutMS: 10000
            })
            .then((conn) => {
                console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
                conn.connection.once('disconnected', () => {
                    connectionPromise = null;
                });
                return conn;
            })
            .catch((err) => {
                connectionPromise = null;
                throw err;
            });
    }

    return connectionPromise;
}

module.exports = connectDB;
