// backend/utils/jwtUtils.js - ENHANCED JWT HANDLING
const jwt = require('jsonwebtoken');

class JWTUtils {
  // Generate Access Token (short-lived)
  generateAccessToken(userId, role) {
    return jwt.sign(
      { 
        id: userId,
        role,
        type: 'access'
      },
      process.env.JWT_SECRET,
      { 
        expiresIn: process.env.JWT_EXPIRE || '7d',
        issuer: 'rideshare-api',
        audience: 'rideshare-app'
      }
    );
  }

  // Generate Refresh Token (long-lived)
  generateRefreshToken(userId) {
    return jwt.sign(
      { 
        id: userId,
        type: 'refresh'
      },
      process.env.JWT_SECRET,
      { 
        expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d',
        issuer: 'rideshare-api',
        audience: 'rideshare-app'
      }
    );
  }

  // Generate Token Pair
  generateTokens(userId, role) {
    return {
      accessToken: this.generateAccessToken(userId, role),
      refreshToken: this.generateRefreshToken(userId)
    };
  }

  // Verify Token
  verifyToken(token, type = 'access') {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        issuer: 'rideshare-api',
        audience: 'rideshare-app'
      });

      // Check token type
      if (decoded.type !== type) {
        throw new Error('Invalid token type');
      }

      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  // Decode without verification (for debugging)
  decodeToken(token) {
    return jwt.decode(token);
  }
}

module.exports = new JWTUtils();