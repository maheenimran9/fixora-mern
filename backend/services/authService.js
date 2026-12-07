import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { UserModel, sanitizeUser, STANDARD_AVAILABILITY_SLOTS } from '../models/User.js';
import { NotificationModel } from '../models/Notification.js';
import { ActivityLogModel } from '../models/ActivityLog.js';
import { emailService } from './emailService.js';
import {
  emitNotification,
  emitProviderVerificationUpdated
} from '../sockets/socketServer.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  hashToken
} from '../utils/generateToken.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_PASSWORD_HASH =
  '$2b$10$C6UzMDM.H6dfI/f/IKxGhu67.L5Y1fT.U5T8hV2H/lA0x5q0O0R5O';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

function createHttpError(statusCode, message, extras = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (extras.code) err.code = extras.code;
  if (extras.data) err.data = extras.data;
  if (extras.expose) err.expose = true;
  return err;
}

function validateCommonFields({ name, email, password, confirmPassword }, requireConfirm = true) {
  if (!name || String(name).trim().length < 2) {
    throw createHttpError(400, 'Full name must be at least 2 characters.');
  }
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw createHttpError(400, 'Please enter a valid email address.');
  }
  const rawPassword = String(password || '');
  if (rawPassword.length < 8) {
    throw createHttpError(400, 'Password must be at least 8 characters.');
  }
  if (requireConfirm && rawPassword !== String(confirmPassword || '')) {
    throw createHttpError(400, 'Passwords do not match.');
  }
  return { cleanEmail, rawPassword };
}

