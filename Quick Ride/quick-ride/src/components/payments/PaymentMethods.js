// src/components/payments/PaymentMethods.js
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  CreditCard,
  Wallet,
  Smartphone,
  Plus,
  Trash2,
  Star,
  Check,
  AlertCircle,
  Loader,
  DollarSign,
  History,
  Shield,
  Eye,
  EyeOff,
  User,
  Phone,
  Globe
} from 'lucide-react';
import { toast } from 'react-toastify';

const PaymentMethods = ({ user }) => {
  const [activeTab, setActiveTab] = useState('wallet');
  const [walletBalance, setWalletBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [showBalance, setShowBalance] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [userProfile, setUserProfile] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [phoneCountry, setPhoneCountry] = useState('kenya');

  // Initialize with user's phone number if available
  useEffect(() => {
    if (user && user.phone) {
      setMpesaPhone(user.phone);
      setUserProfile(user);
      
      const cleanedPhone = user.phone.replace(/\D/g, '');
      if (cleanedPhone.startsWith('254') || cleanedPhone.startsWith('7') || cleanedPhone.startsWith('07')) {
        setPhoneCountry('kenya');
      } else if (cleanedPhone.startsWith('266') || cleanedPhone.startsWith('5') || cleanedPhone.startsWith('05')) {
        setPhoneCountry('lesotho');
      }
    }
  }, [user]);

  // Fetch wallet data
  const fetchWalletData = async () => {
    setBalanceLoading(true);
    setTransactionsLoading(true);
    
    try {
      const token = localStorage.getItem('token');
      
      const [balanceResponse, transactionsResponse] = await Promise.all([
        axios.get('/api/payments/mpesa/balance', {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get('/api/payments/wallet/transactions', {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      
      setWalletBalance(balanceResponse.data.balance);
      setTransactions(transactionsResponse.data.transactions || []);
      
    } catch (error) {
      console.error('Error fetching wallet data:', error);
      
      if (error.response?.status === 404) {
        toast.error('Payment service temporarily unavailable');
      } else {
        toast.error('Failed to load wallet information');
      }
    } finally {
      setBalanceLoading(false);
      setTransactionsLoading(false);
    }
  };

  useEffect(() => {
    fetchWalletData();
  }, []);

  // Phone formatting for display
  const formatPhoneDisplay = (phone) => {
    if (!phone) return 'Not set';
    
    const cleaned = phone.replace(/\D/g, '');
    
    // Lesotho format: 266 XXX XXX XXX
    if (cleaned.length === 11 && cleaned.startsWith('266')) {
      return `+${cleaned.substring(0, 3)} ${cleaned.substring(3, 6)} ${cleaned.substring(6, 8)} ${cleaned.substring(8)}`;
    }
    // Kenya format: 254 XXX XXX XXX
    else if (cleaned.length === 12 && cleaned.startsWith('254')) {
      return `+${cleaned.substring(0, 3)} ${cleaned.substring(3, 6)} ${cleaned.substring(6, 9)} ${cleaned.substring(9)}`;
    }
    // Lesotho 8-digit local format
    else if (cleaned.length === 8 && /^[5-9]/.test(cleaned)) {
      return `+266 ${cleaned.substring(0, 2)} ${cleaned.substring(2, 5)} ${cleaned.substring(5)}`;
    }
    // Kenya 9-digit local format (starts with 7)
    else if (cleaned.length === 9 && /^[7]/.test(cleaned)) {
      return `+254 ${cleaned.substring(0, 3)} ${cleaned.substring(3, 6)} ${cleaned.substring(6)}`;
    }
    // Kenya 10-digit format (starts with 07)
    else if (cleaned.length === 10 && cleaned.startsWith('07')) {
      return `+254 ${cleaned.substring(1, 4)} ${cleaned.substring(4, 7)} ${cleaned.substring(7)}`;
    }
    // Already formatted with +
    else if (phone.startsWith('+')) {
      return phone;
    }
    
    return phone;
  };

  // ✅ UPDATED: Phone formatting for simulation mode
  const formatPhoneForMpesa = (phone, country = phoneCountry) => {
    const cleaned = phone.replace(/\D/g, '');
    
    console.log(`📞 Formatting ${country} phone: ${phone} -> ${cleaned}`);
    
    // ✅ SIMULATION OVERRIDE: Use test numbers in simulation mode
    if (process.env.NODE_ENV === 'development' || process.env.REACT_APP_MPESA_ENV === 'simulation') {
      console.log('🔧 SIMULATION MODE: Using test number for M-Pesa');
      return process.env.REACT_APP_MPESA_TEST_PHONE || '254708374149';
    }
    
    if (country === 'lesotho') {
      if (cleaned.startsWith('0') && cleaned.length === 9) {
        return '266' + cleaned.substring(1);
      } else if (cleaned.startsWith('+266') && cleaned.length === 12) {
        return cleaned.substring(1);
      } else if (cleaned.startsWith('266') && cleaned.length === 11) {
        return cleaned;
      } else if (cleaned.length === 8 && /^[5-9]/.test(cleaned)) {
        return '266' + cleaned;
      } else {
        throw new Error(`Invalid Lesotho phone format: ${phone}. Use: 266XXXXXXXX, 05XXXXXXX, or 8-digit local number`);
      }
    } else {
      if (cleaned.startsWith('0') && cleaned.length === 10) {
        return '254' + cleaned.substring(1);
      } else if (cleaned.startsWith('+254') && cleaned.length === 13) {
        return cleaned.substring(1);
      } else if (cleaned.startsWith('254') && cleaned.length === 12) {
        return cleaned;
      } else if (cleaned.length === 9 && /^[7]/.test(cleaned)) {
        return '254' + cleaned;
      } else {
        throw new Error(`Invalid Kenya phone format: ${phone}. Use: 254XXXXXXXXX, 07XXXXXXXX, or 9-digit local number starting with 7`);
      }
    }
  };

  // Phone validation
  const validatePhone = (phone, country = phoneCountry) => {
    try {
      const formatted = formatPhoneForMpesa(phone, country);
      
      if (country === 'lesotho') {
        const lesothoRegex = /^266[5-9]\d{7}$/;
        if (!lesothoRegex.test(formatted)) {
          throw new Error(`Invalid Lesotho number. Use formats:\n• 266XXXXXXXX (11 digits)\n• 05XXXXXXX (9 digits starting with 0)\n• 8-digit local number (e.g., 57760576)`);
        }
      } else {
        const kenyaRegex = /^254[7]\d{8}$/;
        if (!kenyaRegex.test(formatted)) {
          throw new Error(`Invalid Kenya number. Use formats:\n• 254XXXXXXXXX (12 digits)\n• 07XXXXXXXX (10 digits starting with 0)\n• 9-digit local number starting with 7`);
        }
      }
      
      return formatted;
    } catch (error) {
      if (error.message.includes('Invalid')) {
        throw error;
      } else {
        throw new Error(`Phone validation failed: ${error.message}`);
      }
    }
  };

  // ✅ UPDATED: Deposit handler with simulation mode
  const handleMpesaDeposit = async (e) => {
    e.preventDefault();
    
    if (!depositAmount || parseFloat(depositAmount) < 10) {
      toast.error('Minimum deposit amount is M10');
      return;
    }

    if (!mpesaPhone) {
      toast.error('Please enter your M-Pesa phone number');
      return;
    }

    setLoading(true);
    try {
      const formattedPhone = validatePhone(mpesaPhone, phoneCountry);
      
      console.log(`💰 Processing M${depositAmount} deposit to ${formattedPhone} (${phoneCountry})`);
      
      const token = localStorage.getItem('token');
      const response = await axios.post(
        '/api/payments/mpesa/deposit',
        {
          amount: parseFloat(depositAmount),
          phone: formattedPhone
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (response.data.success) {
        toast.success(response.data.message);
        setDepositAmount('');
        
        setTimeout(() => {
          fetchWalletData();
        }, 1500);
      }
    } catch (error) {
      console.error('M-Pesa deposit error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to process deposit';
      
      // ✅ UPDATED: Simplified error handling for simulation mode
      if (errorMessage.includes('Invalid Lesotho') || errorMessage.includes('Invalid Kenya')) {
        toast.error(
          <div>
            <strong>Invalid Phone Format</strong>
            <br />
            {errorMessage}
          </div>
        );
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle direct wallet deposit (for testing)
  const handleDirectDeposit = async (amount) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        '/api/payments/wallet/deposit',
        { amount },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (response.data.success) {
        toast.success(`Successfully deposited M${amount}`);
        fetchWalletData();
      }
    } catch (error) {
      console.error('Direct deposit error:', error);
      toast.error(error.response?.data?.message || 'Failed to process deposit');
    } finally {
      setLoading(false);
    }
  };

  // Format currency
  const formatCurrency = (amount) => {
    return `M${parseFloat(amount).toFixed(2)}`;
  };

  // Transaction type handling
  const getTransactionDisplayInfo = (transaction) => {
    const creditTypes = ['deposit', 'ride_earning', 'refund', 'bonus'];
    const isCredit = creditTypes.includes(transaction.type);
    
    const icons = {
      deposit: { icon: Plus, color: 'success' },
      withdrawal: { icon: DollarSign, color: 'danger' },
      ride_payment: { icon: CreditCard, color: 'danger' },
      ride_earning: { icon: DollarSign, color: 'success' },
      refund: { icon: History, color: 'success' },
      bonus: { icon: Star, color: 'success' }
    };
    
    const typeInfo = icons[transaction.type] || { icon: DollarSign, color: 'secondary' };
    
    return {
      isCredit,
      icon: typeInfo.icon,
      color: typeInfo.color
    };
  };

  // Quick deposit amounts
  const quickDepositAmounts = [50, 100, 200, 500, 1000];

  return (
    <div className="min-h-screen bg-light p-3">
      <div className="container-fluid">
        {/* Header */}
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center">
              <div className="mb-3 mb-md-0">
                <h1 className="h3 fw-bold text-dark mb-1">Payments & Wallet</h1>
                <p className="text-muted mb-0">Manage your payment methods and wallet balance</p>
              </div>
              <div className="d-flex align-items-center">
                <button
                  onClick={() => setShowBalance(!showBalance)}
                  className="btn btn-outline-secondary btn-sm d-flex align-items-center"
                >
                  {showBalance ? <EyeOff size={16} className="me-2" /> : <Eye size={16} className="me-2" />}
                  <span>Balance</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* User Profile Info */}
        {userProfile && (
          <div className="card bg-success bg-opacity-10 border border-success border-opacity-25 mb-4">
            <div className="card-body py-3">
              <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center">
                <div className="d-flex align-items-center mb-2 mb-md-0">
                  <div className="bg-success bg-opacity-25 text-success p-2 rounded-circle me-3">
                    <User size={18} />
                  </div>
                  <div>
                    <h6 className="fw-semibold text-dark mb-0">{userProfile.fullName}</h6>
                    <small className="text-muted d-flex align-items-center">
                      <Phone size={12} className="me-1" />
                      {formatPhoneDisplay(userProfile.phone)}
                    </small>
                  </div>
                </div>
                <div className="text-end">
                  <small className="text-muted d-block">Account Status</small>
                  <span className={`badge ${userProfile.profileComplete ? 'bg-success' : 'bg-warning'}`}>
                    {userProfile.profileComplete ? 'Verified' : 'Pending'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Wallet Balance Card */}
        <div className="card bg-primary text-white mb-4 shadow">
          <div className="card-body">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center">
              <div className="mb-3 mb-md-0">
                <div className="d-flex align-items-center mb-2">
                  <Wallet className="text-light opacity-75 me-2" size={20} />
                  <h5 className="card-title mb-0">Wallet Balance</h5>
                </div>
                <h2 className="display-6 fw-bold mb-2">
                  {balanceLoading ? (
                    <div className="spinner-border spinner-border-sm text-light me-2" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  ) : (
                    showBalance ? formatCurrency(walletBalance) : '•••••'
                  )}
                </h2>
                <p className="card-text opacity-75 mb-0">
                  Available for ride payments and withdrawals
                </p>
              </div>
              <div className="text-end">
                <button
                  onClick={() => setActiveTab('deposit')}
                  className="btn btn-light text-primary fw-semibold px-4 py-2"
                >
                  Add Money
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="card shadow-sm mb-4">
          <div className="card-header bg-white border-bottom-0 p-0">
            <ul className="nav nav-tabs nav-justified" role="tablist">
              {[
                { id: 'wallet', name: 'My Wallet', icon: Wallet },
                { id: 'deposit', name: 'Add Money', icon: Plus },
                { id: 'history', name: 'Transactions', icon: History },
                { id: 'methods', name: 'Payment Methods', icon: CreditCard }
              ].map((tab) => (
                <li className="nav-item" key={tab.id}>
                  <button
                    className={`nav-link ${activeTab === tab.id ? 'active' : ''} d-flex align-items-center justify-content-center`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <tab.icon size={16} className="d-none d-sm-inline me-2" />
                    <span>{tab.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-body">
            {/* Wallet Tab */}
            {activeTab === 'wallet' && (
              <div>
                <div className="row g-3 mb-4">
                  <div className="col-12 col-md-4">
                    <div className="card border-0 bg-info bg-opacity-10">
                      <div className="card-body">
                        <div className="d-flex align-items-center">
                          <Wallet className="text-info me-3" size={20} />
                          <div>
                            <small className="text-muted">Current Balance</small>
                            <h6 className="fw-bold text-dark mb-0">{formatCurrency(walletBalance)}</h6>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="col-12 col-md-4">
                    <div className="card border-0 bg-success bg-opacity-10">
                      <div className="card-body">
                        <div className="d-flex align-items-center">
                          <DollarSign className="text-success me-3" size={20} />
                          <div>
                            <small className="text-muted">Total Deposited</small>
                            <h6 className="fw-bold text-dark mb-0">
                              {formatCurrency(
                                transactions
                                  .filter(t => t.type === 'deposit' && t.status === 'completed')
                                  .reduce((sum, t) => sum + t.amount, 0)
                              )}
                            </h6>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="col-12 col-md-4">
                    <div className="card border-0 bg-warning bg-opacity-10">
                      <div className="card-body">
                        <div className="d-flex align-items-center">
                          <Shield className="text-warning me-3" size={20} />
                          <div>
                            <small className="text-muted">Security</small>
                            <h6 className="fw-bold text-dark mb-0">Protected</h6>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Profile Completion Notice */}
                {userProfile && !userProfile.profileComplete && (
                  <div className="alert alert-warning d-flex align-items-start mb-4">
                    <AlertCircle className="text-warning mt-1 me-3" size={18} />
                    <div className="flex-grow-1">
                      <h6 className="alert-heading fw-semibold">Complete Your Profile</h6>
                      <p className="mb-0 small">
                        Please complete your profile verification to enable full wallet features and ride bookings.
                      </p>
                    </div>
                  </div>
                )}

                <div className="alert alert-info d-flex align-items-start">
                  <Check className="text-info mt-1 me-3" size={18} />
                  <div className="flex-grow-1">
                    <h6 className="alert-heading fw-semibold">Wallet Benefits</h6>
                    <ul className="mb-0 small list-unstyled">
                      <li>✓ Instant ride payments - no delays</li>
                      <li>✓ 5% bonus on deposits over M500</li>
                      <li>✓ Easy refund processing</li>
                      <li>✓ Secure transactions with encryption</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Deposit Tab */}
            {activeTab === 'deposit' && (
              <div className="row justify-content-center">
                <div className="col-12 col-lg-8 col-xl-6">
                  <h5 className="fw-semibold text-dark mb-4">Add Money to Wallet</h5>
                  
                  {/* Country Selection */}
                  <div className="card border mb-4">
                    <div className="card-body">
                      <label className="form-label fw-semibold">Select Country</label>
                      <div className="row g-3">
                        <div className="col-6">
                          <button
                            type="button"
                            onClick={() => setPhoneCountry('lesotho')}
                            className={`btn w-100 ${
                              phoneCountry === 'lesotho' 
                                ? 'btn-primary' 
                                : 'btn-outline-primary'
                            }`}
                          >
                            <Globe size={16} className="me-2" />
                            Lesotho (+266)
                          </button>
                        </div>
                        <div className="col-6">
                          <button
                            type="button"
                            onClick={() => setPhoneCountry('kenya')}
                            className={`btn w-100 ${
                              phoneCountry === 'kenya' 
                                ? 'btn-primary' 
                                : 'btn-outline-primary'
                            }`}
                          >
                            <Globe size={16} className="me-2" />
                            Kenya (+254)
                          </button>
                        </div>
                      </div>
                      <small className="text-muted mt-2 d-block">
                        {phoneCountry === 'lesotho' 
                          ? 'Lesotho: Use 8-digit local, 05XXXXXXX, or 266XXXXXXXX'
                          : 'Kenya: Use 9-digit local (starts with 7), 07XXXXXXXX, or 254XXXXXXXXX'
                        }
                      </small>
                      {/* ✅ UPDATED: Simulation Notice */}
                      {(process.env.NODE_ENV === 'development' || process.env.REACT_APP_MPESA_ENV === 'simulation') && (
                        <div className="alert alert-warning mt-2 mb-0 p-2">
                          <small>
                            <strong>Simulation Mode:</strong> All M-Pesa transactions are simulated for testing
                          </small>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* User Phone Info */}
                  {userProfile && userProfile.phone && (
                    <div className="alert alert-success d-flex align-items-start mb-4">
                      <Check size={16} className="text-success mt-0 me-2" />
                      <div className="flex-grow-1">
                        <small className="fw-semibold text-success d-block">Using your profile phone number:</small>
                        <span className="fw-bold text-success">{formatPhoneDisplay(userProfile.phone)}</span>
                        <small className="text-success d-block mt-1">
                          This is the number registered with your M-Pesa account
                        </small>
                      </div>
                    </div>
                  )}

                  {/* Quick Deposit Buttons */}
                  <div className="mb-4">
                    <label className="form-label text-muted mb-3">Quick Deposit</label>
                    <div className="row g-2">
                      {quickDepositAmounts.map((amount) => (
                        <div className="col-4 col-sm" key={amount}>
                          <button
                            type="button"
                            onClick={() => setDepositAmount(amount.toString())}
                            className={`btn w-100 ${
                              depositAmount === amount.toString()
                                ? 'btn-primary'
                                : 'btn-outline-primary'
                            }`}
                          >
                            M{amount}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* M-Pesa Deposit Form */}
                  <form onSubmit={handleMpesaDeposit}>
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Deposit Amount</label>
                      <div className="input-group">
                        <span className="input-group-text bg-light">
                          <DollarSign className="text-muted" size={18} />
                        </span>
                        <input
                          type="number"
                          min="10"
                          step="1"
                          value={depositAmount}
                          onChange={(e) => setDepositAmount(e.target.value)}
                          className="form-control"
                          placeholder="Enter amount (min M10)"
                          required
                        />
                      </div>
                      <div className="form-text">Minimum deposit: M10</div>
                    </div>

                    <div className="mb-4">
                      <label className="form-label fw-semibold">
                        M-Pesa Phone Number ({phoneCountry === 'lesotho' ? '+266' : '+254'})
                      </label>
                      <div className="input-group">
                        <span className="input-group-text bg-light">
                          <Smartphone className="text-muted" size={18} />
                        </span>
                        <input
                          type="tel"
                          value={mpesaPhone}
                          onChange={(e) => setMpesaPhone(e.target.value)}
                          className="form-control"
                          placeholder={
                            phoneCountry === 'lesotho' 
                              ? "57760576 or 26657760576" 
                              : "712345678 or 254712345678"
                          }
                          required
                        />
                      </div>
                      <div className="form-text">
                        {phoneCountry === 'lesotho'
                          ? "Enter your Lesotho M-Pesa number (8-digit local, 05XXXXXXX, or 266XXXXXXXX)"
                          : "Enter your Kenya M-Pesa number (9-digit local starting with 7, 07XXXXXXXX, or 254XXXXXXXXX)"
                        }
                      </div>
                      {/* ✅ UPDATED: Simulation override notice */}
                      {(process.env.NODE_ENV === 'development' || process.env.REACT_APP_MPESA_ENV === 'simulation') && (
                        <div className="alert alert-info mt-2 p-2">
                          <small>
                            <strong>Note:</strong> In simulation mode, payments are processed as test transactions.
                          </small>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="btn btn-primary w-100 py-3 fw-semibold"
                    >
                      {loading ? (
                        <>
                          <Loader className="animate-spin me-2" size={18} />
                          Processing...
                        </>
                      ) : (
                        <>
                          <Smartphone size={18} className="me-2" />
                          Deposit via M-Pesa
                        </>
                      )}
                    </button>
                  </form>

                  {/* Development Testing Section */}
                  {process.env.NODE_ENV === 'development' && (
                    <div className="mt-4 p-3 bg-light rounded">
                      <h6 className="fw-semibold text-dark mb-2">Development Testing</h6>
                      <p className="text-muted small mb-3">
                        Quick test deposits (bypasses M-Pesa):
                      </p>
                      <div className="row g-2">
                        {[50, 100, 200].map((amount) => (
                          <div className="col-4" key={amount}>
                            <button
                              type="button"
                              onClick={() => handleDirectDeposit(amount)}
                              disabled={loading}
                              className="btn btn-success btn-sm w-100"
                            >
                              Add M{amount}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Security Notice */}
                  <div className="alert alert-info mt-4">
                    <div className="d-flex align-items-start">
                      <Shield className="text-info mt-1 me-3" size={18} />
                      <div>
                        <h6 className="alert-heading fw-semibold">Secure Payments</h6>
                        <p className="mb-0 small">
                          Your payments are secured with bank-level encryption. 
                          We never store your M-Pesa PIN or personal financial details.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Transaction History Tab */}
            {activeTab === 'history' && (
              <div>
                <h5 className="fw-semibold text-dark mb-4">Recent Transactions</h5>
                
                {transactionsLoading ? (
                  <div className="text-center py-5">
                    <Loader className="animate-spin text-primary mb-3" size={32} />
                    <p className="text-muted">Loading transactions...</p>
                  </div>
                ) : transactions.length === 0 ? (
                  <div className="text-center py-5">
                    <History className="text-muted mb-3" size={48} />
                    <p className="text-muted">No transactions yet</p>
                    <button
                      onClick={() => setActiveTab('deposit')}
                      className="btn btn-link text-primary text-decoration-none"
                    >
                      Make your first deposit
                    </button>
                  </div>
                ) : (
                  <div className="list-group list-group-flush">
                    {transactions.map((transaction) => {
                      const { isCredit, icon: Icon, color } = getTransactionDisplayInfo(transaction);
                      
                      return (
                        <div
                          key={transaction.transactionId || transaction._id}
                          className="list-group-item d-flex justify-content-between align-items-center border-0 px-0 py-3"
                        >
                          <div className="d-flex align-items-center">
                            <div className={`rounded-circle p-2 me-3 bg-${color} bg-opacity-10 text-${color}`}>
                              <Icon size={16} />
                            </div>
                            <div>
                              <h6 className="mb-1 fw-semibold">{transaction.description}</h6>
                              <small className="text-muted">
                                {new Date(transaction.createdAt).toLocaleDateString()} • 
                                <span className={`ms-1 ${
                                  transaction.status === 'completed' ? 'text-success' :
                                  transaction.status === 'failed' ? 'text-danger' :
                                  'text-warning'
                                }`}>
                                  {transaction.status}
                                </span>
                              </small>
                            </div>
                          </div>
                          <div className="text-end">
                            <span className={`fw-bold text-${isCredit ? 'success' : 'danger'}`}>
                              {isCredit ? '+' : '-'}
                              {formatCurrency(Math.abs(transaction.amount))}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Payment Methods Tab */}
            {activeTab === 'methods' && (
              <div>
                <h5 className="fw-semibold text-dark mb-4">Payment Methods</h5>
                
                <div className="row g-3">
                  {/* Wallet Method */}
                  <div className="col-12">
                    <div className="card border">
                      <div className="card-body">
                        <div className="d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center">
                            <div className="bg-primary bg-opacity-10 text-primary p-2 rounded-circle me-3">
                              <Wallet size={20} />
                            </div>
                            <div>
                              <h6 className="fw-semibold mb-1">Quick Ride Wallet</h6>
                              <small className="text-muted">
                                Balance: {formatCurrency(walletBalance)} • Default payment method
                              </small>
                            </div>
                          </div>
                          <span className="badge bg-success">Active</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* M-Pesa Method */}
                  <div className="col-12">
                    <div className="card border">
                      <div className="card-body">
                        <div className="d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center">
                            <div className="bg-success bg-opacity-10 text-success p-2 rounded-circle me-3">
                              <Smartphone size={20} />
                            </div>
                            <div>
                              <h6 className="fw-semibold mb-1">M-Pesa</h6>
                              <small className="text-muted">
                                {userProfile && userProfile.phone 
                                  ? `Linked to: ${formatPhoneDisplay(userProfile.phone)}`
                                  : 'Deposit money via M-Pesa'
                                }
                              </small>
                            </div>
                          </div>
                          <span className="badge bg-primary">
                            {userProfile && userProfile.phone ? 'Linked' : 'Available'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cash Method */}
                  <div className="col-12">
                    <div className="card border">
                      <div className="card-body">
                        <div className="d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center">
                            <div className="bg-warning bg-opacity-10 text-warning p-2 rounded-circle me-3">
                              <DollarSign size={20} />
                            </div>
                            <div>
                              <h6 className="fw-semibold mb-1">Cash</h6>
                              <small className="text-muted">Pay driver directly in cash</small>
                            </div>
                          </div>
                          <span className="badge bg-secondary">Available</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Method Info */}
                <div className="card bg-light border-0 mt-4">
                  <div className="card-body">
                    <h6 className="fw-semibold text-dark mb-3">About Payment Methods</h6>
                    <ul className="list-unstyled mb-0 small text-muted">
                      <li className="mb-2">
                        <strong>Wallet</strong>: Instant payments, best for frequent rides
                      </li>
                      <li className="mb-2">
                        <strong>M-Pesa</strong>: Secure mobile money deposits
                      </li>
                      <li>
                        <strong>Cash</strong>: Pay directly to your driver
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentMethods;