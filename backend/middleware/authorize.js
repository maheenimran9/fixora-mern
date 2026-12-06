export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to access this resource.'
      });
    }

    return next();
  };
}

export function requireApprovedProvider(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  if (req.user.role !== 'Provider') {
    return res.status(403).json({
      success: false,
      message: 'Provider account required.'
    });
  }

  if (req.user.approvalStatus !== 'Approved' || !req.user.isVerified) {
    return res.status(403).json({
      success: false,
      code: 'PROVIDER_NOT_APPROVED',
      approvalStatus: req.user.approvalStatus,
      message:
        req.user.approvalStatus === 'Rejected'
          ? 'Your provider application was rejected and cannot receive customer bookings.'
          : 'Your provider application is still pending Admin approval. You cannot accept customer bookings yet.'
    });
  }

  return next();
}
