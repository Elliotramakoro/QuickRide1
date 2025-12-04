// utils/mpesa.js - FORCED SIMULATION MODE (B2B Credentials Only)
const axios = require('axios');
const crypto = require('crypto');

class MpesaService {
  constructor() {
    this.consumerKey = process.env.MPESA_CONSUMER_KEY;
    this.consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    
    // Since you only have B2B credentials, force simulation
    this.simulationMode = true;
    
    console.log('🔧 M-Pesa Service: FORCED SIMULATION MODE (B2B credentials only)');
    console.log('📝 Available APIs: B2B Express Checkout only');
    console.log('💡 STK Push requires "Lipa Na M-Pesa Sandbox" product');
  }

  // Generate access token (simulated)
  async generateAccessToken() {
    if (this.simulationMode) {
      console.log('🔧 SIMULATION: Access token generated');
      return 'simulated-access-token';
    }

    try {
      const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
      
      const response = await axios.get(`https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials`, {
        headers: {
          Authorization: `Basic ${auth}`
        },
        timeout: 10000
      });

      console.log('✅ M-Pesa access token generated successfully');
      return response.data.access_token;

    } catch (error) {
      console.error('❌ M-Pesa access token error:', error.response?.data || error.message);
      throw new Error('M-Pesa authentication failed. Using simulation mode.');
    }
  }

  // Test authentication (for frontend status check)
  async testAuthentication() {
    console.log('🔧 testAuthentication: FORCED SIMULATION');
    
    try {
      // Simulate authentication test
      await new Promise(resolve => setTimeout(resolve, 500));
      
      return {
        success: true,
        authenticated: true,
        message: 'M-Pesa simulation mode active',
        environment: 'simulation',
        simulation: true,
        note: 'All payments are simulated. Real M-Pesa requires proper API products.'
      };
    } catch (error) {
      return {
        success: false,
        authenticated: false,
        message: 'Authentication test failed',
        error: error.message,
        simulation: true
      };
    }
  }

  // Generate security credentials (simulated)
  generatePassword(timestamp) {
    return Buffer.from(`simulated-password-${timestamp}`).toString('base64');
  }

  // Phone number formatting (kept for reference)
  formatPhoneNumber(phone) {
    if (!phone) {
      throw new Error('Phone number is required');
    }

    let cleaned = phone.replace(/\D/g, '');
    console.log(`📞 Formatting phone: ${phone} -> ${cleaned}`);

    // Kenya formats (for simulation)
    if (cleaned.startsWith('254') && cleaned.length === 12) {
      return cleaned;
    } else if (cleaned.startsWith('0') && cleaned.length === 10 && cleaned.startsWith('07')) {
      return '254' + cleaned.substring(1);
    } else if (cleaned.startsWith('7') && cleaned.length === 9) {
      return '254' + cleaned;
    }
    // Lesotho formats
    else if (cleaned.startsWith('0') && cleaned.length === 9) {
      return '266' + cleaned.substring(1);
    } else if (cleaned.startsWith('+266') && cleaned.length === 12) {
      return cleaned.substring(1);
    } else if (cleaned.startsWith('266') && cleaned.length === 11) {
      return cleaned;
    } else if (cleaned.startsWith('5') && cleaned.length === 8) {
      return '266' + cleaned;
    } else {
      console.warn('⚠️ Unknown phone format:', phone, 'cleaned:', cleaned);
      throw new Error(`Invalid phone number format: ${phone}`);
    }
  }

  // Phone validation (simulated)
  validatePhone(phone) {
    const formatted = this.formatPhoneNumber(phone);
    
    // Kenya numbers: 254 + 9 digits = 12 digits total
    const kenyaRegex = /^254[7]\d{8}$/;
    // Lesotho numbers: 266 + 8 digits = 11 digits total
    const lesothoRegex = /^266[5-9]\d{7}$/;
    
    if (!kenyaRegex.test(formatted) && !lesothoRegex.test(formatted)) {
      throw new Error(`Invalid phone number: ${phone}. Kenya: 254XXXXXXXXX | Lesotho: 266XXXXXXXX`);
    }
    
    return formatted;
  }

