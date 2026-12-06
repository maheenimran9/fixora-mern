import { verifyAccessToken } from '../utils/generateToken.js';
import { UserModel, sanitizeUser } from '../models/User.js';

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.'
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.'
      });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Session token is invalid or expired.'
      });
    }

    const user = await UserModel.findById(decoded.sub);
    if (!user || user.isActive === false) {
      return res.status(401).json({
        success: false,
        message: 'Account is unavailable or deactivated.'
      });
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
}
