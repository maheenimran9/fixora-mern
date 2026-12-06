# Sahulat — Home Services Marketplace

Sahulat is organized into two main application folders:

- `frontend/` — React + Vite client (`public/`, `src/components/`, `src/pages/`, `src/services/`, `src/hooks/`, `src/context/`, `src/routes/`, `src/socket/`)
- `backend/` — Node.js + Express server (`config/`, `models/`, `controllers/`, `routes/`, `middleware/`, `services/`, `sockets/`, `utils/`, `seeds/`, `server.js`)

## Environment Setup

1. Copy `backend/.env.example` to `backend/.env` (and `.env` if running from root) and fill in real values:
   - `PORT=5000`
   - `MONGODB_URI`
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`
   - `FRONTEND_URL=http://localhost:5173`
2. Never commit `.env` files.

## Running Frontend & Backend Separately

```bash
# Terminal 1 — Backend API + Socket.IO (port 5000)
cd backend
npm install
npm run seed:admin
npm run dev

# Terminal 2 — Frontend React + Vite (port 5173)
cd frontend
npm install
npm run dev
```

## Unified Workspace Build & Run

```bash
npm run seed:admin
npm run build
npm run dev
```

## Implemented Capabilities

- **Authentication & Verification**: Single Sahulat Login page, Customer & Provider registration, real Nodemailer SMTP 6-digit email verification with 10-minute expiry & 60s resend cooldown, Forgot/Reset password links, bcrypt password hashing, JWT access tokens + rotating HttpOnly refresh cookies, and private Super Admin seeding.
- **Provider Approval Workflow**: Providers remain `Pending` until approved/rejected by the Admin, with automated email notifications and Socket.IO updates. Unapproved providers cannot accept or access bookings (`403`).
- **Booking System (Phase 3)**: Verified provider discovery, Customer booking creation with sequential `SH-YYYY-XXXX` tracking IDs, strict lifecycle (`Requested -> Accepted -> On the way -> In Progress -> Completed`), valid cancellation rules, immutable `statusHistory`, role/ownership authorization, and real-time Socket.IO + MongoDB notifications.
