const { mapDatabaseError } = require('../errors/db-errors');

function respond(res, status, payload) {
  return res.status(status).json(payload);
}

function errorHandler(err, req, res, next) {
  const databaseError = mapDatabaseError(err);

  let status;
  let payload;

  if (databaseError) {
    status = databaseError.status;
    payload = {
      error: {
        code: databaseError.code,
        message: databaseError.message,
      },
    };
  } else {
    status = err.status || 500;
    const isServerFault = status >= 500;
    if (isServerFault) {
      console.error(err);
    }

    payload = {
      error: {
        code: isServerFault ? 'INTERNAL_ERROR' : err.code || 'BAD_REQUEST',
        message: isServerFault
          ? 'Something went wrong on the server.'
          : err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    };
  }

  const contentType = req.headers['content-type'] || '';
  const isMultipart = contentType.startsWith('multipart/form-data');

  if (!res.headersSent && isMultipart && !req.readableEnded && status !== 413) {
    let sent = false;
    const flush = () => {
      if (sent) return;
      sent = true;
      clearTimeout(timer);
      respond(res, status, payload);
    };
    const timer = setTimeout(flush, 50);
    req.once('end', flush);
    req.once('close', flush);
    req.resume();
    return undefined;
  }

  return respond(res, status, payload);
}

module.exports = errorHandler;
