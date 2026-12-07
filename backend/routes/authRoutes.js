import express from 'express';
import { authController } from '../controllers/authController.js';
import { protect } from '../middleware/protect.js';
import { authorize, requireApprovedProvider } from '../middleware/authorize.js';
import { uploadProviderDocuments, uploadUserAvatar } from '../middleware/upload.js';
import {
  loginRateLimiter,
  registerRateLimiter,
  verificationRateLimiter,
  forgotPasswordRateLimiter
} from '../middleware/rateLimiter.js';
import { UserModel, sanitizeUser } from '../models/User.js';
import { BookingModel } from '../models/Booking.js';

const router = express.Router();

function optionalProviderDocsUpload(req, res, next) {
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('multipart/form-data')) {
    return uploadProviderDocuments.array('documents', 5)(req, res, next);
  }
  return next();
}

// One-time private Super Admin bootstrap & invite-code-gated Admin registration
router.get('/admin-bootstrap-status', authController.adminBootstrapStatus);
router.post('/admin-bootstrap', registerRateLimiter, authController.adminBootstrap);
router.post('/register/admin', registerRateLimiter, authController.registerAdminWithInvite);

// Public authentication & recovery routes with rate limiting
router.post('/register/customer', registerRateLimiter, authController.registerCustomer);
router.post(
  '/register/provider',
  registerRateLimiter,
  optionalProviderDocsUpload,
  authController.registerProvider
);
router.post('/verify-email', verificationRateLimiter, authController.verifyEmail);
router.post('/resend-verification', verificationRateLimiter, authController.resendVerification);
router.post('/login', loginRateLimiter, authController.login);
router.post('/forgot-password', forgotPasswordRateLimiter, authController.forgotPassword);
router.post('/reset-password', verificationRateLimiter, authController.resetPassword);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

// Publicly viewable profile avatars (never private verification documents!)
router.get('/avatars/:filename', authController.streamAvatar);

// Protected current user, profile, avatar & provider verification routes
router.get('/me', protect, authController.me);
router.patch('/profile', protect, authController.updateProfile);
router.post(
  '/avatar',
  protect,
  uploadUserAvatar.single('avatar'),
  authController.uploadAvatar
);
router.post('/change-password', protect, authController.changePassword);
router.get('/provider-status', protect, authorize('Provider'), authController.providerStatus);
router.post(
  '/provider/verification',
  protect,
  authorize('Provider'),
  optionalProviderDocsUpload,
  authController.submitProviderVerification
);

export default router;

// Role-based access control (RBAC) routes
export const rbacRouter = express.Router();

rbacRouter.get(
  '/customer/overview',
  protect,
  authorize('Customer'),
  (req, res) => {
    return res.status(200).json({
      success: true,
      role: req.user.role,
      message: 'Customer portal access granted.',
      user: req.user
    });
  }
);

rbacRouter.get(
  '/provider/overview',
  protect,
  authorize('Provider'),
  (req, res) => {
    return res.status(200).json({
      success: true,
      role: req.user.role,
      approvalStatus: req.user.approvalStatus,
      verificationStatus: req.user.verificationStatus,
      verificationStage: req.user.verificationStage,
      isVerified: req.user.isVerified,
      message:
        req.user.approvalStatus === 'Approved'
          ? 'Provider account approved and active.'
          : req.user.approvalStatus === 'Rejected'
            ? 'Provider application rejected.'
            : 'Application Status: Pending Approval.',
      user: req.user
    });
  }
);

// Only Admin-approved providers can receive or manage customer bookings
rbacRouter.get(
  '/provider/bookings',
  protect,
  authorize('Provider'),
  requireApprovedProvider,
  async (req, res, next) => {
    try {
      const bookings = await BookingModel.findByProviderId(req.user.id);
      return res.status(200).json({
        success: true,
        message: 'Provider booking workspace active for approved partners.',
        bookings,
        user: req.user
      });
    } catch (err) {
      return next(err);
    }
  }
);

// Resource ownership validation + block self role-escalation & self wallet tampering
rbacRouter.get('/users/:id/profile', protect, async (req, res, next) => {
  try {
    if (req.user.id !== req.params.id && req.user.role !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own profile.'
      });
    }
    const targetUser = await UserModel.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }
    return res.status(200).json({
      success: true,
      user: sanitizeUser(targetUser)
    });
  } catch (err) {
    return next(err);
  }
});

rbacRouter.patch('/users/:id/role', protect, (_req, res) => {
  return res.status(403).json({
    success: false,
    message: 'Users are not permitted to change their own role.'
  });
});

rbacRouter.patch('/users/:id/verify', protect, (_req, res) => {
  return res.status(403).json({
    success: false,
    message: 'Providers cannot self-verify. Admin approval is required.'
  });
});
