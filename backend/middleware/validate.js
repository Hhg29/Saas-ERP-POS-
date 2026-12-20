import { validationResult } from 'express-validator';
import AppError from '../utils/AppError.js';

/**
 * Runs express-validator results and returns a clean 400 if any errors.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const messages = errors.array().map((e) => e.msg);
    return next(new AppError(messages.join('. '), 400));
  }

  next();
};

export default validate;
