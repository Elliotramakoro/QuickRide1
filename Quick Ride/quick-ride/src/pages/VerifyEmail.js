// src/pages/VerifyEmail.js - NEW FILE

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { authAPI } from '../config/api';
import { Shield, Mail, AlertCircle, CheckCircle, Car } from 'lucide-react';

const VerifyEmail = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  const userId = location.state?.userId;
  const email = location.state?.email;
  const demoCode = location.state?.verificationCode; // For demo only

  const [code, setCode] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // Redirect if no userId
  useEffect(() => {
    if (!userId || !email) {
      navigate('/register');
    }
  }, [userId, email, navigate]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleCodeChange = (e) => {
    const value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    setCode(value);
    if (errors.code) {
      setErrors({});
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (code.length !== 6) {
      setErrors({ code: 'Please enter a valid 6-digit code' });
      return;
    }

    setLoading(true);

    try {
      const response = await authAPI.verifyEmail({ userId, code });

      if (response.data.success) {
        alert('✅ Email verified successfully! Please login.');
        navigate('/login', { 
          state: { 
            email, 
            message: 'Email verified! Please login to continue.' 
          } 
        });
      }
    } catch (error) {
      console.error('Verification error:', error);
      setErrors({
        general: error.response?.data?.message || 'Verification failed. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);

    try {
      const response = await authAPI.resendVerification({ email });

      if (response.data.success) {
        alert('✅ Verification code resent! Check your email.');
        setCountdown(60); // Start 60-second countdown
        
        // For demo: show code in console
        if (response.data.verificationCode) {
          console.log('🔐 New Code:', response.data.verificationCode);
        }
      }
    } catch (error) {
      console.error('Resend error:', error);
      alert('❌ Failed to resend code. Please try again.');
    } finally {
      setResending(false);
    }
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

      {/* Verification Form */}
      <div style={styles.formContainer}>
        <div style={styles.formCard}>
          <div style={styles.iconContainer}>
            <Mail size={64} color="#4F46E5" />
          </div>

          <h1 style={styles.title}>Verify Your Email</h1>
          <p style={styles.subtitle}>
            We've sent a 6-digit verification code to<br />
            <strong>{email}</strong>
          </p>

          {/* Demo Code Display (Remove in production) */}
          {demoCode && (
            <div style={styles.demoBox}>
              <Shield size={16} />
              <small><strong>Demo Code:</strong> {demoCode}</small>
            </div>
          )}

          {errors.general && (
            <div style={styles.errorAlert}>
              <AlertCircle size={20} />
              <span>{errors.general}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={styles.form}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Verification Code *</label>
              <input
                type="text"
                inputMode="numeric"
                value={code}
                onChange={handleCodeChange}
                style={{
                  ...styles.input,
                  ...styles.codeInput,
                  ...(errors.code && styles.inputError)
                }}
                placeholder="000000"
                maxLength={6}
                autoFocus
              />
              {errors.code && (
                <span style={styles.errorText}>{errors.code}</span>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              style={{
                ...styles.submitButton,
                ...((loading || code.length !== 6) && styles.submitButtonDisabled)
              }}
            >
              {loading ? 'Verifying...' : 'Verify Email'}
            </button>
          </form>

          {/* Resend Code */}
          <div style={styles.resendContainer}>
            <p style={styles.resendText}>
              Didn't receive the code?{' '}
              {countdown > 0 ? (
                <span style={styles.countdownText}>
                  Resend in {countdown}s
                </span>
              ) : (
                <button
                  onClick={handleResend}
                  disabled={resending}
                  style={styles.resendButton}
                >
                  {resending ? 'Sending...' : 'Resend Code'}
                </button>
              )}
            </p>
          </div>

          {/* Back to Register */}
          <p style={styles.backText}>
            Wrong email?{' '}
            <button
              onClick={() => navigate('/register')}
              style={styles.backButton}
            >
              Go back to registration
            </button>
          </p>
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
  },
  iconContainer: {
    display: 'flex',
    justifyContent: 'center',
    marginBottom: '24px',
  },
  title: {
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#1f2937',
    margin: '0 0 8px 0',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: '16px',
    color: '#6b7280',
    margin: '0 0 24px 0',
    textAlign: 'center',
    lineHeight: '1.5',
  },
  demoBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '12px',
    backgroundColor: '#fef3c7',
    border: '1px solid #eccc49ff',
    borderRadius: '8px',
    marginBottom: '16px',
    color: '#92400e',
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
  codeInput: {
    fontSize: '32px',
    fontWeight: 'bold',
    letterSpacing: '12px',
    textAlign: 'center',
    fontFamily: 'monospace',
  },
  inputError: {
    borderColor: '#ef4444',
  },
  errorText: {
    fontSize: '13px',
    color: '#ef4444',
    marginTop: '6px',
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
  },
  submitButtonDisabled: {
    backgroundColor: '#9ca3af',
    cursor: 'not-allowed',
  },
  resendContainer: {
    marginTop: '24px',
    textAlign: 'center',
  },
  resendText: {
    fontSize: '14px',
    color: '#6b7280',
  },
  countdownText: {
    color: '#9ca3af',
    fontWeight: '600',
  },
  resendButton: {
    background: 'none',
    border: 'none',
    color: '#4F46E5',
    fontWeight: '600',
    cursor: 'pointer',
    fontSize: '14px',
    textDecoration: 'underline',
  },
  backText: {
    textAlign: 'center',
    marginTop: '16px',
    fontSize: '14px',
    color: '#6b7280',
  },
  backButton: {
    background: 'none',
    border: 'none',
    color: '#4F46E5',
    fontWeight: '600',
    cursor: 'pointer',
    fontSize: '14px',
    textDecoration: 'underline',
  },
};

export default VerifyEmail;