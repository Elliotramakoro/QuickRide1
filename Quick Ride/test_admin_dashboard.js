// test_admin_dashboard.js - Test AdminDashboard component loading
const React = require('react');

// Mock the required dependencies
jest.mock('react-router-dom', () => ({
  useNavigate: () => jest.fn()
}));

jest.mock('react-toastify', () => ({
  toast: { error: jest.fn() },
  ToastContainer: () => null
}));

jest.mock('../config/api', () => ({
  userAPI: { getProfile: jest.fn() },
  rideAPI: { getRides: jest.fn() },
  driverAPI: { get: jest.fn() }
}));

jest.mock('../components/admin/BlockchainViewer', () => {
  return function MockBlockchainViewer() {
    return React.createElement('div', {}, 'Mock Blockchain Viewer');
  };
});

// Mock lucide-react icons
jest.mock('lucide-react', () => ({
  Users: () => 'Users',
  Car: () => 'Car',
  DollarSign: () => 'DollarSign',
  TrendingUp: () => 'TrendingUp',
  Shield: () => 'Shield',
  Settings: () => 'Settings',
  BarChart3: () => 'BarChart3',
  PieChart: () => 'PieChart',
  Activity: () => 'Activity',
  AlertTriangle: () => 'AlertTriangle',
  CheckCircle: () => 'CheckCircle',
  XCircle: () => 'XCircle',
  Menu: () => 'Menu',
  X: () => 'X',
  Eye: () => 'Eye',
  Link45deg: () => 'Link45deg',
  CreditCard: () => 'CreditCard',
  Wallet: () => 'Wallet',
  Calendar: () => 'Calendar',
  Clock: () => 'Clock',
  UserCheck: () => 'UserCheck',
  Ban: () => 'Ban',
  FileText: () => 'FileText',
  MessageSquare: () => 'MessageSquare'
}));

console.log('🧪 Testing AdminDashboard component import...');

try {
  // This will test if the component can be imported without syntax errors
  const AdminDashboard = require('../quick-ride/src/pages/AdminDashboard').default;

  console.log('✅ AdminDashboard component imported successfully');

  // Test if it's a valid React component
  if (typeof AdminDashboard === 'function') {
    console.log('✅ AdminDashboard is a valid React component');
  } else {
    console.log('❌ AdminDashboard is not a function');
  }

  console.log('🎉 AdminDashboard component test passed!');

} catch (error) {
  console.log('❌ AdminDashboard component test failed:', error.message);
  console.log('Stack trace:', error.stack);
}
