export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Request failed.';

  if (
    err.name === 'MongooseError' ||
    err.name === 'MongoNetworkError' ||
    String(err.message || '').includes('buffering timed out')
  ) {
    statusCode = 503;
    message = 'Service temporarily unavailable (database connection interrupted).';
  }

  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Uploaded file is too large. Please upload a smaller PDF or image file.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files uploaded at once.';
    }
  }

  if (err.code === 11000) {
    statusCode = 409;
    message = 'A duplicate record conflict occurred. Please refresh and try again.';
  }

  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err.message);
  }

  const responseBody = {
    success: false,
    message:
      isServerError && !err.expose
        ? 'An unexpected server error occurred. Please try again.'
        : message
  };

  if (err.code) {
    responseBody.code = err.code;
  }
  if (err.data && typeof err.data === 'object') {
    responseBody.data = err.data;
  }

  return res.status(statusCode).json(responseBody);
}
