// routes/blockchain.js - BLOCKCHAIN ROUTES FOR RIDE DATA STORAGE
const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth');
const blockchainService = require('../services/blockchainService');
const Ride = require('../models/Ride');
const User = require('../models/User');

/**
 * @route   POST /api/blockchain/store-ride
 * @desc    Store ride data on blockchain
 * @access  Private
 */
router.post('/store-ride', protect, async (req, res) => {
  try {
    const { rideId } = req.body;

    if (!rideId) {
      return res.status(400).json({
        success: false,
        message: 'Ride ID is required'
      });
    }

    // Get ride data
    const ride = await Ride.findById(rideId).populate('rider').populate('driver');
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify user has access to this ride
    const isRider = ride.rider._id.toString() === req.user._id.toString();
    const isDriver = ride.driver._id.toString() === req.user._id.toString();

    if (!isRider && !isDriver) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this ride data'
      });
    }

    // Prepare ride data for blockchain storage
    const rideData = {
      rideId: ride.rideId,
      riderId: ride.rider._id.toString(),
      driverId: ride.driver._id.toString(),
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
      completedAt: ride.completedAt,
      route: ride.route || [],
      waypoints: ride.waypoints || [],
      status: ride.status
    };

    // Store on blockchain
    const result = await blockchainService.storeRideData(rideData);

    if (result.success) {
      // Update ride with blockchain reference
      ride.blockchainData = {
        stored: true,
        blockIndex: result.block.index,
        blockHash: result.block.hash,
        transactionHash: result.transaction.hash,
        storedAt: new Date()
      };
      await ride.save();

      console.log(`✅ Ride ${ride.rideId} stored on blockchain - Block #${result.block.index}`);

      res.status(200).json({
        success: true,
        message: 'Ride data stored on blockchain successfully',
        blockchainData: {
          blockIndex: result.block.index,
          blockHash: result.block.hash,
          transactionHash: result.transaction.hash,
          verification: result.blockchainVerification
        }
      });
    } else {
      throw new Error(result.error);
    }

  } catch (error) {
    console.error('❌ Blockchain ride storage error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to store ride data on blockchain',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/blockchain/store-payment
 * @desc    Store payment transaction on blockchain
 * @access  Private
 */
router.post('/store-payment', protect, async (req, res) => {
  try {
    const { rideId, amount, paymentMethod } = req.body;

    if (!rideId || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Ride ID and amount are required'
      });
    }

    // Get ride data
    const ride = await Ride.findById(rideId).populate('rider').populate('driver');
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify payment was made
    if (ride.paymentStatus !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Payment must be completed before storing on blockchain'
      });
    }

    // Prepare payment data for blockchain
    const paymentData = {
      rideId: ride.rideId,
      fromUserId: ride.rider._id.toString(),
      toUserId: ride.driver._id.toString(),
      amount: amount,
      currency: 'LSL',
      paymentMethod: paymentMethod || ride.paymentMethod,
      timestamp: ride.paymentDate || new Date()
    };

    // Store on blockchain
    const result = await blockchainService.storePaymentTransaction(paymentData);

    if (result.success) {
      // Update ride with blockchain payment reference
      if (!ride.blockchainData) ride.blockchainData = {};
      ride.blockchainData.paymentStored = true;
      ride.blockchainData.paymentBlockIndex = result.block.index;
      ride.blockchainData.paymentBlockHash = result.block.hash;
      ride.blockchainData.paymentTransactionHash = result.transaction.hash;

      await ride.save();

      console.log(`💰 Payment for ride ${ride.rideId} stored on blockchain - Block #${result.block.index}`);

      res.status(200).json({
        success: true,
        message: 'Payment transaction stored on blockchain successfully',
        blockchainData: {
          blockIndex: result.block.index,
          blockHash: result.block.hash,
          transactionHash: result.transaction.hash
        }
      });
    } else {
      throw new Error(result.error);
    }

  } catch (error) {
    console.error('❌ Blockchain payment storage error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to store payment on blockchain',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/blockchain/verify-ride/:rideId
 * @desc    Verify ride data integrity on blockchain
 * @access  Private
 */
router.get('/verify-ride/:rideId', protect, async (req, res) => {
  try {
    const { rideId } = req.params;

    // Get ride data
    const ride = await Ride.findById(rideId).populate('rider').populate('driver');
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify user has access to this ride
    const isRider = ride.rider._id.toString() === req.user._id.toString();
    const isDriver = ride.driver._id.toString() === req.user._id.toString();

    if (!isRider && !isDriver) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to verify this ride'
      });
    }

    // Verify on blockchain
    const verification = blockchainService.verifyRideIntegrity(rideId);

    res.status(200).json({
      success: true,
      rideId,
      verification,
      blockchainData: ride.blockchainData || null,
      rideStatus: {
        paymentStatus: ride.paymentStatus,
        payoutStatus: ride.payoutStatus,
        completedAt: ride.completedAt
      }
    });

  } catch (error) {
    console.error('❌ Blockchain verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify ride on blockchain',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/blockchain/stats
 * @desc    Get blockchain network statistics
 * @access  Private (Admin only)
 */
router.get('/stats', protect, restrictTo('admin'), async (req, res) => {
  try {
    const stats = blockchainService.getStats();
    const networkInfo = blockchainService.getNetworkInfo();

    res.status(200).json({
      success: true,
      blockchain: stats,
      network: networkInfo,
      timestamp: new Date()
    });

  } catch (error) {
    console.error('❌ Blockchain stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get blockchain statistics',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/blockchain/user-dashboard
 * @desc    Get user's blockchain dashboard with personal records
 * @access  Private
 */
router.get('/user-dashboard', protect, async (req, res) => {
  try {
    const userId = req.user._id.toString();

    // Get user's blockchain activity
    const rideHistory = blockchainService.getRideHistory(userId);
    const userStats = blockchainService.getUserBlockchainStats(userId);

    // Group transactions by type
    const transactionsByType = rideHistory.reduce((acc, transaction) => {
      const type = transaction.type;
      if (!acc[type]) acc[type] = [];
      acc[type].push(transaction);
      return acc;
    }, {});

    // Get recent activity (last 10 transactions)
    const recentActivity = rideHistory.slice(0, 10);

    res.status(200).json({
      success: true,
      userId,
      dashboard: {
        totalTransactions: rideHistory.length,
        transactionsByType,
        recentActivity,
        stats: userStats,
        lastActivity: rideHistory.length > 0 ? rideHistory[0].timestamp : null
      },
      timestamp: new Date()
    });

  } catch (error) {
    console.error('❌ User blockchain dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user blockchain dashboard',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/blockchain/ride-history/:userId
 * @desc    Get user's ride history from blockchain
 * @access  Private
 */
router.get('/ride-history/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;

    // Verify user can access this data
    if (userId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this user\'s data'
      });
    }

    const rideHistory = blockchainService.getRideHistory(userId);

    // Group by ride
    const ridesMap = new Map();
    rideHistory.forEach(transaction => {
      const rideId = transaction.rideId;
      if (!ridesMap.has(rideId)) {
        ridesMap.set(rideId, {
          rideId,
          transactions: [],
          firstSeen: transaction.blockTimestamp,
          lastSeen: transaction.blockTimestamp
        });
      }

      const ride = ridesMap.get(rideId);
      ride.transactions.push({
        type: transaction.type,
        amount: transaction.amount,
        timestamp: transaction.timestamp,
        blockIndex: transaction.blockIndex,
        blockHash: transaction.blockHash
      });

      ride.firstSeen = Math.min(ride.firstSeen, transaction.blockTimestamp);
      ride.lastSeen = Math.max(ride.lastSeen, transaction.blockTimestamp);
    });

    const rides = Array.from(ridesMap.values()).sort((a, b) => b.lastSeen - a.lastSeen);

    res.status(200).json({
      success: true,
      userId,
      totalRides: rides.length,
      rides,
      totalTransactions: rideHistory.length
    });

  } catch (error) {
    console.error('❌ Blockchain ride history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get ride history from blockchain',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/blockchain/blocks/:blockIndex
 * @desc    Get specific block data
 * @access  Private
 */
router.get('/blocks/:blockIndex', protect, async (req, res) => {
  try {
    const blockIndex = parseInt(req.params.blockIndex);

    if (isNaN(blockIndex) || blockIndex < 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid block index'
      });
    }

    const blockchain = blockchainService.blockchain;
    const block = blockchain.chain[blockIndex];

    if (!block) {
      return res.status(404).json({
        success: false,
        message: 'Block not found'
      });
    }

    res.status(200).json({
      success: true,
      block: {
        index: block.index,
        timestamp: block.timestamp,
        data: block.data,
        previousHash: block.previousHash,
        hash: block.hash,
        nonce: block.nonce
      }
    });

  } catch (error) {
    console.error('❌ Block retrieval error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve block data',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/blockchain/mine
 * @desc    Mine pending transactions (for testing)
 * @access  Private (Admin only)
 */
router.post('/mine', protect, restrictTo('admin'), async (req, res) => {
  try {
    const miningRewardAddress = req.body.rewardAddress || 'admin-network';

    const newBlock = blockchainService.blockchain.minePendingTransactions(miningRewardAddress);

    res.status(200).json({
      success: true,
      message: 'Block mined successfully',
      block: {
        index: newBlock.index,
        hash: newBlock.hash,
        timestamp: newBlock.timestamp,
        transactions: newBlock.data.transactions.length
      }
    });

  } catch (error) {
    console.error('❌ Mining error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mine block',
      error: error.message
    });
  }
});

module.exports = router;
