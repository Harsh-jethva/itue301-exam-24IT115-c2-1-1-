function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const formattedDuration = durationMs.toFixed(2);
    const logPath = req.originalUrl || req.url;
    console.log(`[${req.method}] [${logPath}] [${res.statusCode}] [${formattedDuration} ms]`);
  });

  next();
}

module.exports = requestLogger;
