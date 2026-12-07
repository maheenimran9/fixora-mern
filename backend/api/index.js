import app from '../server.js';

// Initialisation (DB connect + seed) happens inside the Express app on /api requests, AFTER the
// CORS middleware, so CORS preflights and /api/health always answer even if the database is down.
export default function handler(req, res) {
  try {
    return app(req, res);
  } catch (err) {
    console.error('Vercel serverless invocation error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ success: false, message: 'Unexpected server error.' }));
    }
  }
}
