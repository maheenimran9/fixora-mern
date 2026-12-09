# Sahulat — Home Services Marketplace
## Admin & Demo Credentials
- **Admin Email:** `maheenimran.dev@gmail.com`
- **Admin Password:** `12345678`
- **Demo Customer:** `maheenimran.ai@gmail.com` (Password: `12345678`)
- **Demo Provider:** `maheenimran.servicesgmail.com` (Password: `12345678`)
- 
MERN stack home-services platform with Customer, Provider, and Admin dashboards, simulated Daraz-style wallet with idempotency, provider verification, and QR booking receipts.

## Architecture & Tech Stack
- **Frontend:** React, Vite, Tailwind CSS (`frontend/`)
- **Backend:** Node.js, Express, MongoDB, Mongoose, JWT, bcrypt, Multer (`backend/`)
- **Real-time / Updates:** REST API polling (every 6s on Vercel serverless) + MongoDB notifications (Socket.IO omitted for serverless stability)

## Admin & Demo Credentials
- **Admin Email:** `maheenimran.dev@gmail.com`
- **Admin Password:** `12345678`
- **Demo Customer:** `maheenimran.ai@gmail.com` (Password: `12345678`)
- **Demo Provider:** `maheenimran.servicesgmail.com` (Password: `12345678`)

## Vercel Deployment Setup (2 Projects, 1 Repo)

| Project | Root Directory | Framework | Build Command | Output |
| :--- | :--- | :--- | :--- | :--- |
| **Backend** | `backend` | Other | — | — |
| **Frontend** | `frontend` | Vite | `npm run build` | `dist` |

### Backend Environment Variables
- `MONGODB_URI` — MongoDB Atlas URI (`.../sahulat?retryWrites=true&w=majority`)
- `JWT_SECRET` — 32+ character secret
- `JWT_REFRESH_SECRET` — Separate 32+ character secret
- `FRONTEND_URL` — Deployed frontend URL (no trailing `/`)
- `CORS_ORIGINS` — Deployed frontend URL
- `SUPER_ADMIN_EMAIL` — `maheenimran.dev@gmail.com`
- `SUPER_ADMIN_PASSWORD` — `12345678`
- `SEED_DEMO_PASSWORD` — Demo accounts password

### Frontend Environment Variable
- `VITE_API_URL` — Deployed backend URL (no trailing `/` or `/api`)

*(Redeploy both projects after saving environment variables.)*

## MongoDB Atlas & Health Check
1. Whitelist `0.0.0.0/0` in **MongoDB Atlas → Network Access**.
2. Open `<backend-url>/api/health` to verify: `"success": true` and `"storage": "mongodb"`.

## Local Setup
```bash
# Backend (http://localhost:5000)
cd backend && cp .env.example .env && npm install && npm run dev

# Frontend (http://localhost:5173)
cd frontend && cp .env.example .env && npm install && npm run dev
