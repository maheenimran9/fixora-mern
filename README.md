# Sahulat: Reliable Home Services

Customer, Provider aur Admin dashboards wala home-services marketplace (React + Vite frontend, Node/Express backend, MongoDB).

## Pehle yeh parho (Vercel par deploy)

Do alag Vercel projects chahiye. **Root Directory sahi set karna zaroori hai**, warna `FUNCTION_INVOCATION_FAILED` aata hai (root par ek AI Studio wala `package.json` / `server.ts` hai jo Vercel ke liye nahi).

| Project | Root Directory | Framework | Build |
|---|---|---|---|
| Backend | `backend` | Other | (kuch nahi) |
| Frontend | `frontend` | Vite | `npm run build`, output `dist` |

Dono projects pehle se bane hain to unhi mein code replace karo (same links rahenge): `git push` karo ya Vercel mein redeploy.

### Backend environment variables (Vercel > Settings > Environment Variables)

| Name | Required | Kya dalna hai |
|---|---|---|
| `MONGODB_URI` | **Haan** | MongoDB Atlas connection string, `.../sahulat?retryWrites=true&w=majority` |
| `JWT_SECRET` | **Haan** | 32+ random characters |
| `JWT_REFRESH_SECRET` | **Haan** | 32+ random characters (alag value) |
| `FRONTEND_URL` | **Haan** | Frontend ka link, bina `/` ke end mein, e.g. `https://sahulat-xyz.vercel.app` |
| `CORS_ORIGINS` | Haan | Wahi frontend link (comma se kai bhi) |
| `SUPER_ADMIN_EMAIL` | **Haan** | Admin login email |
| `SUPER_ADMIN_PASSWORD` | **Haan** | Admin password (kam az kam 8 characters) |
| `SEED_DEMO_PASSWORD` | Demo ke liye | Sample customers/providers ka password |
| `ALLOW_VERCEL_PREVIEWS` | Optional | `true` to preview links (`*.vercel.app`) bhi allow |
| `JWT_ACCESS_EXPIRES_IN` | Optional | Default Vercel par `12h` |
| `ADMIN_INVITE_CODE`, `SMTP_*` | Optional | Invite code / email OTP |

### Frontend environment variable

| Name | Value |
|---|---|
| `VITE_API_URL` | Backend ka link, e.g. `https://sahulat-api-xyz.vercel.app` (bina `/` aur bina `/api`) |

Env vars badalne ke baad **Redeploy** zaroor karo (Vercel purani values ke saath chalta rehta hai).

### MongoDB Atlas (sab se aam masla)

1. Atlas > Database Access: ek user banao (password mein `@ : /` jaise special characters na hon).
2. Atlas > **Network Access > Add IP Address > Allow access from anywhere (`0.0.0.0/0`)**. Vercel ke IPs badalte rehte hain, is ke baghair connection fail hota hai.
3. Connection string mein database ka naam `sahulat` rakho.

### Check karna: `/api/health`

Backend link ke aage `/api/health` kholo:

- `"success": true` aur `"storage": "mongodb"` = sab theek.
- `503` + `"initError"` = Mongo connect nahi hua; `dbError` mein wajah likhi hoti hai.
- `"persistent": false` + warning = `MONGODB_URI` set nahi, data save nahi hoga.
- `"env"` mein har required variable `true` hona chahiye (sirf haan/na dikhta hai, values nahi).

## Demo accounts

- Admin: `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` (jo tum ne Vercel mein dala)
- Customer: `areeba.memon@example.pk` / `SEED_DEMO_PASSWORD`
- Provider: `fahad.rizvi@sahulat.pk` / `SEED_DEMO_PASSWORD`

## Payment aur receipt (ATM jaisa)

- Payment sirf **ek baar** katti hai. Button click par lock ho jata hai, aur har payment ki ek `Idempotency-Key` hoti hai, to double click ya network retry par dobara paise nahi katte.
- Payment ke foran baad QR code wali receipt khul jati hai. QR scan karne se privacy-safe tracking page khulta hai.

## Live updates (honest note)

Vercel serverless par WebSockets nahi chalte, is liye wahan dashboards **har 6 second par** khud refresh hote hain (aur tab wapas khulne par). Socket.IO ka code maujood hai aur Render / Railway / Fly.io par instant updates deta hai.

## Uploads (documents, avatars) on Vercel

Vercel request body 4.5 MB se bari nahi ho sakti. Is liye provider documents max 3 files, har file ~1.5 MB (photos browser mein khud compress hoti hain; PDF 1.4 MB tak). Files MongoDB mein bhi save hoti hain, is liye har function instance unhein dekh sakta hai.

## Local chalana

```bash
cd backend && cp .env.example .env && npm install && npm run dev     # http://localhost:5000
cd frontend && cp .env.example .env && npm install && npm run dev    # http://localhost:5173
```

Mongo na ho to local mein JSON file store khud use hota hai (sirf local ke liye).
