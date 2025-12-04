// routes/rides.js - PRODUCTION GRADE RIDE ROUTES WITH M-PESA & WALLET PAYMENTS
const express = require('express');
const router = express.Router();
const { protect, restrictTo, requireEmailVerified } = require('../middleware/auth');
const Ride = require('../models/Ride');
const User = require('../models/User');
const { calculateDistance, estimateTravelTime } = require('../utils/distance');
// ✅ ADD THIS LINE - Import the geocoding utility
const { reverseGeocode } = require('../utils/geocoding');

// ===== PAYMENT MIDDLEWARE =====

// Middleware to check wallet balance for ride requests
const checkWalletBalance = async (req, res, next) => {
  try {
    const { paymentMethod, riderOfferedPrice, useSystemPricing } = req.body;
    
    // Only check balance for wallet payments
    if (paymentMethod !== 'wallet') return next();
    
    const user = await User.findById(req.user._id);
    
    // Calculate estimated fare
    let estimatedFare = 0;
    if (riderOfferedPrice && !useSystemPricing) {
      estimatedFare = riderOfferedPrice;
    } else {
      // Use system pricing estimate
      const BASE_FARE = 3.00;
      const PER_KM_RATE = 1.00;
      const PER_MINUTE_RATE = 0.10;
      
      // Estimate distance and duration for fare calculation
      const distance = req.body.pickup?.coordinates && req.body.dropoff?.coordinates 
        ? calculateDistance(
            req.body.pickup.coordinates.lat,
            req.body.pickup.coordinates.lng,
            req.body.dropoff.coordinates.lat,
            req.body.dropoff.coordinates.lng
          )
        : 5; // Default 5km estimate
      
      const estimatedDuration = Math.ceil((distance / 40) * 60);
      estimatedFare = BASE_FARE + (distance * PER_KM_RATE) + (estimatedDuration * PER_MINUTE_RATE);
    }
    
    if (!user.hasSufficientBalance(estimatedFare)) {
      return res.status(400).json({
        success: false,
        message: `Insufficient wallet balance. You need M${estimatedFare.toFixed(2)} but have M${user.wallet.balance}`,
        requiresDeposit: true,
        currentBalance: user.wallet.balance,
        requiredAmount: estimatedFare
      });
    }
    
    next();
  } catch (error) {
    console.error('❌ Wallet balance check error:', error);
    next(error);
  }
};

// ===== RIDER ROUTES =====

