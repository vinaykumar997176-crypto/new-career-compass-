# Career Compass Academy

Career Compass Academy is a full-stack career guidance, contact, and enquiry management application built with Express, MongoDB (Mongoose), and Tailwind CSS.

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
    ├── index.html
    └── robots.txt
```

## Setup

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Update `backend/.env` with your MongoDB URI, `JWT_SECRET`, initial admin credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`), and Gmail SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` using a Google App Password, and `CONTACT_EMAIL`).

Once running, open:
- Public Website: `http://localhost:5050`
- Admin Dashboard: `http://localhost:5050/admin`

## Run Tests

```bash
npm --prefix backend test
```
