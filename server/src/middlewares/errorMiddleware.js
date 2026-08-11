import mongoose from 'mongoose';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const notFound = (req, res, next) => {
  next(new AppError(`Cannot find ${req.method} ${req.originalUrl} on this server.`, 404));
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  if (err instanceof mongoose.Error.CastError) {
    error = new AppError(`Invalid value for field "${err.path}".`, 400);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxSizeMb = env.csv.maxFileSizeMb;
      error = new AppError(`File is too large. Maximum allowed size is ${maxSizeMb}MB.`, 413);
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      error = new AppError('Unexpected file field. Expected a single field named "file".', 400);
    } else {
      error = new AppError(err.message, 400);
    }
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    error = new AppError(`The ${field} is already registered. Please use another one.`, 409);
  }

  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((e) => e.message).join(', ');
    error = new AppError(message, 400);
  }

  const statusCode = error.statusCode || 500;
  const payload = {
    success: false,
    message: error.isOperational ? error.message : 'Something went wrong on the server.',
    stack: env.nodeEnv === 'development' ? error.stack : undefined,
  };
  if (error.missingColumns) payload.missingColumns = error.missingColumns;
  if (error.details) payload.details = error.details;

  res.status(statusCode).json(payload);
};
