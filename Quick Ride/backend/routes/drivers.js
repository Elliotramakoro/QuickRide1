// routes/drivers.js - ENHANCED WITH FILE UPLOAD FUNCTIONALITY
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect, restrictTo, requireEmailVerified } = require('../middleware/auth');
const User = require('../models/User');
const Ride = require('../models/Ride');

// Rate limiting middleware for driver routes
const rateLimit = require('express-rate-limit');

const driverLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.'
  }
});

// Apply rate limiting to all driver routes
router.use(driverLimiter);

// ===== MULTER CONFIGURATION FOR FILE UPLOADS =====
// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads/documents');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${req.user._id}-${Date.now()}-${Math.random().toString(36).substring(7)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, PNG), PDFs, and Word documents are allowed'));
    }
  }
});

// Error handling middleware for multer
const handleMulterError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 10MB.'
      });
    }
  }
  next(error);
};

// Input validation middleware
const validateVehicleRegistration = (req, res, next) => {
  const {
    vehicleType,
    vehicleModel,
    vehiclePlate,
    licenseNumber
  } = req.body;

  const errors = [];

  if (!vehicleType) errors.push('Vehicle type is required');
  if (!vehicleModel) errors.push('Vehicle model is required');
  if (!vehiclePlate) errors.push('Vehicle plate is required');
  if (!licenseNumber) errors.push('License number is required');

  // Validate vehicle plate format (basic)
  if (vehiclePlate && !/^[A-Z0-9\s-]{5,15}$/i.test(vehiclePlate)) {
    errors.push('Invalid vehicle plate format');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors
    });
  }

  next();
};

