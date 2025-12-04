// src/pages/AdminDashboard.js - Complete Admin Dashboard with Earnings & Blockchain
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Car, DollarSign, TrendingUp, Shield, Settings,
  BarChart3, PieChart, Activity, AlertTriangle, CheckCircle,
  XCircle, Menu, X, Eye, Link2, CreditCard, Wallet,
  Calendar, Clock, UserCheck, Ban, FileText, MessageSquare
} from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Components
import BlockchainViewer from '../components/admin/BlockchainViewer';
import AdminAIDashboard from '../components/admin/AdminAIDashboard';

// API
import { userAPI, rideAPI, driverAPI } from '../config/api';
import axios from 'axios';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [adminEarnings, setAdminEarnings] = useState({
    totalEarnings: 0,
    monthlyEarnings: 0,
    platformFees: 0,
    walletBalance: 0,
    recentTransactions: []
  });

  // Data states
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeDrivers: 0,
    totalRides: 0,
    completedRides: 0,
    totalRevenue: 0,
    platformEarnings: 0,
    pendingComplaints: 0,
    activeRides: 0,
    totalRiders: 0,
    totalAdmins: 0,
    verifiedDrivers: 0
  });

  const [earnings, setEarnings] = useState({
    today: 0,
    thisWeek: 0,
    thisMonth: 0,
    total: 0,
    breakdown: {
      rideFees: 0,
      cancellationFees: 0,
      premiumFees: 0
    }
  });

  const [recentActivity, setRecentActivity] = useState([]);
  const [complaints, setComplaints] = useState([]);

  useEffect(() => {
    loadDashboardData();
    // Auto-refresh every 30 seconds
    const interval = setInterval(loadDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Debug: Log any errors that occur
  useEffect(() => {
    const handleError = (error) => {
      console.error('AdminDashboard Error:', error);
      toast.error('An error occurred in the admin dashboard');
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleError);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleError);
    };
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      // Load various stats with error handling for each
      const userStats = await loadUserStats().catch(err => {
        console.error('User stats load failed:', err);
        return { totalUsers: 0, activeDrivers: 0, totalRiders: 0, totalAdmins: 0, verifiedDrivers: 0 };
      });

      const rideStats = await loadRideStats().catch(err => {
        console.error('Ride stats load failed:', err);
        return { totalRides: 0, completedRides: 0, totalRevenue: 0, platformEarnings: 0, activeRides: 0 };
      });

      const earningsData = await loadEarningsData().catch(err => {
        console.error('Earnings data load failed:', err);
        return { today: 0, thisWeek: 0, thisMonth: 0, total: 0, breakdown: { rideFees: 0, cancellationFees: 0, premiumFees: 0 } };
      });

      const adminEarningsData = await loadAdminEarnings().catch(err => {
        console.error('Admin earnings load failed:', err);
        return { totalEarnings: 0, monthlyEarnings: 0, platformFees: 0, walletBalance: 0, recentTransactions: [] };
      });

      setStats({
        ...userStats,
        ...rideStats
      });

      setEarnings(earningsData);
      setAdminEarnings(adminEarningsData);

      // Load recent activity and complaints with error handling
      await Promise.allSettled([
        loadRecentActivity().catch(err => console.error('Recent activity load failed:', err)),
        loadComplaints().catch(err => console.error('Complaints load failed:', err))
      ]);

    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const loadUserStats = async () => {
    try {
      // Get user statistics from admin-only endpoint
      const response = await axios.get('/api/users/stats', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data.success) {
        const stats = response.data.stats;
        return {
          totalUsers: stats.totalUsers || 0,
          activeDrivers: stats.activeDrivers || 0,
          totalRiders: stats.totalRiders || 0,
          totalAdmins: stats.totalAdmins || 0,
          verifiedDrivers: stats.verifiedDrivers || 0
        };
      }
    } catch (error) {
      console.error('Failed to load user stats:', error);
    }
    return {
      totalUsers: 0,
      activeDrivers: 0,
      totalRiders: 0,
      totalAdmins: 0,
      verifiedDrivers: 0
    };
  };

  const loadRideStats = async () => {
    try {
      const ridesResponse = await rideAPI.getRides();
      const rides = ridesResponse.data || [];

      const completedRides = rides.filter(ride => ride.status === 'completed').length;
      const activeRides = rides.filter(ride =>
        ['pending', 'accepted', 'arriving', 'arrived', 'started'].includes(ride.status)
      ).length;

      // Calculate revenue (simplified - in real app this would be more complex)
      const totalRevenue = rides
        .filter(ride => ride.status === 'completed')
        .reduce((sum, ride) => sum + (ride.fare?.totalFare || 0), 0);

      const platformEarnings = totalRevenue * 0.20; // 20% platform fee

      return {
        totalRides: rides.length,
        completedRides,
        totalRevenue,
        platformEarnings,
        activeRides
      };
    } catch (error) {
      console.error('Failed to load ride stats:', error);
      return {
        totalRides: 0,
        completedRides: 0,
        totalRevenue: 0,
        platformEarnings: 0,
        activeRides: 0
      };
    }
  };

  const loadEarningsData = async () => {
    try {
      // In a real app, this would come from a dedicated earnings API
      // For now, we'll simulate based on ride data
      const today = new Date();
      const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

      const ridesResponse = await rideAPI.getRides();
      const rides = ridesResponse.data || [];

      const calculateEarnings = (rides) => {
        return rides
          .filter(ride => ride.status === 'completed')
          .reduce((sum, ride) => sum + ((ride.fare?.totalFare || 0) * 0.20), 0);
      };

      const todayRides = rides.filter(ride =>
        new Date(ride.completedAt) >= new Date(today.toDateString())
      );

      const weekRides = rides.filter(ride =>
        new Date(ride.completedAt) >= weekAgo
      );

      const monthRides = rides.filter(ride =>
        new Date(ride.completedAt) >= monthAgo
      );

      const allRides = rides.filter(ride => ride.status === 'completed');

      return {
        today: calculateEarnings(todayRides),
        thisWeek: calculateEarnings(weekRides),
        thisMonth: calculateEarnings(monthRides),
        total: calculateEarnings(allRides),
        breakdown: {
          rideFees: calculateEarnings(allRides) * 0.8,
          cancellationFees: calculateEarnings(allRides) * 0.15,
          premiumFees: calculateEarnings(allRides) * 0.05
        }
      };
    } catch (error) {
      console.error('Failed to load earnings:', error);
      return {
        today: 0,
        thisWeek: 0,
        thisMonth: 0,
        total: 0,
        breakdown: { rideFees: 0, cancellationFees: 0, premiumFees: 0 }
      };
    }
  };

  const loadRecentActivity = async () => {
    try {
      const ridesResponse = await rideAPI.getRides();
      const rides = ridesResponse.data || [];

      const recentRides = rides
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 10)
        .map(ride => ({
          id: ride._id,
          type: 'ride',
          description: `Ride ${ride.rideId} - ${ride.status}`,
          timestamp: ride.createdAt,
          amount: ride.fare?.totalFare || 0
        }));

      setRecentActivity(recentRides);
    } catch (error) {
      console.error('Failed to load recent activity:', error);
    }
  };

  const loadAdminEarnings = async () => {
    try {
      const response = await userAPI.getProfile();
      const adminData = response.user;

      return {
        totalEarnings: adminData.financialStats?.totalAdminEarnings || 0,
        monthlyEarnings: adminData.financialStats?.monthlyEarnings || 0,
        platformFees: adminData.financialStats?.totalPlatformFees || 0,
        walletBalance: adminData.wallet?.balance || 0,
        recentTransactions: adminData.transactions?.filter(t => t.type === 'platform_fee').slice(0, 10) || []
      };
    } catch (error) {
      console.error('Failed to load admin earnings:', error);
      return {
        totalEarnings: 0,
        monthlyEarnings: 0,
        platformFees: 0,
        walletBalance: 0,
        recentTransactions: []
      };
    }
  };

  const loadComplaints = async () => {
    try {
      // In a real app, this would have a dedicated complaints API
      // For now, we'll simulate
      setComplaints([
        // This would be populated from actual complaints API
      ]);
    } catch (error) {
      console.error('Failed to load complaints:', error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('sessionExpiry');
    navigate('/login');
  };

  const StatCard = ({ icon: Icon, title, value, subtitle, color = 'primary' }) => (
    <div className="card shadow-sm border-0 h-100">
      <div className="card-body d-flex align-items-center">
        <div className={`bg-${color} bg-opacity-10 p-3 rounded-circle me-3`}>
          <Icon size={24} className={`text-${color}`} />
        </div>
        <div className="flex-grow-1">
          <h6 className="card-title mb-1 text-muted">{title}</h6>
          <h4 className="mb-1 fw-bold">{value}</h4>
          {subtitle && <small className="text-muted">{subtitle}</small>}
        </div>
      </div>
    </div>
  );

  const sidebarItems = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'earnings', label: 'Earnings', icon: DollarSign },
    { id: 'ai', label: 'AI Analytics', icon: Activity },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'rides', label: 'Rides', icon: Car },
    { id: 'blockchain', label: 'Blockchain', icon: Link2 },
    { id: 'complaints', label: 'Complaints', icon: AlertTriangle },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const renderOverview = () => (
    <div className="row g-4">
      {/* Key Metrics */}
      <div className="col-12">
        <h5 className="mb-3">Platform Overview</h5>
        <div className="row g-3">
          <div className="col-md-3">
            <StatCard
              icon={Users}
              title="Total Users"
              value={stats.totalUsers}
              subtitle="All registered accounts"
              color="primary"
            />
          </div>
          <div className="col-md-3">
            <StatCard
              icon={Car}
              title="Active Drivers"
              value={stats.activeDrivers}
              subtitle="Currently online"
              color="success"
            />
          </div>
          <div className="col-md-3">
            <StatCard
              icon={Activity}
              title="Active Rides"
              value={stats.activeRides}
              subtitle="In progress"
              color="warning"
            />
          </div>
          <div className="col-md-3">
            <StatCard
              icon={DollarSign}
              title="Platform Earnings"
              value={`M${adminEarnings.totalEarnings.toFixed(2)}`}
              subtitle="Total collected"
              color="success"
            />
          </div>
        </div>

        {/* Additional Stats Row */}
        <div className="row g-3 mt-2">
          <div className="col-md-3">
            <StatCard
              icon={UserCheck}
              title="Total Riders"
              value={stats.totalRiders}
              subtitle="Ride passengers"
              color="info"
            />
          </div>
          <div className="col-md-3">
            <StatCard
              icon={Shield}
              title="Verified Drivers"
              value={stats.verifiedDrivers}
              subtitle="Background checked"
              color="success"
            />
          </div>
          <div className="col-md-3">
            <StatCard
              icon={CheckCircle}
              title="Completed Rides"
              value={stats.completedRides}
              subtitle="Successfully finished"
              color="primary"
            />
          </div>
          <div className="col-md-3">
            <StatCard
              icon={AlertTriangle}
              title="Pending Issues"
              value={stats.pendingComplaints}
              subtitle="Require attention"
              color="warning"
            />
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="col-lg-8">
        <div className="card shadow-sm">
          <div className="card-header bg-white">
            <h6 className="mb-0">Recent Activity</h6>
          </div>
          <div className="card-body">
            {recentActivity.length > 0 ? (
              <div className="list-group list-group-flush">
                {recentActivity.map((activity, index) => (
                  <div key={index} className="list-group-item px-0">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <small className="text-muted">{activity.description}</small>
                        <br />
                        <small className="text-primary">
                          {new Date(activity.timestamp).toLocaleString()}
                        </small>
                      </div>
                      {activity.amount > 0 && (
                        <span className="badge bg-success">
                          M{activity.amount.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted text-center py-4">No recent activity</p>
            )}
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="col-lg-4">
        <div className="card shadow-sm">
          <div className="card-header bg-white">
            <h6 className="mb-0">Quick Stats</h6>
          </div>
          <div className="card-body">
            <div className="row g-3">
              <div className="col-6">
                <div className="text-center">
                  <div className="h4 mb-1 text-success">{stats.completedRides}</div>
                  <small className="text-muted">Completed Rides</small>
                </div>
              </div>
              <div className="col-6">
                <div className="text-center">
                  <div className="h4 mb-1 text-primary">{stats.totalRides - stats.completedRides}</div>
                  <small className="text-muted">Pending Rides</small>
                </div>
              </div>
              <div className="col-6">
                <div className="text-center">
                  <div className="h4 mb-1 text-warning">{complaints.length}</div>
                  <small className="text-muted">Complaints</small>
                </div>
              </div>
              <div className="col-6">
                <div className="text-center">
                  <div className="h4 mb-1 text-info">{stats.totalRevenue.toFixed(0)}</div>
                  <small className="text-muted">Total Revenue</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderEarnings = () => (
    <div className="row g-4">
      <div className="col-12">
        <h5 className="mb-3">Platform Earnings</h5>

        {/* Earnings Summary */}
        <div className="row g-3 mb-4">
          <div className="col-md-3">
            <div className="card text-center border-success">
              <div className="card-body">
                <DollarSign size={32} className="text-success mb-2" />
                <h4 className="text-success">M{adminEarnings.walletBalance.toFixed(2)}</h4>
                <small className="text-muted">Wallet Balance</small>
              </div>
            </div>
          </div>
          <div className="col-md-3">
            <div className="card text-center border-primary">
              <div className="card-body">
                <TrendingUp size={32} className="text-primary mb-2" />
                <h4 className="text-primary">M{adminEarnings.monthlyEarnings.toFixed(2)}</h4>
                <small className="text-muted">This Month</small>
              </div>
            </div>
          </div>
          <div className="col-md-3">
            <div className="card text-center border-info">
              <div className="card-body">
                <CreditCard size={32} className="text-info mb-2" />
                <h4 className="text-info">M{adminEarnings.platformFees.toFixed(2)}</h4>
                <small className="text-muted">Platform Fees</small>
              </div>
            </div>
          </div>
          <div className="col-md-3">
            <div className="card text-center border-warning">
              <div className="card-body">
                <Wallet size={32} className="text-warning mb-2" />
                <h4 className="text-warning">M{adminEarnings.totalEarnings.toFixed(2)}</h4>
                <small className="text-muted">Total Earnings</small>
              </div>
            </div>
          </div>
        </div>

        {/* Earnings Breakdown */}
        <div className="row g-4">
          <div className="col-md-8">
            <div className="card">
              <div className="card-header">
                <h6 className="mb-0">Earnings Breakdown</h6>
              </div>
              <div className="card-body">
                <div className="mb-3">
                  <div className="d-flex justify-content-between mb-2">
                    <span>Platform Fees Collected</span>
                    <strong>M{adminEarnings.platformFees.toFixed(2)}</strong>
                  </div>
                  <div className="progress" style={{height: '8px'}}>
                    <div
                      className="progress-bar bg-success"
                      style={{width: '100%'}}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between mb-2">
                    <span>Monthly Earnings</span>
                    <strong>M{adminEarnings.monthlyEarnings.toFixed(2)}</strong>
                  </div>
                  <div className="progress" style={{height: '8px'}}>
                    <div
                      className="progress-bar bg-primary"
                      style={{width: adminEarnings.totalEarnings > 0 ? (adminEarnings.monthlyEarnings / adminEarnings.totalEarnings * 100) : 0}}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <div className="d-flex justify-content-between mb-2">
                    <span>Available Balance</span>
                    <strong>M{adminEarnings.walletBalance.toFixed(2)}</strong>
                  </div>
                  <div className="progress" style={{height: '8px'}}>
                    <div
                      className="progress-bar bg-info"
                      style={{width: '100%'}}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-4">
            <div className="card">
              <div className="card-header">
                <h6 className="mb-0">Platform Fee Structure</h6>
              </div>
              <div className="card-body">
                <div className="mb-3">
                  <div className="d-flex justify-content-between">
                    <span>Standard Rides:</span>
                    <strong>20%</strong>
                  </div>
                </div>
                <div className="mb-3">
                  <div className="d-flex justify-content-between">
                    <span>Premium Rides:</span>
                    <strong>25%</strong>
                  </div>
                </div>
                <div className="mb-3">
                  <div className="d-flex justify-content-between">
                    <span>Cancellation Fees:</span>
                    <strong>100%</strong>
                  </div>
                </div>
                <hr />
                <div className="d-flex justify-content-between">
                  <strong>Total Platform Cut:</strong>
                  <strong className="text-success">22%</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center">
        <div className="text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="mt-3">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100 bg-light">
      <ToastContainer />

      {/* Sidebar */}
      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h5 className="mb-0 d-flex align-items-center">
            <Shield className="me-2" size={20} />
            Admin Panel
          </h5>
        </div>

        <nav className="sidebar-nav">
          {sidebarItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={18} className="me-2" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button className="btn btn-outline-danger btn-sm w-100" onClick={handleLogout}>
            <X size={16} className="me-1" />
            Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className={`main-content ${sidebarOpen ? 'sidebar-open' : ''}`}>
        {/* Header */}
        <header className="header">
          <button
            className="btn btn-link text-dark d-md-none"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <Menu size={24} />
          </button>

          <div className="d-flex align-items-center ms-auto">
            <div className="me-3">
              <small className="text-muted">Last updated: {new Date().toLocaleTimeString()}</small>
            </div>
            <div className="dropdown">
              <button
                className="btn btn-outline-secondary dropdown-toggle"
                type="button"
                data-bs-toggle="dropdown"
              >
                <Settings size={16} className="me-1" />
                Admin
              </button>
              <ul className="dropdown-menu">
                <li><a className="dropdown-item" href="#" onClick={handleLogout}>Logout</a></li>
              </ul>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="content">
          <div className="container-fluid py-4">
            {activeTab === 'overview' && renderOverview()}
            {activeTab === 'earnings' && renderEarnings()}
            {activeTab === 'ai' && <AdminAIDashboard />}
            {activeTab === 'blockchain' && <BlockchainViewer />}
            {activeTab === 'users' && (
              <div className="text-center py-5">
                <Users size={48} className="text-muted mb-3" />
                <h5>User Management</h5>
                <p className="text-muted">User management features coming soon</p>
              </div>
            )}
            {activeTab === 'rides' && (
              <div className="text-center py-5">
                <Car size={48} className="text-muted mb-3" />
                <h5>Ride Management</h5>
                <p className="text-muted">Ride management features coming soon</p>
              </div>
            )}
            {activeTab === 'complaints' && (
              <div className="text-center py-5">
                <AlertTriangle size={48} className="text-muted mb-3" />
                <h5>Complaints Management</h5>
                <p className="text-muted">Complaints management features coming soon</p>
              </div>
            )}
            {activeTab === 'settings' && (
              <div className="text-center py-5">
                <Settings size={48} className="text-muted mb-3" />
                <h5>System Settings</h5>
                <p className="text-muted">System settings coming soon</p>
              </div>
            )}
          </div>
        </main>
      </div>

      <style jsx>{`
        .sidebar {
          position: fixed;
          left: 0;
          top: 0;
          width: 260px;
          height: 100vh;
          background: white;
          border-right: 1px solid #e9ecef;
          transform: translateX(-100%);
          transition: transform 0.3s ease;
          z-index: 1000;
          display: flex;
          flex-direction: column;
        }

        .sidebar.open {
          transform: translateX(0);
        }

        .sidebar-header {
          padding: 1.5rem;
          border-bottom: 1px solid #e9ecef;
          background: #f8f9fa;
        }

        .sidebar-nav {
          flex: 1;
          padding: 1rem 0;
        }

        .nav-item {
          width: 100%;
          padding: 0.75rem 1.5rem;
          border: none;
          background: none;
          text-align: left;
          color: #6c757d;
          transition: all 0.2s;
        }

        .nav-item:hover {
          background: #f8f9fa;
          color: #495057;
        }

        .nav-item.active {
          background: #007bff;
          color: white;
        }

        .sidebar-footer {
          padding: 1rem;
          border-top: 1px solid #e9ecef;
        }

        .main-content {
          margin-left: 0;
          transition: margin-left 0.3s ease;
        }

        .main-content.sidebar-open {
          margin-left: 260px;
        }

        .header {
          background: white;
          border-bottom: 1px solid #e9ecef;
          padding: 1rem 1.5rem;
          display: flex;
          align-items: center;
          position: sticky;
          top: 0;
          z-index: 100;
        }

        .content {
          padding: 0;
        }

        @media (min-width: 768px) {
          .sidebar {
            transform: translateX(0);
          }

          .main-content {
            margin-left: 260px;
          }

          .main-content.sidebar-open {
            margin-left: 260px;
          }
        }
      `}</style>
    </div>
  );
};

export default AdminDashboard;
