# Sahulat Backend — Standalone REST API

Standalone Node.js + Express REST API + MongoDB (with local JSON fallback) for the Sahulat Home Services Marketplace.

## Deploy Separately (Vercel / Render / Railway)

### Vercel (Serverless Express)
- **Root Directory:** `backend`
- `vercel.json` routes all requests to `api/index.js`.
- **Environment Variables:**
  - `NODE_ENV=production`
  - `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/sahulat?retryWrites=true&w=majority`
  - `JWT_ACCESS_SECRET=<strong-32+-char-secret>`
  - `JWT_REFRESH_SECRET=<different-strong-32+-char-secret>`
  - `FRONTEND_URL=https://your-sahulat-frontend.vercel.app`
  - `CORS_ORIGINS=https://your-sahulat-frontend.vercel.app,http://localhost:5173`
  - Optional: `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `SMTP_*`

### Render / Railway
- **Root Directory:** `backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start` (`node server.js`)
- **Health Check:** `/api/health`

## Local Development
```bash
cp .env.example .env
npm install
npm run dev
```
API listens on `http://localhost:5000`.
