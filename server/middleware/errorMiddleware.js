const AppError = require("../utils/AppError");

function notFound(req, res) {
  res.status(404).json({ message: "Route not found" });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status || 500;
  const message =
    status === 500 && !(error instanceof AppError)
      ? "Something went wrong"
      : error.message || "Something went wrong";

  if (status >= 500) {
    console.error(error.message);
  }

  res.status(status).json({ message });
}

module.exports = { notFound, errorHandler };
