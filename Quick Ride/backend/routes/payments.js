// routes/payments.js - COMPLETE PAYMENT ROUTES WITH WALLET & DRIVER PAYOUTS
const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth');
const User = require('../models/User');
const Ride = require('../models/Ride');

// ✅ FIXED: Import M-Pesa service directly without try-catch
const MpesaService = require('../utils/mpesa');

// ===== WALLET ROUTES =====

// @route   GET /api/payments/mpesa/balance
// @desc    Get user's wallet balance
// @access  Private
router.get('/mpesa/balance', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    res.status(200).json({
      success: true,
      balance: user.wallet.balance,
      currency: user.wallet.currency,
      walletActive: user.wallet.isActive,
      canWithdraw: user.canWithdraw
    });
    
  } catch (error) {
    console.error('❌ Balance fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch balance'
    });
  }
});

// @route   GET /api/payments/wallet/transactions
// @desc    Get user's wallet transactions
// @access  Private
router.get('/wallet/transactions', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const { limit = 10, page = 1 } = req.query;
    
    const transactions = user.transactions
      .slice(0, parseInt(limit))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.status(200).json({
      success: true,
      transactions,
      total: user.transactions.length
    });
    
  } catch (error) {
    console.error('❌ Transactions fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch transactions'
    });
  }
});

// ===== M-PESA ROUTES =====

// ✅ ADDED: Test authentication endpoint
// @route   GET /api/payments/mpesa/test-auth
// @desc    Test M-Pesa authentication
// @access  Public
router.get('/mpesa/test-auth', async (req, res) => {
  try {
    const result = await MpesaService.testAuthentication();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'M-Pesa authentication test failed',
      error: error.message
    });
  }
});

