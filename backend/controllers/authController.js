import crypto from 'node:crypto';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { authService } from '../services/authService.js';
import { seedAdminAccount } from '../services/adminSeedService.js';
import { UserModel } from '../models/User.js';
import { ensureUploadOnDisk } from '../middleware/upload.js';

function timingSafeInviteMatch(provided, expected) {
  const cleanProvided = String(provided || '').trim();
  const cleanExpected = String(expected || '').trim();
  if (!cleanProvided || !cleanExpected) return false;
  const a = crypto.createHash('sha256').update(cleanProvided).digest();
  const b = crypto.createHash('sha256').update(cleanExpected).digest();
  return crypto.timingSafeEqual(a, b);
}

const REFRESH_COOKIE_NAME = 'sahulat_refresh_token';

function isHttpsRequest(req) {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

function setRefreshCookie(req, res, token, maxAgeMs) {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/api/auth',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearRefreshCookie(req, res) {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${REFRESH_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/api/auth',
    'Max-Age=0'
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function verifyMutationCsrf(req) {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  const origin = req.headers.origin || req.headers.referer;
  if (!origin) return false;

  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host.toLowerCase() === host) {
      return true;
    }
    const rawAllowed = [
      process.env.FRONTEND_URL,
      process.env.CLIENT_URL,
      ...(process.env.CORS_ORIGINS ? String(process.env.CORS_ORIGINS).split(',') : [])
    ]
      .map((item) => String(item || '').trim())
      .filter(Boolean);

    for (const allowed of rawAllowed) {
      if (allowed === '*') return true;
      try {
        const allowedOrigin = new URL(allowed).origin.toLowerCase();
        if (parsedOrigin.origin.toLowerCase() === allowedOrigin) {
          return true;
        }
      } catch {
        // Ignore malformed origin entry
      }
    }
    return false;
  } catch {
    return false;
  }
}

function extractRequestOrigin(req) {
  const origin = req.headers.origin;
  if (origin) return origin;
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return host ? `${proto}://${host}` : undefined;
}