// @route   POST /api/rides/request
// @desc    Request a new ride with payment integration
// @access  Private (Rider only)
router.post('/request', protect, restrictTo('rider'), requireEmailVerified, checkWalletBalance, async (req, res) => {
  try {
    const {
      pickup,
      dropoff,
      rideType,
      paymentMethod,
      specialRequests,
      isScheduled,
      scheduledTime,
      customOffer,
      riderOfferedPrice,
      useSystemPricing
    } = req.body;

    // Validate required fields
    if (!pickup || !dropoff || !pickup.coordinates || !dropoff.coordinates) {
      return res.status(400).json({
        success: false,
        message: 'Pickup and dropoff locations with coordinates are required'
      });
    }

    // Check if user profile is complete
    const user = await User.findById(req.user._id);
    if (!user.profileComplete) {
      return res.status(403).json({
        success: false,
        message: 'Please complete your profile before booking rides',
        requiresProfileCompletion: true
      });
    }

    // ✅ ADD THIS BLOCK - Get human-readable addresses from coordinates
    let pickupAddress = pickup.address;
    let dropoffAddress = dropoff.address;

    // Only geocode if addresses are generic/missing
    if (!pickupAddress || pickupAddress === 'Selected on map' || pickupAddress.includes(',')) {
      try {
        pickupAddress = await reverseGeocode(
          pickup.coordinates.lat,
          pickup.coordinates.lng
        );
        console.log(`📍 Geocoded pickup: ${pickupAddress}`);
      } catch (geocodeError) {
        console.error('❌ Pickup geocoding failed, using coordinates:', geocodeError.message);
        pickupAddress = `Location (${pickup.coordinates.lat.toFixed(4)}, ${pickup.coordinates.lng.toFixed(4)})`;
      }
    }

    if (!dropoffAddress || dropoffAddress === 'Selected on map' || dropoffAddress.includes(',')) {
      try {
        dropoffAddress = await reverseGeocode(
          dropoff.coordinates.lat,
          dropoff.coordinates.lng
        );
        console.log(`🎯 Geocoded dropoff: ${dropoffAddress}`);
      } catch (geocodeError) {
        console.error('❌ Dropoff geocoding failed, using coordinates:', geocodeError.message);
        dropoffAddress = `Location (${dropoff.coordinates.lat.toFixed(4)}, ${dropoff.coordinates.lng.toFixed(4)})`;
      }
    }

    // Calculate distance between pickup and dropoff
    const distance = calculateDistance(
      pickup.coordinates.lat,
      pickup.coordinates.lng,
      dropoff.coordinates.lat,
      dropoff.coordinates.lng
    );

    // Estimate duration (rough estimate: 40 km/h average speed)
    const estimatedDuration = Math.ceil((distance / 40) * 60); // in minutes

    // Generate rideId BEFORE creating the ride
    const rideId = `RIDE-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // ✅ UPDATE THESE LINES - Use geocoded addresses instead of generic ones
    // Create ride object
    const rideData = {
      rideId,
      rider: req.user._id,
      pickup: {
        address: pickupAddress, // ✅ Use geocoded address
        coordinates: {
          lat: pickup.coordinates.lat,
          lng: pickup.coordinates.lng
        },
        timestamp: Date.now()
      },
      dropoff: {
        address: dropoffAddress, // ✅ Use geocoded address
        coordinates: {
          lat: dropoff.coordinates.lat,
          lng: dropoff.coordinates.lng
        }
      },
      rideType: rideType || 'standard',
      distance,
      estimatedDuration,
      paymentMethod: paymentMethod || 'wallet', // ✅ CHANGED default to wallet
      specialRequests,
      isScheduled: isScheduled || false,
      scheduledTime: isScheduled ? new Date(scheduledTime) : null,
      status: isScheduled ? 'scheduled' : 'pending', // ✅ Set status based on scheduling
      fare: {
        baseFare: 0,
        distanceCharge: 0,
        timeCharge: 0,
        surgePricing: 1.0,
        totalFare: 0,
        driverEarnings: 0,
        tip: 0,
        riderOfferedPrice: riderOfferedPrice || null,
        useSystemPricing: useSystemPricing !== false,
        originalEstimate: 0,
        reroutePenalty: 0 // ✅ Add reroute penalty field
      },
      customOffer: {
        offeredByRider: !!riderOfferedPrice,
        riderPrice: riderOfferedPrice || null,
        acceptedByDriver: false,
        negotiationStatus: riderOfferedPrice ? 'pending' : 'none'
      },
      metadata: {
        riderIp: req.ip,
        appVersion: req.headers['app-version'],
        deviceType: req.headers['device-type'],
        // ✅ ADD THIS - Track address source
        addressSource: (pickupAddress !== pickup.address || dropoffAddress !== dropoff.address) ? 'geocoded' : 'provided',
        walletBalanceAtBooking: user.wallet.balance // ✅ ADD: Track balance at booking
      }
    };

    const ride = await Ride.create(rideData);

    // Calculate fare - this will handle custom offers
    if (riderOfferedPrice && !useSystemPricing) {
      // Use rider's custom offer
      ride.fare.totalFare = riderOfferedPrice;
      ride.fare.originalEstimate = ride.calculateFare(); // Store original estimate
    } else {
      // Use system pricing
      ride.calculateFare();
      ride.fare.originalEstimate = ride.fare.totalFare;
    }
    
    // Recalculate driver earnings based on final fare
    const platformFeePercentage = 0.20;
    ride.fare.platformFee = ride.fare.totalFare * platformFeePercentage;
    ride.fare.driverEarnings = ride.fare.totalFare - ride.fare.platformFee;

    await ride.save();

    console.log('✅ Ride requested with addresses:', ride.rideId, 
                `Pickup: ${pickupAddress.substring(0, 30)}...`,
                `Dropoff: ${dropoffAddress.substring(0, 30)}...`,
                ride.isScheduled ? `(Scheduled for ${ride.scheduledTime})` : '',
                `Payment: ${ride.paymentMethod}`);

    res.status(201).json({
      success: true,
      message: riderOfferedPrice ? 
        'Ride requested with your custom offer! Drivers will see your price.' : 
        ride.isScheduled ? 'Ride scheduled successfully!' : 'Ride requested successfully',
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        status: ride.status,
        pickup: ride.pickup,
        dropoff: ride.dropoff,
        distance: ride.distance,
        estimatedDuration: ride.estimatedDuration,
        fare: ride.fare,
        paymentMethod: ride.paymentMethod,
        customOffer: ride.customOffer,
        isScheduled: ride.isScheduled,
        scheduledTime: ride.scheduledTime
      }
    });

  } catch (error) {
    console.error('❌ Ride request error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to request ride',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ===== ENHANCED REROUTE ENDPOINT WITH PAYMENT INTEGRATION =====

// @route   PUT /api/rides/:id/reroute
// @desc    Update ride route with geocoding, penalties & balance check
// @access  Private (Rider only)
router.put('/:id/reroute', protect, restrictTo('rider'), async (req, res) => {
  try {
    const {
      newPickup,
      newDropoff,
      newDistance,
      newDuration,
      newFare
    } = req.body;

    // Validate required fields
    if (!newPickup || !newDropoff) {
      return res.status(400).json({
        success: false,
        message: 'New pickup and dropoff locations are required'
      });
    }

    const ride = await Ride.findById(req.params.id);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check authorization
    if (ride.rider.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this ride'
      });
    }

    // Check if ride can be rerouted (only pending rides)
    if (ride.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Rerouting is only allowed for pending rides (before driver acceptance)'
      });
    }

    // ✅ ENHANCED: Check wallet balance if payment method is wallet
    if (ride.paymentMethod === 'wallet') {
      const user = await User.findById(req.user._id);
      const estimatedNewFare = newFare || (ride.fare.totalFare * 1.1); // Estimate 10% increase
      
      if (!user.hasSufficientBalance(estimatedNewFare)) {
        return res.status(400).json({
          success: false,
          message: `Insufficient wallet balance for rerouting. You need approximately M${estimatedNewFare} but have M${user.wallet.balance}`,
          requiresDeposit: true,
          currentBalance: user.wallet.balance,
          estimatedCost: estimatedNewFare
        });
      }
    }

    // ✅ ENHANCEMENT: Get human-readable addresses for new locations
    let newPickupAddress = ride.pickup.address;
    let newDropoffAddress = ride.dropoff.address;

    try {
      newPickupAddress = await reverseGeocode(newPickup.lat, newPickup.lng);
      console.log(`📍 Reroute - New pickup: ${newPickupAddress}`);
    } catch (geocodeError) {
      console.error('❌ Reroute pickup geocoding failed:', geocodeError.message);
      newPickupAddress = `Location (${newPickup.lat.toFixed(4)}, ${newPickup.lng.toFixed(4)})`;
    }

    try {
      newDropoffAddress = await reverseGeocode(newDropoff.lat, newDropoff.lng);
      console.log(`🎯 Reroute - New dropoff: ${newDropoffAddress}`);
    } catch (geocodeError) {
      console.error('❌ Reroute dropoff geocoding failed:', geocodeError.message);
      newDropoffAddress = `Location (${newDropoff.lat.toFixed(4)}, ${newDropoff.lng.toFixed(4)})`;
    }

    // ✅ ENHANCEMENT: Calculate rerouting penalty (5% of original fare)
    const reroutePenalty = ride.calculateReroutePenalty();
    const penaltyApplied = reroutePenalty > 0;

    // Store previous locations for history
    const previousPickup = { ...ride.pickup.toObject() };
    const previousDropoff = { ...ride.dropoff.toObject() };

    // Update ride with new route information
    ride.pickup = {
      address: newPickupAddress, // ✅ Use geocoded address
      coordinates: {
        lat: newPickup.lat,
        lng: newPickup.lng
      },
      timestamp: Date.now()
    };

    ride.dropoff = {
      address: newDropoffAddress, // ✅ Use geocoded address
      coordinates: {
        lat: newDropoff.lat,
        lng: newDropoff.lng
      }
    };

    // Update distance and duration if provided, otherwise recalculate
    if (newDistance && newDuration) {
      ride.distance = newDistance;
      ride.estimatedDuration = newDuration;
    } else {
      // Recalculate distance and duration
      ride.distance = calculateDistance(
        newPickup.lat,
        newPickup.lng,
        newDropoff.lat,
        newDropoff.lng
      );
      ride.estimatedDuration = Math.ceil((ride.distance / 40) * 60);
    }

    // Update fare if provided, otherwise recalculate
    let newTotalFare;
    if (newFare) {
      newTotalFare = newFare;
    } else {
      // Recalculate fare using system pricing
      ride.calculateFare();
      newTotalFare = ride.fare.totalFare;
    }

    // ✅ ENHANCEMENT: Apply rerouting penalty
    if (penaltyApplied) {
      ride.fare.totalFare = newTotalFare + reroutePenalty;
      ride.fare.reroutePenalty = reroutePenalty;
    } else {
      ride.fare.totalFare = newTotalFare;
      ride.fare.reroutePenalty = 0;
    }

    // Recalculate driver earnings based on final fare
    const platformFeePercentage = 0.20;
    ride.fare.platformFee = ride.fare.totalFare * platformFeePercentage;
    ride.fare.driverEarnings = ride.fare.totalFare - ride.fare.platformFee;

    // Add reroute history
    if (!ride.rerouteHistory) {
      ride.rerouteHistory = [];
    }

    ride.rerouteHistory.push({
      previousPickup: previousPickup,
      previousDropoff: previousDropoff,
      reroutedAt: Date.now(),
      reroutedBy: req.user._id,
      penaltyApplied: penaltyApplied,
      penaltyAmount: penaltyApplied ? reroutePenalty : 0
    });

    // Update metadata
    ride.metadata.lastUpdated = Date.now();
    ride.metadata.rerouteCount = (ride.metadata.rerouteCount || 0) + 1;

    await ride.save();

    console.log('✅ Ride rerouted:', ride.rideId, 
                `New distance: ${ride.distance}km, New fare: M${ride.fare.totalFare}`,
                penaltyApplied ? `(Penalty: M${reroutePenalty.toFixed(2)})` : '');

    res.status(200).json({
      success: true,
      message: penaltyApplied ? 
        'Ride route updated successfully (small penalty applied for rerouting)' : 
        'Ride route updated successfully',
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        status: ride.status,
        pickup: ride.pickup,
        dropoff: ride.dropoff,
        distance: ride.distance,
        estimatedDuration: ride.estimatedDuration,
        fare: ride.fare,
        rerouteHistory: ride.rerouteHistory,
        penaltyApplied: penaltyApplied,
        penaltyAmount: penaltyApplied ? reroutePenalty : 0
      }
    });

  } catch (error) {
    console.error('❌ Reroute ride error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update ride route',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ===== SCHEDULED RIDES ENDPOINT WITH PAYMENT CHECK =====

// @route   POST /api/rides/schedule
// @desc    Schedule a ride for later with payment integration
// @access  Private (Rider only)
router.post('/schedule', protect, restrictTo('rider'), requireEmailVerified, checkWalletBalance, async (req, res) => {
  try {
    const {
      pickup,
      dropoff,
      rideType,
      paymentMethod,
      scheduledTime,
      specialRequests
    } = req.body;

    // Validate required fields
    if (!pickup || !dropoff || !pickup.coordinates || !dropoff.coordinates) {
      return res.status(400).json({
        success: false,
        message: 'Pickup and dropoff locations with coordinates are required'
      });
    }

    if (!scheduledTime) {
      return res.status(400).json({
        success: false,
        message: 'Scheduled time is required'
      });
    }

    // Validate scheduled time (must be at least 30 minutes in future)
    const scheduledDateTime = new Date(scheduledTime);
    const minScheduledTime = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now
    
    if (scheduledDateTime <= minScheduledTime) {
      return res.status(400).json({
        success: false,
        message: 'Scheduled time must be at least 30 minutes from now'
      });
    }

    // Check if user profile is complete
    const user = await User.findById(req.user._id);
    if (!user.profileComplete) {
      return res.status(403).json({
        success: false,
        message: 'Please complete your profile before scheduling rides',
        requiresProfileCompletion: true
      });
    }

    // ✅ Get human-readable addresses
    let pickupAddress = pickup.address;
    let dropoffAddress = dropoff.address;

    if (!pickupAddress || pickupAddress === 'Selected on map' || pickupAddress.includes(',')) {
      try {
        pickupAddress = await reverseGeocode(pickup.coordinates.lat, pickup.coordinates.lng);
      } catch (geocodeError) {
        console.error('❌ Scheduled ride pickup geocoding failed:', geocodeError.message);
        pickupAddress = `Location (${pickup.coordinates.lat.toFixed(4)}, ${pickup.coordinates.lng.toFixed(4)})`;
      }
    }

    if (!dropoffAddress || dropoffAddress === 'Selected on map' || dropoffAddress.includes(',')) {
      try {
        dropoffAddress = await reverseGeocode(dropoff.coordinates.lat, dropoff.coordinates.lng);
      } catch (geocodeError) {
        console.error('❌ Scheduled ride dropoff geocoding failed:', geocodeError.message);
        dropoffAddress = `Location (${dropoff.coordinates.lat.toFixed(4)}, ${dropoff.coordinates.lng.toFixed(4)})`;
      }
    }

    // Calculate distance
    const distance = calculateDistance(
      pickup.coordinates.lat,
      pickup.coordinates.lng,
      dropoff.coordinates.lat,
      dropoff.coordinates.lng
    );

    const estimatedDuration = Math.ceil((distance / 40) * 60);

    // Generate rideId
    const rideId = `RIDE-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Create scheduled ride
    const rideData = {
      rideId,
      rider: req.user._id,
      pickup: {
        address: pickupAddress,
        coordinates: {
          lat: pickup.coordinates.lat,
          lng: pickup.coordinates.lng
        },
        timestamp: Date.now()
      },
      dropoff: {
        address: dropoffAddress,
        coordinates: {
          lat: dropoff.coordinates.lat,
          lng: dropoff.coordinates.lng
        }
      },
      rideType: rideType || 'standard',
      distance,
      estimatedDuration,
      paymentMethod: paymentMethod || 'wallet', // ✅ CHANGED default to wallet
      specialRequests,
      isScheduled: true,
      scheduledTime: scheduledDateTime,
      status: 'scheduled', // New status for scheduled rides
      fare: {
        baseFare: 0,
        distanceCharge: 0,
        timeCharge: 0,
        surgePricing: 1.0,
        totalFare: 0,
        driverEarnings: 0,
        tip: 0,
        reroutePenalty: 0
      },
      metadata: {
        riderIp: req.ip,
        appVersion: req.headers['app-version'],
        deviceType: req.headers['device-type'],
        addressSource: (pickupAddress !== pickup.address || dropoffAddress !== dropoff.address) ? 'geocoded' : 'provided',
        walletBalanceAtBooking: user.wallet.balance // ✅ ADD: Track balance
      }
    };

    const ride = await Ride.create(rideData);

    // Calculate fare
    ride.calculateFare();
    await ride.save();

    console.log('✅ Ride scheduled:', ride.rideId, `for ${scheduledDateTime}, Payment: ${ride.paymentMethod}`);

    res.status(201).json({
      success: true,
      message: 'Ride scheduled successfully',
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        status: ride.status,
        pickup: ride.pickup,
        dropoff: ride.dropoff,
        distance: ride.distance,
        estimatedDuration: ride.estimatedDuration,
        fare: ride.fare,
        scheduledTime: ride.scheduledTime,
        isScheduled: ride.isScheduled
      }
    });

  } catch (error) {
    console.error('❌ Schedule ride error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to schedule ride',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ===== RIDE TIMEOUT NOTIFICATION SYSTEM =====

// @route   GET /api/rides/:id/timeout-check
// @desc    Check if ride has been waiting too long without driver
// @access  Private (Rider only)
router.get('/:id/timeout-check', protect, restrictTo('rider'), async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check authorization
    if (ride.rider.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to check this ride'
      });
    }

    // Check if ride is still pending and no driver assigned
    if (ride.status === 'pending' && !ride.driver) {
      const timeWaiting = Date.now() - new Date(ride.requestedAt).getTime();
      const tenMinutes = 10 * 60 * 1000; // 10 minutes
      
      if (timeWaiting > tenMinutes) {
        return res.status(200).json({
          success: true,
          timeout: true,
          message: 'No drivers available. Would you like to increase your offer to attract more drivers?',
          waitTime: Math.floor(timeWaiting / 60000), // minutes
          currentOffer: ride.fare.totalFare,
          suggestedIncrease: (ride.fare.totalFare * 1.2).toFixed(2) // 20% increase
        });
      }
    }

    res.status(200).json({
      success: true,
      timeout: false,
      message: 'Ride is still within acceptable wait time'
    });

  } catch (error) {
    console.error('❌ Ride timeout check error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check ride status'
    });
  }
});