// @route   GET /api/payments/mpesa/status
// @desc    Check M-Pesa service status
// @access  Public
router.get('/mpesa/status', async (req, res) => {
  try {
    // ✅ FIXED: Use testAuthentication if it exists, otherwise fall back to testConnection
    let status;
    if (typeof MpesaService.testAuthentication === 'function') {
      status = await MpesaService.testAuthentication();
    } else {
      status = await MpesaService.testConnection();
    }
    
    res.json({
      success: true,
      ...status,
      configured: !!(process.env.MPESA_CONSUMER_KEY && process.env.MPESA_CONSUMER_SECRET),
      mode: process.env.MPESA_ENVIRONMENT || 'simulation',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.json({
      success: false,
      message: 'M-Pesa service status check failed',
      error: error.message,
      mode: 'simulation',
      configured: false
    });
  }
});

// @route   POST /api/payments/mpesa/deposit
// @desc    Deposit money to wallet via M-Pesa
// @access  Private
router.post('/mpesa/deposit', protect, async (req, res) => {
  try {
    const { amount, phone } = req.body;

    // Validate input
    if (!amount || amount < 10) {
      return res.status(400).json({
        success: false,
        message: 'Minimum deposit amount is M10'
      });
    }

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    // Generate unique transaction reference
    const transactionRef = `DEP-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    let stkResponse;
    let isSimulated = true; // ✅ FIXED: Force simulation mode

    // ✅ FIXED: Always use simulation mode for now
    console.log('🔧 FORCED SIMULATION MODE: Using simulated M-Pesa payment');
    stkResponse = await MpesaService.stkPush(phone, amount, transactionRef, 'Quick Ride Deposit');

    // Create pending transaction in user's wallet
    const user = await User.findById(req.user._id);
    const transaction = user.addTransaction({
      type: 'deposit',
      amount: amount,
      description: `M-Pesa Deposit - ${transactionRef}`,
      status: 'completed', // ✅ FIXED: Always complete immediately in simulation
      paymentMethod: 'mpesa',
      metadata: {
        mpesaCheckoutID: stkResponse.checkoutRequestID,
        mpesaMerchantID: stkResponse.merchantRequestID,
        transactionRef: transactionRef,
        phone: phone,
        simulated: isSimulated
      }
    });

    // ✅ FIXED: Always update wallet balance in simulation
    user.updateWalletBalance(amount, 'deposit');

    await user.save();

    res.status(200).json({
      success: true,
      message: 'M-Pesa payment simulation completed successfully!',
      simulated: isSimulated,
      transaction: {
        id: transaction.transactionId,
        amount: amount,
        checkoutRequestID: stkResponse.checkoutRequestID,
        customerMessage: stkResponse.customerMessage,
        status: 'completed'
      },
      newBalance: user.wallet.balance
    });

  } catch (error) {
    console.error('❌ M-Pesa deposit error:', error);
    
    // Provide better error messages
    let errorMessage = error.message || 'Failed to process payment';
    
    if (error.message.includes('Invalid Access Token')) {
      errorMessage = 'M-Pesa authentication failed. Using simulation mode.';
    } else if (error.message.includes('Invalid phone number')) {
      errorMessage = error.message;
    }
    
    res.status(500).json({
      success: false,
      message: errorMessage,
      simulated: true
    });
  }
});

// @route   POST /api/payments/mpesa/pay-ride
// @desc    Pay for ride via M-Pesa (Simulation in development)
// @access  Private
router.post('/mpesa/pay-ride', protect, async (req, res) => {
  try {
    const { rideId, phone } = req.body;

    // Get ride details
    const ride = await Ride.findById(rideId);
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify ride belongs to user
    if (ride.rider.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to pay for this ride'
      });
    }

    // Check if ride is completed
    if (ride.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Can only pay for completed rides'
      });
    }

    // Check if already paid
    if (ride.paymentStatus === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Ride already paid'
      });
    }

    const amount = ride.fare.totalFare;
    let isSimulated = true; // ✅ FIXED: Force simulation mode

    // Generate unique transaction reference
    const transactionRef = `RIDE-${ride.rideId}`;

    // ✅ FIXED: Always use simulation mode
    console.log('🔧 FORCED SIMULATION MODE: Using simulated ride payment');
    const stkResponse = await MpesaService.stkPush(phone, amount, transactionRef, 'Quick Ride Payment');

    // Update ride with payment info
    ride.paymentMethod = 'mpesa';
    ride.paymentStatus = 'completed'; // ✅ FIXED: Always complete immediately
    ride.mpesaPayment = {
      checkoutRequestID: stkResponse.checkoutRequestID,
      merchantRequestID: stkResponse.merchantRequestID,
      initiatedAt: new Date(),
      completedAt: new Date(),
      phone: phone,
      simulated: isSimulated
    };

    // Add payment transaction
    ride.addPaymentTransaction({
      type: 'payment',
      amount: ride.fare.totalFare,
      status: 'completed',
      method: 'mpesa',
      notes: 'M-Pesa payment completed (simulation)'
    });

    // Pay driver their earnings
    await processDriverPayout(ride);

    await ride.save();

    res.status(200).json({
      success: true,
      message: 'Ride payment completed successfully! Driver has been paid.',
      simulated: isSimulated,
      ride: {
        id: ride._id,
        rideId: ride.rideId,
        amount: amount,
        checkoutRequestID: stkResponse.checkoutRequestID,
        customerMessage: stkResponse.customerMessage,
        paymentStatus: ride.paymentStatus
      }
    });

  } catch (error) {
    console.error('❌ M-Pesa ride payment error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to process ride payment'
    });
  }
});

// ===== DRIVER PAYOUT ROUTES =====

// @route   POST /api/payments/driver/payout
// @desc    Process driver payout for completed ride
// @access  Private
router.post('/driver/payout', protect, async (req, res) => {
  try {
    const { rideId } = req.body;

    const ride = await Ride.findById(rideId).populate('driver');
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found'
      });
    }

    // Verify user is the driver for this ride
    if (ride.driver._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to receive payout for this ride'
      });
    }

    // Check if ride is completed and paid
    if (ride.status !== 'completed' || ride.paymentStatus !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Ride must be completed and paid before payout'
      });
    }

    // Check if already paid out
    if (ride.payoutStatus === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Payout already processed for this ride'
      });
    }

    const driverEarnings = ride.fare.driverEarnings;
    const driver = await User.findById(ride.driver._id);

    // Add earnings to driver's wallet
    driver.updateWalletBalance(driverEarnings, 'ride_earning');
    
    driver.addTransaction({
      type: 'ride_earning',
      amount: driverEarnings,
      description: `Ride earnings - ${ride.rideId}`,
      rideId: ride._id,
      status: 'completed'
    });

    // Update ride payout status
    ride.payoutStatus = 'completed';
    ride.payoutDate = new Date();
    ride.addPaymentTransaction({
      type: 'payout',
      amount: driverEarnings,
      status: 'completed',
      method: 'wallet',
      notes: 'Driver earnings paid to wallet'
    });

    await driver.save();
    await ride.save();

    console.log(`✅ Driver payout processed: ${driver.email} earned M${driverEarnings}`);

    res.status(200).json({
      success: true,
      message: 'Payout processed successfully',
      payout: {
        amount: driverEarnings,
        rideId: ride.rideId,
        newBalance: driver.wallet.balance
      }
    });

  } catch (error) {
    console.error('❌ Driver payout error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process driver payout'
    });
  }
});

// @route   POST /api/payments/driver/withdraw
// @desc    Withdraw driver earnings to M-Pesa
// @access  Private
router.post('/driver/withdraw', protect, restrictTo('driver'), async (req, res) => {
  try {
    const { amount, phone } = req.body;

    const driver = await User.findById(req.user._id);
    
    // Check if driver has sufficient balance
    if (driver.wallet.balance < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance for withdrawal'
      });
    }

    // Check minimum withdrawal amount
    const minWithdrawal = driver.driverInfo?.minPayoutAmount || 100;
    if (amount < minWithdrawal) {
      return res.status(400).json({
        success: false,
        message: `Minimum withdrawal amount is M${minWithdrawal}`
      });
    }

    let isSimulated = true; // ✅ FIXED: Force simulation mode

    // ✅ FIXED: Always use simulation mode
    console.log('🔧 FORCED SIMULATION MODE: Using simulated withdrawal');
    const payoutResponse = await MpesaService.sendPayment(phone, amount, 'Driver Earnings Withdrawal');

    if (payoutResponse.success) {
      // Deduct from driver's wallet
      driver.updateWalletBalance(amount, 'withdrawal');
      
      driver.addTransaction({
        type: 'withdrawal',
        amount: -amount,
        description: `Earnings withdrawal to ${phone}`,
        status: 'completed',
        paymentMethod: 'mpesa',
        metadata: {
          conversationID: payoutResponse.conversationID,
          phone: phone,
          simulated: isSimulated
        }
      });

      await driver.save();

      res.status(200).json({
        success: true,
        message: 'Withdrawal simulation completed successfully!',
        simulated: isSimulated,
        transaction: {
          amount: amount,
          newBalance: driver.wallet.balance,
          conversationID: payoutResponse.conversationID
        }
      });
    } else {
      throw new Error(payoutResponse.responseDescription || 'Withdrawal failed');
    }

  } catch (error) {
    console.error('❌ Driver withdrawal error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to process withdrawal'
    });
  }
});

// ===== PAYMENT PROCESSING FUNCTIONS =====

// Process driver payout for completed ride
async function processDriverPayout(ride) {
  try {
    if (!ride.driver) {
      console.log('⚠️ No driver assigned to ride, skipping payout');
      return;
    }

    const driverEarnings = ride.fare.driverEarnings;
    const driver = await User.findById(ride.driver);

    if (!driver) {
      console.error('❌ Driver not found for payout');
      return;
    }

    // Add earnings to driver's wallet
    driver.updateWalletBalance(driverEarnings, 'ride_earning');
    
    driver.addTransaction({
      type: 'ride_earning',
      amount: driverEarnings,
      description: `Ride earnings - ${ride.rideId}`,
      rideId: ride._id,
      status: 'completed'
    });

    // Update ride payout status
    ride.payoutStatus = 'completed';
    ride.payoutDate = new Date();
    ride.addPaymentTransaction({
      type: 'payout',
      amount: driverEarnings,
      status: 'completed',
      method: 'wallet',
      notes: 'Driver earnings paid to wallet'
    });

    await driver.save();
    await ride.save();

    console.log(`✅ Driver payout: ${driver.email} earned M${driverEarnings} from ${ride.rideId}`);

  } catch (error) {
    console.error('❌ Driver payout processing error:', error);
    throw error;
  }
}

// ===== M-PESA CALLBACK =====

// @route   POST /api/payments/mpesa-callback
// @desc    M-Pesa payment callback (webhook) - For real M-Pesa integration
// @access  Public (called by Safaricom)
router.post('/mpesa-callback', async (req, res) => {
  try {
    console.log('📱 M-Pesa Callback Received:', JSON.stringify(req.body, null, 2));

    // ✅ FIXED: Always use simulation mode
    console.log('🔧 SIMULATION MODE: Acknowledging callback');
    
    // Real M-Pesa callback processing would go here
    const callbackData = req.body;
    const validationResult = MpesaService.validateCallback(callbackData);

    if (validationResult.success) {
      console.log('✅ Simulated M-Pesa payment successful:', validationResult);
    } else {
      console.log('❌ Simulated M-Pesa payment failed:', validationResult);
    }

    // Always acknowledge receipt
    return res.status(200).json({
      ResultCode: 0,
      ResultDesc: "Success"
    });

  } catch (error) {
    console.error('❌ M-Pesa callback processing error:', error);
    
    // Still acknowledge receipt to M-Pesa
    res.status(200).json({
      ResultCode: 0,
      ResultDesc: "Success"
    });
  }
});

// ===== WALLET DEPOSIT (TESTING) =====

// @route   POST /api/payments/wallet/deposit
// @desc    Direct wallet deposit (for testing)
// @access  Private
router.post('/wallet/deposit', protect, async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid amount is required'
      });
    }

    const user = await User.findById(req.user._id);
    const transactionRef = `WALLET-${Date.now()}`;

    // Add to wallet
    user.updateWalletBalance(amount, 'deposit');
    
    const transaction = user.addTransaction({
      type: 'deposit',
      amount: amount,
      description: `Wallet Deposit - ${transactionRef}`,
      status: 'completed',
      paymentMethod: 'wallet'
    });

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Wallet deposit successful',
      transaction: {
        id: transaction.transactionId,
        amount: amount,
        newBalance: user.wallet.balance
      }
    });

  } catch (error) {
    console.error('❌ Wallet deposit error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to process wallet deposit'
    });
  }
});

module.exports = router;