  // STK Push - Lipa Na M-Pesa Online (SIMULATED)
  async stkPush(phone, amount, accountRef, description = 'Quick Ride Payment') {
    // FORCE SIMULATION - You don't have Lipa Na M-Pesa product
    console.log('🔧 STK Push: FORCED SIMULATION (Missing Lipa Na M-Pesa Sandbox product)');
    
    try {
      // Validate inputs
      if (!phone || !amount || !accountRef) {
        throw new Error('Phone, amount, and account reference are required');
      }

      if (amount <= 0) {
        throw new Error('Amount must be greater than 0');
      }

      // Format phone for simulation
      const formattedPhone = this.formatPhoneNumber(phone);
      
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Generate simulated response
      const simulatedResponse = {
        success: true,
        checkoutRequestID: `sim-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        merchantRequestID: `sim-merchant-${Date.now()}`,
        responseCode: '0',
        customerMessage: 'SIMULATION: Success. Request accepted for processing',
        formattedPhone: formattedPhone,
        simulated: true,
        note: 'Real STK Push requires "Lipa Na M-Pesa Sandbox" API product'
      };

      console.log('🔧 M-Pesa STK Push Simulation:', {
        phone: formattedPhone,
        amount: amount,
        reference: accountRef,
        simulatedResponse: simulatedResponse
      });

      return simulatedResponse;

    } catch (error) {
      console.error('❌ M-Pesa STK Push simulation error:', error.message);
      throw new Error(`Simulated payment failed: ${error.message}`);
    }
  }

  // Check transaction status (SIMULATED)
  async checkTransactionStatus(checkoutRequestID) {
    console.log('🔧 Transaction Status: FORCED SIMULATION');
    
    try {
      if (!checkoutRequestID) {
        throw new Error('CheckoutRequestID is required');
      }

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Always return success in simulation
      const simulatedResult = {
        success: true,
        resultCode: '0',
        resultDesc: 'The service request has been processed successfully',
        checkoutRequestID: checkoutRequestID,
        merchantRequestID: `sim-merchant-${checkoutRequestID}`,
        simulated: true
      };

      console.log('🔧 M-Pesa transaction status simulation:', simulatedResult);

      return simulatedResult;

    } catch (error) {
      console.error('❌ M-Pesa transaction status simulation error:', error);
      throw new Error('Simulated status check failed');
    }
  }

  // B2C - Business to Customer (SIMULATED)
  async sendPayment(phone, amount, transactionDesc = 'Ride Earnings') {
    console.log('🔧 B2C Payment: FORCED SIMULATION');
    
    try {
      const formattedPhone = this.formatPhoneNumber(phone);
      
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Generate simulated response
      const simulatedResponse = {
        success: true,
        conversationID: `sim-conversation-${Date.now()}`,
        originatorConversationID: `sim-originator-${Date.now()}`,
        responseCode: '0',
        responseDescription: 'SIMULATION: Accept the service request successfully',
        simulated: true,
        note: 'Real B2C requires proper B2C API permissions'
      };

      console.log('🔧 M-Pesa B2C Payment Simulation:', {
        phone: formattedPhone,
        amount: amount,
        description: transactionDesc,
        simulatedResponse: simulatedResponse
      });

      return simulatedResponse;

    } catch (error) {
      console.error('❌ M-Pesa B2C payment simulation error:', error);
      throw new Error(`Simulated payout failed: ${error.message}`);
    }
  }

  // Test M-Pesa connection
  async testConnection() {
    console.log('🔧 Connection Test: FORCED SIMULATION');
    
    return {
      success: true,
      message: 'M-Pesa API simulation mode active',
      environment: 'simulation',
      shortcode: 'simulated',
      tokenAvailable: true,
      country: 'Simulation Mode 🌐',
      simulation: true,
      note: 'Real API requires proper API products. You only have B2B Express Checkout.',
      availableProducts: ['B2B Express Checkout'],
      missingProducts: ['Lipa Na M-Pesa Sandbox', 'M-Pesa Ratiba Sandbox']
    };
  }

  // Get supported phone formats for both countries
  getSupportedFormats() {
    return {
      countries: ['Lesotho', 'Kenya'],
      kenyaFormats: [
        '254712345678',
        '0712345678', 
        '712345678'
      ],
      lesothoFormats: [
        '26657760576',
        '057760576', 
        '57760576'
      ],
      simulation: true,
      note: 'All payments are simulated. Real M-Pesa requires proper API products.'
    };
  }

  // Get API product status
  getAPIStatus() {
    return {
      available: ['B2B Express Checkout'],
      missing: [
        'Lipa Na M-Pesa Sandbox (required for STK Push)',
        'M-Pesa Ratiba Sandbox',
        'Pre-Tups Sandbox', 
        'Bill Manager Sandbox'
      ],
      simulation: true,
      recommendation: 'Add "Lipa Na M-Pesa Sandbox" to your Daraja app for real payments'
    };
  }

  // Validate M-Pesa callback (webhook) - SIMULATED
  validateCallback(callbackData) {
    console.log('🔧 M-Pesa Callback: FORCED SIMULATION');
    
    try {
      console.log('📱 Simulated M-Pesa Callback Received:', JSON.stringify(callbackData, null, 2));

      // Simulate successful payment
      const simulatedResult = {
        success: true,
        merchantRequestID: `sim-${Date.now()}-merchant`,
        checkoutRequestID: `sim-${Date.now()}-checkout`,
        resultCode: 0,
        resultDesc: 'The service request is processed successfully',
        mpesaReceiptNumber: `SIM${Date.now()}`,
        phoneNumber: '254708374149',
        amount: 100,
        transactionDate: new Date().toISOString().replace(/[-:.]/g, '').slice(0, -4),
        simulated: true
      };

      console.log('✅ Simulated M-Pesa Payment Successful:', simulatedResult);
      return simulatedResult;

    } catch (error) {
      console.error('❌ M-Pesa callback simulation error:', error);
      return { 
        success: false, 
        error: 'Simulated callback failed',
        simulated: true
      };
    }
  }
}

module.exports = new MpesaService();