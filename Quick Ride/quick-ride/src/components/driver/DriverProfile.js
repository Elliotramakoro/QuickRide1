// src/components/driver/DriverProfile.js - PRODUCTION GRADE FIXED VERSION
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  User, Mail, Phone, MapPin, Car, Shield, CreditCard,
  Upload, Camera, CheckCircle, AlertCircle, Clock, FileText,
  Edit3, Save, X, DollarSign, BanknoteIcon, TrendingUp
} from 'lucide-react';

// Import API functions
import { driverAPI, userAPI, fileAPI } from '../../config/api';

// Wallet & Earnings Tab Component
const WalletTab = ({ driver }) => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [timeRange, setTimeRange] = useState('month');

  useEffect(() => {
    fetchTransactions();
  }, [timeRange]);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const response = await driverAPI.getWalletTransactions();
      if (response.data.success) {
        let filteredTransactions = response.data.transactions;

        // Filter by time range
        const now = new Date();
        const filterDate = new Date();

        switch (timeRange) {
          case 'week':
            filterDate.setDate(now.getDate() - 7);
            break;
          case 'month':
            filterDate.setMonth(now.getMonth() - 1);
            break;
          case 'quarter':
            filterDate.setMonth(now.getMonth() - 3);
            break;
          default:
            filterDate.setFullYear(now.getFullYear() - 1);
        }

        filteredTransactions = filteredTransactions.filter(t =>
          new Date(t.createdAt) >= filterDate
        );

        setTransactions(filteredTransactions);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
      toast.error('Failed to load transaction history');
    } finally {
      setLoading(false);
    }
  };

  const getTransactionIcon = (type) => {
    switch (type) {
      case 'ride_earning':
        return <DollarSign size={16} className="text-success" />;
      case 'deposit':
        return <CreditCard size={16} className="text-primary" />;
      case 'withdrawal':
        return <BanknoteIcon size={16} className="text-warning" />;
      case 'refund':
        return <AlertCircle size={16} className="text-info" />;
      default:
        return <Clock size={16} className="text-secondary" />;
    }
  };

  const getTransactionBadge = (type) => {
    switch (type) {
      case 'ride_earning':
        return <span className="badge bg-success">Earned</span>;
      case 'deposit':
        return <span className="badge bg-primary">Deposit</span>;
      case 'withdrawal':
        return <span className="badge bg-warning">Withdrawal</span>;
      case 'refund':
        return <span className="badge bg-info">Refund</span>;
      default:
        return <span className="badge bg-secondary">Other</span>;
    }
  };

  const formatCurrency = (amount) => {
    return `M${Math.abs(amount).toFixed(2)}`;
  };

  const totalEarnings = transactions
    .filter(t => t.type === 'ride_earning')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalWithdrawals = transactions
    .filter(t => t.type === 'withdrawal')
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);

  return (
    <div className="wallet-tab">
      {/* Wallet Balance Overview */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card bg-success text-white h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title mb-0">Current Balance</h6>
                  <h3 className="mb-0">M{(driver?.wallet?.balance || 0).toFixed(2)}</h3>
                </div>
                <DollarSign size={32} />
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-primary text-white h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title mb-0">Earnings ({timeRange})</h6>
                  <h3 className="mb-0">M{totalEarnings.toFixed(2)}</h3>
                </div>
                <TrendingUp size={32} />
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-warning text-white h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title mb-0">Withdrawals ({timeRange})</h6>
                  <h3 className="mb-0">M{totalWithdrawals.toFixed(2)}</h3>
                </div>
                <BanknoteIcon size={32} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="card shadow-sm">
        <div className="card-header bg-light">
          <div className="d-flex justify-content-between align-items-center">
            <h5 className="mb-0 d-flex align-items-center">
              <Clock size={20} className="me-2" />
              Transaction History
            </h5>
            <div className="d-flex gap-2">
              <select
                className="form-select form-select-sm"
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value)}
                style={{ width: 'auto' }}
              >
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="quarter">This Quarter</option>
                <option value="year">This Year</option>
              </select>
            </div>
          </div>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading transactions...</span>
              </div>
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-4">
              <Clock size={48} className="text-muted mb-3" />
              <h6 className="text-muted">No transactions found</h6>
              <p className="text-muted small">Transaction history will appear here once you start earning or making transactions.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction, index) => (
                    <tr key={index}>
                      <td>
                        <div className="d-flex align-items-center">
                          {getTransactionIcon(transaction.type)}
                          <span className="ms-2">{getTransactionBadge(transaction.type)}</span>
                        </div>
                      </td>
                      <td>
                        <div>
                          <strong>{transaction.description}</strong>
                          {transaction.rideId && (
                            <div className="small text-muted">Ride: {transaction.rideId}</div>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`fw-bold ${
                          transaction.amount > 0 ? 'text-success' : 'text-danger'
                        }`}>
                          {transaction.amount > 0 ? '+' : ''}{formatCurrency(transaction.amount)}
                        </span>
                      </td>
                      <td>
                        <div>
                          <div>{new Date(transaction.createdAt).toLocaleDateString()}</div>
                          <small className="text-muted">
                            {new Date(transaction.createdAt).toLocaleTimeString()}
                          </small>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${
                          transaction.status === 'completed' ? 'bg-success' :
                          transaction.status === 'pending' ? 'bg-warning' :
                          'bg-danger'
                        }`}>
                          {transaction.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Earnings Summary */}
      <div className="row g-3 mt-3">
        <div className="col-md-6">
          <div className="card border-success">
            <div className="card-body">
              <h6 className="card-title text-success d-flex align-items-center">
                <TrendingUp size={18} className="me-2" />
                Earnings Breakdown
              </h6>
              <div className="mb-2">
                <small className="text-muted">Total rides completed</small>
                <div className="h5 mb-0">{driver?.completedRides || 0}</div>
              </div>
              <div className="mb-2">
                <small className="text-muted">Average earning per ride</small>
                <div className="h5 mb-0 text-success">
                  M{driver?.completedRides > 0 ?
                    (totalEarnings / driver.completedRides).toFixed(2) :
                    '0.00'}
                </div>
              </div>
              <div>
                <small className="text-muted">This period earnings</small>
                <div className="h5 mb-0 text-success">M{totalEarnings.toFixed(2)}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="card border-info">
            <div className="card-body">
              <h6 className="card-title text-info d-flex align-items-center">
                <BanknoteIcon size={18} className="me-2" />
                Payout Information
              </h6>
              <div className="mb-2">
                <small className="text-muted">Available for withdrawal</small>
                <div className="h5 mb-0">M{(driver?.wallet?.balance || 0).toFixed(2)}</div>
              </div>
              <div className="mb-2">
                <small className="text-muted">Minimum payout amount</small>
                <div className="h5 mb-0">M{(driver?.driverInfo?.minPayoutAmount || 100).toFixed(2)}</div>
              </div>
              <div>
                <small className="text-muted">Payout method</small>
                <div className="h6 mb-0 text-capitalize">
                  {driver?.driverInfo?.payoutMethod || 'Not set'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const DriverProfile = ({ user, onProfileUpdate }) => {
  const [driver, setDriver] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeTab, setActiveTab] = useState('personal');
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [errors, setErrors] = useState({});
  const [profileImage, setProfileImage] = useState(null);

  // Data URL for default avatar to avoid 404 errors
  const DEFAULT_AVATAR = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHZpZXdCb3g9IjAgMCA4MCA4MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iNDAiIGN5PSI0MCIgcj0iNDAiIGZpbGw9IiNFOEU4RTgiLz4KPHBhdGggZD0iTTQwIDQ0QzQ0LjQxODMgNDQgNDggNDAuNDE4MyA0OCAzNkM0OCAzMS41ODE3IDQ0LjQxODMgMjggNDAgMjhDMzUuNTgxNyAyOCAzMiAzMS41ODE3IDMyIDM2QzMyIDQwLjQxODMgMzUuNTgxNyA0NCA0MCA0NFoiIGZpbGw9IiNCMkIyQjIiLz4KPHBhdGggZD0iTTQwIDQyQzQzLjMxMzcgNDIgNDYgMzkuMzEzNyA0NiAzNkM0NiAzMi42ODYzIDQzLjMxMzcgMzAgNDAgMzBDMzYuNjg2MyAzMCAzNCAzMi42ODYzIDM0IDM2QzM0IDM5LjMxMzcgMzYuNjg2MyA0MiA0MCA0MloiIGZpbGw9IiM5QTlBOUEiLz4KPC9zdmc+Cg==';

  useEffect(() => {
    fetchDriverProfile();
  }, []);

  const fetchDriverProfile = async () => {
    try {
      setLoading(true);
      
      // Try driver profile first
      try {
        const response = await driverAPI.getDriverProfile();
        
        if (response.data.success) {
          // Prefer the `profile` object returned by the drivers API
          const driverData = response.data.profile || response.data.user || response.data;
          setDriver(driverData);
          initializeFormData(driverData);
          
          if (driverData.profileImage?.url) {
            setProfileImage(driverData.profileImage.url);
          }
          return; // Success, exit function
        }
      } catch (driverError) {
        console.log('Driver profile failed, trying user profile...', driverError);
      }
      
      // Fallback to user profile if driver profile fails
      const userResponse = await userAPI.getProfile();
      
      if (userResponse.data.success) {
        const userData = userResponse.data.user;
        setDriver(userData);
        initializeFormData(userData);
        
        if (userData.profileImage?.url) {
          setProfileImage(userData.profileImage.url);
        }
      } else {
        throw new Error(userResponse.data.message || 'Failed to load profile');
      }
      
    } catch (error) {
      console.error('Error fetching profile:', error);
      
      // Use the user prop as final fallback
      if (user) {
        console.log('Using fallback user prop data');
        setDriver(user);
        initializeFormData(user);
      } else {
        toast.error('Failed to load profile data. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const initializeFormData = (driverData) => {
    const driverInfo = driverData.driverInfo || {};
    
    setFormData({
      // Personal Info
      fullName: driverData.fullName || '',
      email: driverData.email || '',
      phone: driverData.phone || '',
      address: driverData.address || '',
      
      // Vehicle Info
      vehicleType: driverInfo.vehicleType || '',
      vehicleModel: driverInfo.vehicleModel || '',
      vehiclePlate: driverInfo.vehiclePlate || '',
      vehicleYear: driverInfo.vehicleYear || new Date().getFullYear(),
      vehicleColor: driverInfo.vehicleColor || '',
      vehicleCapacity: driverInfo.vehicleCapacity || 4,
      
      // License & Insurance
      licenseNumber: driverInfo.licenseNumber || '',
      licenseExpiry: driverInfo.licenseExpiry ? 
        new Date(driverInfo.licenseExpiry).toISOString().split('T')[0] : '',
      insuranceNumber: driverInfo.insuranceNumber || '',
      insuranceExpiry: driverInfo.insuranceExpiry ? 
        new Date(driverInfo.insuranceExpiry).toISOString().split('T')[0] : '',
      
      // ✅ ADD: Document file URLs (for checking if files are uploaded)
      licenseDocumentUrl: driverInfo.documents?.license?.url || null,
      insuranceDocumentUrl: driverInfo.documents?.insurance?.url || null,
      registrationDocumentUrl: driverInfo.documents?.registration?.url || null,
      
      // Payment Settings
      payoutMethod: driverInfo.payoutMethod || 'mpesa',
      payoutPhone: driverInfo.payoutPhone || '',
      autoPayout: driverInfo.autoPayout || false,
      minPayoutAmount: driverInfo.minPayoutAmount || 100
    });
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type and size
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    if (!validTypes.includes(file.type)) {
      toast.error('Please select a valid image file (JPEG, PNG, GIF, WebP)');
      return;
    }

    if (file.size > maxSize) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    try {
      setUploading(true);
      
      // Create form data for file upload
      const uploadFormData = new FormData();
      uploadFormData.append('profileImage', file);
      
      // Use the centralized fileAPI
      const response = await fileAPI.uploadProfileImage(uploadFormData);

      if (response.data.success) {
        // Update local state with new image
        const imageUrl = URL.createObjectURL(file);
        setProfileImage(imageUrl);
        
        // Update driver state if needed
        if (driver) {
          setDriver(prev => ({
            ...prev,
            profileImage: { url: imageUrl }
          }));
        }
        
        toast.success('Profile image updated successfully!');
        
        // Refresh profile to get the actual uploaded URL
        await fetchDriverProfile();
      } else {
        throw new Error(response.data.message || 'Upload failed');
      }
    } catch (error) {
      console.error('Error uploading image:', error);
      
      // Provide specific error feedback
      if (error.response?.status === 413) {
        toast.error('File too large. Please select an image under 5MB.');
      } else if (error.response?.status === 415) {
        toast.error('Unsupported file type. Please use JPEG, PNG, or WebP.');
      } else {
        toast.error('Failed to upload profile image. Please try again.');
      }
    } finally {
      setUploading(false);
      // Reset file input
      e.target.value = '';
    }
  };

  const handleDocumentUpload = async (documentType, file) => {
    if (!file) return;

    // Validate file
    const validTypes = ['.jpg', '.jpeg', '.png', '.pdf', '.doc', '.docx'];
    const maxSize = 10 * 1024 * 1024; // 10MB for documents
    
    const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
    if (!validTypes.includes(fileExtension)) {
      toast.error('Please select a valid document (JPG, PNG, PDF, DOC)');
      return;
    }

    if (file.size > maxSize) {
      toast.error('Document size must be less than 10MB');
      return;
    }

    try {
      setUploading(true);
      
      const formData = new FormData();
      formData.append('documentType', documentType);
      formData.append('document', file);
      
      // Use the centralized driverAPI
      const response = await driverAPI.uploadDocument(formData);

      if (response.data.success) {
        toast.success(`${documentType.charAt(0).toUpperCase() + documentType.slice(1)} uploaded successfully!`);
        
        // ✅ ADD: Log document status for debugging
        console.log('✅ Document upload response:', response.data);
        if (response.data.allDocuments) {
          console.log('📋 Document status:', response.data.allDocuments);
        }
        
        // ✅ FIXED: Refresh profile data and wait for it to complete
        await fetchDriverProfile();
        
        // ✅ ADD: Small delay to ensure state is updated
        setTimeout(() => {
          // Force re-render by updating formData
          setFormData(prev => ({ ...prev }));
        }, 500);
      } else {
        throw new Error(response.data.message || 'Document upload failed');
      }
    } catch (error) {
      console.error('Error uploading document:', error);
      
      if (error.response?.status === 413) {
        toast.error('Document too large. Please select a file under 10MB.');
      } else {
        toast.error(`Failed to upload ${documentType}. Please try again.`);
      }
    } finally {
      setUploading(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Personal Info Validation
    if (!formData.fullName?.trim()) {
      newErrors.fullName = 'Full name is required';
    } else if (formData.fullName.trim().length < 2) {
      newErrors.fullName = 'Name must be at least 2 characters';
    }

    if (!formData.phone?.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!/^[0-9]{8,15}$/.test(formData.phone.replace(/\s/g, ''))) {
      newErrors.phone = 'Please enter a valid phone number (8-15 digits)';
    }

    // Vehicle Info Validation (only if vehicle is being registered/updated)
    if (formData.vehiclePlate || formData.vehicleType) {
      if (!formData.vehicleType) newErrors.vehicleType = 'Vehicle type is required';
      if (!formData.vehicleModel?.trim()) newErrors.vehicleModel = 'Vehicle model is required';
      if (!formData.vehiclePlate?.trim()) newErrors.vehiclePlate = 'License plate is required';
      if (!formData.licenseNumber?.trim()) newErrors.licenseNumber = 'License number is required';
      
      // Validate license plate format
      if (formData.vehiclePlate && !/^[A-Z0-9\s-]{5,15}$/i.test(formData.vehiclePlate)) {
        newErrors.vehiclePlate = 'Invalid vehicle plate format';
      }
    }

    // Payment Validation
    if (formData.payoutMethod === 'mpesa' && !formData.payoutPhone?.trim()) {
      newErrors.payoutPhone = 'M-Pesa phone number is required for payouts';
    } else if (formData.payoutPhone && !/^[0-9]{8,15}$/.test(formData.payoutPhone.replace(/\s/g, ''))) {
      newErrors.payoutPhone = 'Please enter a valid phone number';
    }

    // Validate min payout amount
    if (formData.minPayoutAmount < 50) {
      newErrors.minPayoutAmount = 'Minimum payout amount must be at least M50';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveProfile = async () => {
    if (!validateForm()) {
      toast.error('Please fix the errors before saving');
      return;
    }

    try {
      setSaving(true);
      
      // Update personal information
      const personalResponse = await userAPI.updateProfile({
        fullName: formData.fullName.trim(),
        phone: formData.phone.replace(/\s/g, ''),
        address: formData.address?.trim() || ''
      });

      if (!personalResponse.data.success) {
        throw new Error(personalResponse.data.message || 'Failed to update personal information');
      }

      // Update driver/vehicle information if vehicle details are provided
      if (formData.vehiclePlate || formData.vehicleType) {
        const vehicleData = {
          vehicleType: formData.vehicleType,
          vehicleModel: formData.vehicleModel.trim(),
          vehiclePlate: formData.vehiclePlate.toUpperCase().trim(),
          vehicleYear: parseInt(formData.vehicleYear) || new Date().getFullYear(),
          vehicleColor: formData.vehicleColor?.trim() || '',
          vehicleCapacity: parseInt(formData.vehicleCapacity) || 4,
          licenseNumber: formData.licenseNumber.trim(),
          licenseExpiry: formData.licenseExpiry || null,
          insuranceNumber: formData.insuranceNumber?.trim() || null,
          insuranceExpiry: formData.insuranceExpiry || null,
          payoutMethod: formData.payoutMethod,
          payoutPhone: formData.payoutPhone?.replace(/\s/g, '') || '',
          autoPayout: Boolean(formData.autoPayout),
          minPayoutAmount: parseInt(formData.minPayoutAmount) || 100
        };

        const vehicleResponse = await driverAPI.registerVehicle(vehicleData);

        if (!vehicleResponse.data.success) {
          throw new Error(vehicleResponse.data.message || 'Failed to update vehicle information');
        }
      }

      setEditing(false);
      await fetchDriverProfile();
      
      if (onProfileUpdate) {
        onProfileUpdate();
      }
      
      toast.success('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      
      // Provide specific error messages
      if (error.response?.status === 409) {
        toast.error('This vehicle is already registered with another driver.');
      } else if (error.response?.status === 400) {
        toast.error('Invalid data provided. Please check your information.');
      } else {
        toast.error(error.message || 'Failed to update profile. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const getVerificationStatus = () => {
    if (!driver?.driverInfo) return 'not-registered';
    if (driver.driverInfo.isVerified) return 'verified';
    if (driver.driverInfo.backgroundCheckStatus === 'pending') return 'pending';
    return 'submitted';
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      'verified': { class: 'bg-success', text: 'Verified', icon: CheckCircle },
      'pending': { class: 'bg-warning text-dark', text: 'Under Review', icon: Clock },
      'submitted': { class: 'bg-info', text: 'Submitted', icon: FileText },
      'not-registered': { class: 'bg-secondary', text: 'Not Registered', icon: AlertCircle }
    };
    const config = statusConfig[status] || statusConfig['not-registered'];
    const IconComponent = config.icon;
    
    return (
      <span className={`badge ${config.class} d-flex align-items-center`}>
        <IconComponent size={14} className="me-1" />
        {config.text}
      </span>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not set';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid date';
    }
  };

  const isDocumentExpired = (expiryDate) => {
    if (!expiryDate) return false;
    try {
      return new Date(expiryDate) < new Date();
    } catch (error) {
      return false;
    }
  };

  const getDocumentStatus = (hasDocument, expiryDate) => {
    if (!hasDocument) return { status: 'missing', class: 'bg-warning text-dark', text: 'Missing' };
    if (isDocumentExpired(expiryDate)) return { status: 'expired', class: 'bg-danger', text: 'Expired' };
    return { status: 'valid', class: 'bg-success', text: 'Valid' };
  };

  const handleCancelEdit = () => {
    setEditing(false);
    initializeFormData(driver);
    setErrors({});
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-50">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <span className="ms-2">Loading profile...</span>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4">
      <div className="row">
        {/* Left Navigation */}
        <div className="col-md-3 d-none d-md-block">
          <div className="card shadow-sm">
            <div className="card-header bg-primary text-white">
              <h5 className="mb-0 d-flex align-items-center">
                <User size={20} className="me-2" />
                Profile Menu
              </h5>
            </div>
            <div className="list-group list-group-flush">
              <button
                className={`list-group-item list-group-item-action d-flex align-items-center ${
                  activeTab === 'personal' ? 'active' : ''
                }`}
                onClick={() => setActiveTab('personal')}
              >
                <User size={16} className="me-2" />
                Personal Info
              </button>
              <button
                className={`list-group-item list-group-item-action d-flex align-items-center ${
                  activeTab === 'vehicle' ? 'active' : ''
                }`}
                onClick={() => setActiveTab('vehicle')}
              >
                <Car size={16} className="me-2" />
                Vehicle Details
              </button>
              <button
                className={`list-group-item list-group-item-action d-flex align-items-center ${
                  activeTab === 'wallet' ? 'active' : ''
                }`}
                onClick={() => setActiveTab('wallet')}
              >
                <DollarSign size={16} className="me-2" />
                Wallet & Earnings
                {driver?.wallet?.balance > 0 && (
                  <span className="badge bg-success ms-auto">M{driver.wallet.balance.toFixed(0)}</span>
                )}
              </button>
              <button
                className={`list-group-item list-group-item-action d-flex align-items-center ${
                  activeTab === 'documents' ? 'active' : ''
                }`}
                onClick={() => setActiveTab('documents')}
              >
                <FileText size={16} className="me-2" />
                Documents
                {getVerificationStatus() !== 'verified' && (
                  <span className="badge bg-warning ms-auto">!</span>
                )}
              </button>
              <button
                className={`list-group-item list-group-item-action d-flex align-items-center ${
                  activeTab === 'payment' ? 'active' : ''
                }`}
                onClick={() => setActiveTab('payment')}
              >
                <CreditCard size={16} className="me-2" />
                Payment Settings
              </button>
            </div>

            {/* Quick Stats */}
            <div className="card-body border-top">
              <h6 className="card-title text-muted mb-3">Profile Status</h6>
              <div className="mb-3">
                <small className="text-muted">Verification</small>
                <div className="mt-1">
                  {getStatusBadge(getVerificationStatus())}
                </div>
              </div>
              <div className="mb-2">
                <small className="text-muted">Profile Completion</small>
                <div className="progress mt-1" style={{ height: '8px' }}>
                  <div 
                    className="progress-bar bg-success" 
                    style={{ width: `${driver?.profileScore || 0}%` }}
                  ></div>
                </div>
                <small className="text-muted">{driver?.profileScore || 0}% Complete</small>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="col-12 col-md-9">
          {/* Header */}
          <div className="card shadow-sm mb-4">
            <div className="card-body">
              <div className="row align-items-center">
                <div className="col-md-8">
                  <h2 className="card-title mb-1 d-flex align-items-center">
                    <User size={24} className="me-2 text-primary" />
                    Driver Profile
                  </h2>
                  <p className="text-muted mb-0">
                    Manage your driver account, vehicle information, and payment settings
                  </p>
                </div>
                <div className="col-md-4 text-end">
                  <div className="d-flex justify-content-end gap-2">
                    {editing ? (
                      <>
                        <button 
                          className="btn btn-secondary d-flex align-items-center"
                          onClick={handleCancelEdit}
                          disabled={saving}
                        >
                          <X size={16} className="me-1" />
                          Cancel
                        </button>
                        <button 
                          className="btn btn-primary d-flex align-items-center"
                          onClick={handleSaveProfile}
                          disabled={saving || uploading}
                        >
                          {saving ? (
                            <>
                              <div className="spinner-border spinner-border-sm me-1" role="status"></div>
                              Saving...
                            </>
                          ) : (
                            <>
                              <Save size={16} className="me-1" />
                              Save Changes
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <button 
                        className="btn btn-primary d-flex align-items-center"
                        onClick={() => setEditing(true)}
                      >
                        <Edit3 size={16} className="me-1" />
                        Edit Profile
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Navigation Tabs */}
          <div className="d-md-none mb-4">
            <div className="nav nav-pills nav-justified">
              <button 
                className={`nav-link ${activeTab === 'personal' ? 'active' : ''}`}
                onClick={() => setActiveTab('personal')}
              >
                <User size={16} className="d-block mx-auto mb-1" />
                <small>Personal</small>
              </button>
              <button 
                className={`nav-link ${activeTab === 'vehicle' ? 'active' : ''}`}
                onClick={() => setActiveTab('vehicle')}
              >
                <Car size={16} className="d-block mx-auto mb-1" />
                <small>Vehicle</small>
              </button>
              <button 
                className={`nav-link ${activeTab === 'documents' ? 'active' : ''}`}
                onClick={() => setActiveTab('documents')}
              >
                <FileText size={16} className="d-block mx-auto mb-1" />
                <small>Documents</small>
              </button>
              <button 
                className={`nav-link ${activeTab === 'payment' ? 'active' : ''}`}
                onClick={() => setActiveTab('payment')}
              >
                <CreditCard size={16} className="d-block mx-auto mb-1" />
                <small>Payment</small>
              </button>
            </div>
          </div>

          {/* Personal Information Tab */}
          {activeTab === 'personal' && (
            <div className="card shadow-sm">
              <div className="card-header bg-light">
                <h5 className="mb-0 d-flex align-items-center">
                  <User size={20} className="me-2" />
                  Personal Information
                </h5>
              </div>
              <div className="card-body">
                {/* Profile Image Upload */}
                <div className="row mb-4">
                  <div className="col-12">
                    <div className="d-flex align-items-center">
                      <div className="position-relative me-4">
                        <img 
                          src={profileImage || DEFAULT_AVATAR} 
                          alt="Profile" 
                          className="rounded-circle border"
                          style={{ width: '80px', height: '80px', objectFit: 'cover' }}
                          onError={(e) => {
                            e.target.src = DEFAULT_AVATAR;
                          }}
                        />
                        {editing && (
                          <label 
                            htmlFor="profileImageUpload" 
                            className="position-absolute bottom-0 end-0 bg-primary text-white rounded-circle p-1 cursor-pointer"
                            style={{ width: '28px', height: '28px', cursor: 'pointer' }}
                            title="Upload profile image"
                          >
                            <Camera size={14} />
                            <input
                              id="profileImageUpload"
                              type="file"
                              accept="image/*"
                              onChange={handleImageUpload}
                              className="d-none"
                              disabled={uploading}
                            />
                          </label>
                        )}
                      </div>
                      <div>
                        <h6 className="mb-1">Profile Picture</h6>
                        <p className="text-muted mb-0 small">
                          {editing 
                            ? 'Click the camera icon to upload a new photo (JPEG, PNG, WebP, max 5MB)' 
                            : 'Upload a profile picture to personalize your account'
                          }
                        </p>
                        {uploading && (
                          <div className="text-primary small mt-1">
                            <div className="spinner-border spinner-border-sm me-1" role="status"></div>
                            Uploading...
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Full Name *</label>
                    <input 
                      type="text" 
                      className={`form-control ${errors.fullName ? 'is-invalid' : ''}`}
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      placeholder="Enter your full name"
                      maxLength={100}
                    />
                    {errors.fullName && <div className="invalid-feedback">{errors.fullName}</div>}
                  </div>
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Email Address</label>
                    <input 
                      type="email" 
                      className="form-control"
                      value={driver?.email || ''}
                      readOnly
                    />
                    <div className="form-text d-flex align-items-center">
                      {driver?.emailVerified ? (
                        <span className="text-success d-flex align-items-center">
                          <CheckCircle size={14} className="me-1" />
                          Email verified
                        </span>
                      ) : (
                        <span className="text-warning d-flex align-items-center">
                          <AlertCircle size={14} className="me-1" />
                          Email not verified
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Phone Number *</label>
                    <input 
                      type="text" 
                      className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      placeholder="Enter your phone number"
                      maxLength={15}
                    />
                    {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
                    <div className="form-text">Enter numbers only (8-15 digits)</div>
                  </div>
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Address</label>
                    <input 
                      type="text" 
                      className="form-control"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      placeholder="Enter your home address"
                      maxLength={200}
                    />
                  </div>
                </div>

                {/* Profile Completion */}
                <div className="row mt-4">
                  <div className="col-12">
                    <div className="card bg-light border-0">
                      <div className="card-body">
                        <h6 className="card-title d-flex align-items-center">
                          <CheckCircle size={16} className="me-2" />
                          Profile Completion
                        </h6>
                        <div className="d-flex align-items-center">
                          <div className="flex-grow-1 me-3">
                            <div className="progress" style={{ height: '10px' }}>
                              <div 
                                className="progress-bar bg-success" 
                                style={{ width: `${driver?.profileScore || 0}%` }}
                              ></div>
                            </div>
                          </div>
                          <span className="fw-bold fs-5">{driver?.profileScore || 0}%</span>
                        </div>
                        <small className="text-muted">
                          Complete all required fields to unlock full driver features
                        </small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Wallet & Earnings Tab */}
          {activeTab === 'wallet' && (
            <WalletTab driver={driver} />
          )}

          {/* Vehicle Details Tab */}
          {activeTab === 'vehicle' && (
            <div className="card shadow-sm">
              <div className="card-header bg-light">
                <div className="d-flex justify-content-between align-items-center">
                  <h5 className="mb-0 d-flex align-items-center">
                    <Car size={20} className="me-2" />
                    Vehicle Information
                  </h5>
                  {getStatusBadge(getVerificationStatus())}
                </div>
              </div>
              <div className="card-body">
                {!driver?.driverInfo && (
                  <div className="alert alert-info d-flex align-items-center">
                    <AlertCircle size={16} className="me-2" />
                    <div>
                      <strong>Vehicle registration required</strong> - Please register your vehicle to start accepting rides.
                    </div>
                  </div>
                )}

                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Vehicle Type *</label>
                    <select 
                      className={`form-select ${errors.vehicleType ? 'is-invalid' : ''}`}
                      name="vehicleType"
                      value={formData.vehicleType}
                      onChange={handleInputChange}
                      disabled={!editing}
                    >
                      <option value="">Select vehicle type</option>
                      <option value="sedan">Sedan</option>
                      <option value="suv">SUV</option>
                      <option value="van">Van</option>
                      <option value="luxury">Luxury</option>
                      <option value="electric">Electric</option>
                      <option value="motorcycle">Motorcycle</option>
                    </select>
                    {errors.vehicleType && <div className="invalid-feedback">{errors.vehicleType}</div>}
                  </div>
                  
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Vehicle Model *</label>
                    <input 
                      type="text" 
                      className={`form-control ${errors.vehicleModel ? 'is-invalid' : ''}`}
                      name="vehicleModel"
                      value={formData.vehicleModel}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      placeholder="e.g., Toyota Corolla"
                      maxLength={50}
                    />
                    {errors.vehicleModel && <div className="invalid-feedback">{errors.vehicleModel}</div>}
                  </div>
                  
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">License Plate *</label>
                    <input 
                      type="text" 
                      className={`form-control text-uppercase ${errors.vehiclePlate ? 'is-invalid' : ''}`}
                      name="vehiclePlate"
                      value={formData.vehiclePlate}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      placeholder="e.g., ABC 123"
                      maxLength={15}
                    />
                    {errors.vehiclePlate && <div className="invalid-feedback">{errors.vehiclePlate}</div>}
                  </div>
                  
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Vehicle Year</label>
                    <input 
                      type="number" 
                      className="form-control"
                      name="vehicleYear"
                      value={formData.vehicleYear}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      min="1990"
                      max={new Date().getFullYear() + 1}
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Vehicle Color</label>
                    <input 
                      type="text" 
                      className="form-control"
                      name="vehicleColor"
                      value={formData.vehicleColor}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      placeholder="e.g., Red, Blue, Black"
                      maxLength={20}
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Passenger Capacity</label>
                    <select 
                      className="form-select"
                      name="vehicleCapacity"
                      value={formData.vehicleCapacity}
                      onChange={handleInputChange}
                      disabled={!editing}
                    >
                      {[2, 3, 4, 5, 6, 7, 8].map(num => (
                        <option key={num} value={num}>{num} passengers</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Documents Tab */}
          {activeTab === 'documents' && (
            <div className="card shadow-sm">
              <div className="card-header bg-light">
                <h5 className="mb-0 d-flex align-items-center">
                  <FileText size={20} className="me-2" />
                  Documents & Verification
                </h5>
              </div>
              <div className="card-body">
                <div className="table-responsive">
                  <table className="table table-hover">
                    <thead className="table-light">
                      <tr>
                        <th>Document Type</th>
                        <th>Status</th>
                        <th>Expiry Date</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <div className="d-flex align-items-center">
                            <FileText size={16} className="me-2 text-primary" />
                            Driver's License
                          </div>
                        </td>
                        <td>
                          {(() => {
                            // ✅ FIXED: Check for actual uploaded file, not just license number
                            const hasFile = !!formData.licenseDocumentUrl;
                            const status = getDocumentStatus(hasFile, formData.licenseExpiry);
                            return (
                              <span className={`badge ${status.class}`}>
                                {status.text} {!hasFile && formData.licenseNumber && <span className="small">(File missing)</span>}
                              </span>
                            );
                          })()}
                        </td>
                        <td>
                          {formData.licenseExpiry ? (
                            <span className={isDocumentExpired(formData.licenseExpiry) ? 'text-danger d-flex align-items-center' : 'text-success'}>
                              {formatDate(formData.licenseExpiry)}
                              {isDocumentExpired(formData.licenseExpiry) && (
                                <AlertCircle size={14} className="ms-1" />
                              )}
                            </span>
                          ) : 'Not set'}
                        </td>
                        <td>
                          {editing ? (
                            <label className="btn btn-sm btn-outline-primary cursor-pointer m-0">
                              <Upload size={14} className="me-1" />
                              {formData.licenseNumber ? 'Update' : 'Upload'}
                              <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                                onChange={(e) => handleDocumentUpload('license', e.target.files[0])}
                                className="d-none"
                                disabled={uploading}
                              />
                            </label>
                          ) : (
                            <span className="text-muted">Edit to upload</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <div className="d-flex align-items-center">
                            <Shield size={16} className="me-2 text-success" />
                            Vehicle Insurance
                          </div>
                        </td>
                        <td>
                          {(() => {
                            // ✅ FIXED: Check for actual uploaded file, not just insurance number
                            const hasFile = !!formData.insuranceDocumentUrl;
                            const status = getDocumentStatus(hasFile, formData.insuranceExpiry);
                            return (
                              <span className={`badge ${status.class}`}>
                                {status.text} {!hasFile && formData.insuranceNumber && <span className="small">(File missing)</span>}
                              </span>
                            );
                          })()}
                        </td>
                        <td>
                          {formData.insuranceExpiry ? (
                            <span className={isDocumentExpired(formData.insuranceExpiry) ? 'text-danger d-flex align-items-center' : 'text-success'}>
                              {formatDate(formData.insuranceExpiry)}
                              {isDocumentExpired(formData.insuranceExpiry) && (
                                <AlertCircle size={14} className="ms-1" />
                              )}
                            </span>
                          ) : 'Not set'}
                        </td>
                        <td>
                          {editing ? (
                            <label className="btn btn-sm btn-outline-primary cursor-pointer m-0">
                              <Upload size={14} className="me-1" />
                              {formData.insuranceNumber ? 'Update' : 'Upload'}
                              <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                                onChange={(e) => handleDocumentUpload('insurance', e.target.files[0])}
                                className="d-none"
                                disabled={uploading}
                              />
                            </label>
                          ) : (
                            <span className="text-muted">Edit to upload</span>
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <div className="d-flex align-items-center">
                            <Car size={16} className="me-2 text-info" />
                            Vehicle Registration
                          </div>
                        </td>
                        <td>
                          {(() => {
                            // ✅ FIXED: Check for actual uploaded file, not just vehicle plate
                            const hasFile = !!formData.registrationDocumentUrl;
                            const status = getDocumentStatus(hasFile, null);
                            return (
                              <span className={`badge ${status.class}`}>
                                {status.text} {!hasFile && formData.vehiclePlate && <span className="small">(File missing)</span>}
                              </span>
                            );
                          })()}
                        </td>
                        <td>-</td>
                        <td>
                          {editing ? (
                            <label className="btn btn-sm btn-outline-primary cursor-pointer m-0">
                              <Upload size={14} className="me-1" />
                              {formData.vehiclePlate ? 'Update' : 'Upload'}
                              <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                                onChange={(e) => handleDocumentUpload('registration', e.target.files[0])}
                                className="d-none"
                                disabled={uploading}
                              />
                            </label>
                          ) : (
                            <span className="text-muted">Edit to upload</span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {uploading && (
                  <div className="alert alert-info d-flex align-items-center">
                    <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                    Uploading document...
                  </div>
                )}

                {/* ✅ ADD: Warning about file uploads */}
                {(!formData.licenseDocumentUrl || !formData.insuranceDocumentUrl || !formData.registrationDocumentUrl) && (
                  <div className="alert alert-danger mt-3 d-flex align-items-center">
                    <AlertCircle size={16} className="me-2" />
                    <div>
                      <strong>⚠️ Action Required:</strong> You must upload the actual document files (not just enter numbers) to go online. 
                      {!formData.licenseDocumentUrl && ' Driver License file missing. '}
                      {!formData.insuranceDocumentUrl && ' Insurance file missing. '}
                      {!formData.registrationDocumentUrl && ' Registration file missing. '}
                      Click "Edit" and use the Upload buttons above to upload each document file.
                    </div>
                  </div>
                )}

                <div className="alert alert-warning mt-3 d-flex align-items-center">
                  <AlertCircle size={16} className="me-2" />
                  <div>
                    <strong>Important:</strong> All documents must be verified and up-to-date to maintain your driver status. 
                    Expired documents will affect your ability to go online.
                  </div>
                </div>

                {editing && (
                  <div className="row mt-4">
                    <div className="col-md-6 mb-3">
                      <label className="form-label fw-semibold">Driver License Number *</label>
                      <input 
                        type="text" 
                        className={`form-control ${errors.licenseNumber ? 'is-invalid' : ''}`}
                        name="licenseNumber"
                        value={formData.licenseNumber}
                        onChange={handleInputChange}
                        placeholder="Enter your driver license number"
                        maxLength={50}
                      />
                      {errors.licenseNumber && <div className="invalid-feedback">{errors.licenseNumber}</div>}
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label fw-semibold">License Expiry Date</label>
                      <input 
                        type="date" 
                        className="form-control"
                        name="licenseExpiry"
                        value={formData.licenseExpiry}
                        onChange={handleInputChange}
                        min={new Date().toISOString().split('T')[0]}
                      />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label fw-semibold">Insurance Number</label>
                      <input 
                        type="text" 
                        className="form-control"
                        name="insuranceNumber"
                        value={formData.insuranceNumber}
                        onChange={handleInputChange}
                        placeholder="Enter insurance policy number"
                        maxLength={50}
                      />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label fw-semibold">Insurance Expiry Date</label>
                      <input 
                        type="date" 
                        className="form-control"
                        name="insuranceExpiry"
                        value={formData.insuranceExpiry}
                        onChange={handleInputChange}
                        min={new Date().toISOString().split('T')[0]}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Payment Settings Tab */}
          {activeTab === 'payment' && (
            <div className="card shadow-sm">
              <div className="card-header bg-light">
                <h5 className="mb-0 d-flex align-items-center">
                  <CreditCard size={20} className="me-2" />
                  Payment Settings
                </h5>
              </div>
              <div className="card-body">
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Payout Method *</label>
                    <select 
                      className={`form-select ${errors.payoutMethod ? 'is-invalid' : ''}`}
                      name="payoutMethod"
                      value={formData.payoutMethod}
                      onChange={handleInputChange}
                      disabled={!editing}
                    >
                      <option value="mpesa">M-Pesa</option>
                      <option value="bank">Bank Transfer</option>
                      <option value="cash">Cash</option>
                    </select>
                    {errors.payoutMethod && <div className="invalid-feedback">{errors.payoutMethod}</div>}
                  </div>
                  
                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">
                      {formData.payoutMethod === 'mpesa' ? 'M-Pesa Phone Number *' : 'Account Details'}
                    </label>
                    <input 
                      type="text" 
                      className={`form-control ${errors.payoutPhone ? 'is-invalid' : ''}`}
                      name="payoutPhone"
                      value={formData.payoutPhone}
                      onChange={handleInputChange}
                      readOnly={!editing}
                      placeholder={formData.payoutMethod === 'mpesa' ? 'Enter M-Pesa number' : 'Enter account details'}
                      maxLength={15}
                    />
                    {errors.payoutPhone && <div className="invalid-feedback">{errors.payoutPhone}</div>}
                    {formData.payoutMethod === 'mpesa' && (
                      <div className="form-text">Enter numbers only (8-15 digits)</div>
                    )}
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label fw-semibold">Minimum Payout Amount</label>
                    <div className="input-group">
                      <span className="input-group-text">M</span>
                      <input 
                        type="number" 
                        className={`form-control ${errors.minPayoutAmount ? 'is-invalid' : ''}`}
                        name="minPayoutAmount"
                        value={formData.minPayoutAmount}
                        onChange={handleInputChange}
                        readOnly={!editing}
                        min="50"
                        step="50"
                      />
                    </div>
                    {errors.minPayoutAmount && <div className="invalid-feedback">{errors.minPayoutAmount}</div>}
                    <div className="form-text">
                      Minimum amount required to request a payout (minimum: M50)
                    </div>
                  </div>

                  <div className="col-12 mb-3">
                    <div className="form-check form-switch">
                      <input 
                        className="form-check-input"
                        type="checkbox"
                        name="autoPayout"
                        checked={formData.autoPayout}
                        onChange={handleInputChange}
                        disabled={!editing}
                      />
                      <label className="form-check-label fw-semibold d-flex align-items-center">
                        <DollarSign size={16} className="me-2" />
                        Enable Auto Payout
                      </label>
                      <div className="form-text">
                        Automatically transfer earnings to your {formData.payoutMethod} account when balance reaches M{formData.minPayoutAmount}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="alert alert-info d-flex align-items-center">
                  <BanknoteIcon size={16} className="me-2" />
                  <div>
                    <strong>Payout Information:</strong> Earnings are processed daily. 
                    {formData.payoutMethod === 'mpesa' && ' M-Pesa transfers typically complete within 2-4 hours.'}
                    {formData.payoutMethod === 'bank' && ' Bank transfers may take 1-2 business days to process.'}
                    {formData.payoutMethod === 'cash' && ' Cash payouts require manual processing at our office.'}
                  </div>
                </div>

                {/* Current Balance Display */}
                <div className="card bg-light mt-3">
                  <div className="card-body">
                    <h6 className="card-title d-flex align-items-center">
                      <DollarSign size={18} className="me-2 text-success" />
                      Current Wallet Balance
                    </h6>
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="fs-4 fw-bold text-success">
                        M {(driver?.wallet?.balance || 0).toFixed(2)}
                      </span>
                      {driver?.wallet?.balance >= formData.minPayoutAmount && (
                        <button className="btn btn-success btn-sm">
                          Request Payout
                        </button>
                      )}
                    </div>
                    {driver?.wallet?.balance < formData.minPayoutAmount && (
                      <small className="text-muted">
                        Need M{(formData.minPayoutAmount - (driver?.wallet?.balance || 0)).toFixed(2)} more for payout
                      </small>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DriverProfile;