# Career Compass Academy

Career Compass Academy is a full-stack career guidance and enquiry management application.

## Project Structure

```text
career-compass/
├── backend/
│   ├── config/       # Database configuration
│   ├── controllers/  # Authentication, enquiry, and contact handlers
│   ├── middleware/   # Validation, authentication, rate limiting, and errors
│   ├── models/       # Mongoose models
│   ├── routes/       # Express API routes
│   ├── services/     # External services such as email
│   ├── test/         # Backend tests
│   ├── .env.example  # Example environment configuration
│   ├── package.json
│   └── server.js     # Express application entry point
└── frontend/
    ├── assets/
    │   ├── css/
    │   └── js/
    ├── admin.html
    └── index.html
```

## Setup

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Update `.env` with your MongoDB, JWT, SMTP, and admin credentials.

## Run Tests

```bash
npm --prefix backend test
```
