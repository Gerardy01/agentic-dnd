import { rateLimit, Options } from 'express-rate-limit';

const MINUTE = 60 * 1000;

/** Counts requests per client IP, in memory: the counts reset when the server restarts */
const createLimiter = (windowMs: number, limit: number, options: Partial<Options> = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      status: 'failed',
      message: 'Too many requests',
      userMessage: 'Too many requests. Please wait a moment and try again.',
    },
    ...options,
  });

// Everything under /api. High enough for the polling during a turn
export const apiLimiter = createLimiter(MINUTE, 600);

// Only failed attempts count, to slow down guessing passwords and OTP codes
export const loginLimiter = createLimiter(15 * MINUTE, 10, { skipSuccessfulRequests: true });
export const verifyOtpLimiter = createLimiter(15 * MINUTE, 10, { skipSuccessfulRequests: true });

// These send email or create accounts
export const getOtpLimiter = createLimiter(15 * MINUTE, 5);
// Opened by the browser, so a refused player is sent to the login page instead of shown JSON
export const googleLoginLimiter = createLimiter(15 * MINUTE, 10, {
  handler: (_req, res) => res.redirect('/login?google=busy'),
});
export const createAccountLimiter = createLimiter(60 * MINUTE, 5);

// Settings, counted per account. They go after `authenticate`
const byAccount: Partial<Options> = { keyGenerator: (req) => req.user?.accountId ?? '' };

export const emailChangeCodeLimiter = createLimiter(15 * MINUTE, 5, byAccount);
export const verifyEmailChangeLimiter = createLimiter(15 * MINUTE, 10, { ...byAccount, skipSuccessfulRequests: true });
export const updatePasswordLimiter = createLimiter(15 * MINUTE, 10, { ...byAccount, skipSuccessfulRequests: true });
export const deleteAccountLimiter = createLimiter(15 * MINUTE, 10, { ...byAccount, skipSuccessfulRequests: true });

// Routes that call the AI model, shared between them
export const aiLimiter = createLimiter(MINUTE, 20);
