# Sahulat Frontend — Standalone React + Vite SPA

Standalone React + Vite + Tailwind CSS frontend for the Sahulat Home Services Marketplace.

## Deploy Separately (Vercel / Netlify)

- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:**
  - `VITE_API_URL=https://your-sahulat-backend.vercel.app` *(no trailing slash)*

> After setting `VITE_API_URL`, trigger a **Redeploy** and make sure `CORS_ORIGINS` and `FRONTEND_URL` in the backend include your deployed frontend URL.

## Local Development
```bash
cp .env.example .env   # leave VITE_API_URL empty to proxy /api -> http://localhost:5000
npm install
npm run dev
```
Frontend listens on `http://localhost:5173`.
