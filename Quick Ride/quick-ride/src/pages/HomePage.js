// src/pages/HomePage.js
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Car, Shield, Zap } from 'lucide-react';

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.logo}>
          <Car size={32} color="#fff" />
          <h1 style={styles.logoText}>RideShare</h1>
        </div>
        <div style={styles.headerButtons}>
          <button style={styles.loginBtn} onClick={() => navigate('/login')}>
            Login
          </button>
          <button style={styles.registerBtn} onClick={() => navigate('/register')}>
            Sign Up
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section style={styles.hero}>
        <h1 style={styles.heroTitle}>Your Ride, Your Way</h1>
        <p style={styles.heroSubtitle}>
          Safe, reliable, and affordable rides at your fingertips
        </p>
        <div style={styles.heroCTA}>
          <button style={styles.ctaBtn} onClick={() => navigate('/register')}>
            Get Started
          </button>
          <button style={styles.ctaBtnSecondary} onClick={() => navigate('/login')}>
            Sign In
          </button>
        </div>
      </section>

      {/* Features Section */}
      <section style={styles.features}>
        <div style={styles.featureCard}>
          <Shield size={48} color="#4F46E5" />
          <h3 style={styles.featureTitle}>Secure & Safe</h3>
          <p style={styles.featureText}>
            2FA authentication, verified drivers, and real-time tracking
          </p>
        </div>
        <div style={styles.featureCard}>
          <Zap size={48} color="#4F46E5" />
          <h3 style={styles.featureTitle}>Fast & Reliable</h3>
          <p style={styles.featureText}>
            Quick pickups, smart matching, and transparent pricing
          </p>
        </div>
        <div style={styles.featureCard}>
          <Car size={48} color="#4F46E5" />
          <h3 style={styles.featureTitle}>Flexible Options</h3>
          <p style={styles.featureText}>
            Ride as a passenger or earn as a driver
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer style={styles.footer}>
        <p style={styles.footerText}>© 2025 RideShare. All rights reserved.</p>
      </footer>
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
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 40px',
    backgroundColor: '#4F46E5',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  logoText: {
    color: '#fff',
    fontSize: '24px',
    fontWeight: 'bold',
    margin: 0,
  },
  headerButtons: {
    display: 'flex',
    gap: '12px',
  },
  loginBtn: {
    padding: '10px 24px',
    backgroundColor: 'transparent',
    color: '#fff',
    border: '2px solid #fff',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s',
  },
  registerBtn: {
    padding: '10px 24px',
    backgroundColor: '#fff',
    color: '#4F46E5',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s',
  },
  hero: {
    textAlign: 'center',
    padding: '100px 20px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#fff',
  },
  heroTitle: {
    fontSize: '56px',
    fontWeight: 'bold',
    margin: '0 0 20px 0',
  },
  heroSubtitle: {
    fontSize: '24px',
    margin: '0 0 40px 0',
    opacity: 0.9,
  },
  heroCTA: {
    display: 'flex',
    gap: '20px',
    justifyContent: 'center',
  },
  ctaBtn: {
    padding: '16px 48px',
    backgroundColor: '#fff',
    color: '#4F46E5',
    border: 'none',
    borderRadius: '12px',
    fontSize: '18px',
    fontWeight: 'bold',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
    transition: 'transform 0.2s',
  },
  ctaBtnSecondary: {
    padding: '16px 48px',
    backgroundColor: 'transparent',
    color: '#fff',
    border: '2px solid #fff',
    borderRadius: '12px',
    fontSize: '18px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  features: {
    display: 'flex',
    justifyContent: 'center',
    gap: '40px',
    padding: '80px 40px',
    flexWrap: 'wrap',
  },
  featureCard: {
    backgroundColor: '#fff',
    padding: '40px',
    borderRadius: '16px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
    maxWidth: '320px',
    textAlign: 'center',
    transition: 'transform 0.3s',
  },
  featureTitle: {
    fontSize: '24px',
    fontWeight: 'bold',
    margin: '20px 0 12px 0',
    color: '#1f2937',
  },
  featureText: {
    fontSize: '16px',
    color: '#6b7280',
    lineHeight: '1.6',
  },
  footer: {
    textAlign: 'center',
    padding: '40px 20px',
    backgroundColor: '#1f2937',
  },
  footerText: {
    color: '#9ca3af',
    margin: 0,
  },
};

export default HomePage;