// routes/users.js - ENHANCED WITH ACTUAL FILE UPLOAD FUNCTIONALITY
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect, restrictTo } = require('../middleware/auth');
const User = require('../models/User');

// ===== MULTER CONFIGURATION FOR PROFILE IMAGE UPLOADS =====
// Ensure uploads directory exists
const profileUploadsDir = path.join(__dirname, '../uploads/profile-images');
if (!fs.existsSync(profileUploadsDir)) {
  fs.mkdirSync(profileUploadsDir, { recursive: true });
}

// Configure multer for profile image uploads
const profileImageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, profileUploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `profile-${req.user._id}-${Date.now()}-${Math.random().toString(36).substring(7)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const uploadProfileImage = multer({
  storage: profileImageStorage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit for profile images
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files (JPEG, PNG, GIF) are allowed for profile pictures'));
    }
  }
});

// Error handling middleware for multer
const handleMulterError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 5MB.'
      });
    }
  }
  next(error);
};

// @route   GET /api/users/profile
// @desc    Get current user profile
// @access  Private
router.get('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        profileImage: user.profileImage,
        role: user.role,
        rating: user.rating,
        totalRides: user.totalRides,
        completedRides: user.completedRides,
        cancelledRides: user.cancelledRides,
        wallet: user.wallet,
        accountStatus: user.accountStatus,
        twoFactorEnabled: user.twoFactorEnabled,
        driverInfo: user.driverInfo,
        profileComplete: user.profileComplete,
        profileScore: user.profileScore,
        profileCompletion: user.profileCompletion,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('❌ Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profile'
    });
  }
});

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', protect, async (req, res) => {
  try {
    const { fullName, phone, address } = req.body;
    
    const updateData = {};
    if (fullName !== undefined) updateData.fullName = fullName;
    if (phone !== undefined) updateData.phone = phone;
    if (address !== undefined) updateData.address = address;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    );
    
    // Profile completion is now handled by pre-save middleware in User model
    
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        profileImage: user.profileImage,
        role: user.role,
        profileComplete: user.profileComplete,
        profileScore: user.profileScore,
        profileCompletion: user.profileCompletion
      }
    });
  } catch (error) {
    console.error('❌ Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
});

// @route   POST /api/users/upload-profile-image
// @desc    Upload user profile image - ACTUAL FILE UPLOAD
// @access  Private
router.post('/upload-profile-image', 
  protect, 
  uploadProfileImage.single('profileImage'), // Handle single file upload
  handleMulterError,
  async (req, res) => {
    try {
      console.log('📤 Upload profile image request received');
      console.log('📦 File:', req.file);
      console.log('📦 Body:', req.body);

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No image file uploaded'
        });
      }

      const user = await User.findById(req.user._id);
      
      // Save the actual file information
      user.profileImage = {
        url: `/uploads/profile-images/${req.file.filename}`,
        originalName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        publicId: `profile-${req.user._id}`,
        uploadedAt: new Date()
      };

      await user.save();

      console.log(`🖼️ Profile image uploaded: ${user.email} - ${req.file.originalname}`);

      res.status(200).json({
        success: true,
        message: 'Profile image updated successfully',
        profileImage: user.profileImage
      });

    } catch (error) {
      console.error('❌ Upload profile image error:', error);
      
      // Clean up uploaded file if there was an error
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      res.status(500).json({
        success: false,
        message: 'Failed to upload profile image',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
);

// @route   PATCH /api/users/profile/completion
// @desc    Update profile completion status
// @access  Private
router.patch('/profile/completion', protect, async (req, res) => {
  try {
    const { profileComplete } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profileComplete },
      { new: true }
    );
    
    res.status(200).json({
      success: true,
      message: 'Profile completion status updated',
      profileComplete: user.profileComplete
    });
  } catch (error) {
    console.error('❌ Update completion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile completion'
    });
  }
});

// @route   GET /api/users/profile/status
// @desc    Get profile completion status
// @access  Private
router.get('/profile/status', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    const completionStatus = {
      personalInfo: user.profileCompletion.personalInfo,
      contactInfo: user.profileCompletion.contactInfo,
      paymentMethod: user.profileCompletion.paymentMethod,
      verified: user.profileCompletion.verified,
      vehicleInfo: user.profileCompletion.vehicleInfo,
      documents: user.profileCompletion.documents,
      profileComplete: user.profileComplete,
      profileScore: user.profileScore
    };
    
    res.status(200).json({
      success: true,
      completionStatus
    });
  } catch (error) {
    console.error('❌ Get profile status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile status'
    });
  }
});

// @route   PUT /api/users/change-password
// @desc    Change user password
// @access  Private
router.put('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    const user = await User.findById(req.user._id).select('+password');

    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    console.log(`🔑 Password changed: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('❌ Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to change password',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Helper function to calculate profile completion (kept for backward compatibility)
const calculateProfileCompletion = async (user) => {
  const requiredFields = [
    { field: 'fullName', weight: 30 },
    { field: 'email', weight: 40 },
    { field: 'phone', weight: 30 },
    { field: 'address', weight: 0 }
  ];
  
  let score = 0;
  let completion = {};
  
  requiredFields.forEach(({ field, weight }) => {
    const isComplete = user[field] && user[field].trim() !== '';
    completion[field] = isComplete;
    
    if (isComplete) {
      score += weight;
    }
  });
  
  const isFullyComplete = score >= 80;
  
  await User.findByIdAndUpdate(user._id, {
    profileScore: score,
    profileComplete: isFullyComplete,
    'profileCompletion.personalInfo': completion.fullName,
    'profileCompletion.contactInfo': completion.email && completion.phone
  });
  
  return { score, isFullyComplete, completion };
};

// @route   DELETE /api/users/account
// @desc    Delete user account permanently
// @access  Private
router.delete('/account', protect, async (req, res) => {
  try {
    const { password, confirmDelete } = req.body;

    // Validate confirmation
    if (confirmDelete !== 'DELETE_MY_ACCOUNT') {
      return res.status(400).json({
        success: false,
        message: 'Please confirm account deletion by typing "DELETE_MY_ACCOUNT"'
      });
    }

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify password
    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required to delete account'
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid password'
      });
    }

    // Check for active rides
    const Ride = require('../models/Ride');
    const activeRides = await Ride.find({
      $or: [
        { rider: user._id },
        { driver: user._id }
      ],
      status: { $in: ['pending', 'accepted', 'arriving', 'arrived', 'started'] }
    });

    if (activeRides.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete account with active rides. Please complete or cancel all rides first.',
        activeRidesCount: activeRides.length
      });
    }

    // Check wallet balance
    if (user.wallet.balance > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete account with positive wallet balance. Please withdraw all funds first.',
        balance: user.wallet.balance
      });
    }

    // Soft delete approach - mark as deleted instead of hard delete
    // This preserves data integrity and allows recovery if needed
    user.accountStatus = 'deleted';
    user.email = `deleted_${Date.now()}_${user.email}`;
    user.phone = `deleted_${user.phone}`;
    user.fullName = 'Deleted User';
    user.address = '';
    user.profileImage = undefined;
    user.wallet.balance = 0;
    user.wallet.isActive = false;

    // Clear sensitive data
    user.password = 'deleted_account';
    user.twoFactorSecret = undefined;
    user.twoFactorBackupCodes = [];
    user.passwordResetToken = undefined;
    user.passwordResetCode = undefined;

    await user.save();

    console.log(`🗑️ Account deleted: ${req.user.email} (${user._id})`);

    res.status(200).json({
      success: true,
      message: 'Account has been successfully deleted. You will be logged out.',
      deleted: true
    });

  } catch (error) {
    console.error('❌ Account deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete account',
      error: error.message
    });
  }
});