function rejectForgedServerFields(payload) {
  if (
    payload?.role !== undefined ||
    payload?.isVerified !== undefined ||
    payload?.verificationStatus !== undefined ||
    payload?.verificationStage !== undefined ||
    payload?.approvalStatus !== undefined ||
    payload?.isEmailVerified !== undefined ||
    payload?.walletBalance !== undefined
  ) {
    throw createHttpError(
      403,
      'Account role, wallet balance, approval status, and verification status cannot be assigned by the client.'
    );
  }
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function timingSafeHexEqual(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function resolveFrontendOrigin(originHint) {
  const envUrl = (process.env.FRONTEND_URL || process.env.CLIENT_URL || '').trim();
  const candidate = (envUrl || originHint || 'http://localhost:5173').replace(/\/+$/, '');
  return candidate;
}

async function issueSessionTokens(user, rememberMe = false) {
  const accessToken = generateAccessToken(user);
  const refresh = generateRefreshToken(user, rememberMe);
  await UserModel.addRefreshToken(
    user.id,
    hashToken(refresh.token),
    refresh.expiresAt
  );
  return {
    accessToken,
    refreshToken: refresh.token,
    refreshMaxAgeMs: refresh.maxAgeMs,
    user: sanitizeUser(user)
  };
}

export const authService = {
  async registerCustomer(payload) {
    rejectForgedServerFields(payload);

    const { name, email, phone, password, confirmPassword, city, area, termsAccepted } =
      payload || {};
    const { cleanEmail, rawPassword } = validateCommonFields({
      name,
      email,
      password,
      confirmPassword
    });

    if (!phone || String(phone).trim().length < 7) {
      throw createHttpError(400, 'Please enter a valid Pakistani phone number.');
    }
    if (termsAccepted !== true) {
      throw createHttpError(400, 'You must accept the Terms & Conditions to register.');
    }

    const existing = await UserModel.findByEmail(cleanEmail);
    if (existing) {
      throw createHttpError(409, 'An account with this email already exists.');
    }

    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const smtpEnabled = emailService.isConfigured();
    const otpCode = smtpEnabled ? generateOtpCode() : null;
    const now = Date.now();

    const user = await UserModel.create({
      name,
      email: cleanEmail,
      phone,
      password: hashedPassword,
      role: 'Customer',
      city: city || '',
      area: area || '',
      isEmailVerified: !smtpEnabled,
      isVerified: !smtpEnabled,
      emailVerificationCodeHash: otpCode ? hashToken(otpCode) : null,
      emailVerificationExpires: otpCode ? now + OTP_TTL_MS : null,
      emailVerificationAttempts: 0,
      emailVerificationLastSentAt: otpCode ? now : null
    });

    if (smtpEnabled) {
      try {
        await emailService.sendVerificationCodeEmail({
          to: cleanEmail,
          name: user.name,
          code: otpCode,
          role: 'Customer'
        });
      } catch (mailErr) {
        if (typeof UserModel.deleteById === 'function') {
          await UserModel.deleteById(user.id).catch(() => {});
        }
        throw mailErr;
      }

      return {
        requiresEmailVerification: true,
        email: cleanEmail,
        user: sanitizeUser(user)
      };
    }

    const session = await this.login({
      email: cleanEmail,
      password: rawPassword,
      rememberMe: true
    });

    return {
      requiresEmailVerification: false,
      email: cleanEmail,
      user: session.user,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      refreshMaxAgeMs: session.refreshMaxAgeMs
    };
  },

  async registerProvider(payload, uploadedFiles = []) {
    rejectForgedServerFields(payload);

    const {
      name,
      email,
      phone,
      businessName,
      serviceCategory,
      city,
      area,
      documentReference,
      shortDescription,
      yearsExperience,
      password,
      confirmPassword
    } = payload || {};

    const { cleanEmail, rawPassword } = validateCommonFields({
      name,
      email,
      password,
      confirmPassword
    });

    if (!phone || String(phone).trim().length < 7) {
      throw createHttpError(400, 'Please enter a valid phone number.');
    }
    if (!businessName || String(businessName).trim().length < 2) {
      throw createHttpError(400, 'Please enter your business or service name.');
    }
    if (!serviceCategory || !String(serviceCategory).trim()) {
      throw createHttpError(400, 'Please choose a service category.');
    }
    if (!city || !String(city).trim()) {
      throw createHttpError(400, 'Please select or enter your city.');
    }
    if (!area || !String(area).trim()) {
      throw createHttpError(400, 'Please enter your service area.');
    }
    if (!documentReference || String(documentReference).trim().length < 5) {
      throw createHttpError(
        400,
        'Please provide your CNIC, license, or trade verification reference.'
      );
    }
    if (!shortDescription || String(shortDescription).trim().length < 15) {
      throw createHttpError(
        400,
        'Short description must be at least 15 characters.'
      );
    }

    const existing = await UserModel.findByEmail(cleanEmail);
    if (existing) {
      throw createHttpError(409, 'An account with this email already exists.');
    }

    const verificationDocuments = Array.isArray(uploadedFiles)
      ? uploadedFiles.map((file) => ({
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: Number(file.size) || 0,
          uploadedAt: new Date()
        }))
      : [];

    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const smtpEnabled = emailService.isConfigured();
    const otpCode = smtpEnabled ? generateOtpCode() : null;
    const now = Date.now();

    // Role, Pending approval status, and unverified flags are strictly server-enforced
    const user = await UserModel.create({
      name,
      email: cleanEmail,
      phone,
      password: hashedPassword,
      role: 'Provider',
      businessName,
      city,
      area,
      serviceCategory,
      yearsExperience: String(yearsExperience || '').trim(),
      documentReference,
      verificationDocuments,
      shortDescription,
      isEmailVerified: !smtpEnabled,
      emailVerificationCodeHash: otpCode ? hashToken(otpCode) : null,
      emailVerificationExpires: otpCode ? now + OTP_TTL_MS : null,
      emailVerificationAttempts: 0,
      emailVerificationLastSentAt: otpCode ? now : null
    });

    if (smtpEnabled) {
      try {
        await emailService.sendVerificationCodeEmail({
          to: cleanEmail,
          name: user.name,
          code: otpCode,
          role: 'Provider'
        });
      } catch (mailErr) {
        if (typeof UserModel.deleteById === 'function') {
          await UserModel.deleteById(user.id).catch(() => {});
        }
        throw mailErr;
      }

      return {
        requiresEmailVerification: true,
        email: cleanEmail,
        user: sanitizeUser(user)
      };
    }

    await UserModel.appendVerificationHistory(user.id, {
      status: 'PENDING',
      actorId: user.id,
      actorName: user.name,
      actorRole: 'Provider',
      note: 'Provider verification application submitted and queued for Admin review.'
    });

    const session = await this.login({
      email: cleanEmail,
      password: rawPassword,
      rememberMe: true
    });

    return {
      requiresEmailVerification: false,
      email: cleanEmail,
      user: session.user,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      refreshMaxAgeMs: session.refreshMaxAgeMs
    };
  },

  async verifyEmail({ email, code }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanCode = String(code || '').trim();

    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw createHttpError(400, 'Please enter a valid email address.');
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      throw createHttpError(400, 'Please enter the 6-digit verification code.');
    }

    const user = await UserModel.findByEmail(cleanEmail);
    if (!user) {
      throw createHttpError(400, 'Invalid email or verification code.');
    }
    if (user.isEmailVerified) {
      throw createHttpError(400, 'This email address is already verified. Please log in.');
    }
    if (!user.emailVerificationCodeHash || !user.emailVerificationExpires) {
      throw createHttpError(400, 'No active verification code found. Please request a new code.');
    }
    if (Date.now() > user.emailVerificationExpires) {
      throw createHttpError(
        400,
        'Your verification code has expired. Please request a new code.'
      );
    }
    if ((user.emailVerificationAttempts || 0) >= OTP_MAX_ATTEMPTS) {
      throw createHttpError(
        429,
        'Too many incorrect verification attempts. Please request a new code.'
      );
    }

    const providedHash = hashToken(cleanCode);
    const isMatch = timingSafeHexEqual(providedHash, user.emailVerificationCodeHash);

    if (!isMatch) {
      const nextAttempts = (user.emailVerificationAttempts || 0) + 1;
      await UserModel.updateById(user.id, {
        emailVerificationAttempts: nextAttempts
      });
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
      throw createHttpError(
        400,
        remaining > 0
          ? `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new verification code.'
      );
    }

    const updates = {
      isEmailVerified: true,
      emailVerificationCodeHash: null,
      emailVerificationExpires: null,
      emailVerificationAttempts: 0
    };
    if (user.role === 'Customer') {
      updates.isVerified = true;
    }

    const updatedUser = await UserModel.updateById(user.id, updates);

    if (updatedUser.role === 'Provider') {
      await UserModel.appendVerificationHistory(updatedUser.id, {
        status: 'PENDING',
        actorId: updatedUser.id,
        actorName: updatedUser.name,
        actorRole: 'Provider',
        note: 'Email verified; verification application queued for Admin review.'
      });
      const sanitizedProvider = sanitizeUser(await UserModel.findById(updatedUser.id));
      const admins = await UserModel.findAdmins();
      await Promise.all(
        admins.map((admin) =>
          NotificationModel.create({
            userId: admin.id,
            type: 'provider_applied',
            title: 'New Provider Application',
            message: `${sanitizedProvider.businessName || sanitizedProvider.name} (${sanitizedProvider.serviceCategory}) in ${sanitizedProvider.city} is awaiting verification.`
          })
        )
      );
      return issueSessionTokens(await UserModel.findById(updatedUser.id), false);
    }

    return issueSessionTokens(updatedUser, false);
  },

  async resendVerificationCode({ email }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw createHttpError(400, 'Please enter a valid email address.');
    }

    const user = await UserModel.findByEmail(cleanEmail);
    if (!user) {
      // Avoid disclosing account existence
      return {
        sent: true,
        message: 'If an unverified account matches this email, a new verification code has been sent.'
      };
    }

    if (user.isEmailVerified) {
      throw createHttpError(400, 'This email address is already verified. You can log in directly.');
    }

    const now = Date.now();
    const lastSent = Number(user.emailVerificationLastSentAt || 0);
    const elapsed = now - lastSent;
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
      throw createHttpError(
        429,
        `Please wait ${waitSec} second${waitSec === 1 ? '' : 's'} before requesting a new code.`
      );
    }

    const otpCode = generateOtpCode();
    await emailService.sendVerificationCodeEmail({
      to: cleanEmail,
      name: user.name,
      code: otpCode,
      role: user.role
    });

    await UserModel.updateById(user.id, {
      emailVerificationCodeHash: hashToken(otpCode),
      emailVerificationExpires: now + OTP_TTL_MS,
      emailVerificationAttempts: 0,
      emailVerificationLastSentAt: now
    });

    return {
      sent: true,
      message: 'A new 6-digit verification code has been sent to your email address.'
    };
  },

  async login(payload) {
    const { email, password, rememberMe } = payload || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanEmail || !rawPassword) {
      throw createHttpError(400, 'Email and password are required.');
    }

    const user = await UserModel.findByEmail(cleanEmail);
    const hashToCompare = user ? user.password : DUMMY_PASSWORD_HASH;
    const isPasswordMatch = await bcrypt.compare(rawPassword, hashToCompare);

    if (!user || !isPasswordMatch) {
      throw createHttpError(401, 'Invalid email or password.');
    }

    if (user.isActive === false) {
      throw createHttpError(403, 'This account has been deactivated.');
    }

    // Admin seeded privately is pre-verified; Customer & Provider must verify email
    if (user.role !== 'Admin' && user.isEmailVerified !== true) {
      throw createHttpError(
        403,
        'Please verify your email address before logging in.',
        {
          code: 'EMAIL_NOT_VERIFIED',
          data: {
            requiresEmailVerification: true,
            email: user.email
          }
        }
      );
    }

    return issueSessionTokens(user, Boolean(rememberMe));
  },

  async forgotPassword({ email, originHint }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw createHttpError(400, 'Please enter a valid email address.');
    }

    const genericMessage =
      'If an account exists with that email, a password reset link has been sent.';

    const user = await UserModel.findByEmail(cleanEmail);
    if (!user || user.isActive === false) {
      return { message: genericMessage };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = Date.now() + RESET_TOKEN_TTL_MS;

    const frontendOrigin = resolveFrontendOrigin(originHint);
    const resetUrl = `${frontendOrigin}/reset-password?token=${encodeURIComponent(
      rawToken
    )}&email=${encodeURIComponent(cleanEmail)}`;

    await emailService.sendPasswordResetEmail({
      to: cleanEmail,
      name: user.name,
      resetUrl
    });

    await UserModel.updateById(user.id, {
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: expiresAt
    });

    return { message: genericMessage };
  },

  async resetPassword({ email, token, password, confirmPassword }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawToken = String(token || '').trim();
    const rawPassword = String(password || '');

    if (!EMAIL_REGEX.test(cleanEmail) || !rawToken) {
      throw createHttpError(400, 'Invalid or incomplete password reset link.');
    }
    if (rawPassword.length < 8) {
      throw createHttpError(400, 'New password must be at least 8 characters.');
    }
    if (rawPassword !== String(confirmPassword || '')) {
      throw createHttpError(400, 'Passwords do not match.');
    }

    const user = await UserModel.findByEmail(cleanEmail);
    if (!user || !user.passwordResetTokenHash || !user.passwordResetExpires) {
      throw createHttpError(400, 'This password reset link is invalid or has already been used.');
    }
    if (Date.now() > user.passwordResetExpires) {
      throw createHttpError(400, 'This password reset link has expired. Please request a new one.');
    }

    const providedHash = hashToken(rawToken);
    if (!timingSafeHexEqual(providedHash, user.passwordResetTokenHash)) {
      throw createHttpError(400, 'This password reset link is invalid or has already been used.');
    }

    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    await UserModel.updateById(user.id, {
      password: hashedPassword,
      passwordResetTokenHash: null,
      passwordResetExpires: null,
      refreshTokens: []
    });

    return {
      userId: user.id,
      message: 'Your password has been updated. Please log in with your new password.'
    };
  },

  async refresh(refreshToken) {
    if (!refreshToken) {
      throw createHttpError(401, 'No refresh session found.');
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      throw createHttpError(401, 'Refresh session expired or invalid.');
    }

    const user = await UserModel.findById(decoded.sub);
    if (!user || user.isActive === false) {
      throw createHttpError(401, 'Account unavailable.');
    }

    if (user.role !== 'Admin' && user.isEmailVerified !== true) {
      throw createHttpError(403, 'Email verification required.');
    }

    const tokenHash = hashToken(refreshToken);
    const consumed = await UserModel.consumeRefreshToken(user.id, tokenHash);

    if (!consumed) {
      // Reuse or revoked token detected: invalidate active refresh sessions for safety
      await UserModel.clearAllRefreshTokens(user.id);
      throw createHttpError(
        401,
        'Refresh token is invalid or has already been rotated. Please sign in again.'
      );
    }

    return issueSessionTokens(user, Boolean(decoded.rememberMe));
  },

  async logout(refreshToken) {
    if (!refreshToken) return null;
    try {
      const decoded = verifyRefreshToken(refreshToken);
      await UserModel.removeRefreshToken(decoded.sub, hashToken(refreshToken));
      return decoded.sub;
    } catch {
      return null;
    }
  },

  async getMe(userId) {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw createHttpError(404, 'User not found.');
    }
    return sanitizeUser(user);
  },

  async getProviderStatus(userId) {
    const user = await UserModel.findById(userId);
    if (!user || user.role !== 'Provider') {
      throw createHttpError(404, 'Provider application not found.');
    }
    return sanitizeUser(user);
  },

  async adminListProviders({ status } = {}) {
    const providers = await UserModel.findProviders({ status });
    const stats = await UserModel.getStats();
    return { providers, stats };
  },

  async adminReviewProvider({
    adminId,
    adminName = 'Super Admin',
    providerId,
    decision,
    reason,
    originHint
  }) {
    const target = await UserModel.findById(providerId);
    if (!target || target.role !== 'Provider') {
      throw createHttpError(404, 'Provider application not found.');
    }

    const isApprove = decision === 'Approved';
    const cleanReason = String(reason || '').trim();
    if (!isApprove && cleanReason.length < 5) {
      throw createHttpError(
        400,
        'Please provide a clear rejection reason (at least 5 characters) for the applicant.'
      );
    }

    const updated = await UserModel.updateById(target.id, {
      approvalStatus: isApprove ? 'Approved' : 'Rejected',
      isVerified: isApprove,
      verificationStatus: isApprove ? 'Verified' : 'Rejected',
      rejectionReason: isApprove ? '' : cleanReason,
      reviewedAt: new Date(),
      reviewedBy: adminId
    });

    const withHistory = await UserModel.appendVerificationHistory(updated.id, {
      status: isApprove ? 'VERIFIED' : 'REJECTED',
      actorId: adminId,
      actorName: adminName,
      actorRole: 'Admin',
      note: isApprove
        ? 'Identity & business credentials verified by Sahulat Admin.'
        : cleanReason
    });

    const providerNotification = await NotificationModel.create({
      userId: updated.id,
      type: isApprove ? 'provider_approved' : 'provider_rejected',
      title: isApprove ? 'Provider Profile Verified' : 'Verification Application Update',
      message: isApprove
        ? `Congratulations! ${updated.businessName || updated.name} is now verified and can accept bookings.`
        : `Your verification application was rejected: ${cleanReason}`
    });
    emitNotification(updated.id, providerNotification);
    emitProviderVerificationUpdated(withHistory || updated);

    const frontendOrigin = resolveFrontendOrigin(originHint);
    if (isApprove) {
      await emailService.sendProviderApprovalEmail({
        to: updated.email,
        name: updated.name,
        businessName: updated.businessName,
        loginUrl: `${frontendOrigin}/login`
      });
    } else {
      await emailService.sendProviderRejectionEmail({
        to: updated.email,
        name: updated.name,
        businessName: updated.businessName,
        reason: cleanReason
      });
    }

    await ActivityLogModel.record({
      actorId: adminId,
      actorName: adminName,
      actorRole: 'Admin',
      action: isApprove ? 'provider_approved' : 'provider_rejected',
      targetType: 'Provider',
      targetId: updated.id,
      targetLabel: updated.businessName || updated.name,
      details: isApprove
        ? `Approved provider application for ${updated.businessName || updated.name} (${updated.serviceCategory}).`
        : `Rejected provider application: ${cleanReason}`
    });

    return sanitizeUser(withHistory || updated);
  },

  async submitProviderVerification({ userId, payload, uploadedFiles = [] }) {
    rejectForgedServerFields(payload);

    const existing = await UserModel.findById(userId);
    if (!existing || existing.role !== 'Provider') {
      throw createHttpError(404, 'Provider account not found.');
    }

    const newDocs = Array.isArray(uploadedFiles)
      ? uploadedFiles.map((file) => ({
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: Number(file.size) || 0,
          uploadedAt: new Date()
        }))
      : [];

    const mergedDocs = [
      ...(Array.isArray(existing.verificationDocuments) ? existing.verificationDocuments : []),
      ...newDocs
    ].slice(-8);

    const updates = {
      verificationDocuments: mergedDocs
    };

    if (payload?.businessName && String(payload.businessName).trim().length >= 2) {
      updates.businessName = String(payload.businessName).trim();
    }
    if (payload?.serviceCategory && String(payload.serviceCategory).trim()) {
      updates.serviceCategory = String(payload.serviceCategory).trim();
    }
    if (payload?.city && String(payload.city).trim()) {
      updates.city = String(payload.city).trim();
    }
    if (payload?.area && String(payload.area).trim()) {
      updates.area = String(payload.area).trim();
    }
    if (payload?.yearsExperience !== undefined) {
      updates.yearsExperience = String(payload.yearsExperience).trim();
    }
    if (payload?.documentReference && String(payload.documentReference).trim().length >= 5) {
      updates.documentReference = String(payload.documentReference).trim();
    }
    if (payload?.shortDescription && String(payload.shortDescription).trim().length >= 10) {
      updates.shortDescription = String(payload.shortDescription).trim();
    }

    // If provider was Rejected or explicitly requests resubmission, move strictly to Pending (never self-verify!)
    const wasRejected = existing.approvalStatus === 'Rejected';
    if (wasRejected || existing.approvalStatus !== 'Approved') {
      updates.approvalStatus = 'Pending';
      updates.verificationStatus = 'Pending Verification';
      updates.isVerified = false;
      updates.rejectionReason = '';
    }

    await UserModel.updateById(existing.id, updates);

    const updatedWithHistory = await UserModel.appendVerificationHistory(existing.id, {
      status: existing.approvalStatus === 'Approved' ? 'VERIFIED' : 'PENDING',
      actorId: existing.id,
      actorName: existing.name,
      actorRole: 'Provider',
      note:
        newDocs.length > 0
          ? `${wasRejected ? 'Resubmitted' : 'Updated'} verification profile with ${newDocs.length} supporting document(s).`
          : `${wasRejected ? 'Resubmitted' : 'Updated'} business verification details for Admin review.`
    });

    if (wasRejected || existing.approvalStatus !== 'Approved') {
      const admins = await UserModel.findAdmins();
      const label = updates.businessName || existing.businessName || existing.name;
      await Promise.all(
        admins.map((admin) =>
          NotificationModel.create({
            userId: admin.id,
            type: 'provider_resubmitted',
            title: wasRejected ? 'Provider Re-Application Submitted' : 'Provider Documents Updated',
            message: `${label} submitted updated verification details${newDocs.length ? ` (${newDocs.length} document${newDocs.length === 1 ? '' : 's'})` : ''}.`
          })
        )
      );
    }

    return sanitizeUser(updatedWithHistory);
  },

  async updateAvatar({ userId, filename }) {
    const existing = await UserModel.findById(userId);
    if (!existing) {
      throw createHttpError(404, 'User account not found.');
    }
    const avatarUrl = `/api/auth/avatars/${encodeURIComponent(filename)}`;
    const updated = await UserModel.updateById(existing.id, { avatarUrl });
    return sanitizeUser(updated);
  },

  async updateProfile({ userId, role, payload }) {
    const existing = await UserModel.findById(userId);
    if (!existing) {
      throw createHttpError(404, 'User account not found.');
    }

    const updates = {};
    if (payload?.name !== undefined) {
      const cleanName = String(payload.name).trim();
      if (cleanName.length < 2) {
        throw createHttpError(400, 'Full name must be at least 2 characters.');
      }
      updates.name = cleanName;
    }
    if (payload?.phone !== undefined) {
      updates.phone = String(payload.phone).trim();
    }
    if (payload?.city !== undefined) {
      updates.city = String(payload.city).trim();
    }
    if (payload?.area !== undefined) {
      updates.area = String(payload.area).trim();
    }

    if (role === 'Provider') {
      if (payload?.businessName !== undefined) {
        const cleanBiz = String(payload.businessName).trim();
        if (cleanBiz.length < 2) {
          throw createHttpError(400, 'Business name must be at least 2 characters.');
        }
        updates.businessName = cleanBiz;
      }
      if (payload?.shortDescription !== undefined) {
        updates.shortDescription = String(payload.shortDescription).trim();
      }
      if (payload?.yearsExperience !== undefined) {
        updates.yearsExperience = String(payload.yearsExperience).trim();
      }
      if (payload?.serviceCategory !== undefined && String(payload.serviceCategory).trim()) {
        updates.serviceCategory = String(payload.serviceCategory).trim();
      }
      if (payload?.isAvailable !== undefined) {
        updates.isAvailable = Boolean(payload.isAvailable);
      }
      if (payload?.workingHours !== undefined) {
        updates.workingHours = String(payload.workingHours).trim() || '09:00 AM - 08:00 PM';
      }
      if (Array.isArray(payload?.availabilityDays)) {
        const validDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        updates.availabilityDays = payload.availabilityDays.filter((d) =>
          validDays.includes(String(d))
        );
      }
      if (Array.isArray(payload?.availabilitySlots)) {
        const cleanedSlots = payload.availabilitySlots
          .map((s) => String(s || '').trim())
          .filter((s) => STANDARD_AVAILABILITY_SLOTS.includes(s));
        if (cleanedSlots.length === 0) {
          throw createHttpError(400, 'Please keep at least one active arrival window.');
        }
        updates.availabilitySlots = [...new Set(cleanedSlots)];
      }
    }

    const updated = await UserModel.updateById(existing.id, updates);
    return sanitizeUser(updated);
  },

  async changePassword({ userId, currentPassword, newPassword, confirmPassword }) {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw createHttpError(404, 'User account not found.');
    }
    const rawCurrent = String(currentPassword || '');
    const rawNext = String(newPassword || '');
    if (!rawCurrent) {
      throw createHttpError(400, 'Please enter your current password.');
    }
    const matches = await bcrypt.compare(rawCurrent, user.password);
    if (!matches) {
      throw createHttpError(400, 'Current password is incorrect.');
    }
    if (rawNext.length < 8) {
      throw createHttpError(400, 'New password must be at least 8 characters.');
    }
    if (rawNext !== String(confirmPassword || '')) {
      throw createHttpError(400, 'New passwords do not match.');
    }
    const hashedPassword = await bcrypt.hash(rawNext, 10);
    await UserModel.updateById(user.id, { password: hashedPassword });
    return { message: 'Password updated successfully.' };
  }
};