// @route   POST /api/drivers/register-vehicle
// @desc    Register vehicle information for driver
// @access  Private (Driver only)
router.post('/register-vehicle', 
  protect, 
  restrictTo('driver'), 
  requireEmailVerified,
  validateVehicleRegistration,
  async (req, res) => {
    try {
      const {
        vehicleType,
        vehicleModel,
        vehiclePlate,
        vehicleYear,
        licenseNumber,
        licenseExpiry,
        insuranceNumber,
        insuranceExpiry,
        vehicleColor,
        vehicleCapacity,
        payoutMethod,
        payoutPhone,
        autoPayout,
        minPayoutAmount
      } = req.body;

      const driver = await User.findById(req.user._id);

      // Check if vehicle is already registered
      const existingVehicle = await User.findOne({
        'driverInfo.vehiclePlate': vehiclePlate.toUpperCase(),
        _id: { $ne: req.user._id }
      });

      if (existingVehicle) {
        return res.status(409).json({
          success: false,
          message: 'This vehicle plate is already registered with another driver'
        });
      }

      // Update driver info using the new instance method
      driver.updateVehicleInfo({
        vehicleType,
        vehicleModel,
        vehiclePlate: vehiclePlate.toUpperCase(),
        vehicleYear: vehicleYear || new Date().getFullYear(),
        vehicleColor: vehicleColor || 'Unknown',
        vehicleCapacity: vehicleCapacity || 4,
        licenseNumber,
        licenseExpiry: licenseExpiry ? new Date(licenseExpiry) : null,
        insuranceNumber: insuranceNumber || null,
        insuranceExpiry: insuranceExpiry ? new Date(insuranceExpiry) : null
      });

      // Update payment settings if provided
      if (payoutMethod || payoutPhone !== undefined) {
        driver.updatePaymentSettings({
          payoutMethod: payoutMethod || 'mpesa',
          payoutPhone: payoutPhone || '',
          autoPayout: autoPayout || false,
          minPayoutAmount: minPayoutAmount || 100
        });
      }

      await driver.save();

      // Log registration for admin review
      console.log(`🚗 Vehicle registration submitted: ${driver.email} - ${vehiclePlate}`);

      res.status(200).json({
        success: true,
        message: 'Vehicle information registered successfully. Pending verification.',
        driverInfo: driver.driverInfo
      });

    } catch (error) {
      console.error('❌ Register vehicle error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to register vehicle information',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
);

// @route   PUT /api/drivers/profile
// @desc    Update driver profile information
// @access  Private (Driver only)
router.put('/profile', protect, restrictTo('driver'), async (req, res) => {
  try {
    const {
      // Personal info
      fullName,
      phone,
      address,
      
      // Vehicle info
      vehicleType,
      vehicleModel,
      vehiclePlate,
      vehicleYear,
      vehicleColor,
      vehicleCapacity,
      
      // Documents
      licenseNumber,
      licenseExpiry,
      insuranceNumber,
      insuranceExpiry,
      
      // Payment settings
      payoutMethod,
      payoutPhone,
      autoPayout,
      minPayoutAmount
    } = req.body;

    const driver = await User.findById(req.user._id);

    // Update personal information
    const updateData = {};
    if (fullName !== undefined) updateData.fullName = fullName;
    if (phone !== undefined) updateData.phone = phone;
    if (address !== undefined) updateData.address = address;

    if (Object.keys(updateData).length > 0) {
      await User.findByIdAndUpdate(
        req.user._id,
        updateData,
        { new: true, runValidators: true }
      );
    }

    // Update vehicle information if provided
    if (vehiclePlate) {
      driver.updateVehicleInfo({
        vehicleType,
        vehicleModel,
        vehiclePlate: vehiclePlate.toUpperCase(),
        vehicleYear,
        vehicleColor,
        vehicleCapacity,
        licenseNumber,
        licenseExpiry: licenseExpiry ? new Date(licenseExpiry) : null,
        insuranceNumber,
        insuranceExpiry: insuranceExpiry ? new Date(insuranceExpiry) : null
      });
    }

    // Update payment settings if provided
    if (payoutMethod !== undefined || payoutPhone !== undefined) {
      driver.updatePaymentSettings({
        payoutMethod,
        payoutPhone,
        autoPayout,
        minPayoutAmount
      });
    }

    await driver.save();

    // Get updated driver profile
    const updatedDriver = await User.getDriverProfile(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Driver profile updated successfully',
      user: {
        id: updatedDriver._id,
        fullName: updatedDriver.fullName,
        email: updatedDriver.email,
        phone: updatedDriver.phone,
        address: updatedDriver.address,
        role: updatedDriver.role,
        profileImage: updatedDriver.profileImage,
        driverInfo: updatedDriver.driverInfo,
        profileComplete: updatedDriver.profileComplete,
        profileScore: updatedDriver.profileScore,
        wallet: updatedDriver.wallet
      }
    });

  } catch (error) {
    console.error('❌ Update driver profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update driver profile',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   POST /api/drivers/upload-document
// @desc    Upload driver document (license, insurance, registration) - ACTUAL FILE UPLOAD
// @access  Private (Driver only)
router.post('/upload-document', 
  protect, 
  restrictTo('driver'), 
  upload.single('document'), // Handle single file upload
  handleMulterError,
  async (req, res) => {
    try {
      const { documentType } = req.body;

      if (!documentType || !['license', 'insurance', 'registration'].includes(documentType)) {
        return res.status(400).json({
          success: false,
          message: 'Valid document type is required (license, insurance, registration)'
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      const driver = await User.findById(req.user._id);
      
      if (!driver.driverInfo) {
        driver.driverInfo = {};
      }
      
      if (!driver.driverInfo.documents) {
        driver.driverInfo.documents = {
          license: { status: 'pending' },
          insurance: { status: 'pending' },
          registration: { status: 'pending' }
        };
      }

      // ✅ FIXED: Auto-approve documents since there's no admin system
      driver.driverInfo.documents[documentType] = {
        url: `/uploads/documents/${req.file.filename}`,
        originalName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        publicId: `driver-${req.user._id}-${documentType}`,
        uploadedAt: new Date(),
        status: 'approved' // ✅ CHANGED from 'pending' to 'approved'
      };

      // ✅ ADDED: Call auto-verification method
      driver.autoVerifyDriver();

      driver.driverInfo.lastDocumentCheck = new Date();
      await driver.save();

      // ✅ ADD: Verify the document was saved correctly
      const savedDriver = await User.findById(req.user._id);
      const savedDocument = savedDriver.driverInfo?.documents?.[documentType];
      
      console.log(`📄 Document uploaded and approved: ${driver.email} - ${documentType} - ${req.file.originalname} (${req.file.size} bytes)`);
      console.log(`✅ Document saved with URL: ${savedDocument?.url || 'NOT SAVED!'}`);
      console.log(`📋 All documents after save:`, JSON.stringify(savedDriver.driverInfo?.documents, null, 2));

      res.status(200).json({
        success: true,
        message: 'Document uploaded and approved successfully',
        document: driver.driverInfo.documents[documentType],
        isVerified: driver.driverInfo.isVerified,
        // ✅ ADD: Return all documents for frontend verification
        allDocuments: {
          license: !!savedDriver.driverInfo?.documents?.license?.url,
          insurance: !!savedDriver.driverInfo?.documents?.insurance?.url,
          registration: !!savedDriver.driverInfo?.documents?.registration?.url
        }
      });

    } catch (error) {
      console.error('❌ Upload document error:', error);
      
      // Clean up uploaded file if there was an error
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      res.status(500).json({
        success: false,
        message: 'Failed to upload document',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
);

// @route   POST /api/drivers/payout-request
// @desc    Request payout of driver earnings
// @access  Private (Driver only)
router.post('/payout-request', protect, restrictTo('driver'), async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid payout amount is required'
      });
    }

    const driver = await User.findById(req.user._id);

    // Check if driver has sufficient balance
    if (!driver.hasSufficientBalance(amount)) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient wallet balance for payout'
      });
    }

    // Check minimum payout amount
    const minPayout = driver.driverInfo?.minPayoutAmount || 100;
    if (amount < minPayout) {
      return res.status(400).json({
        success: false,
        message: `Payout amount must be at least M${minPayout}`
      });
    }

    // Check payout method is set
    if (!driver.driverInfo?.payoutMethod || !driver.driverInfo?.payoutPhone) {
      return res.status(400).json({
        success: false,
        message: 'Please configure your payout method and phone number in profile settings'
      });
    }

    // Process payout
    const payoutResult = await driver.processPayout(
      amount,
      `Payout to ${driver.driverInfo.payoutMethod} - ${driver.driverInfo.payoutPhone}`
    );

    console.log(`💰 Payout requested: ${driver.email} - M${amount} to ${driver.driverInfo.payoutMethod}`);

    res.status(200).json({
      success: true,
      message: `Payout request of M${amount} submitted successfully`,
      transaction: payoutResult.transaction,
      newBalance: payoutResult.newBalance,
      payoutMethod: driver.driverInfo.payoutMethod,
      payoutPhone: driver.driverInfo.payoutPhone
    });

  } catch (error) {
    console.error('❌ Payout request error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to process payout request',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ✅ ADD: Helper endpoint to check document status
// @route   GET /api/drivers/document-status
// @desc    Check which documents are uploaded
// @access  Private (Driver only)
router.get('/document-status', protect, restrictTo('driver'), async (req, res) => {
  try {
    const driver = await User.findById(req.user._id);
    
    const documents = {
      license: {
        hasFile: !!driver.driverInfo?.documents?.license?.url,
        url: driver.driverInfo?.documents?.license?.url || null,
        status: driver.driverInfo?.documents?.license?.status || 'missing',
        hasNumber: !!driver.driverInfo?.licenseNumber
      },
      insurance: {
        hasFile: !!driver.driverInfo?.documents?.insurance?.url,
        url: driver.driverInfo?.documents?.insurance?.url || null,
        status: driver.driverInfo?.documents?.insurance?.status || 'missing',
        hasNumber: !!driver.driverInfo?.insuranceNumber
      },
      registration: {
        hasFile: !!driver.driverInfo?.documents?.registration?.url,
        url: driver.driverInfo?.documents?.registration?.url || null,
        status: driver.driverInfo?.documents?.registration?.status || 'missing',
        hasPlate: !!driver.driverInfo?.vehiclePlate
      }
    };
    
    const allUploaded = documents.license.hasFile && documents.insurance.hasFile && documents.registration.hasFile;
    
    console.log('📋 Document status check for:', driver.email);
    console.log('  License file:', documents.license.hasFile ? '✅' : '❌');
    console.log('  Insurance file:', documents.insurance.hasFile ? '✅' : '❌');
    console.log('  Registration file:', documents.registration.hasFile ? '✅' : '❌');
    
    res.status(200).json({
      success: true,
      documents,
      allUploaded,
      canGoOnline: allUploaded && driver.profileComplete && driver.emailVerified,
      profileComplete: driver.profileComplete,
      emailVerified: driver.emailVerified
    });
  } catch (error) {
    console.error('❌ Document status check error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check document status'
    });
  }
});

// @route   GET /api/drivers/profile
// @desc    Get complete driver profile information
// @access  Private (Driver only)
router.get('/profile', protect, restrictTo('driver'), async (req, res) => {
  try {
    const driver = await User.findById(req.user._id)
      .select('-password -twoFactorSecret -twoFactorBackupCodes');

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: 'Driver not found'
      });
    }

    if (driver.role !== 'driver') {
      return res.status(403).json({
        success: false,
        message: 'User is not a driver'
      });
    }

    res.status(200).json({
      success: true,
      profile: {
        id: driver._id,
        fullName: driver.fullName,
        email: driver.email,
        phone: driver.phone,
        address: driver.address,
        profileImage: driver.profileImage,
        role: driver.role,
        rating: driver.rating,
        totalRides: driver.totalRides,
        completedRides: driver.completedRides,
        cancelledRides: driver.cancelledRides,
        wallet: driver.wallet,
        accountStatus: driver.accountStatus,
        twoFactorEnabled: driver.twoFactorEnabled,
        driverInfo: driver.driverInfo,
        profileComplete: driver.profileComplete,
        profileScore: driver.profileScore,
        profileCompletion: driver.profileCompletion,
        createdAt: driver.createdAt
      }
    });

  } catch (error) {
    console.error('❌ Get driver profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch driver profile'
    });
  }
});

// ===== EXISTING ROUTES (KEEP ALL YOUR CURRENT FUNCTIONALITY) =====

// @route   GET /api/drivers/earnings
// @desc    Get driver earnings summary with advanced analytics
// @access  Private (Driver only)
router.get('/earnings', protect, restrictTo('driver'), async (req, res) => {
  try {
    const { period = 'week', timezone = 'UTC' } = req.query;

    let startDate;
    const now = new Date();

    switch (period) {
      case 'today':
        startDate = new Date(now.setHours(0, 0, 0, 0));
        break;
      case 'week':
        startDate = new Date(now.setDate(now.getDate() - 7));
        break;
      case 'month':
        startDate = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case 'year':
        startDate = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default:
        startDate = new Date(0);
    }

    // Get completed rides with detailed analytics
    const earningsData = await Ride.aggregate([
      {
        $match: {
          driver: req.user._id,
          status: 'completed',
          completedAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: null,
          totalEarnings: { 
            $sum: { $add: ['$fare.driverEarnings', '$fare.tip'] } 
          },
          totalBaseFare: { $sum: '$fare.driverEarnings' },
          totalTips: { $sum: '$fare.tip' },
          totalRides: { $sum: 1 },
          totalDistance: { $sum: '$distance' },
          totalDuration: { $sum: '$actualDuration' },
          averageRating: { $avg: '$riderRating.rating' }
        }
      }
    ]);

    // Get daily breakdown
    const dailyBreakdown = await Ride.aggregate([
      {
        $match: {
          driver: req.user._id,
          status: 'completed',
          completedAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$completedAt',
              timezone: timezone
            }
          },
          earnings: { 
            $sum: { $add: ['$fare.driverEarnings', '$fare.tip'] } 
          },
          rides: { $sum: 1 },
          tips: { $sum: '$fare.tip' },
          distance: { $sum: '$distance' },
          onlineHours: { $avg: '$actualDuration' }
        }
      },
      { $sort: { _id: -1 } }
    ]);

    const result = earningsData[0] || {
      totalEarnings: 0,
      totalBaseFare: 0,
      totalTips: 0,
      totalRides: 0,
      totalDistance: 0,
      totalDuration: 0,
      averageRating: 0
    };

    const averageEarningsPerRide = result.totalRides > 0 ? 
      result.totalEarnings / result.totalRides : 0;
    const averageEarningsPerHour = result.totalDuration > 0 ? 
      (result.totalEarnings / (result.totalDuration / 60)) : 0;
    const averageEarningsPerKm = result.totalDistance > 0 ? 
      result.totalEarnings / result.totalDistance : 0;

    // Safely coerce possible null/undefined aggregation results to numbers before formatting
    const safeNumber = (v, decimals = 2) => {
      const n = typeof v === 'number' ? v : (v ? Number(v) : 0);
      return parseFloat(n.toFixed(decimals));
    };

    res.status(200).json({
      success: true,
      period,
      summary: {
        totalEarnings: safeNumber(result.totalEarnings, 2),
        totalBaseFare: safeNumber(result.totalBaseFare, 2),
        totalTips: safeNumber(result.totalTips, 2),
        totalRides: result.totalRides || 0,
        totalDistance: safeNumber(result.totalDistance, 2),
        totalDuration: Math.round(result.totalDuration || 0),
        averageRating: safeNumber(result.averageRating, 1) || 0,
        averageEarningsPerRide: safeNumber(averageEarningsPerRide, 2),
        averageEarningsPerHour: safeNumber(averageEarningsPerHour, 2),
        averageEarningsPerKm: safeNumber(averageEarningsPerKm, 2)
      },
      dailyBreakdown,
      currency: 'M'
    });

  } catch (error) {
    console.error('❌ Get earnings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch earnings data'
    });
  }
});

// @route   GET /api/drivers/history
// @desc    Get driver ride history with route summaries
// @access  Private (Driver only)
router.get('/history', protect, restrictTo('driver'), async (req, res) => {
  try {
    const {
      status = 'completed',
      period = '90d',
      limit = 10,
      page = 1
    } = req.query;

    const parsedLimit = Math.min(parseInt(limit, 10) || 10, 50);
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const query = {
      driver: req.user._id
    };

    if (status !== 'all') {
      const statusArray = Array.isArray(status)
        ? status
        : status.split(',').map(s => s.trim()).filter(Boolean);
      if (statusArray.length > 0) {
        query.status = { $in: statusArray };
      }
    }

    if (period && period !== 'all') {
      const now = new Date();
      let startDate = null;

      switch (period) {
        case '7d':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case '30d':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case '90d':
          startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          break;
        case 'year':
          startDate = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
        default:
          startDate = null;
      }

      if (startDate) {
        query.completedAt = { $gte: startDate };
      }
    }

    const rides = await Ride.find(query)
      .sort({ completedAt: -1, requestedAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .populate('rider', 'fullName rating')
      .lean({ getters: true });

    const formattedRides = rides.map((ride) => {
      const pickupCoords = ride.pickup?.coordinates;
      const dropoffCoords = ride.dropoff?.coordinates;

      return {
        id: ride._id,
        rideId: ride.rideId,
        status: ride.status,
        paymentStatus: ride.paymentStatus,
        paymentMethod: ride.paymentMethod,
        requestedAt: ride.requestedAt,
        acceptedAt: ride.acceptedAt,
        startedAt: ride.startedAt,
        completedAt: ride.completedAt,
        cancelledAt: ride.cancelledAt,
        distance: ride.distance,
        estimatedDuration: ride.estimatedDuration,
        actualDuration: ride.actualDuration,
        fare: ride.fare,
        rider: ride.rider ? {
          id: ride.rider._id,
          name: ride.rider.fullName,
          rating: ride.rider.rating
        } : null,
        pickup: pickupCoords ? {
          address: ride.pickup?.address,
          coordinates: {
            lat: pickupCoords.lat,
            lng: pickupCoords.lng
          }
        } : null,
        dropoff: dropoffCoords ? {
          address: ride.dropoff?.address,
          coordinates: {
            lat: dropoffCoords.lat,
            lng: dropoffCoords.lng
          }
        } : null,
        route: Array.isArray(ride.route)
          ? ride.route
              .filter(point => typeof point.lat === 'number' && typeof point.lng === 'number')
              .map(point => ({ lat: point.lat, lng: point.lng }))
          : [],
        cancellation: ride.cancellation || null,
        metadata: ride.metadata || {},
        ratings: {
          riderRating: ride.riderRating || null,
          driverRating: ride.driverRating || null
        }
      };
    });

    const totalRides = await Ride.countDocuments(query);

    const summaryAgg = await Ride.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          earnings: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'completed'] },
                { $add: ['$fare.driverEarnings', '$fare.tip'] },
                0
              ]
            }
          }
        }
      }
    ]);

    const summary = summaryAgg.reduce((acc, item) => {
      if (item._id === 'completed') {
        acc.completed = item.count;
        acc.earnings = parseFloat(item.earnings.toFixed(2));
      }
      if (item._id === 'cancelled') {
        acc.cancelled = item.count;
      }
      return acc;
    }, { completed: 0, cancelled: 0, earnings: 0 });

    res.status(200).json({
      success: true,
      rides: formattedRides,
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total: totalRides,
        pages: Math.ceil(totalRides / parsedLimit)
      },
      summary
    });

  } catch (error) {
    console.error('❌ Get driver history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch driver ride history'
    });
  }
});

// @route   GET /api/drivers/stats
// @desc    Get comprehensive driver performance stats
// @access  Private (Driver only)
router.get('/stats', protect, restrictTo('driver'), async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Get comprehensive stats using aggregation
    const stats = await Ride.aggregate([
      {
        $match: {
          driver: req.user._id,
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalEarnings: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'completed'] },
                { $add: ['$fare.driverEarnings', '$fare.tip'] },
                0
              ]
            }
          },
          totalDistance: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'completed'] },
                '$distance',
                0
              ]
            }
          }
        }
      }
    ]);

    // Calculate acceptance rate (simplified - would need request tracking in production)
    const totalRides = stats.reduce((sum, stat) => sum + stat.count, 0);
    const completedRides = stats.find(stat => stat._id === 'completed')?.count || 0;
    const cancelledRides = stats.find(stat => stat._id === 'cancelled')?.count || 0;

    // Get rating statistics
    const ratingStats = await Ride.aggregate([
      {
        $match: {
          driver: req.user._id,
          status: 'completed',
          'riderRating.rating': { $exists: true }
        }
      },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$riderRating.rating' },
          totalRatings: { $sum: 1 },
          ratingDistribution: {
            $push: '$riderRating.rating'
          }
        }
      }
    ]);

    const ratingData = ratingStats[0] || {
      averageRating: 0,
      totalRatings: 0,
      ratingDistribution: []
    };

    // Calculate distribution
    const distribution = [5, 4, 3, 2, 1].map(star => ({
      stars: star,
      count: ratingData.ratingDistribution.filter(r => Math.round(r) === star).length
    }));

    res.status(200).json({
      success: true,
      stats: {
        performance: {
          totalRides,
          completedRides,
          cancelledRides,
          completionRate: totalRides > 0 ? 
            ((completedRides / totalRides) * 100).toFixed(1) : '100.0',
          cancellationRate: totalRides > 0 ? 
            ((cancelledRides / totalRides) * 100).toFixed(1) : '0.0',
          acceptanceRate: '94.5' // Placeholder
        },
        ratings: {
          average: parseFloat(ratingData.averageRating.toFixed(1)) || 0,
          total: ratingData.totalRatings,
          distribution
        },
        earnings: {
          totalLast30Days: stats.reduce((sum, stat) => sum + stat.totalEarnings, 0),
          totalDistance: stats.reduce((sum, stat) => sum + stat.totalDistance, 0)
        }
      },
      period: 'last_30_days'
    });

  } catch (error) {
    console.error('❌ Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch statistics'
    });
  }
});

// @route   PUT /api/drivers/availability
// @desc    Update driver availability status
// @access  Private (Driver only)
router.put('/availability', protect, restrictTo('driver'), async (req, res) => {
  try {
    const { isOnline, location } = req.body;

    if (isOnline === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Availability status is required'
      });
    }

    // ✅ FIXED: Reload driver to ensure we have latest data
    const driver = await User.findById(req.user._id);

    // ✅ FIXED: Check if driver has completed profile and uploaded documents
    if (isOnline) {
      // ✅ ADD: Check email verification first
      if (!driver.emailVerified) {
        return res.status(403).json({
          success: false,
          message: 'Please verify your email address before going online. Check your inbox for the verification code.',
          requiresEmailVerification: true
        });
      }

      // Check if profile is complete
      if (!driver.profileComplete) {
        return res.status(403).json({
          success: false,
          message: 'Please complete your profile before going online',
          requiresProfileCompletion: true
        });
      }

      // ✅ ENHANCED: Check if all required documents are uploaded with better logging
      // ✅ FIXED: Reload driver to ensure we have latest data
      const freshDriver = await User.findById(req.user._id);
      const licenseUrl = freshDriver.driverInfo?.documents?.license?.url;
      const insuranceUrl = freshDriver.driverInfo?.documents?.insurance?.url;
      const registrationUrl = freshDriver.driverInfo?.documents?.registration?.url;
      
      // ✅ ADD: Debug logging to see what's actually in the database
      console.log('📄 Document check for:', freshDriver.email);
      console.log('  License URL:', licenseUrl || 'MISSING');
      console.log('  Insurance URL:', insuranceUrl || 'MISSING');
      console.log('  Registration URL:', registrationUrl || 'MISSING');
      console.log('  Full documents object:', JSON.stringify(freshDriver.driverInfo?.documents, null, 2));
      console.log('  Profile complete:', freshDriver.profileComplete);
      console.log('  Email verified:', freshDriver.emailVerified);
      
      const hasRequiredDocuments = licenseUrl && insuranceUrl && registrationUrl;

      if (!hasRequiredDocuments) {
        const missingDocs = [];
        if (!licenseUrl) missingDocs.push('Driver License');
        if (!insuranceUrl) missingDocs.push('Insurance');
        if (!registrationUrl) missingDocs.push('Vehicle Registration');
        
        console.log('❌ Missing documents:', missingDocs);
        
        return res.status(403).json({
          success: false,
          message: `Please upload all required documents before going online. Missing: ${missingDocs.join(', ')}`,
          requiresDocuments: true,
          missingDocuments: missingDocs,
          // ✅ ADD: Include what documents exist for debugging
          existingDocuments: {
            license: !!licenseUrl,
            insurance: !!insuranceUrl,
            registration: !!registrationUrl
          }
        });
      }

      // Check if documents are expired
      if (driver.documentsExpired) {
        return res.status(403).json({
          success: false,
          message: 'Some documents have expired. Please update them before going online',
          documentsExpired: true
        });
      }
    }

    // Check if driver has active ride when trying to go offline
    if (!isOnline) {
      const activeRide = await Ride.findOne({
        driver: req.user._id,
        status: { $in: ['accepted', 'arriving', 'arrived', 'started'] }
      });

      if (activeRide) {
        return res.status(400).json({
          success: false,
          message: 'Cannot go offline while having an active ride'
        });
      }
    }

    // Update availability
    driver.driverInfo.isOnline = isOnline;
    driver.driverInfo.lastStatusUpdate = new Date();

    if (isOnline && location) {
      // FIXED: Use location.lng and location.lat instead of undefined variables
      driver.driverInfo.currentLocation = {
        type: 'Point',
        coordinates: [parseFloat(location.lng), parseFloat(location.lat)],
        updatedAt: new Date()
      };
    }

    await driver.save();

    // Emit socket event for real-time updates
    if (req.app.get('io')) {
      const io = req.app.get('io');
      io.emit('driver-availability-changed', {
        driverId: driver._id,
        isOnline,
        location: driver.driverInfo.currentLocation
      });
    }

    console.log(`✅ Driver ${isOnline ? 'online' : 'offline'}: ${driver.email}`);

    res.status(200).json({
      success: true,
      message: `You are now ${isOnline ? 'online and available for rides' : 'offline'}`,
      isOnline,
      updatedAt: driver.driverInfo.lastStatusUpdate
    });

  } catch (error) {
    console.error('❌ Update availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update availability status'
    });
  }
});