// @route   GET /api/users/stats
// @desc    Get platform statistics (Admin only)
// @access  Private (Admin only)
router.get('/stats', protect, restrictTo('admin'), async (req, res) => {
  try {
    // Get user counts by role
    const userStats = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $eq: ['$accountStatus', 'active'] }, 1, 0] }
          }
        }
      }
    ]);

    // Get driver statistics
    const driverStats = await User.aggregate([
      { $match: { role: 'driver' } },
      {
        $group: {
          _id: null,
          totalDrivers: { $sum: 1 },
          activeDrivers: {
            $sum: { $cond: [{ $eq: ['$driverInfo.isOnline', true] }, 1, 0] }
          },
          verifiedDrivers: {
            $sum: { $cond: [{ $eq: ['$driverInfo.isVerified', true] }, 1, 0] }
          }
        }
      }
    ]);

    const stats = {
      totalUsers: userStats.reduce((sum, stat) => sum + stat.count, 0),
      activeUsers: userStats.reduce((sum, stat) => sum + stat.active, 0),
      totalDrivers: driverStats[0]?.totalDrivers || 0,
      activeDrivers: driverStats[0]?.activeDrivers || 0,
      verifiedDrivers: driverStats[0]?.verifiedDrivers || 0,
      totalRiders: userStats.find(stat => stat._id === 'rider')?.count || 0,
      totalAdmins: userStats.find(stat => stat._id === 'admin')?.count || 0
    };

    res.status(200).json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('❌ Get user stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user statistics'
    });
  }
});

module.exports = router;