export const authController = {
  async adminBootstrapStatus(_req, res, next) {
    try {
      const envConfigured = Boolean(
        (process.env.SUPER_ADMIN_EMAIL || process.env.ADMIN_EMAIL || '').trim() &&
          (process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '')
      );
      const adminCount = await UserModel.countByRole('Admin');
      const inviteSignupEnabled = Boolean((process.env.ADMIN_INVITE_CODE || '').trim());
      return res.status(200).json({
        success: true,
        needsBootstrap: adminCount === 0 && !envConfigured,
        adminProvisioned: adminCount > 0,
        inviteSignupEnabled
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminBootstrap(req, res, next) {
    try {
      const envConfigured = Boolean(
        (process.env.SUPER_ADMIN_EMAIL || process.env.ADMIN_EMAIL || '').trim() &&
          (process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '')
      );
      if (envConfigured) {
        return res.status(403).json({
          success: false,
          message: 'Super Admin is already managed via environment configuration.'
        });
      }
      const existingAdmins = await UserModel.countByRole('Admin');
      if (existingAdmins > 0) {
        return res.status(403).json({
          success: false,
          message: 'Private Super Admin account is already provisioned. Public Admin sign-up is disabled.'
        });
      }
      const result = await seedAdminAccount({
        name: req.body?.name,
        email: req.body?.email,
        password: req.body?.password
      });
      if (!result.created) {
        return res.status(409).json({
          success: false,
          message: result.reason || 'Admin account already exists.'
        });
      }
      const session = await authService.login({
        email: req.body?.email,
        password: req.body?.password,
        rememberMe: true
      });
      setRefreshCookie(req, res, session.refreshToken, session.refreshMaxAgeMs);
      return res.status(201).json({
        success: true,
        message: `Super Admin "${session.user.name}" initialized and signed in.`,
        accessToken: session.accessToken,
        user: session.user
      });
    } catch (err) {
      err.statusCode = err.statusCode || 400;
      return next(err);
    }
  },

  async registerAdminWithInvite(req, res, next) {
    try {
      const configuredInvite = (process.env.ADMIN_INVITE_CODE || '').trim();
      if (!configuredInvite) {
        return res.status(403).json({
          success: false,
          message: 'Admin invite-code registration is currently disabled on this server.'
        });
      }

      const providedCode = req.body?.inviteCode;
      if (!timingSafeInviteMatch(providedCode, configuredInvite)) {
        return res.status(403).json({
          success: false,
          message: 'Invalid admin invite code.'
        });
      }

      const cleanName = String(req.body?.name || '').trim();
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      const rawPassword = String(req.body?.password || '');

      if (cleanName.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid full name (at least 2 characters).'
        });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid email address.'
        });
      }
      if (rawPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters long.'
        });
      }

      const existing = await UserModel.findByEmail(cleanEmail);
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists.'
        });
      }

      const hashedPassword = await bcrypt.hash(rawPassword, 10);
      await UserModel.create({
        name: cleanName,
        email: cleanEmail,
        phone: String(req.body?.phone || '').trim(),
        password: hashedPassword,
        role: 'Admin',
        isEmailVerified: true
      });

      const session = await authService.login({
        email: cleanEmail,
        password: rawPassword,
        rememberMe: true
      });
      setRefreshCookie(req, res, session.refreshToken, session.refreshMaxAgeMs);
      return res.status(201).json({
        success: true,
        message: `Admin account "${session.user.name}" registered and signed in.`,
        accessToken: session.accessToken,
        user: session.user
      });
    } catch (err) {
      return next(err);
    }
  },

  async registerCustomer(req, res, next) {
    try {
      const result = await authService.registerCustomer(req.body);
      if (result.refreshToken && result.accessToken) {
        setRefreshCookie(req, res, result.refreshToken, result.refreshMaxAgeMs);
      }
      return res.status(201).json({
        success: true,
        message: result.requiresEmailVerification
          ? 'Verification code sent to your email. Please check your inbox (and spam folder) and enter the 6-digit code to activate your account.'
          : 'Welcome to Sahulat! Your account and Rs. 6,000 Sahulat Wallet welcome balance are ready.',
        requiresEmailVerification: result.requiresEmailVerification,
        email: result.email,
        user: result.user,
        ...(result.accessToken ? { accessToken: result.accessToken } : {})
      });
    } catch (err) {
      return next(err);
    }
  },

  async registerProvider(req, res, next) {
    try {
      const result = await authService.registerProvider(req.body, req.files || []);
      if (result.refreshToken && result.accessToken) {
        setRefreshCookie(req, res, result.refreshToken, result.refreshMaxAgeMs);
      }
      return res.status(201).json({
        success: true,
        message: result.requiresEmailVerification
          ? 'Verification code sent to your email. Please check your inbox and verify your email to submit your provider application for Admin approval.'
          : 'Application submitted! Your provider profile is now Pending Admin Approval.',
        requiresEmailVerification: result.requiresEmailVerification,
        email: result.email,
        user: result.user,
        ...(result.accessToken ? { accessToken: result.accessToken } : {})
      });
    } catch (err) {
      return next(err);
    }
  },

  async verifyEmail(req, res, next) {
    try {
      const result = await authService.verifyEmail(req.body);
      setRefreshCookie(req, res, result.refreshToken, result.refreshMaxAgeMs);
      return res.status(200).json({
        success: true,
        message:
          result.user.role === 'Provider'
            ? 'Email verified! Your Service Provider application is now Pending Admin Approval.'
            : 'Email verified! Welcome to Sahulat — your Rs. 6,000 Sahulat Wallet welcome credit is ready.',
        user: result.user,
        accessToken: result.accessToken
      });
    } catch (err) {
      return next(err);
    }
  },

  async resendVerification(req, res, next) {
    try {
      const result = await authService.resendVerificationCode(req.body);
      return res.status(200).json({
        success: true,
        message: result.message
      });
    } catch (err) {
      return next(err);
    }
  },

  async login(req, res, next) {
    try {
      const result = await authService.login(req.body);
      setRefreshCookie(req, res, result.refreshToken, result.refreshMaxAgeMs);
      return res.status(200).json({
        success: true,
        message: 'Signed in successfully.',
        user: result.user,
        accessToken: result.accessToken
      });
    } catch (err) {
      return next(err);
    }
  },

  async forgotPassword(req, res, next) {
    try {
      const result = await authService.forgotPassword({
        email: req.body?.email,
        originHint: extractRequestOrigin(req)
      });
      return res.status(200).json({
        success: true,
        message: result.message
      });
    } catch (err) {
      return next(err);
    }
  },

  async resetPassword(req, res, next) {
    try {
      const result = await authService.resetPassword(req.body);
      clearRefreshCookie(req, res);
      return res.status(200).json({
        success: true,
        message: result.message
      });
    } catch (err) {
      return next(err);
    }
  },

  async refresh(req, res, next) {
    try {
      if (!verifyMutationCsrf(req)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden origin for session refresh.'
        });
      }
      const token = req.cookies?.[REFRESH_COOKIE_NAME];
      const result = await authService.refresh(token);
      setRefreshCookie(req, res, result.refreshToken, result.refreshMaxAgeMs);
      return res.status(200).json({
        success: true,
        user: result.user,
        accessToken: result.accessToken
      });
    } catch (err) {
      clearRefreshCookie(req, res);
      return next(err);
    }
  },

  async logout(req, res, next) {
    try {
      if (!verifyMutationCsrf(req)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden origin for logout.'
        });
      }
      const token = req.cookies?.[REFRESH_COOKIE_NAME];
      await authService.logout(token);
      clearRefreshCookie(req, res);
      return res.status(200).json({
        success: true,
        message: 'Logged out successfully.'
      });
    } catch (err) {
      return next(err);
    }
  },

  async me(req, res, next) {
    try {
      const user = await authService.getMe(req.user.id);
      return res.status(200).json({
        success: true,
        user
      });
    } catch (err) {
      return next(err);
    }
  },

  async providerStatus(req, res, next) {
    try {
      const user = await authService.getProviderStatus(req.user.id);
      return res.status(200).json({
        success: true,
        user,
        approvalStatus: user.approvalStatus,
        verificationStage: user.verificationStage,
        rejectionReason: user.rejectionReason,
        verificationHistory: user.verificationHistory || []
      });
    } catch (err) {
      return next(err);
    }
  },

  async submitProviderVerification(req, res, next) {
    try {
      const user = await authService.submitProviderVerification({
        userId: req.user.id,
        payload: req.body,
        uploadedFiles: req.files || []
      });
      return res.status(200).json({
        success: true,
        message: 'Verification profile and documents submitted for Admin review.',
        user
      });
    } catch (err) {
      return next(err);
    }
  },

  async uploadAvatar(req, res, next) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Please select a JPG, PNG, or WebP profile image (max 2 MB).'
        });
      }
      const user = await authService.updateAvatar({
        userId: req.user.id,
        filename: req.file.filename
      });
      return res.status(200).json({
        success: true,
        message: 'Profile picture updated.',
        user
      });
    } catch (err) {
      return next(err);
    }
  },

  async streamAvatar(req, res, next) {
    try {
      const filePath = await ensureUploadOnDisk('avatars', req.params.filename);
      if (!filePath) {
        return res.status(404).json({
          success: false,
          message: 'Profile picture not found.'
        });
      }
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.sendFile(filePath);
    } catch (err) {
      return next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const user = await authService.updateProfile({
        userId: req.user.id,
        role: req.user.role,
        payload: req.body
      });
      return res.status(200).json({
        success: true,
        message: 'Profile updated successfully.',
        user
      });
    } catch (err) {
      return next(err);
    }
  },

  async changePassword(req, res, next) {
    try {
      const result = await authService.changePassword({
        userId: req.user.id,
        currentPassword: req.body?.currentPassword,
        newPassword: req.body?.newPassword,
        confirmPassword: req.body?.confirmPassword
      });
      return res.status(200).json({
        success: true,
        message: result.message
      });
    } catch (err) {
      return next(err);
    }
  }
};