// @route   PUT /api/drivers/location
// @desc    Update driver's current location
// @access  Private (Driver only)
router.put('/location', protect, restrictTo('driver'), async (req, res) => {
  try {
    const { lat, lng } = req.body;

    if (!lat || !lng) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required'
      });
    }

    // Validate coordinates
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        message: 'Invalid coordinates provided'
      });
    }

    const driver = await User.findById(req.user._id);

    if (!driver.driverInfo?.isOnline) {
      return res.status(400).json({
        success: false,
        message: 'Driver must be online to update location'
      });
    }

    // Update location
    driver.driverInfo.currentLocation = {
      type: 'Point',
      coordinates: [parseFloat(lng), parseFloat(lat)],
      updatedAt: new Date()
    };

    await driver.save();

    // Emit real-time location update
    if (req.app.get('io')) {
      const io = req.app.get('io');
      io.emit('driver-location-updated', {
        driverId: driver._id,
        location: driver.driverInfo.currentLocation
      });
    }

    res.status(200).json({
      success: true,
      message: 'Location updated successfully',
      location: driver.driverInfo.currentLocation
    });

  } catch (error) {
    console.error('❌ Update location error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update location'
    });
  }
});

// @route   GET /api/drivers/active-ride
// @desc    Get driver's currently active ride with detailed info
// @access  Private (Driver only)
router.get('/active-ride', protect, restrictTo('driver'), async (req, res) => {
  try {
    const activeRide = await Ride.findOne({
      driver: req.user._id,
      status: { $in: ['accepted', 'arriving', 'arrived', 'started'] }
    })
    .populate('rider', 'fullName phone rating profileImage')
    .select('rideId status pickup dropoff fare distance estimatedDuration actualDuration createdAt acceptedAt arrivedAt startedAt riderRating');

    if (!activeRide) {
      return res.status(200).json({
        success: true,
        hasActiveRide: false,
        ride: null
      });
    }

    // Calculate ETA and other real-time data
    const rideData = activeRide.toObject();
    
    // Add real-time tracking data
    rideData.tracking = {
      currentLocation: null,
      etaToDestination: activeRide.estimatedDuration,
      distanceRemaining: activeRide.distance
    };

    res.status(200).json({
      success: true,
      hasActiveRide: true,
      ride: rideData
    });

  } catch (error) {
    console.error('❌ Get active ride error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch active ride information'
    });
  }
});

// @route   GET /api/drivers/ratings
// @desc    Get driver ratings with pagination and filtering
// @access  Private (Driver only)
router.get('/ratings', protect, restrictTo('driver'), async (req, res) => {
  try {
    const { 
      limit = 20, 
      page = 1, 
      minRating,
      maxRating,
      sortBy = 'date',
      sortOrder = 'desc'
    } = req.query;

    const filter = {
      driver: req.user._id,
      status: 'completed',
      'riderRating.rating': { $exists: true }
    };

    // Add rating range filter
    if (minRating || maxRating) {
      filter['riderRating.rating'] = {};
      if (minRating) filter['riderRating.rating'].$gte = parseFloat(minRating);
      if (maxRating) filter['riderRating.rating'].$lte = parseFloat(maxRating);
    }

    const sortOptions = {};
    if (sortBy === 'date') {
      sortOptions.completedAt = sortOrder === 'asc' ? 1 : -1;
    } else if (sortBy === 'rating') {
      sortOptions['riderRating.rating'] = sortOrder === 'asc' ? 1 : -1;
    }

    const rides = await Ride.find(filter)
      .populate('rider', 'fullName profileImage')
      .select('rideId riderRating completedAt pickup dropoff')
      .sort(sortOptions)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Ride.countDocuments(filter);

    // Get rating statistics
    const ratingStats = await Ride.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$riderRating.rating' },
          totalRatings: { $sum: 1 },
          ratingBreakdown: {
            $push: {
              $round: ['$riderRating.rating', 0]
            }
          }
        }
      }
    ]);

    const stats = ratingStats[0] || {
      averageRating: 0,
      totalRatings: 0,
      ratingBreakdown: []
    };

    // Calculate breakdown
    const breakdown = [5, 4, 3, 2, 1].map(stars => ({
      stars,
      count: stats.ratingBreakdown.filter(r => r === stars).length,
      percentage: stats.totalRatings > 0 ? 
        ((stats.ratingBreakdown.filter(r => r === stars).length / stats.totalRatings) * 100).toFixed(1) : '0.0'
    }));

    res.status(200).json({
      success: true,
      ratings: rides.map(ride => ({
        id: ride._id,
        rideId: ride.rideId,
        rider: {
          name: ride.rider.fullName,
          avatar: ride.rider.profileImage?.url
        },
        rating: ride.riderRating.rating,
        comment: ride.riderRating.comment,
        tags: ride.riderRating.tags || [],
        date: ride.completedAt,
        route: {
          pickup: ride.pickup.address,
          dropoff: ride.dropoff.address
        }
      })),
      statistics: {
        averageRating: parseFloat(stats.averageRating.toFixed(1)),
        totalRatings: stats.totalRatings,
        breakdown
      },
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('❌ Get ratings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ratings'
    });
  }
});

module.exports = router;