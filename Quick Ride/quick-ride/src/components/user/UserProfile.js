// src/components/user/UserProfile.js - WITH COMPLETION TRACKING
import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, MapPin, Shield, CheckCircle, XCircle, Edit2, Save, X, AlertTriangle, Trash2 } from 'lucide-react';
import axios from 'axios';
import { toast } from 'react-toastify';

const UserProfile = ({ user, onProfileUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: ''
  });
  const [profileComplete, setProfileComplete] = useState(false);
  const [completionStatus, setCompletionStatus] = useState({});
  const [loading, setLoading] = useState(false);

  // Account deletion state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteForm, setDeleteForm] = useState({
    password: '',
    confirmDelete: ''
  });
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        fullName: user.fullName || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || ''
      });
      checkProfileCompletion(user);
    }
  }, [user]);

  const checkProfileCompletion = (userData) => {
    const requiredFields = [
      { key: 'fullName', label: 'Full Name', required: true },
      { key: 'email', label: 'Email Address', required: true },
      { key: 'phone', label: 'Phone Number', required: true },
      { key: 'address', label: 'Home Address', required: false }
    ];

    const status = {};
    let completeCount = 0;
    let totalRequired = 0;

    requiredFields.forEach(field => {
      const isComplete = userData[field.key] && userData[field.key].trim() !== '';
      status[field.key] = {
        complete: isComplete,
        label: field.label,
        required: field.required
      };

      if (field.required) {
        totalRequired++;
        if (isComplete) completeCount++;
      }
    });

    setCompletionStatus(status);
    const isFullyComplete = completeCount === totalRequired;
    setProfileComplete(isFullyComplete);

    // Update user's profile completion status in backend
    updateProfileCompletionStatus(isFullyComplete);

    return isFullyComplete;
  };

  const updateProfileCompletionStatus = async (isComplete) => {
    try {
      const token = localStorage.getItem('token');
      await axios.patch('/api/users/profile/completion', 
        { profileComplete: isComplete },
        { 
          headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          } 
        }
      );
    } catch (error) {
      console.error('Error updating profile completion status:', error);
      // Don't show error toast — not critical for UX
    }
  };

  const handleSave = async () => {
    // Validation
    if (!formData.fullName.trim()) {
      toast.error('Full name is required');
      return;
    }
    if (!formData.email.trim()) {
      toast.error('Email is required');
      return;
    }
    if (!formData.phone.trim()) {
      toast.error('Phone number is required');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put('/api/users/profile', formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data.success) {
        toast.success('Profile updated successfully!');
        setIsEditing(false);
        
        // Update local storage and parent component
        const updatedUser = { ...user, ...formData };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        
        if (onProfileUpdate) {
          onProfileUpdate(updatedUser);
        }
        
        // Re-check completion status
        checkProfileCompletion(updatedUser);
      }
    } catch (error) {
      console.error('Profile update error:', error);
      const errorMessage = error.response?.data?.message || 'Failed to update profile';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      fullName: user.fullName || '',
      email: user.email || '',
      phone: user.phone || '',
      address: user.address || ''
    });
    setIsEditing(false);
  };

  // Account deletion functions
  const handleDeleteAccount = async () => {
    if (!deleteForm.password.trim()) {
      toast.error('Please enter your password');
      return;
    }

    if (deleteForm.confirmDelete !== 'DELETE_MY_ACCOUNT') {
      toast.error('Please type "DELETE_MY_ACCOUNT" to confirm');
      return;
    }

    setDeleteLoading(true);
    try {
      const response = await axios.delete('/api/users/account', {
        data: deleteForm,
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data.success) {
        toast.success('Account deleted successfully');

        // Clear local storage and redirect
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('sessionExpiry');

        // Redirect to login
        window.location.href = '/login';
      }
    } catch (error) {
      console.error('Account deletion error:', error);
      const errorMessage = error.response?.data?.message || 'Failed to delete account';
      toast.error(errorMessage);
    } finally {
      setDeleteLoading(false);
    }
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setDeleteForm({ password: '', confirmDelete: '' });
  };

  const CompletionIndicator = ({ field, value }) => {
    const isComplete = value && value.trim() !== '';
    const fieldConfig = completionStatus[field];

    if (!fieldConfig) return null;

    // For optional fields, show neutral indicator when empty
    if (!fieldConfig.required) {
      return (
        <div className="d-flex align-items-center mb-2">
          {isComplete ? (
            <CheckCircle size={16} className="text-success me-2" />
          ) : (
            <Shield size={16} className="text-muted me-2" />
          )}
          <small className={isComplete ? 'text-success' : 'text-muted'}>
            {fieldConfig.label} {isComplete ? '✓' : '(Optional)'}
          </small>
        </div>
      );
    }

    // For required fields, show red/green indicators
    return (
      <div className="d-flex align-items-center mb-2">
        {isComplete ? (
          <CheckCircle size={16} className="text-success me-2" />
        ) : (
          <XCircle size={16} className="text-danger me-2" />
        )}
        <small className={isComplete ? 'text-success' : 'text-danger'}>
          {fieldConfig.label} {isComplete ? '✓' : '✗'}
        </small>
      </div>
    );
  };

  return (
    <div className="container-fluid p-4">
      {/* Profile Completion Banner */}
      <div className={`alert ${profileComplete ? 'alert-success' : 'alert-warning'} mb-4`}>
        <div className="d-flex align-items-center">
          {profileComplete ? (
            <CheckCircle size={24} className="me-3" />
          ) : (
            <XCircle size={24} className="me-3" />
          )}
          <div>
            <h5 className="alert-heading mb-1">
              {profileComplete ? 'Profile Complete!' : 'Profile Incomplete'}
            </h5>
            <p className="mb-0">
              {profileComplete 
                ? 'Your profile is fully set up. You can now book rides!'
                : 'Complete your profile to unlock ride booking features.'
              }
            </p>
          </div>
        </div>
      </div>

      <div className="row">
        <div className="col-lg-8">
          <div className="card shadow-sm border-0">
            <div className="card-header bg-white border-0 py-3">
              <div className="d-flex justify-content-between align-items-center">
                <h5 className="mb-0 fw-bold d-flex align-items-center">
                  <User size={20} className="me-2" />
                  Profile Information
                </h5>
                {!isEditing ? (
                  <button 
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setIsEditing(true)}
                  >
                    <Edit2 size={16} className="me-1" />
                    Edit Profile
                  </button>
                ) : (
                  <div className="d-flex gap-2">
                    <button 
                      className="btn btn-success btn-sm"
                      onClick={handleSave}
                      disabled={loading}
                    >
                      {loading ? (
                        <span className="spinner-border spinner-border-sm me-1" />
                      ) : (
                        <Save size={16} className="me-1" />
                      )}
                      Save
                    </button>
                    <button 
                      className="btn btn-outline-secondary btn-sm"
                      onClick={handleCancel}
                    >
                      <X size={16} className="me-1" />
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="card-body">
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">
                    <User size={16} className="me-2 text-muted" />
                    Full Name *
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control"
                      value={formData.fullName}
                      onChange={(e) => setFormData({...formData, fullName: e.target.value})}
                      placeholder="Enter your full name"
                    />
                  ) : (
                    <div className="form-control bg-light">
                      {user.fullName || 'Not set'}
                    </div>
                  )}
                  <CompletionIndicator field="fullName" value={formData.fullName} />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium">
                    <Mail size={16} className="me-2 text-muted" />
                    Email Address *
                  </label>
                  {isEditing ? (
                    <input
                      type="email"
                      className="form-control"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      placeholder="Enter your email"
                    />
                  ) : (
                    <div className="form-control bg-light">
                      {user.email || 'Not set'}
                    </div>
                  )}
                  <CompletionIndicator field="email" value={formData.email} />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium">
                    <Phone size={16} className="me-2 text-muted" />
                    Phone Number *
                  </label>
                  {isEditing ? (
                    <input
                      type="tel"
                      className="form-control"
                      value={formData.phone}
                      onChange={(e) => setFormData({...formData, phone: e.target.value})}
                      placeholder="Enter your phone number"
                    />
                  ) : (
                    <div className="form-control bg-light">
                      {user.phone || 'Not set'}
                    </div>
                  )}
                  <CompletionIndicator field="phone" value={formData.phone} />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-medium">
                    <MapPin size={16} className="me-2 text-muted" />
                    Home Address
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      className="form-control"
                      value={formData.address}
                      onChange={(e) => setFormData({...formData, address: e.target.value})}
                      placeholder="Enter your home address (optional)"
                    />
                  ) : (
                    <div className="form-control bg-light">
                      {user.address || 'Not set'}
                    </div>
                  )}
                  <CompletionIndicator field="address" value={formData.address} />
                </div>
              </div>

              {isEditing && (
                <div className="mt-4 p-3 bg-light rounded">
                  <h6 className="fw-bold mb-2">Profile Completion</h6>
                  <div className="row">
                    {Object.entries(completionStatus).map(([key, config]) => (
                      <div key={key} className="col-md-6">
                        <CompletionIndicator field={key} value={formData[key]} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          {/* Profile Status Card */}
          <div className="card shadow-sm border-0 mb-4">
            <div className="card-header bg-white border-0">
              <h6 className="mb-0 fw-bold">Profile Status</h6>
            </div>
            <div className="card-body">
              <div className="text-center mb-3">
                <div className={`display-6 ${profileComplete ? 'text-success' : 'text-warning'}`}>
                  {profileComplete ? '✅' : '⚠️'}
                </div>
                <h5 className={profileComplete ? 'text-success' : 'text-warning'}>
                  {profileComplete ? 'Complete' : 'Incomplete'}
                </h5>
              </div>
              
              <div className="progress mb-3" style={{height: '8px'}}>
                <div 
                  className={`progress-bar ${profileComplete ? 'bg-success' : 'bg-warning'}`}
                  style={{width: profileComplete ? '100%' : '60%'}}
                ></div>
              </div>

              <div className="small text-muted text-center">
                {profileComplete 
                  ? 'Your profile meets all requirements for ride booking'
                  : 'Complete required fields to enable ride booking'
                }
              </div>
            </div>
          </div>

          {/* Account Information */}
          <div className="card shadow-sm border-0">
            <div className="card-header bg-white border-0">
              <h6 className="mb-0 fw-bold">Account Information</h6>
            </div>
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <small className="text-muted">User ID</small>
                <small className="fw-medium">{user.id}</small>
              </div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <small className="text-muted">Role</small>
                <span className="badge bg-primary">{user.role}</span>
              </div>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <small className="text-muted">Member Since</small>
                <small>{new Date(user.createdAt).toLocaleDateString()}</small>
              </div>
              <div className="d-flex justify-content-between align-items-center">
                <small className="text-muted">2FA</small>
                <span className={`badge ${user.twoFactorEnabled ? 'bg-success' : 'bg-secondary'}`}>
                  {user.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Danger Zone - Account Deletion */}
        <div className="col-12 mt-4">
          <div className="card border-danger shadow-sm">
            <div className="card-header bg-danger text-white">
              <h6 className="mb-0 d-flex align-items-center">
                <AlertTriangle size={18} className="me-2" />
                Danger Zone
              </h6>
            </div>
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="text-danger mb-1">Delete Account</h6>
                  <p className="text-muted small mb-0">
                    Permanently delete your account and all associated data.
                    This action cannot be undone.
                  </p>
                </div>
                <button
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => setShowDeleteModal(true)}
                >
                  <Trash2 size={16} className="me-1" />
                  Delete Account
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Account Deletion Modal */}
      {showDeleteModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-danger">
              <div className="modal-header bg-danger text-white">
                <h5 className="modal-title d-flex align-items-center">
                  <AlertTriangle size={20} className="me-2" />
                  Delete Account
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={closeDeleteModal}
                />
              </div>
              <div className="modal-body">
                <div className="alert alert-danger">
                  <strong>Warning!</strong> This action is permanent and cannot be undone.
                  All your data, ride history, ratings, and wallet balance will be permanently removed.
                </div>

                <div className="mb-3">
                  <label className="form-label fw-medium">
                    Enter your password to confirm
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    value={deleteForm.password}
                    onChange={(e) => setDeleteForm(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="Your password"
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-medium">
                    Type "DELETE_MY_ACCOUNT" to confirm
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={deleteForm.confirmDelete}
                    onChange={(e) => setDeleteForm(prev => ({ ...prev, confirmDelete: e.target.value }))}
                    placeholder="DELETE_MY_ACCOUNT"
                  />
                  <div className="form-text">
                    This confirms that you understand this action cannot be undone.
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeDeleteModal}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleDeleteAccount}
                  disabled={deleteLoading || deleteForm.confirmDelete !== 'DELETE_MY_ACCOUNT'}
                >
                  {deleteLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 size={16} className="me-1" />
                      Delete Account
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserProfile;