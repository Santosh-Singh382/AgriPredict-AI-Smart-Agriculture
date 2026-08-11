import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { generateTokenPair } from '../utils/generateTokens.js';
import { sendEmail } from '../utils/sendEmail.js';
import { sanitizeUser } from '../utils/sanitize.js';
import { verificationEmail, resetPasswordEmail } from '../utils/emailTemplates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const cookieOptions = (rememberMe) => ({
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: rememberMe ? env.jwt.refreshCookieMaxAge : 24 * 60 * 60 * 1000,
});

const clearCookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/',
};

const setRefreshCookie = (res, token, rememberMe) => {
  res.cookie('refreshToken', token, cookieOptions(rememberMe));
};

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password, role, state, district, village } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists. Please log in instead.', 409);
  }

  const user = await User.create({
    fullName,
    email,
    phone,
    password,
    role: role || 'farmer',
    state: state || '',
    district: district || '',
    village: village || '',
  });

  const token = user.createEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  const verificationLink = `${env.clientUrl}/verify-email?token=${token}`;

    sendEmail({
      to: user.email,
      subject: 'Verify your AgriPredict AI account',
      html: verificationEmail(user.fullName, verificationLink),
    }).catch((emailError) => {
      console.error('[Email] Failed to send verification email:', emailError.message);
    });

  res.status(201).json({
    success: true,
    message: 'Account created successfully. Please verify your email to activate your account.',
    data: { user: sanitizeUser(user) },
    ...(env.nodeEnv === 'development' && { devVerificationLink: verificationLink }),
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpiresAt: { $gt: Date.now() },
  });

  if (!user) {
    throw new AppError('The verification link is invalid or has expired. Please request a new one.', 400);
  }

  user.isVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save({ validateBeforeSave: false });

  res.json({ success: true, message: 'Email verified successfully. You can now log in.' });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe = false } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Please contact support.', 403);
  }

  const { accessToken, refreshToken } = generateTokenPair(user);
  const tokenLifetime = rememberMe ? env.jwt.refreshCookieMaxAge : 24 * 60 * 60 * 1000;
  user.setRefreshToken(refreshToken, Date.now() + tokenLifetime);
  await user.save({ validateBeforeSave: false });

  setRefreshCookie(res, refreshToken, rememberMe);

  res.json({
    success: true,
    message: 'Logged in successfully.',
    data: { accessToken, user: sanitizeUser(user) },
  });
});

export const refreshToken = asyncHandler(async (req, res) => {
  const incoming = req.cookies?.refreshToken;
  if (!incoming) {
    throw new AppError('No refresh token found. Please log in again.', 401);
  }

  let payload;
  try {
    payload = jwt.verify(incoming, env.jwt.refreshSecret);
  } catch (error) {
    throw new AppError('Your session has expired. Please log in again.', 401);
  }

  const user = await User.findById(payload.id).select('+refreshTokenHash +refreshTokenExpiresAt');
  const hashedIncoming = crypto.createHash('sha256').update(incoming).digest('hex');

  if (!user || !user.refreshTokenHash || user.refreshTokenHash !== hashedIncoming) {
    throw new AppError('Invalid refresh token. Please log in again.', 401);
  }
  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Please contact support.', 403);
  }
  if (!user.refreshTokenExpiresAt || user.refreshTokenExpiresAt < Date.now()) {
    throw new AppError('Your session has expired. Please log in again.', 401);
  }

  const { accessToken, refreshToken: newRefreshToken } = generateTokenPair(user);
  user.setRefreshToken(newRefreshToken, user.refreshTokenExpiresAt);
  await user.save({ validateBeforeSave: false });

  setRefreshCookie(res, newRefreshToken, true);

  res.json({
    success: true,
    data: { accessToken, user: sanitizeUser(user) },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const incoming = req.cookies?.refreshToken;
  if (incoming && req.user) {
    const hashedIncoming = crypto.createHash('sha256').update(incoming).digest('hex');
    const user = await User.findById(req.user._id).select('+refreshTokenHash');
    if (user && user.refreshTokenHash === hashedIncoming) {
      user.clearRefreshToken();
      await user.save({ validateBeforeSave: false });
    }
  }

  res.clearCookie('refreshToken', clearCookieOptions);
  res.json({ success: true, message: 'Logged out successfully.' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });
  let devResetLink;

  if (user) {
    const token = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    const resetLink = `${env.clientUrl}/reset-password?token=${token}`;
    if (env.nodeEnv === 'development') {
      devResetLink = resetLink;
    }

    sendEmail({
      to: user.email,
      subject: 'Reset your AgriPredict AI password',
      html: resetPasswordEmail(user.fullName, resetLink),
    }).catch((emailError) => {
      console.error('[Email] Failed to send password reset email:', emailError.message);
    });
  }

  res.json({
    success: true,
    message: 'If an account exists for that email, a password reset link has been sent.',
    ...(devResetLink && { devResetLink }),
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const { password } = req.body;

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpiresAt: { $gt: Date.now() },
  }).select('+password');

  if (!user) {
    throw new AppError('The reset link is invalid or has expired. Please request a new one.', 400);
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpiresAt = undefined;
  user.clearRefreshToken();
  await user.save();

  res.clearCookie('refreshToken', clearCookieOptions);
  res.json({ success: true, message: 'Password reset successfully. You can now log in with your new password.' });
});

export const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: sanitizeUser(req.user) } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const allowedFields = ['fullName', 'phone', 'state', 'district', 'village'];
  const providedFields = allowedFields.filter(
    (field) => req.body[field] !== undefined && req.body[field] !== ''
  );

  if (providedFields.length === 0 && !req.file) {
    throw new AppError('No valid fields provided to update.', 400);
  }

  providedFields.forEach((field) => {
    user[field] = String(req.body[field]).trim();
  });

  if (req.file) {
    const relativePath = `/uploads/profile-images/${req.file.filename}`;
    if (user.profileImage) {
      const oldPath = path.join(__dirname, '../../public', user.profileImage);
      fs.unlink(oldPath, () => {});
    }
    user.profileImage = relativePath;
    user.profileImageProvider = 'local';
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user: sanitizeUser(user) },
  });
});
