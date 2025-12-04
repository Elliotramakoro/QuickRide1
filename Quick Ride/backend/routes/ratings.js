// routes/ratings.js - RATING AND COMPLAINT SYSTEM ROUTES
const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth');
const Ride = require('../models/Ride');
const User = require('../models/User');

/**
 * @route   POST /api/ratings/submit/:rideId
 * @desc    Submit rating and feedback for a completed ride
 * @access  Private
 */
router.post('/submit/:rideId', protect, async (req, res) => {
  try {
    const { rideId } = req.params;
    const { rating, comment, categories, isAnonymous = false } = req.body;

    // Find the ride
    const ride = await Ride.findById(rideId).populate('rider').populate('driver');
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify ride is completed
    if (ride.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Can only rate completed rides'
      });
    }

    // Verify user participated in this ride
    const isRider = ride.rider._id.toString() === req.user._id.toString();
    const isDriver = ride.driver && ride.driver._id.toString() === req.user._id.toString();

    if (!isRider && !isDriver) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to rate this ride'
      });
    }

    // Validate rating
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5'
      });
    }

    // Prevent duplicate ratings
    if (isRider && ride.riderRating.rating) {
      return res.status(400).json({
        success: false,
        message: 'You have already rated this ride'
      });
    }

    if (isDriver && ride.driverRating.rating) {
      return res.status(400).json({
        success: false,
        message: 'You have already rated this ride'
      });
    }

    // Submit rating based on user role
    if (isRider) {
      // Rider rating driver
      ride.riderRating = {
        rating,
        comment: comment || '',
        ratedAt: new Date(),
        isAnonymous,
        categories: categories || {}
      };

      // Update driver's overall rating
      if (ride.driver) {
        await updateDriverRating(ride.driver._id);
      }
    } else if (isDriver) {
      // Driver rating rider
      ride.driverRating = {
        rating,
        comment: comment || '',
        ratedAt: new Date(),
        isAnonymous
      };
    }

    await ride.save();

    console.log(`⭐ ${isRider ? 'Rider' : 'Driver'} rated ride ${ride.rideId} with ${rating} stars`);

    res.status(200).json({
      success: true,
      message: 'Rating submitted successfully',
      rating: {
        rating,
        comment,
        categories,
        isAnonymous,
        submittedAt: new Date()
      }
    });

  } catch (error) {
    console.error('❌ Rating submission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit rating',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/ratings/complaint/:rideId
 * @desc    Submit a complaint about a ride
 * @access  Private
 */
router.post('/complaint/:rideId', protect, async (req, res) => {
  try {
    const { rideId } = req.params;
    const { type, severity = 'medium', description, recommendation, isPublic = false } = req.body;

    // Find the ride
    const ride = await Ride.findById(rideId).populate('rider').populate('driver');
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify user participated in this ride
    const isRider = ride.rider._id.toString() === req.user._id.toString();
    const isDriver = ride.driver && ride.driver._id.toString() === req.user._id.toString();

    if (!isRider && !isDriver) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to submit complaint for this ride'
      });
    }

    // Validate required fields
    if (!type || !description) {
      return res.status(400).json({
        success: false,
        message: 'Complaint type and description are required'
      });
    }

    // Create complaint
    const complaint = {
      submittedBy: req.user._id,
      type,
      severity,
      description,
      recommendation: recommendation || '',
      isPublic,
      submittedAt: new Date(),
      status: 'pending'
    };

    // Initialize complaints array if it doesn't exist
    if (!ride.complaints) {
      ride.complaints = [];
    }

    ride.complaints.push(complaint);

    // Update driver's account health for serious complaints
    if (severity === 'high' || severity === 'critical') {
      const driver = await User.findById(ride.driver);
      if (driver) {
        driver.accountHealth.complaints += 1;
        if (severity === 'critical') {
          driver.accountHealth.score = Math.max(0, driver.accountHealth.score - 10);
        }
        await driver.save();
      }
    }

    await ride.save();

    console.log(`⚠️ Complaint submitted for ride ${ride.rideId} - Type: ${type}, Severity: ${severity}`);

    res.status(201).json({
      success: true,
      message: 'Complaint submitted successfully',
      complaint: {
        type,
        severity,
        description,
        recommendation,
        isPublic,
        submittedAt: new Date(),
        status: 'pending'
      }
    });

  } catch (error) {
    console.error('❌ Complaint submission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit complaint',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/ratings/driver/:driverId
 * @desc    Get public driver rating information
 * @access  Public
 */
router.get('/driver/:driverId', async (req, res) => {
  try {
    const { driverId } = req.params;

    // Get driver basic info
    const driver = await User.findById(driverId).select('fullName rating totalRatings profileImage');
    if (!driver) {
      return res.status(404).json({
        success: false,
        message: 'Driver not found'
      });
    }

    // Get driver's recent rides with ratings (last 50 completed rides)
    const recentRides = await Ride.find({
      driver: driverId,
      status: 'completed',
      'riderRating.rating': { $exists: true }
    })
    .select('riderRating rideId completedAt')
    .populate('rider', 'fullName')
    .sort({ completedAt: -1 })
    .limit(50);

    // Calculate rating statistics
    const ratings = recentRides.map(ride => ride.riderRating.rating);
    const ratingStats = {
      averageRating: driver.rating,
      totalRatings: driver.totalRatings,
      ratingDistribution: {
        5: ratings.filter(r => r === 5).length,
        4: ratings.filter(r => r === 4).length,
        3: ratings.filter(r => r === 3).length,
        2: ratings.filter(r => r === 2).length,
        1: ratings.filter(r => r === 1).length
      }
    };

    // Get recent ratings with comments (last 10)
    const recentRatings = recentRides.slice(0, 10).map(ride => ({
      rating: ride.riderRating.rating,
      comment: ride.riderRating.comment,
      categories: ride.riderRating.categories,
      rideId: ride.rideId,
      ratedAt: ride.riderRating.ratedAt,
      riderName: ride.riderRating.isAnonymous ? 'Anonymous' : ride.rider.fullName
    }));

    // Get public complaints (if any exist)
    const publicComplaints = await Ride.find({
      driver: driverId,
      'complaints.isPublic': true,
      'complaints.status': { $in: ['resolved', 'under_review'] }
    })
    .select('complaints rideId')
    .sort({ 'complaints.submittedAt': -1 })
    .limit(20);

    const complaints = publicComplaints.flatMap(ride =>
      ride.complaints
        .filter(c => c.isPublic && (c.status === 'resolved' || c.status === 'under_review'))
        .map(c => ({
          type: c.type,
          description: c.description,
          recommendation: c.recommendation,
          submittedAt: c.submittedAt,
          status: c.status,
          adminResponse: c.adminResponse
        }))
    ).slice(0, 10);

    res.status(200).json({
      success: true,
      driver: {
        id: driver._id,
        name: driver.fullName,
        profileImage: driver.profileImage,
        rating: driver.rating,
        totalRatings: driver.totalRatings
      },
      ratingStats,
      recentRatings,
      publicComplaints: complaints,
      lastUpdated: new Date()
    });

  } catch (error) {
    console.error('❌ Driver rating fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch driver ratings',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/ratings/user/:userId
 * @desc    Get user's rating history (ratings given and received)
 * @access  Private
 */
router.get('/user/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;

    // Verify user can access this data
    if (userId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this user\'s rating data'
      });
    }

    // Get rides where user was rider (ratings given to drivers)
    const ridesAsRider = await Ride.find({
      rider: userId,
      status: 'completed',
      'riderRating.rating': { $exists: true }
    })
    .select('riderRating rideId driver completedAt')
    .populate('driver', 'fullName rating profileImage')
    .sort({ completedAt: -1 });

    // Get rides where user was driver (ratings received from riders)
    const ridesAsDriver = await Ride.find({
      driver: userId,
      status: 'completed',
      'riderRating.rating': { $exists: true }
    })
    .select('riderRating rideId rider completedAt')
    .populate('rider', 'fullName')
    .sort({ completedAt: -1 });

    // Get user's complaints
    const userComplaints = await Ride.find({
      'complaints.submittedBy': userId
    })
    .select('complaints rideId driver')
    .populate('driver', 'fullName')
    .sort({ 'complaints.submittedAt': -1 });

    const complaints = userComplaints.flatMap(ride =>
      ride.complaints
        .filter(c => c.submittedBy.toString() === userId)
        .map(c => ({
          rideId: ride.rideId,
          driverName: ride.driver ? ride.driver.fullName : 'Unknown',
          ...c.toObject()
        }))
    );

    res.status(200).json({
      success: true,
      userId,
      ratingsGiven: ridesAsRider.map(ride => ({
        rideId: ride.rideId,
        driver: {
          name: ride.driver ? ride.driver.fullName : 'Unknown',
          rating: ride.driver ? ride.driver.rating : 0,
          profileImage: ride.driver ? ride.driver.profileImage : null
        },
        rating: ride.riderRating.rating,
        comment: ride.riderRating.comment,
        categories: ride.riderRating.categories,
        ratedAt: ride.riderRating.ratedAt,
        completedAt: ride.completedAt
      })),
      ratingsReceived: ridesAsDriver.map(ride => ({
        rideId: ride.rideId,
        riderName: ride.riderRating.isAnonymous ? 'Anonymous' : ride.rider.fullName,
        rating: ride.riderRating.rating,
        comment: ride.riderRating.comment,
        ratedAt: ride.riderRating.ratedAt,
        completedAt: ride.completedAt
      })),
      complaints,
      summary: {
        totalRatingsGiven: ridesAsRider.length,
        totalRatingsReceived: ridesAsDriver.length,
        averageRatingReceived: ridesAsDriver.length > 0 ?
          ridesAsDriver.reduce((sum, ride) => sum + ride.riderRating.rating, 0) / ridesAsDriver.length : 0,
        totalComplaints: complaints.length
      }
    });

  } catch (error) {
    console.error('❌ User rating history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user rating history',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/ratings/complaints/:rideId
 * @desc    Get complaints for a specific ride
 * @access  Private (Admin or ride participants)
 */
router.get('/complaints/:rideId', protect, async (req, res) => {
  try {
    const { rideId } = req.params;

    const ride = await Ride.findById(rideId).populate('rider').populate('driver').populate('complaints.submittedBy', 'fullName role');
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check permissions
    const isRider = ride.rider._id.toString() === req.user._id.toString();
    const isDriver = ride.driver && ride.driver._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isRider && !isDriver && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view complaints for this ride'
      });
    }

    // Filter complaints based on user role
    let visibleComplaints = ride.complaints;

    if (!isAdmin) {
      // Non-admins can only see their own complaints or public ones
      visibleComplaints = ride.complaints.filter(c =>
        c.submittedBy.toString() === req.user._id.toString() || c.isPublic
      );
    }

    res.status(200).json({
      success: true,
      rideId: ride.rideId,
      complaints: visibleComplaints.map(c => ({
        ...c.toObject(),
        submittedBy: {
          id: c.submittedBy._id,
          name: c.submittedBy.fullName,
          role: c.submittedBy.role
        }
      }))
    });

  } catch (error) {
    console.error('❌ Complaint fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch complaints',
      error: error.message
    });
  }
});

/**
 * @route   PUT /api/ratings/complaint/:complaintId
 * @desc    Update complaint status (Admin only)
 * @access  Private (Admin only)
 */
router.put('/complaint/:complaintId', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { complaintId } = req.params;
    const { status, adminResponse } = req.body;

    // Find ride containing the complaint
    const ride = await Ride.findOne({ 'complaints._id': complaintId });
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Complaint not found'
      });
    }

    // Find and update the complaint
    const complaint = ride.complaints.id(complaintId);
    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: 'Complaint not found'
      });
    }

    if (status) complaint.status = status;
    if (adminResponse) {
      complaint.adminResponse = adminResponse;
      complaint.respondedAt = new Date();
    }

    await ride.save();

    console.log(`📝 Complaint ${complaintId} updated: ${status}`);

    res.status(200).json({
      success: true,
      message: 'Complaint updated successfully',
      complaint: {
        id: complaint._id,
        status: complaint.status,
        adminResponse: complaint.adminResponse,
        respondedAt: complaint.respondedAt
      }
    });

  } catch (error) {
    console.error('❌ Complaint update error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update complaint',
      error: error.message
    });
  }
});

// Helper function to update driver's overall rating
async function updateDriverRating(driverId) {
  try {
    const driver = await User.findById(driverId);
    if (!driver) return;

    // Get all completed rides for this driver with ratings
    const ratedRides = await Ride.find({
      driver: driverId,
      status: 'completed',
      'riderRating.rating': { $exists: true }
    }).select('riderRating.rating');

    if (ratedRides.length === 0) return;

    // Calculate new average rating
    const totalRating = ratedRides.reduce((sum, ride) => sum + ride.riderRating.rating, 0);
    const averageRating = Math.round((totalRating / ratedRides.length) * 10) / 10; // Round to 1 decimal

    driver.rating = averageRating;
    driver.totalRatings = ratedRides.length;

    await driver.save();

    console.log(`📊 Updated driver ${driver.fullName} rating: ${averageRating} (${ratedRides.length} ratings)`);

  } catch (error) {
    console.error('❌ Driver rating update error:', error);
  }
}

module.exports = router;
