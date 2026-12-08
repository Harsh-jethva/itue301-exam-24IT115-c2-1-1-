function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
function globalErrorHandler(err, req, res, next) {
  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Resource already exists.',
    });
  }

  if (err && (err.name === 'ValidationError' || err.name === 'CastError')) {
    return res.status(400).json({
      success: false,
      message: err.message || 'Invalid request data.',
    });
  }

  if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }

  const statusCode = err && err.statusCode ? err.statusCode : 500;
  const message =
    statusCode >= 500
      ? err && err.isOperational
        ? err.message
        : 'Internal server error.'
      : err.message || 'Request failed.';

  return res.status(statusCode).json({
    success: false,
    message,
  });
}

module.exports = {
  notFoundHandler,
  globalErrorHandler,
};
