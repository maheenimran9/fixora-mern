import { authService } from '../services/authService.js';
import { emitToUser } from '../sockets/socketHandler.js';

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
    const configuredFrontend = (process.env.FRONTEND_URL || process.env.CLIENT_URL || '').trim();
    if (configuredFrontend) {
      const allowedOrigin = new URL(configuredFrontend).origin.toLowerCase();
      if (parsedOrigin.origin.toLowerCase() === allowedOrigin) {
        return true;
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
  async registerCustomer(req, res, next) {
    try {
      const result = await authService.registerCustomer(req.body);
      return res.status(201).json({
        success: true,
        message: 'Verification code sent to your email. Please enter the 6-digit code to activate your account.',
        requiresEmailVerification: result.requiresEmailVerification,
        email: result.email,
        user: result.user
      });
    } catch (err) {
      return next(err);
    }
  },

  async registerProvider(req, res, next) {
    try {
      const result = await authService.registerProvider(req.body, req.files || []);
      return res.status(201).json({
        success: true,
        message:
          'Verification code sent to your email. Verify your email to submit your provider application for Admin approval.',
        requiresEmailVerification: result.requiresEmailVerification,
        email: result.email,
        user: result.user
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
            : 'Email verified! Welcome to Sahulat.',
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
      if (result.userId) {
        emitToUser(result.userId, 'session:revoked', {
          reason: 'Password updated',
          revokedAt: new Date().toISOString()
        });
      }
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
      const userId = await authService.logout(token);
      if (userId) {
        emitToUser(userId, 'session:revoked', {
          reason: 'Logged out',
          revokedAt: new Date().toISOString()
        });
      }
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
        rejectionReason: user.rejectionReason
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminListProviders(req, res, next) {
    try {
      const { providers, stats } = await authService.adminListProviders({
        status: req.query?.status
      });
      return res.status(200).json({
        success: true,
        providers,
        stats
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminApproveProvider(req, res, next) {
    try {
      const updated = await authService.adminReviewProvider({
        adminId: req.user.id,
        providerId: req.params.id,
        decision: 'Approved',
        originHint: extractRequestOrigin(req)
      });
      emitToUser(updated.id, 'provider:status-updated', {
        approvalStatus: 'Approved',
        user: updated
      });
      return res.status(200).json({
        success: true,
        message: `${updated.name} has been approved and notified via email.`,
        provider: updated
      });
    } catch (err) {
      return next(err);
    }
  },

  async adminRejectProvider(req, res, next) {
    try {
      const updated = await authService.adminReviewProvider({
        adminId: req.user.id,
        providerId: req.params.id,
        decision: 'Rejected',
        reason: req.body?.reason,
        originHint: extractRequestOrigin(req)
      });
      emitToUser(updated.id, 'provider:status-updated', {
        approvalStatus: 'Rejected',
        rejectionReason: updated.rejectionReason,
        user: updated
      });
      return res.status(200).json({
        success: true,
        message: `Application for ${updated.name} was rejected and the applicant has been notified.`,
        provider: updated
      });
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
