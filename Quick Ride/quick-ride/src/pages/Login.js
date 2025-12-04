// src/pages/Login.js - PRODUCTION GRADE LOGIN WITH 2FA EMAIL SYSTEM (BOOTSTRAP VERSION)
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import { authAPI } from '../config/api';
import { Eye, EyeOff, AlertCircle, Shield, Car, CheckCircle, Mail } from 'lucide-react';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const recaptchaRef = useRef();

  // Get message from registration redirect
  const [successMessage, setSuccessMessage] = useState(
    location.state?.message || ''
  );

  // Pre-fill email if coming from registration
  const [formData, setFormData] = useState({
    email: location.state?.email || '',
    password: ''
  });

  const [step, setStep] = useState('login'); // 'login' or '2fa'
  const [twoFactorData, setTwoFactorData] = useState({
    token: '',
    tempToken: null,
    userId: null
  });

  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState(null);
  const [codeSent, setCodeSent] = useState(false);

  // Clear success message after 5 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Handle input change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  // Handle 2FA token change
  const handle2FAChange = (e) => {
    const value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    setTwoFactorData(prev => ({ ...prev, token: value }));
    
    if (errors.twoFactor) {
      setErrors(prev => ({ ...prev, twoFactor: '' }));
    }
  };

  // Validate login form
  const validateLoginForm = () => {
    const newErrors = {};

    const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = 'Please enter a valid email';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    }

    if (!recaptchaToken) {
      newErrors.recaptcha = 'Please complete the reCAPTCHA verification';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle login submit
  const handleLoginSubmit = async (e) => {
    e.preventDefault();

    if (!validateLoginForm()) return;

    setLoading(true);

    try {
      const response = await authAPI.login({
        email: formData.email,
        password: formData.password,
        recaptchaToken
      });

      console.log('🔐 Login response:', response.data); // Debug log

      if (response.data.success) {
        // Check if 2FA is required
        if (response.data.requires2FA) {
          console.log('🔄 2FA required, sending code...');
          
          // ✅ FIXED: Set twoFactorData first with available data
          setTwoFactorData({
            token: '',
            tempToken: response.data.tempToken || response.data.token,
            userId: response.data.userId || response.data.user?.id
          });
          
          // ✅ FIXED: Send 2FA code with email parameter
          try {
            await authAPI.send2FACode(formData.email);
            setCodeSent(true);
            setStep('2fa');
            setErrors({}); // Clear any previous errors
          } catch (error) {
            console.error('❌ 2FA code send error:', error);
            setErrors({
              general: 'Failed to send 2FA code. Please try again.'
            });
            // Don't go back to login, let user retry sending code
          }
        } else {
          // Login successful without 2FA
            localStorage.setItem('token', response.data.token);
            localStorage.setItem('user', JSON.stringify(response.data.user));

            // ✅ Store session expiry if provided by the backend
            if (response.data.sessionExpiry) {
              const expiryTime = typeof response.data.sessionExpiry === 'number'
                ? response.data.sessionExpiry
                : new Date(response.data.sessionExpiry).getTime();
              localStorage.setItem('sessionExpiry', expiryTime.toString());
              console.log('✅ Session expiry stored after login:', new Date(expiryTime).toISOString());
            }

          // Redirect based on role
          if (response.data.user.role === 'rider') {
            navigate('/rider/dashboard');
          } else if (response.data.user.role === 'driver') {
            navigate('/driver/dashboard');
          } else if (response.data.user.role === 'admin') {
            navigate('/admin/dashboard');
          } else {
            navigate('/');
          }
        }
      }
    } catch (error) {
      console.error('❌ Login error:', error);

      const status = error.response?.status;
      const errorData = error.response?.data;

      // If email verification is required, redirect to verification page
      if (status === 403 && errorData?.requiresVerification) {
        console.log('📧 Redirecting to email verification flow');

        navigate('/verify-email', {
          state: {
            userId: errorData.userId,
            email: formData.email,
            message: errorData.message,
            verificationCode: errorData.verificationCode
          }
        });

        // Reset reCAPTCHA so the user can retry after verification if needed
        if (recaptchaRef.current) {
          recaptchaRef.current.reset();
          setRecaptchaToken(null);
        }

        return;
      }
      
      const errorMessage = errorData?.message || 'Login failed. Please try again.';
      
      setErrors({
        general: errorMessage
      });

      // Reset reCAPTCHA for other error cases
      if (recaptchaRef.current) {
        recaptchaRef.current.reset();
        setRecaptchaToken(null);
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle 2FA Email Verification
  const handle2FAEmailSubmit = async (e) => {
    e.preventDefault();

    if (!twoFactorData.token || twoFactorData.token.length !== 6) {
      setErrors({ twoFactor: 'Please enter a valid 6-digit code' });
      return;
    }

    setLoading(true);

    try {
      // ✅ FIXED: Verify 2FA with ONLY code parameter (NO email)
      const response = await authAPI.verify2FAEmail(twoFactorData.token, formData.email);

      console.log('✅ 2FA verification response:', response.data);

      if (response.data.success) {
        // Save the new token with session info
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        
        // ✅ FIX: Store sessionExpiry as timestamp (number)
        if (response.data.sessionExpiry) {
          // Convert to timestamp if it's a Date object or string
          const expiryTime = typeof response.data.sessionExpiry === 'number' 
            ? response.data.sessionExpiry 
            : new Date(response.data.sessionExpiry).getTime();
          localStorage.setItem('sessionExpiry', expiryTime.toString());
          console.log('✅ Session expiry stored:', new Date(expiryTime).toISOString());
        }

        console.log('✅ 2FA verified successfully');

        // Redirect based on role
        if (response.data.user.role === 'rider') {
          navigate('/rider/dashboard');
        } else if (response.data.user.role === 'driver') {
          navigate('/driver/dashboard');
        } else if (response.data.user.role === 'admin') {
          navigate('/admin/dashboard');
        } else {
          navigate('/');
        }
      }
    } catch (error) {
      console.error('❌ 2FA email verification error:', error);
      
      const errorMessage = error.response?.data?.message || 'Invalid code. Please try again.';
      
      setErrors({
        twoFactor: errorMessage
      });

      // Clear the token input on error
      setTwoFactorData(prev => ({ ...prev, token: '' }));
    } finally {
      setLoading(false);
    }
  };

  // Handle resend 2FA code
  const handleResendCode = async () => {
    try {
      setLoading(true);
      // ✅ FIXED: Send 2FA code with email parameter
      await authAPI.send2FACode(formData.email);
      setCodeSent(true);
      setErrors({});
      
      // Show success message
      setTimeout(() => {
        setCodeSent(false);
      }, 3000);
      
    } catch (error) {
      console.error('❌ Resend code error:', error);
      setErrors({
        twoFactor: 'Failed to resend code. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  // Go back to login
  const handleBackToLogin = () => {
    setStep('login');
    setTwoFactorData({ token: '', tempToken: null, userId: null });
    setErrors({});
    setCodeSent(false);
  };

  return (
    <div className="min-vh-100 bg-light">
      {/* Header */}
      <nav className="navbar navbar-light bg-white shadow-sm">
        <div className="container">
          <div 
            className="navbar-brand d-flex align-items-center" 
            style={{ cursor: 'pointer' }}
            onClick={() => navigate('/')}
          >
            <Car size={28} className="text-primary me-2" />
            <span className="fw-bold text-primary fs-4">RideShare</span>
          </div>
        </div>
      </nav>

      {/* Form Container */}
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-12 col-md-8 col-lg-6 col-xl-5">
            <div className="card border-0 shadow-lg rounded-3">
              <div className="card-body p-4 p-md-5">
                
                {step === 'login' ? (
                  <>
                    <div className="text-center mb-4">
                      <h1 className="h2 fw-bold text-dark mb-2">Welcome Back</h1>
                      <p className="text-muted">Login to your account</p>
                    </div>

                    {/* ✅ SUCCESS MESSAGE */}
                    {successMessage && (
                      <div className="alert alert-success d-flex align-items-center" role="alert">
                        <CheckCircle size={20} className="me-2" />
                        {successMessage}
                      </div>
                    )}

                    {/* General Error */}
                    {errors.general && (
                      <div className="alert alert-danger d-flex align-items-center" role="alert">
                        <AlertCircle size={20} className="me-2" />
                        {errors.general}
                      </div>
                    )}

                    <form onSubmit={handleLoginSubmit}>
                      {/* Email */}
                      <div className="mb-3">
                        <label htmlFor="email" className="form-label fw-semibold">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          className={`form-control form-control-lg ${errors.email ? 'is-invalid' : ''}`}
                          id="email"
                          name="email"
                          value={formData.email}
                          onChange={handleChange}
                          placeholder="john@example.com"
                          autoComplete="email"
                        />
                        {errors.email && (
                          <div className="invalid-feedback">{errors.email}</div>
                        )}
                      </div>

                      {/* Password */}
                      <div className="mb-3">
                        <label htmlFor="password" className="form-label fw-semibold">
                          Password *
                        </label>
                        <div className="position-relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            className={`form-control form-control-lg ${errors.password ? 'is-invalid' : ''}`}
                            id="password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder="••••••••"
                            autoComplete="current-password"
                          />
                          <button
                            type="button"
                            className="btn btn-link position-absolute top-50 end-0 translate-middle-y text-muted p-0 me-3 border-0 bg-transparent"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                          </button>
                          {errors.password && (
                            <div className="invalid-feedback">{errors.password}</div>
                          )}
                        </div>
                      </div>

                      {/* reCAPTCHA */}
                      <div className="mb-4">
                        <ReCAPTCHA
                          ref={recaptchaRef}
                          sitekey={process.env.REACT_APP_RECAPTCHA_SITE_KEY}
                          onChange={(token) => {
                            setRecaptchaToken(token);
                            setErrors(prev => ({ ...prev, recaptcha: '' }));
                          }}
                          onExpired={() => setRecaptchaToken(null)}
                        />
                        {errors.recaptcha && (
                          <div className="text-danger small mt-1">{errors.recaptcha}</div>
                        )}
                      </div>

                      {/* Submit Button */}
                      <button
                        type="submit"
                        className="btn btn-primary btn-lg w-100 mb-3"
                        disabled={loading}
                      >
                        {loading ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status" />
                            Logging in...
                          </>
                        ) : (
                          'Login'
                        )}
                      </button>

                      {/* Links */}
                      <div className="text-center">
                        <p className="mb-2">
                          <Link to="/forgot-password" className="text-decoration-none">
                            Forgot your password?
                          </Link>
                        </p>
                        <p className="mb-0">
                          Don't have an account?{' '}
                          <Link to="/register" className="text-decoration-none fw-semibold">
                            Sign up here
                          </Link>
                        </p>
                      </div>
                    </form>
                  </>
                ) : (
                  <>
                    {/* 2FA Email Verification */}
                    <div className="text-center mb-4">
                      <Mail size={48} className="text-primary mb-3" />
                      <h1 className="h2 fw-bold text-dark mb-2">Email Verification</h1>
                      <p className="text-muted">
                        We sent a 6-digit code to your email
                        <br />
                        <strong>{formData.email}</strong>
                      </p>
                    </div>

                    {/* Code Sent Success Message */}
                    {codeSent && (
                      <div className="alert alert-success d-flex align-items-center" role="alert">
                        <CheckCircle size={20} className="me-2" />
                        Verification code sent successfully!
                      </div>
                    )}

                    {/* 2FA Error */}
                    {errors.twoFactor && (
                      <div className="alert alert-danger d-flex align-items-center" role="alert">
                        <AlertCircle size={20} className="me-2" />
                        {errors.twoFactor}
                      </div>
                    )}

                    <form onSubmit={handle2FAEmailSubmit}>
                      {/* 2FA Code Input */}
                      <div className="mb-4">
                        <label htmlFor="twoFactorToken" className="form-label fw-semibold">
                          6-Digit Email Code *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          className={`form-control form-control-lg text-center fw-bold ${errors.twoFactor ? 'is-invalid' : ''}`}
                          style={{
                            fontSize: '1.5rem',
                            letterSpacing: '0.5rem',
                            fontFamily: 'monospace'
                          }}
                          id="twoFactorToken"
                          value={twoFactorData.token}
                          onChange={handle2FAChange}
                          placeholder="000000"
                          maxLength={6}
                          autoComplete="one-time-code"
                          autoFocus
                        />
                        {errors.twoFactor && (
                          <div className="invalid-feedback">{errors.twoFactor}</div>
                        )}
                        <div className="form-text text-center">
                          Enter the 6-digit code sent to your email
                        </div>
                      </div>

                      {/* Info Box for Email 2FA */}
                      <div className="alert alert-info mb-4">
                        <div className="small">
                          <p className="mb-2">
                            📧 Check your email inbox for a 6-digit verification code.
                          </p>
                          <p className="mb-2">
                            🔐 The code is valid for <strong>10 minutes</strong>.
                          </p>
                          <p className="mb-0">
                            🕒 After verification, you'll stay logged in for <strong>72 hours</strong> on this device.
                          </p>
                        </div>
                      </div>

                      {/* Resend Code Button */}
                      <div className="text-center mb-3">
                        <button
                          type="button"
                          className="btn btn-link text-decoration-none p-0"
                          onClick={handleResendCode}
                          disabled={loading}
                        >
                          {loading ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" role="status" />
                              Sending...
                            </>
                          ) : (
                            "Didn't receive the code? Resend"
                          )}
                        </button>
                      </div>

                      {/* Buttons */}
                      <div className="d-grid gap-2">
                        <button
                          type="submit"
                          className="btn btn-primary btn-lg"
                          disabled={loading || twoFactorData.token.length !== 6}
                        >
                          {loading ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" role="status" />
                              Verifying...
                            </>
                          ) : (
                            'Verify & Login'
                          )}
                        </button>
                        
                        <button
                          type="button"
                          onClick={handleBackToLogin}
                          className="btn btn-outline-secondary"
                          disabled={loading}
                        >
                          Back to Login
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;