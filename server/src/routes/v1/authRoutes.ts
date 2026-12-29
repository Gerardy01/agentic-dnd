import { Router } from 'express';
import { validateRequest } from '@/utils/middleware';
import {
  LoginSchema,
  VerifyOtpSchema,
  GetOtpSchema,
} from '@/schema/authSchema';
import AuthController from '@/controller/authController';
import { loginLimiter, googleLoginLimiter, verifyOtpLimiter, getOtpLimiter } from '@/utils/rateLimit';

const authRoutes = Router();

authRoutes.post('/login', loginLimiter, validateRequest(LoginSchema), AuthController.login);
authRoutes.get('/login/google', AuthController.startGoogleLogin);
authRoutes.get('/login/google/callback', googleLoginLimiter, AuthController.finishGoogleLogin);
authRoutes.post('/verify-otp', verifyOtpLimiter, validateRequest(VerifyOtpSchema), AuthController.verifyOtp);
authRoutes.post('/get-otp', getOtpLimiter, validateRequest(GetOtpSchema), AuthController.getOtp);
authRoutes.get('/token', AuthController.refreshToken);
authRoutes.post('/logout', AuthController.logout);

export default authRoutes;
