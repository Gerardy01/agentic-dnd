import { z } from 'zod';

export const CreateAccountSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
});

const otpCode = z.number().int('Code must be an integer');
const emailChangeToken = z.string().min(1, 'Email change token is required');

export const RequestEmailChangeSchema = z.object({
  newEmail: z.string().trim().email('Invalid email address').max(255, 'Email cannot exceed 255 characters'),
});

export const ConfirmEmailChangeSchema = z.object({ code: otpCode, emailChangeToken });

export const ResendEmailChangeSchema = z.object({ emailChangeToken });

export const UpdatePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters long'),
});

export const DeleteAccountSchema = z.object({
  password: z.string().min(1, 'Current password is required'),
});

export const UpdateUsernameSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Adventurer name must be at least 3 characters')
    .max(50, 'Adventurer name cannot exceed 50 characters'),
});
