const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode >= 400 ? res.statusCode : 500;
  let message = err.message || "Internal Server Error";

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message = "Invalid JSON request body.";
  }

  if (err.code === "LIMIT_FILE_SIZE") {
    statusCode = 413;
    message = "Image size must not exceed 5 MB.";
  }

  if (err.code === "LIMIT_FILE_COUNT") {
    statusCode = 400;
    message = "Only one image can be uploaded at a time.";
  }

  if (err.message?.includes("Only JPG, PNG, WEBP and AVIF")) {
    statusCode = 400;
  }

  if (err.status === 403) {
    statusCode = 403;
    message = "Origin not allowed.";
  }

  if (process.env.NODE_ENV === "production" && statusCode >= 500) {
    message = "Internal server error. Please try again later.";
  }

  if (process.env.NODE_ENV !== "production" && statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};

export { notFound, errorHandler };
