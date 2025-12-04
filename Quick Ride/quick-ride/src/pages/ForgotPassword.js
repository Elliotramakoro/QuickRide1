// src/pages/ForgotPassword.js
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import { authAPI } from '../config/api';
import { AlertCircle, CheckCircle, Car, ArrowLeft, Mail } from 'lucide-react';

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState('request'); // 'request', 'verify', 'success'
  const [formData, setFormData] = useState({
    email: '',
    token: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [recaptchaToken, setRecaptchaToken] = useState(null);
  const [resetCode, setResetCode] = useState(''); // Store the reset code separately

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateEmailForm = () => {
    const newErrors = {};
    const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;

    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = 'Please enter a valid email';
    }

    if (!recaptchaToken) {
      newErrors.recaptcha = 'Please complete the reCAPTCHA verification';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateResetForm = () => {
    const newErrors = {};

    if (!formData.token) {
      newErrors.token = 'Reset token is required';
    } else if (formData.token.length !== 6) {
      newErrors.token = 'Token must be exactly 6 digits';
    }

    if (!formData.newPassword) {
      newErrors.newPassword = 'New password is required';
    } else if (formData.newPassword.length < 8) {
      newErrors.newPassword = 'Password must be at least 8 characters';
    } else {
      // Enhanced password validation
      const passwordCheck = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;
      if (!passwordCheck.test(formData.newPassword)) {
        newErrors.newPassword = 'Password must include uppercase, lowercase, number, and special character';
      }
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (formData.newPassword !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    
    if (!validateEmailForm()) return;

    setLoading(true);

    try {
      const response = await authAPI.forgotPassword({
        email: formData.email,
        recaptchaToken
      });

      if (response.data.success) {
        // Store the reset code that was sent to the user
        setResetCode(response.data.resetCode);
        setStep('verify');
      }
    } catch (error) {
      console.error('Password reset request error:', error);
      setErrors({
        general: error.response?.data?.message || 'Failed to send reset email. Please try again.'
      });
      
      // Reset reCAPTCHA on error
      if (recaptchaToken) {
        setRecaptchaToken(null);
        // You might need to reset the reCAPTCHA widget here
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    
    if (!validateResetForm()) return;

    setLoading(true);

    try {
      // DEBUG: Log the exact request payload
      const requestPayload = {
        email: formData.email,
        token: formData.token, // ✅ CHANGED: from 'code' to 'token'
        newPassword: formData.newPassword
      };
      console.log('🔍 Sending reset password request:', requestPayload);

      const response = await authAPI.resetPassword(requestPayload);

      console.log('✅ Reset password response:', response.data);

      if (response.data.success) {
        setStep('success');
        setFormData({
          email: '',
          token: '',
          newPassword: '',
          confirmPassword: ''
        });
      }
    } catch (error) {
      console.error('❌ Password reset error:', error);
      console.log('🔍 Full error response:', error.response?.data);
      console.log('🔍 Error details:', error.response?.data?.errors);
      console.log('🔍 Error message:', error.response?.data?.message);
      
      // Enhanced error handling to properly display backend validation errors
      const backendErrors = error.response?.data?.errors || [];
      const errorMessage = error.response?.data?.message || 'Failed to reset password. Please try again.';
      
      console.log('🔍 Backend errors array:', backendErrors);
      
      if (backendErrors.length > 0) {
        // Extract the actual error messages from the backend errors array
        const errorMessages = backendErrors.map(err => {
          console.log('🔍 Individual error object:', err);
          return err.msg || err.message || JSON.stringify(err);
        });
        
        console.log('🔍 Extracted error messages:', errorMessages);
        
        // Display the actual validation errors from backend
        setErrors({
          general: `Validation errors: ${errorMessages.join(', ')}`
        });
      } else {
        setErrors({
          general: errorMessage
        });
      }

      if (errorMessage.includes('Invalid') || errorMessage.includes('expired')) {
        setErrors({
          general: `${errorMessage}. Please request a new reset code.`
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    navigate('/login');
  };

  const handleBackToRequest = () => {
    setStep('request');
    setErrors({});
    setFormData(prev => ({ ...prev, token: '' }));
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.logo} onClick={() => navigate('/')}>
          <Car size={28} color="#4F46E5" />
          <h2 style={styles.logoText}>RideShare</h2>
        </div>
      </div>

      {/* Form Container */}
      <div style={styles.formContainer}>
        <div style={styles.formCard}>
          {/* Back Button */}
          <button onClick={handleBackToLogin} style={styles.backButton}>
            <ArrowLeft size={20} />
            Back to Login
          </button>

          {step === 'request' && (
            <>
              <div style={styles.iconHeader}>
                <Mail size={48} color="#4F46E5" />
              </div>
              <h1 style={styles.title}>Reset Your Password</h1>
              <p style={styles.subtitle}>
                Enter your email address and we'll send you a reset token
              </p>

              {errors.general && (
                <div style={styles.errorAlert}>
                  <AlertCircle size={20} />
                  <span>{errors.general}</span>
                </div>
              )}

              <form onSubmit={handleRequestReset} style={styles.form}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    style={{
                      ...styles.input,
                      ...(errors.email && styles.inputError)
                    }}
                    placeholder="john@example.com"
                    autoComplete="email"
                    disabled={loading}
                  />
                  {errors.email && (
                    <span style={styles.errorText}>{errors.email}</span>
                  )}
                </div>

                {/* reCAPTCHA */}
                <div style={styles.formGroup}>
                  <ReCAPTCHA
                    sitekey={process.env.REACT_APP_RECAPTCHA_SITE_KEY}
                    onChange={(token) => {
                      setRecaptchaToken(token);
                      setErrors(prev => ({ ...prev, recaptcha: '' }));
                    }}
                    onExpired={() => setRecaptchaToken(null)}
                  />
                  {errors.recaptcha && (
                    <span style={styles.errorText}>{errors.recaptcha}</span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || !recaptchaToken}
                  style={{
                    ...styles.submitButton,
                    ...((loading || !recaptchaToken) && styles.submitButtonDisabled)
                  }}
                >
                  {loading ? (
                    <>
                      <span style={styles.loadingSpinner}></span>
                      Sending...
                    </>
                  ) : (
                    'Send Reset Token'
                  )}
                </button>
              </form>
            </>
          )}

          {step === 'verify' && (
            <>
              <div style={styles.iconHeader}>
                <Mail size={48} color="#4F46E5" />
              </div>
              <h1 style={styles.title}>Check Your Email</h1>
              <p style={styles.subtitle}>
                We've sent a 6-digit reset token to <strong>{formData.email}</strong>
              </p>

              {errors.general && (
                <div style={styles.errorAlert}>
                  <AlertCircle size={20} />
                  <span>{errors.general}</span>
                </div>
              )}

              <form onSubmit={handleResetPassword} style={styles.form}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>6-Digit Reset Token *</label>
                  <input
                    type="text"
                    name="token"
                    value={formData.token}
                    onChange={handleChange}
                    style={{
                      ...styles.input,
                      ...styles.tokenInput,
                      ...(errors.token && styles.inputError)
                    }}
                    placeholder="000000"
                    maxLength={6}
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    disabled={loading}
                  />
                  {errors.token && (
                    <span style={styles.errorText}>{errors.token}</span>
                  )}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>New Password *</label>
                  <input
                    type="password"
                    name="newPassword"
                    value={formData.newPassword}
                    onChange={handleChange}
                    style={{
                      ...styles.input,
                      ...(errors.newPassword && styles.inputError)
                    }}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    disabled={loading}
                  />
                  {errors.newPassword && (
                    <span style={styles.errorText}>{errors.newPassword}</span>
                  )}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Confirm New Password *</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    style={{
                      ...styles.input,
                      ...(errors.confirmPassword && styles.inputError)
                    }}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    disabled={loading}
                  />
                  {errors.confirmPassword && (
                    <span style={styles.errorText}>{errors.confirmPassword}</span>
                  )}
                </div>

                <div style={styles.buttonGroup}>
                  <button
                    type="submit"
                    disabled={loading || formData.token.length !== 6}
                    style={{
                      ...styles.submitButton,
                      ...((loading || formData.token.length !== 6) && styles.submitButtonDisabled)
                    }}
                  >
                    {loading ? (
                      <>
                        <span style={styles.loadingSpinner}></span>
                        Resetting...
                      </>
                    ) : (
                      'Reset Password'
                    )}
                  </button>
                  
                  <button
                    type="button"
                    onClick={handleBackToRequest}
                    style={styles.secondaryButton}
                    disabled={loading}
                  >
                    Request New Code
                  </button>
                </div>
              </form>

              <div style={styles.infoBox}>
                <p style={styles.infoText}>
                  💡 Can't find the email? Check your spam folder or request a new token.
                </p>
                <p style={styles.infoText}>
                  ⚠️ The reset token expires in 1 hour for security reasons.
                </p>
              </div>
            </>
          )}

          {step === 'success' && (
            <>
              <div style={styles.iconHeader}>
                <CheckCircle size={48} color="#10B981" />
              </div>
              <h1 style={styles.title}>Password Reset Successful!</h1>
              <p style={styles.subtitle}>
                Your password has been successfully reset. You can now login with your new password.
              </p>

              <div style={styles.successActions}>
                <button
                  onClick={handleBackToLogin}
                  style={styles.submitButton}
                >
                  Go to Login
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f9fafb',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  header: {
    padding: '20px 40px',
    backgroundColor: '#fff',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
  },
  logoText: {
    color: '#4F46E5',
    fontSize: '24px',
    fontWeight: 'bold',
    margin: 0,
  },
  formContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '60px 20px',
  },
  formCard: {
    backgroundColor: '#fff',
    borderRadius: '16px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
    padding: '40px',
    maxWidth: '480px',
    width: '100%',
    position: 'relative',
  },
  backButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: 'none',
    border: 'none',
    color: '#6b7280',
    cursor: 'pointer',
    fontSize: '14px',
    marginBottom: '20px',
    padding: 0,
  },
  iconHeader: {
    display: 'flex',
    justifyContent: 'center',
    marginBottom: '20px',
  },
  title: {
    fontSize: '28px',
    fontWeight: 'bold',
    color: '#1f2937',
    margin: '0 0 8px 0',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: '16px',
    color: '#6b7280',
    margin: '0 0 32px 0',
    textAlign: 'center',
    lineHeight: '1.5',
  },
  errorAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 16px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    color: '#dc2626',
    marginBottom: '20px',
    fontSize: '14px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
  },
  label: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#374151',
    marginBottom: '8px',
  },
  input: {
    padding: '12px 16px',
    fontSize: '16px',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    outline: 'none',
    transition: 'border-color 0.2s',
    width: '100%',
    boxSizing: 'border-box',
  },
  inputError: {
    borderColor: '#ef4444',
  },
  errorText: {
    fontSize: '13px',
    color: '#ef4444',
    marginTop: '6px',
  },
  tokenInput: {
    fontSize: '24px',
    fontWeight: 'bold',
    letterSpacing: '8px',
    textAlign: 'center',
    fontFamily: 'monospace',
  },
  submitButton: {
    padding: '14px',
    fontSize: '16px',
    fontWeight: '600',
    color: '#fff',
    backgroundColor: '#4F46E5',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background-color 0.2s',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
  },
  submitButtonDisabled: {
    backgroundColor: '#9ca3af',
    cursor: 'not-allowed',
  },
  secondaryButton: {
    padding: '14px',
    fontSize: '16px',
    fontWeight: '600',
    color: '#4F46E5',
    backgroundColor: 'transparent',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  successActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginTop: '20px',
  },
  infoBox: {
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '8px',
    padding: '16px',
    marginTop: '20px',
  },
  infoText: {
    fontSize: '13px',
    color: '#1e40af',
    margin: '0 0 8px 0',
    lineHeight: '1.5',
  },
  loadingSpinner: {
    width: '16px',
    height: '16px',
    border: '2px solid transparent',
    borderTop: '2px solid currentColor',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
};

// Add CSS animation for loading spinner
const spinnerStyles = document.createElement('style');
spinnerStyles.textContent = `
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
`;
document.head.appendChild(spinnerStyles);

export default ForgotPassword;