// @route   PUT /api/rides/:id/increase-offer
// @desc    Increase ride offer to attract drivers
// @access  Private (Rider only)
router.put('/:id/increase-offer', protect, restrictTo('rider'), async (req, res) => {
  try {
    const { newPrice } = req.body;
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check authorization
    if (ride.rider.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this ride'
      });
    }

    // Validate new price
    if (!newPrice || newPrice <= ride.fare.totalFare) {
      return res.status(400).json({
        success: false,
        message: 'New price must be higher than current offer'
      });
    }

    // Update ride with increased offer
    ride.fare.totalFare = parseFloat(newPrice);
    ride.fare.riderOfferedPrice = parseFloat(newPrice);
    ride.fare.useSystemPricing = false;
    ride.customOffer.negotiationStatus = 'pending';
    
    // Recalculate driver earnings
    const platformFeePercentage = 0.20;
    ride.fare.platformFee = ride.fare.totalFare * platformFeePercentage;
    ride.fare.driverEarnings = ride.fare.totalFare - ride.fare.platformFee;

    await ride.save();

    console.log('✅ Ride offer increased:', ride.rideId, `New offer: M${newPrice}`);

    // TODO: Notify nearby drivers about increased offer
    // io.emit('ride-offer-increased', { rideId: ride._id, newPrice });

    res.status(200).json({
      success: true,
      message: 'Ride offer increased successfully! Drivers will see your new price.',
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        fare: ride.fare,
        customOffer: ride.customOffer
      }
    });

  } catch (error) {
    console.error('❌ Increase offer error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to increase ride offer'
    });
  }
});

// ===== GET UPCOMING SCHEDULED RIDES =====

// @route   GET /api/rides/scheduled/upcoming
// @desc    Get upcoming scheduled rides for current user
// @access  Private
router.get('/scheduled/upcoming', protect, async (req, res) => {
  try {
    const rides = await Ride.getUpcomingScheduledRides(req.user._id, req.user.role);

    res.status(200).json({
      success: true,
      rides,
      count: rides.length
    });

  } catch (error) {
    console.error('❌ Get upcoming scheduled rides error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch upcoming scheduled rides'
    });
  }
});

// ===== ENHANCED RIDE COMPLETION WITH AUTOMATIC PAYMENT PROCESSING =====

// @route   PUT /api/rides/:id/status
// @desc    Update ride status with automatic payment processing
// @access  Private (Driver only)
router.put('/:id/status', protect, restrictTo('driver'), async (req, res) => {
  try {
    const { status } = req.body;

    const validStatuses = ['arriving', 'arrived', 'started', 'completed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    const ride = await Ride.findById(req.params.id);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify driver is assigned to this ride
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this ride'
      });
    }

    // Update status
    await ride.updateStatus(status);

    // ✅ ENHANCED: Process payment and blockchain storage when ride is completed
    if (status === 'completed') {
      try {
        // Update user stats
        await User.findByIdAndUpdate(ride.rider, { $inc: { completedRides: 1, totalRides: 1 } });
        await User.findByIdAndUpdate(ride.driver, { $inc: { completedRides: 1, totalRides: 1 } });

        // Process payment for wallet payments
        if (ride.paymentMethod === 'wallet') {
          await processRidePayment(ride);

          // Process driver payout immediately for wallet payments
          await processDriverPayout(ride);
        } else if (ride.paymentMethod === 'mpesa') {
          // For M-Pesa, mark as pending - payment will be completed via callback
          ride.paymentStatus = 'pending';
          await ride.save();
        } else {
          // For cash payments, mark as completed
          ride.paymentStatus = 'completed';
          await ride.save();
        }

        // Store ride data on blockchain for immutability
        try {
          const blockchainService = require('../services/blockchainService');
          const rideData = {
            rideId: ride.rideId,
            riderId: ride.rider.toString(),
            driverId: ride.driver.toString(),
            pickupLocation: {
              lat: ride.pickupLocation.coordinates[1],
              lng: ride.pickupLocation.coordinates[0],
              address: ride.pickupLocation.address
            },
            dropoffLocation: {
              lat: ride.dropoffLocation.coordinates[1],
              lng: ride.dropoffLocation.coordinates[0],
              address: ride.dropoffLocation.address
            },
            distance: ride.distance,
            fare: ride.fare,
            timestamp: ride.createdAt,
            completedAt: new Date(),
            route: ride.route || [],
            waypoints: ride.waypoints || []
          };

          const blockchainResult = await blockchainService.storeRideData(rideData);
          if (blockchainResult.success) {
            ride.blockchainData = {
              stored: true,
              blockIndex: blockchainResult.block.index,
              blockHash: blockchainResult.block.hash,
              transactionHash: blockchainResult.transaction.hash,
              storedAt: new Date()
            };
            await ride.save();
            console.log(`🔗 Ride ${ride.rideId} stored on blockchain - Block #${blockchainResult.block.index}`);
          }
        } catch (blockchainError) {
          console.error('⚠️ Failed to store ride on blockchain:', blockchainError);
          // Don't fail ride completion if blockchain storage fails
        }

        console.log('✅ Ride completed with payment processing:', ride.rideId, `Fare: M${ride.fare.totalFare}`);

      } catch (paymentError) {
        console.error('❌ Payment processing failed for ride:', ride.rideId, paymentError);
        // Don't fail the entire request if payment processing fails
        ride.paymentStatus = 'failed';
        await ride.save();
      }
    }

    // TODO: Emit socket event to notify rider
    res.status(200).json({
      success: true,
      message: `Ride status updated to ${status}`,
      ride
    });

  } catch (error) {
    console.error('❌ Update ride status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update ride status'
    });
  }
});

// ===== PAYMENT PROCESSING FUNCTION =====

// Process ride payment and driver payout
async function processRidePayment(ride) {
  try {
    const User = require('mongoose').model('User');
    
    // Get rider and driver
    const rider = await User.findById(ride.rider);
    const driver = await User.findById(ride.driver);
    
    if (!rider || !driver) {
      throw new Error('Rider or driver not found');
    }

    // Check if rider has sufficient balance
    if (!rider.hasSufficientBalance(ride.fare.totalFare)) {
      throw new Error(`Insufficient balance: Rider has M${rider.wallet.balance} but needs M${ride.fare.totalFare}`);
    }

    // Process rider payment
    const riderResult = await rider.processRidePayment(
      ride._id, 
      ride.fare.totalFare, 
      `Ride payment - ${ride.rideId}`
    );

    // Process driver earnings
    const driverResult = await driver.processRideEarning(
      ride._id,
      ride.fare.driverEarnings,
      `Ride earnings - ${ride.rideId}`
    );

    // Update ride payment status
    ride.paymentStatus = 'completed';
    ride.fare.paidAmount = ride.fare.totalFare;
    
    // Add payment transactions
    ride.addPaymentTransaction({
      type: 'payment',
      amount: ride.fare.totalFare,
      status: 'completed',
      method: 'wallet',
      notes: 'Ride payment processed from rider wallet'
    });

    ride.addPaymentTransaction({
      type: 'payout',
      amount: ride.fare.driverEarnings,
      status: 'completed',
      method: 'wallet',
      notes: 'Driver earnings added to wallet'
    });

    await ride.save();

    console.log(`✅ Payment processed successfully:`, {
      rideId: ride.rideId,
      riderPayment: `M${ride.fare.totalFare}`,
      driverEarnings: `M${ride.fare.driverEarnings}`,
      platformFee: `M${ride.fare.platformFee}`
    });

    return {
      success: true,
      riderTransaction: riderResult.transaction,
      driverTransaction: driverResult.transaction
    };

  } catch (error) {
    console.error('❌ Payment processing error:', error);
    
    // Update ride payment status to failed
    ride.paymentStatus = 'failed';
    await ride.save();
    
    throw error;
  }
}

// ✅ ENHANCED: Update cancellation route with penalty system
// @route   PUT /api/rides/:id/cancel
// @desc    Cancel a ride with penalty system
// @access  Private
router.put('/:id/cancel', protect, async (req, res) => {
  try {
    const { reason } = req.body;

    const ride = await Ride.findById(req.params.id).populate('rider driver');

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check authorization
    const isRider = ride.rider._id.toString() === req.user._id.toString();
    const isDriver = ride.driver && ride.driver._id.toString() === req.user._id.toString();

    if (!isRider && !isDriver) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this ride'
      });
    }

    // Check cancellation rules
    const cancellationCheck = ride.canBeCancelled(req.user.role);
    if (!cancellationCheck.allowed) {
      return res.status(400).json({
        success: false,
        message: cancellationCheck.reason
      });
    }

    // ✅ ENHANCED: Process penalties or refunds
    let penaltyResult = null;
    let refundResult = null;

    if (cancellationCheck.penalty) {
      // Process penalty payment
      penaltyResult = await ride.processCancellationPenalty(cancellationCheck);
    } else {
      // Process full refund
      refundResult = await ride.processFullRefund();
    }

    // Update ride status
    ride.status = 'cancelled';
    ride.cancellation = {
      cancelledBy: req.user.role,
      reason: reason || 'No reason provided',
      timestamp: Date.now(),
      penaltyApplied: cancellationCheck.penalty,
      penaltyAmount: cancellationCheck.penalty ? cancellationCheck.amount : 0,
      penaltyRecipient: cancellationCheck.recipient,
      refundAmount: cancellationCheck.penalty ? 
        (ride.fare.totalFare - cancellationCheck.amount) : ride.fare.totalFare
    };
    ride.cancelledAt = Date.now();

    await ride.save();

    // Update user stats
    if (req.user.role === 'rider') {
      await User.findByIdAndUpdate(req.user._id, { $inc: { cancelledRides: 1 } });
    }

    console.log('✅ Ride cancelled:', ride.rideId, 'by', req.user.role,
                cancellationCheck.penalty ? `(Penalty: M${cancellationCheck.amount} to ${cancellationCheck.recipient})` : '(Full refund)');

    res.status(200).json({
      success: true,
      message: cancellationCheck.penalty ? 
        `Ride cancelled successfully. Penalty of M${cancellationCheck.amount} applied.` : 
        'Ride cancelled successfully. Full refund processed.',
      cancellation: {
        penaltyApplied: cancellationCheck.penalty,
        penaltyAmount: cancellationCheck.penalty ? cancellationCheck.amount : 0,
        penaltyRecipient: cancellationCheck.recipient,
        refundAmount: cancellationCheck.penalty ? 
          (ride.fare.totalFare - cancellationCheck.amount) : ride.fare.totalFare,
        reason: cancellationCheck.reason
      },
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        status: ride.status
      }
    });

  } catch (error) {
    console.error('❌ Cancel ride error:', error);
    
    // Provide specific error messages
    let errorMessage = 'Failed to cancel ride';
    if (error.message.includes('insufficient balance')) {
      errorMessage = 'Insufficient wallet balance to cover cancellation penalty';
    }
    
    res.status(500).json({
      success: false,
      message: errorMessage
    });
  }
});

