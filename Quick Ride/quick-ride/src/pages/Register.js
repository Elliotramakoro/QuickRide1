// src/pages/Register.js - PRODUCTION GRADE REGISTRATION
import React, { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import { authAPI } from '../config/api';
import { Eye, EyeOff, AlertCircle, CheckCircle, Car } from 'lucide-react';

const Register = () => {
  const navigate = useNavigate();
  const recaptchaRef = useRef();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'rider',
    adminCode: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState(null);

  // Password strength checker
  const checkPasswordStrength = (password) => {
    const strength = {
      length: password.length >= 8,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[@$!%*?&#]/.test(password)
    };

    const score = Object.values(strength).filter(Boolean).length;
    return { strength, score };
  };

  const passwordStrength = checkPasswordStrength(formData.password);

  // Handle input change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  // Validate form
  const validateForm = () => {
    const newErrors = {};

    // Full Name
    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    } else if (formData.fullName.trim().length < 2) {
      newErrors.fullName = 'Name must be at least 2 characters';
    }

    // Email
    const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = 'Please enter a valid email';
    }

    // Phone
    const phoneRegex = /^[0-9]{8,15}$/;
    if (!formData.phone) {
      newErrors.phone = 'Phone number is required';
    } else if (!phoneRegex.test(formData.phone)) {
      newErrors.phone = 'Phone must be 8-15 digits';
    }

    // Password
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (passwordStrength.score < 5) {
      newErrors.password = 'Password must meet all requirements';
    }

    // Confirm Password
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    // Admin Code (only required for admin role)
    if (formData.role === 'admin' && !formData.adminCode.trim()) {
      newErrors.adminCode = 'Admin registration code is required';
    }

    // reCAPTCHA
    if (!recaptchaToken) {
      newErrors.recaptcha = 'Please complete the reCAPTCHA verification';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle submit - UPDATED VERSION
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setLoading(true);

    try {
      const response = await authAPI.register({
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        role: formData.role,
        adminCode: formData.role === 'admin' ? formData.adminCode : undefined,
        recaptchaToken
      });

      if (response.data.success) {
        // ✅ Check if email verification is required
        if (response.data.requiresVerification) {
          // Navigate to email verification page
          navigate('/verify-email', {
            state: {
              userId: response.data.userId,
              email: response.data.email,
              verificationCode: response.data.verificationCode // For demo only
            }
          });
        } else {
          // Old flow (shouldn't happen with new setup)
          navigate('/login');
        }
      }
    } catch (error) {
      console.error('Registration error:', error);
      
      if (error.response?.data?.errors) {
        const backendErrors = {};
        error.response.data.errors.forEach(err => {
          backendErrors[err.field] = err.message;
        });
        setErrors(backendErrors);
      } else {
        setErrors({
          general: error.response?.data?.message || 'Registration failed. Please try again.'
        });
      }

      if (recaptchaRef.current) {
        recaptchaRef.current.reset();
        setRecaptchaToken(null);
      }
    } finally {
      setLoading(false);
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

      {/* Form Container */}
      <div style={styles.formContainer}>
        <div style={styles.formCard}>
          <h1 style={styles.title}>Create Account</h1>
          <p style={styles.subtitle}>Join RideShare and start your journey</p>

          {/* General Error */}
          {errors.general && (
            <div style={styles.errorAlert}>
              <AlertCircle size={20} />
              <span>{errors.general}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={styles.form}>
            {/* Full Name */}
            <div style={styles.formGroup}>
              <label style={styles.label}>Full Name *</label>
              <input
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                style={{
                  ...styles.input,
                  ...(errors.fullName && styles.inputError)
                }}
                placeholder="John Doe"
              />
              {errors.fullName && (
                <span style={styles.errorText}>{errors.fullName}</span>
              )}
            </div>

            {/* Email */}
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
              />
              {errors.email && (
                <span style={styles.errorText}>{errors.email}</span>
              )}
            </div>

            {/* Phone */}
            <div style={styles.formGroup}>
              <label style={styles.label}>Phone Number *</label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                style={{
                  ...styles.input,
                  ...(errors.phone && styles.inputError)
                }}
                placeholder="12345678"
              />
              {errors.phone && (
                <span style={styles.errorText}>{errors.phone}</span>
              )}
            </div>

            {/* Role Selection */}
            <div style={styles.formGroup}>
              <label style={styles.label}>I want to *</label>
              <div style={styles.roleContainer}>
                <button
                  type="button"
                  style={{
                    ...styles.roleButton,
                    ...(formData.role === 'rider' && styles.roleButtonActive)
                  }}
                  onClick={() => setFormData(prev => ({ ...prev, role: 'rider' }))}
                >
                  🚗 Ride
                </button>
                <button
                  type="button"
                  style={{
                    ...styles.roleButton,
                    ...(formData.role === 'driver' && styles.roleButtonActive)
                  }}
                  onClick={() => setFormData(prev => ({ ...prev, role: 'driver' }))}
                >
                  🚕 Drive
                </button>
                <button
                  type="button"
                  style={{
                    ...styles.roleButton,
                    ...(formData.role === 'admin' && styles.roleButtonActive)
                  }}
                  onClick={() => setFormData(prev => ({ ...prev, role: 'admin' }))}
                >
                  👑 Admin
                </button>
              </div>
            </div>

            {/* Admin Code (only show when admin is selected) */}
            {formData.role === 'admin' && (
              <div style={styles.formGroup}>
                <label style={styles.label}>Admin Registration Code *</label>
                <input
                  type="password"
                  name="adminCode"
                  value={formData.adminCode}
                  onChange={handleChange}
                  style={{
                    ...styles.input,
                    ...(errors.adminCode && styles.inputError)
                  }}
                  placeholder="Enter admin registration code"
                />
                {errors.adminCode && (
                  <span style={styles.errorText}>{errors.adminCode}</span>
                )}
              </div>
            )}

            {/* Password */}
            <div style={styles.formGroup}>
              <label style={styles.label}>Password *</label>
              <div style={styles.passwordContainer}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  style={{
                    ...styles.input,
                    ...(errors.password && styles.inputError),
                    paddingRight: '45px'
                  }}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  style={styles.eyeButton}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {errors.password && (
                <span style={styles.errorText}>{errors.password}</span>
              )}

              {/* Password Strength Indicator */}
              {formData.password && (
                <div style={styles.strengthContainer}>
                  <div style={styles.strengthBar}>
                    <div
                      style={{
                        ...styles.strengthFill,
                        width: `${(passwordStrength.score / 5) * 100}%`,
                        backgroundColor:
                          passwordStrength.score <= 2
                            ? '#ef4444'
                            : passwordStrength.score === 3
                            ? '#f59e0b'
                            : passwordStrength.score === 4
                            ? '#eab308'
                            : '#10b981'
                      }}
                    />
                  </div>
                  <div style={styles.strengthChecks}>
                    <StrengthCheck
                      met={passwordStrength.strength.length}
                      text="8+ characters"
                    />
                    <StrengthCheck
                      met={passwordStrength.strength.uppercase}
                      text="Uppercase"
                    />
                    <StrengthCheck
                      met={passwordStrength.strength.lowercase}
                      text="Lowercase"
                    />
                    <StrengthCheck
                      met={passwordStrength.strength.number}
                      text="Number"
                    />
                    <StrengthCheck
                      met={passwordStrength.strength.special}
                      text="Special (@$!%*?&#)"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div style={styles.formGroup}>
              <label style={styles.label}>Confirm Password *</label>
              <div style={styles.passwordContainer}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  style={{
                    ...styles.input,
                    ...(errors.confirmPassword && styles.inputError),
                    paddingRight: '45px'
                  }}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  style={styles.eyeButton}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {errors.confirmPassword && (
                <span style={styles.errorText}>{errors.confirmPassword}</span>
              )}
            </div>

            {/* reCAPTCHA */}
            <div style={styles.formGroup}>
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
                <span style={styles.errorText}>{errors.recaptcha}</span>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              style={{
                ...styles.submitButton,
                ...(loading && styles.submitButtonDisabled)
              }}
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          {/* Login Link */}
          <p style={styles.loginText}>
            Already have an account?{' '}
            <Link to="/login" style={styles.loginLink}>
              Login here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

// Strength Check Component
const StrengthCheck = ({ met, text }) => (
  <div style={styles.strengthCheckItem}>
    {met ? (
      <CheckCircle size={14} color="#10b981" />
    ) : (
      <AlertCircle size={14} color="#9ca3af" />
    )}
    <span style={{ ...styles.strengthCheckText, color: met ? '#10b981' : '#9ca3af' }}>
      {text}
    </span>
  </div>
);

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
    padding: '40px 20px',
  },
  formCard: {
    backgroundColor: '#fff',
    borderRadius: '16px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
    padding: '40px',
    maxWidth: '500px',
    width: '100%',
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
    margin: '0 0 32px 0',
    textAlign: 'center',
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
  passwordContainer: {
    position: 'relative',
  },
  eyeButton: {
    position: 'absolute',
    right: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#6b7280',
    padding: '4px',
    display: 'flex',
    alignItems: 'center',
  },
  roleContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
  },
  roleButton: {
    padding: '16px',
    fontSize: '16px',
    fontWeight: '600',
    border: '2px solid #e5e7eb',
    borderRadius: '8px',
    backgroundColor: '#fff',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  roleButtonActive: {
    borderColor: '#4F46E5',
    backgroundColor: '#eef2ff',
    color: '#4F46E5',
  },
  strengthContainer: {
    marginTop: '12px',
  },
  strengthBar: {
    height: '6px',
    backgroundColor: '#e5e7eb',
    borderRadius: '3px',
    overflow: 'hidden',
    marginBottom: '8px',
  },
  strengthFill: {
    height: '100%',
    transition: 'width 0.3s, background-color 0.3s',
  },
  strengthChecks: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '6px',
  },
  strengthCheckItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  strengthCheckText: {
    fontSize: '12px',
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
    marginTop: '10px',
  },
  submitButtonDisabled: {
    backgroundColor: '#9ca3af',
    cursor: 'not-allowed',
  },
  loginText: {
    textAlign: 'center',
    marginTop: '24px',
    fontSize: '14px',
    color: '#6b7280',
  },
  loginLink: {
    color: '#4F46E5',
    fontWeight: '600',
    textDecoration: 'none',
  },
};

export default Register;