// @route   GET /api/rides/my-rides
// @desc    Get all rides for current user with payment filters
// @access  Private
router.get('/my-rides', protect, async (req, res) => {
  try {
    const { status, limit = 50, page = 1, paymentStatus } = req.query;

    const query = {};
    
    // Filter by user role
    if (req.user.role === 'rider') {
      query.rider = req.user._id;
    } else if (req.user.role === 'driver') {
      query.driver = req.user._id;
    }

    // Filter by status if provided
    if (status) {
      if (Array.isArray(status)) {
        query.status = { $in: status };
      } else {
        query.status = status;
      }
    }

    // ✅ ADD: Filter by payment status
    if (paymentStatus) {
      query.paymentStatus = paymentStatus;
    }

    const rides = await Ride.find(query)
      .populate('rider', 'fullName phone rating wallet')
      .populate('driver', 'fullName phone rating driverInfo wallet')
      .sort({ requestedAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Ride.countDocuments(query);

    res.status(200).json({
      success: true,
      rides,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('❌ Get rides error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch rides'
    });
  }
});

// ===== DRIVER ROUTES =====

// @route   GET /api/rides/available
// @desc    Get available rides for drivers
// @access  Private (Driver only)
router.get('/available', protect, restrictTo('driver'), async (req, res) => {
  try {
    // Get driver's current location from request OR fallback to stored location
    const { lat, lng, radius = 10 } = req.query;

    let driverLat = lat !== undefined ? parseFloat(lat) : NaN;
    let driverLng = lng !== undefined ? parseFloat(lng) : NaN;

    if (Number.isNaN(driverLat) || Number.isNaN(driverLng)) {
      const driver = await User.findById(req.user._id).select('driverInfo.currentLocation');
      const storedLocation = driver?.driverInfo?.currentLocation?.coordinates;

      if (storedLocation && Array.isArray(storedLocation) && storedLocation.length >= 2) {
        // Stored format is [lng, lat]
        driverLng = parseFloat(storedLocation[0]);
        driverLat = parseFloat(storedLocation[1]);
      }
    }

    if (Number.isNaN(driverLat) || Number.isNaN(driverLng)) {
      return res.status(400).json({
        success: false,
        message: 'Driver location (lat, lng) is required'
      });
    }
 
    // Find pending rides within radius (including scheduled rides that are ready)
    const currentTime = new Date();
    const thirtyMinutesFromNow = new Date(currentTime.getTime() + 30 * 60 * 1000);
 
    const searchRadiusKm = parseFloat(radius) || 10;

    const rides = await Ride.find({
      $or: [
        { status: 'pending', driver: null, isScheduled: false },
        { status: 'scheduled', driver: null, isScheduled: true, scheduledTime: { $lte: thirtyMinutesFromNow } }
      ]
    })
      .populate('rider', 'fullName phone rating')
      .lean({ virtuals: true, getters: true })
      .sort({ isScheduled: 1, requestedAt: 1 })
      .limit(25);
 
    const enrichedRides = rides.map((ride) => {
      const pickupData = ride.pickup || {};
      const pickupCoords = pickupData.coordinates || {};
      const dropoffData = ride.dropoff || {};
      const dropoffCoords = dropoffData.coordinates || {};

      const pickupLatRaw = pickupCoords.lat ?? pickupCoords.latitude;
      const pickupLngRaw = pickupCoords.lng ?? pickupCoords.longitude;
      const dropoffLatRaw = dropoffCoords.lat ?? dropoffCoords.latitude;
      const dropoffLngRaw = dropoffCoords.lng ?? dropoffCoords.longitude;

      const pickupLat = pickupLatRaw !== undefined ? parseFloat(pickupLatRaw) : NaN;
      const pickupLng = pickupLngRaw !== undefined ? parseFloat(pickupLngRaw) : NaN;
      const dropoffLat = dropoffLatRaw !== undefined ? parseFloat(dropoffLatRaw) : NaN;
      const dropoffLng = dropoffLngRaw !== undefined ? parseFloat(dropoffLngRaw) : NaN;
 
      let driverDistanceKm = null;
      let driverEtaMinutes = null;
 
      if (!Number.isNaN(pickupLat) && !Number.isNaN(pickupLng)) {
        driverDistanceKm = calculateDistance(driverLat, driverLng, pickupLat, pickupLng);
        driverEtaMinutes = estimateTravelTime(driverDistanceKm);
      }
 
      let pickupToDropoffDistanceKm = null;
      if (!Number.isNaN(pickupLat) && !Number.isNaN(pickupLng) && !Number.isNaN(dropoffLat) && !Number.isNaN(dropoffLng)) {
        pickupToDropoffDistanceKm = calculateDistance(pickupLat, pickupLng, dropoffLat, dropoffLng);
      }

      const scheduledTime = ride.isScheduled ? ride.scheduledTime : null;
      let scheduledInMinutes = null;
      if (scheduledTime) {
        scheduledInMinutes = Math.max(0, Math.round((new Date(scheduledTime).getTime() - currentTime.getTime()) / 60000));
      }

      return {
        ...ride,
        pickup: {
          ...pickupData,
          coordinates: !Number.isNaN(pickupLat) && !Number.isNaN(pickupLng)
            ? { lat: pickupLat, lng: pickupLng }
            : null
        },
        dropoff: {
          ...dropoffData,
          coordinates: !Number.isNaN(dropoffLat) && !Number.isNaN(dropoffLng)
            ? { lat: dropoffLat, lng: dropoffLng }
            : null
        },
        proximity: {
          distanceToPickupKm: driverDistanceKm,
          etaToPickupMinutes: driverEtaMinutes
        },
        tripSummary: {
          distanceKm: ride.distance ?? pickupToDropoffDistanceKm,
          estimatedDurationMinutes: ride.estimatedDuration,
          fare: {
            total: ride.fare?.totalFare,
            driverEarnings: ride.fare?.driverEarnings,
            platformFee: ride.fare?.platformFee,
            tip: ride.fare?.tip
          }
        },
        scheduling: {
          isScheduled: ride.isScheduled,
          scheduledTime,
          startsInMinutes: scheduledInMinutes
        }
      };
    }).filter((ride) => {
      if (!ride.pickup?.coordinates) return false;
      if (ride.proximity.distanceToPickupKm === null) return true;
      return ride.proximity.distanceToPickupKm <= searchRadiusKm;
    }).sort((a, b) => {
      const distanceA = a.proximity.distanceToPickupKm ?? Number.MAX_SAFE_INTEGER;
      const distanceB = b.proximity.distanceToPickupKm ?? Number.MAX_SAFE_INTEGER;
      return distanceA - distanceB;
    });

    res.status(200).json({
      success: true,
      count: enrichedRides.length,
      rides: enrichedRides
    });
 
  } catch (error) {
    console.error('❌ Get available rides error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch available rides'
    });
  }
});

// @route   PUT /api/rides/:id/accept
// @desc    Driver accepts a ride
// @access  Private (Driver only)
router.put('/:id/accept', protect, restrictTo('driver'), async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check if ride is available for acceptance
    const validStatuses = ride.isScheduled ? ['scheduled'] : ['pending'];
    if (!validStatuses.includes(ride.status)) {
      return res.status(400).json({
        success: false,
        message: 'Ride is no longer available'
      });
    }

    // Check if driver already has an active ride
    const activeRide = await Ride.findOne({
      driver: req.user._id,
      status: { $in: ['accepted', 'arriving', 'arrived', 'started'] }
    });

    if (activeRide) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active ride'
      });
    }

    // For scheduled rides, check if it's too early to accept (more than 2 hours before)
    if (ride.isScheduled && ride.status === 'scheduled') {
      const timeUntilRide = new Date(ride.scheduledTime) - new Date();
      const twoHours = 2 * 60 * 60 * 1000;
      
      if (timeUntilRide > twoHours) {
        return res.status(400).json({
          success: false,
          message: 'This scheduled ride cannot be accepted yet. Please wait until closer to the scheduled time.'
        });
      }
    }

    // Assign driver to ride
    ride.driver = req.user._id;
    ride.status = 'accepted';
    ride.acceptedAt = Date.now();

    await ride.save();

    // Populate driver info
    await ride.populate('driver', 'fullName phone rating driverInfo');

    console.log('✅ Ride accepted:', ride.rideId, 'by driver:', req.user.email,
                ride.isScheduled ? `(Scheduled for ${ride.scheduledTime})` : '');

    // TODO: Emit socket event to notify rider
    // io.to(ride.rider.toString()).emit('ride-accepted', ride);

    res.status(200).json({
      success: true,
      message: 'Ride accepted successfully',
      ride
    });

  } catch (error) {
    console.error('❌ Accept ride error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to accept ride'
    });
  }
});

// ===== ENHANCED EDIT SCHEDULED RIDE ENDPOINT WITH REROUTING =====

// @route   PUT /api/rides/:id/edit-scheduled
// @desc    Edit a scheduled ride with full rerouting capabilities
// @access  Private (Rider only)
router.put('/:id/edit-scheduled', protect, restrictTo('rider'), async (req, res) => {
  try {
    const {
      pickup,
      dropoff,
      scheduledTime,
      specialRequests,
      newDistance,
      newDuration,
      newFare
    } = req.body;

    const ride = await Ride.findById(req.params.id);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check authorization
    if (ride.rider.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to edit this ride'
      });
    }

    // Check if ride is a scheduled ride
    if (!ride.isScheduled || ride.status !== 'scheduled') {
      return res.status(400).json({
        success: false,
        message: 'Only scheduled rides can be edited'
      });
    }

    // Check if ride can be edited (no driver assigned, not too close to scheduled time)
    if (ride.driver) {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit ride after driver has been assigned'
      });
    }

    const now = new Date();
    const currentScheduledTime = new Date(ride.scheduledTime);
    const timeUntilCurrentRide = currentScheduledTime - now;
    const minEditTime = 60 * 60 * 1000; // 1 hour before scheduled time

    if (timeUntilCurrentRide < minEditTime) {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit ride within 1 hour of scheduled time'
      });
    }

    // Validate new scheduled time if provided
    if (scheduledTime) {
      const newScheduledDateTime = new Date(scheduledTime);
      const minScheduledTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
      
      if (newScheduledDateTime <= minScheduledTime) {
        return res.status(400).json({
          success: false,
          message: 'New scheduled time must be at least 30 minutes from now'
        });
      }
    }

    // Store previous values for history
    const previousData = {
      pickup: { ...ride.pickup.toObject() },
      dropoff: { ...ride.dropoff.toObject() },
      scheduledTime: ride.scheduledTime,
      distance: ride.distance,
      estimatedDuration: ride.estimatedDuration,
      fare: { ...ride.fare.toObject() },
      specialRequests: ride.specialRequests
    };

    let locationsChanged = false;
    let newPickupAddress = ride.pickup.address;
    let newDropoffAddress = ride.dropoff.address;

    // ✅ ENHANCED: Update pickup location with proper geocoding
    if (pickup && pickup.coordinates) {
      locationsChanged = true;
      
      try {
        newPickupAddress = await reverseGeocode(pickup.coordinates.lat, pickup.coordinates.lng);
        console.log(`📍 Edit Scheduled - New pickup: ${newPickupAddress}`);
      } catch (geocodeError) {
        console.error('❌ Edit scheduled pickup geocoding failed:', geocodeError.message);
        newPickupAddress = `Location (${pickup.coordinates.lat.toFixed(4)}, ${pickup.coordinates.lng.toFixed(4)})`;
      }

      ride.pickup = {
        address: newPickupAddress,
        coordinates: {
          lat: pickup.coordinates.lat,
          lng: pickup.coordinates.lng
        },
        timestamp: Date.now()
      };
    }

    // ✅ ENHANCED: Update dropoff location with proper geocoding
    if (dropoff && dropoff.coordinates) {
      locationsChanged = true;
      
      try {
        newDropoffAddress = await reverseGeocode(dropoff.coordinates.lat, dropoff.coordinates.lng);
        console.log(`🎯 Edit Scheduled - New dropoff: ${newDropoffAddress}`);
      } catch (geocodeError) {
        console.error('❌ Edit scheduled dropoff geocoding failed:', geocodeError.message);
        newDropoffAddress = `Location (${dropoff.coordinates.lat.toFixed(4)}, ${dropoff.coordinates.lng.toFixed(4)})`;
      }

      ride.dropoff = {
        address: newDropoffAddress,
        coordinates: {
          lat: dropoff.coordinates.lat,
          lng: dropoff.coordinates.lng
        }
      };
    }

    // Update scheduled time if provided
    if (scheduledTime) {
      ride.scheduledTime = new Date(scheduledTime);
    }

    // Update special requests if provided
    if (specialRequests !== undefined) {
      ride.specialRequests = specialRequests;
    }

    // ✅ ENHANCED: Handle distance/duration/fare updates from frontend rerouting
    if (locationsChanged) {
      if (newDistance && newDuration && newFare) {
        // Use values provided from frontend rerouting calculations
        ride.distance = newDistance;
        ride.estimatedDuration = newDuration;
        ride.fare.totalFare = newFare;
        
        console.log(`📊 Using frontend rerouting values - Distance: ${newDistance}km, Duration: ${newDuration}min, Fare: M${newFare}`);
      } else {
        // Recalculate distance and duration if locations changed but no frontend values provided
        const startLat = pickup?.coordinates?.lat || ride.pickup.coordinates.lat;
        const startLng = pickup?.coordinates?.lng || ride.pickup.coordinates.lng;
        const endLat = dropoff?.coordinates?.lat || ride.dropoff.coordinates.lat;
        const endLng = dropoff?.coordinates?.lng || ride.dropoff.coordinates.lng;

        ride.distance = calculateDistance(startLat, startLng, endLat, endLng);
        ride.estimatedDuration = Math.ceil((ride.distance / 40) * 60);
        
        // Recalculate fare using system pricing
        ride.calculateFare();
        console.log(`📊 Recalculated route - Distance: ${ride.distance}km, Duration: ${ride.estimatedDuration}min, Fare: M${ride.fare.totalFare}`);
      }
    }

    // ✅ ENHANCED: Apply rerouting penalty for location changes (5% of original fare)
    let reroutePenalty = 0;
    let penaltyApplied = false;
    
    if (locationsChanged) {
      reroutePenalty = ride.calculateReroutePenalty();
      penaltyApplied = reroutePenalty > 0;
      
      if (penaltyApplied) {
        ride.fare.totalFare += reroutePenalty;
        ride.fare.reroutePenalty = reroutePenalty;
        console.log(`💰 Applied rerouting penalty: M${reroutePenalty.toFixed(2)}`);
      }
    } else {
      ride.fare.reroutePenalty = 0;
    }

    // Recalculate driver earnings based on final fare
    const platformFeePercentage = 0.20;
    ride.fare.platformFee = ride.fare.totalFare * platformFeePercentage;
    ride.fare.driverEarnings = ride.fare.totalFare - ride.fare.platformFee;

    // ✅ ENHANCED: Add reroute history for location changes
    if (locationsChanged) {
      if (!ride.rerouteHistory) {
        ride.rerouteHistory = [];
      }

      ride.rerouteHistory.push({
        previousPickup: previousData.pickup,
        previousDropoff: previousData.dropoff,
        reroutedAt: Date.now(),
        reroutedBy: req.user._id,
        penaltyApplied: penaltyApplied,
        penaltyAmount: penaltyApplied ? reroutePenalty : 0,
        reason: 'Scheduled ride edit'
      });
    }

    // ✅ ENHANCED: Add edit history for all changes
    if (!ride.editHistory) {
      ride.editHistory = [];
    }

    const changes = [];
    if (pickup && pickup.coordinates) changes.push('pickup');
    if (dropoff && dropoff.coordinates) changes.push('dropoff');
    if (scheduledTime) changes.push('scheduledTime');
    if (specialRequests !== undefined) changes.push('specialRequests');

    ride.editHistory.push({
      previousData,
      editedAt: Date.now(),
      editedBy: req.user._id,
      changes: changes,
      locationsChanged: locationsChanged,
      penaltyApplied: penaltyApplied,
      penaltyAmount: penaltyApplied ? reroutePenalty : 0
    });

    // Update metadata
    ride.metadata.lastUpdated = Date.now();
    ride.metadata.rerouteCount = (ride.metadata.rerouteCount || 0) + (locationsChanged ? 1 : 0);
    ride.metadata.editCount = (ride.metadata.editCount || 0) + 1;

    await ride.save();

    console.log('✅ Scheduled ride edited:', ride.rideId, 
                `New scheduled time: ${ride.scheduledTime}`,
                `New fare: M${ride.fare.totalFare}`,
                penaltyApplied ? `(Penalty: M${reroutePenalty.toFixed(2)})` : '');

    res.status(200).json({
      success: true,
      message: penaltyApplied ? 
        'Scheduled ride updated successfully (small penalty applied for location changes)' : 
        'Scheduled ride updated successfully',
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        status: ride.status,
        pickup: ride.pickup,
        dropoff: ride.dropoff,
        distance: ride.distance,
        estimatedDuration: ride.estimatedDuration,
        fare: ride.fare,
        scheduledTime: ride.scheduledTime,
        isScheduled: ride.isScheduled,
        specialRequests: ride.specialRequests,
        rerouteHistory: ride.rerouteHistory,
        editHistory: ride.editHistory,
        penaltyApplied: penaltyApplied,
        penaltyAmount: penaltyApplied ? reroutePenalty : 0,
        locationsChanged: locationsChanged
      }
    });

  } catch (error) {
    console.error('❌ Edit scheduled ride error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update scheduled ride',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ✅ ADD THIS TO YOUR rides.js BACKEND FILE

// @route   GET /api/rides/:id/cancellation-check
// @desc    Check cancellation rules and penalties for a ride
// @access  Private
router.get('/:id/cancellation-check', protect, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check authorization - user can only check their own rides
    if (ride.rider.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to check this ride'
      });
    }

    // Check if ride can be cancelled at all
    if (ride.status === 'completed' || ride.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Ride is already completed or cancelled',
        canCancel: false,
        penalty: false,
        amount: 0,
        reason: 'Ride already ended'
      });
    }

    // Calculate cancellation penalties based on business rules
    let penalty = false;
    let amount = 0;
    let reason = 'No penalty';
    let canCancel = true;
    
    const now = new Date();
    const scheduledTime = new Date(ride.scheduledTime);
    const timeUntilRide = scheduledTime - now;
    const thirtyMinutes = 30 * 60 * 1000;
    const oneHour = 60 * 60 * 1000;

    if (ride.isScheduled || ride.status === 'scheduled') {
      // SCHEDULED RIDE CANCELLATION RULES
      
      // Check if too close to scheduled time (within 1 hour)
      if (timeUntilRide <= oneHour) {
        canCancel = false;
        reason = 'Cannot cancel scheduled ride within 1 hour of scheduled time';
      }
      // Check for late cancellation penalty (within 30 minutes)
      else if (timeUntilRide < thirtyMinutes) {
        penalty = true;
        amount = 5.00;
        reason = 'Late cancellation (within 30 minutes of scheduled time)';
      }
      // Check if driver already assigned
      else if (ride.driver && (ride.status === 'accepted' || ride.status === 'arriving' || ride.status === 'arrived')) {
        penalty = true;
        amount = 8.00;
        reason = 'Driver already assigned and en route';
      }
      
    } else {
      // REGULAR RIDE CANCELLATION RULES
      
      // Check if driver already assigned
      if (ride.driver && (ride.status === 'accepted' || ride.status === 'arriving' || ride.status === 'arrived')) {
        penalty = true;
        amount = 5.00;
        reason = 'Driver already assigned to active ride';
      }
      // Check if ride already started
      else if (ride.status === 'started') {
        canCancel = false;
        reason = 'Cannot cancel ride that has already started';
      }
    }

    // Additional check: if ride is too old (pending for too long)
    if (ride.status === 'pending' && !ride.isScheduled) {
      const rideTime = new Date(ride.requestedAt || ride.createdAt);
      const timeElapsed = now - rideTime;
      const thirtyMinutesElapsed = 30 * 60 * 1000;
      
      if (timeElapsed > thirtyMinutesElapsed) {
        // Ride is stale - backend auto-cancellation service should handle this
        canCancel = false;
        reason = 'This ride is being automatically processed by the system';
      }
    }

    res.status(200).json({
      success: true,
      canCancel,
      penalty,
      amount,
      reason,
      rideDetails: {
        id: ride._id,
        rideId: ride.rideId,
        status: ride.status,
        isScheduled: ride.isScheduled,
        scheduledTime: ride.scheduledTime,
        hasDriver: !!ride.driver,
        driverStatus: ride.driver ? ride.status : 'no driver'
      }
    });

  } catch (error) {
    console.error('❌ Cancellation check error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check cancellation rules',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   POST /api/rides/:id/rate
// @desc    Rate a completed ride
// @access  Private
router.post('/:id/rate', protect, async (req, res) => {
  try {
    const { rating, comment, tags } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5'
      });
    }

    const ride = await Ride.findById(req.params.id);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Check if ride is completed
    if (ride.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Can only rate completed rides'
      });
    }

    // Determine who is rating
    const isRider = ride.rider.toString() === req.user._id.toString();
    const isDriver = ride.driver.toString() === req.user._id.toString();

    if (!isRider && !isDriver) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to rate this ride'
      });
    }

    // Update rating
    if (isRider) {
      // Rider rating driver
      if (ride.riderRating.rating) {
        return res.status(400).json({
          success: false,
          message: 'You have already rated this ride'
        });
      }

      ride.riderRating = {
        rating,
        comment: comment || '',
        tags: tags || [],
        ratedAt: Date.now()
      };

      // Update driver's overall rating
      const driverStats = await Ride.aggregate([
        { $match: { driver: ride.driver, 'riderRating.rating': { $exists: true } } },
        { $group: { _id: null, avgRating: { $avg: '$riderRating.rating' }, count: { $sum: 1 } } }
      ]);

      if (driverStats.length > 0) {
        await User.findByIdAndUpdate(ride.driver, {
          rating: driverStats[0].avgRating,
          totalRatings: driverStats[0].count
        });
      }

    } else {
      // Driver rating rider
      if (ride.driverRating.rating) {
        return res.status(400).json({
          success: false,
          message: 'You have already rated this rider'
        });
      }

      ride.driverRating = {
        rating,
        comment: comment || '',
        tags: tags || [],
        ratedAt: Date.now()
      };

      // Update rider's overall rating
      const riderStats = await Ride.aggregate([
        { $match: { rider: ride.rider, 'driverRating.rating': { $exists: true } } },
        { $group: { _id: null, avgRating: { $avg: '$driverRating.rating' }, count: { $sum: 1 } } }
      ]);

      if (riderStats.length > 0) {
        await User.findByIdAndUpdate(ride.rider, {
          rating: riderStats[0].avgRating,
          totalRatings: riderStats[0].count
        });
      }
    }

    await ride.save();

    console.log('✅ Ride rated:', ride.rideId, 'by', req.user.role);

    res.status(200).json({
      success: true,
      message: 'Rating submitted successfully',
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        riderRating: ride.riderRating,
        driverRating: ride.driverRating
      }
    });

  } catch (error) {
    console.error('❌ Rate ride error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit rating'
    });
  }
});

// @route   GET /api/rides/stats
// @desc    Get ride statistics for current user
// @access  Private
router.get('/stats', protect, async (req, res) => {
  try {
    const stats = await Ride.getUserStats(req.user._id, req.user.role);

    res.status(200).json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('❌ Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch statistics'
    });
  }
});

module.exports = router;