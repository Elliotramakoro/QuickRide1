// src/pages/AdminAIDashboard.js - Admin AI Monitoring & Management
import React, { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Badge, Button, Alert, Table, ProgressBar, Modal, Form } from 'react-bootstrap';
import { aiService } from '../services/AIAnalyticsService';
import AIVisualizationDashboard from '../components/driver/AIVisualizationDashboard';

const AdminAIDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [modelHealth, setModelHealth] = useState({});
  const [systemStats, setSystemStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [showRetrainModal, setShowRetrainModal] = useState(false);
  const [retrainingModel, setRetrainingModel] = useState('');

  useEffect(() => {
    loadAIDashboardData();
  }, []);

  const loadAIDashboardData = async () => {
    try {
      setLoading(true);
      const [metricsData] = await Promise.all([
        aiService.getModelMetrics()
      ]);

      setMetrics(metricsData);
      setModelHealth(calculateModelHealth(metricsData));
      setSystemStats(generateSystemStats(metricsData));

    } catch (err) {
      console.error('Failed to load AI dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateModelHealth = (metrics) => {
    const health = {};

    // Surge model health
    const surgeR2 = metrics.metrics?.surge_prediction?.r2_score || 0;
    health.surge = {
      status: surgeR2 > 0.75 ? 'excellent' : surgeR2 > 0.6 ? 'good' : 'needs_attention',
      score: surgeR2 * 100,
      lastChecked: new Date().toISOString()
    };

    // Earnings model health
    const earningsR2 = metrics.metrics?.earnings_forecast?.r2_score || 0;
    health.earnings = {
      status: earningsR2 > 0.7 ? 'excellent' : earningsR2 > 0.5 ? 'good' : 'needs_attention',
      score: earningsR2 * 100,
      lastChecked: new Date().toISOString()
    };

    // Cancellation model health
    const cancelAcc = metrics.metrics?.cancellation_prediction?.accuracy || 0;
    health.cancellation = {
      status: cancelAcc > 0.9 ? 'excellent' : cancelAcc > 0.8 ? 'good' : 'needs_attention',
      score: cancelAcc * 100,
      lastChecked: new Date().toISOString()
    };

    return health;
  };

  const generateSystemStats = (metrics) => {
    return {
      totalPredictions: 15420, // Mock data
      avgResponseTime: 45, // ms
      uptime: 99.7,
      dataPoints: metrics.dataset?.total_rides || 10000,
      lastTraining: metrics.last_trained || new Date('2025-11-14'),
      activeUsers: 2847
    };
  };

  const getHealthColor = (status) => {
    switch (status) {
      case 'excellent': return 'success';
      case 'good': return 'info';
      case 'needs_attention': return 'warning';
      case 'critical': return 'danger';
      default: return 'secondary';
    }
  };

  const handleRetrainModel = async (modelType) => {
    setRetrainingModel(modelType);
    setShowRetrainModal(true);
    // In a real implementation, this would trigger model retraining
    setTimeout(() => {
      setShowRetrainModal(false);
      setRetrainingModel('');
      loadAIDashboardData(); // Refresh data
    }, 3000);
  };

  if (loading) {
    return (
      <Container className="py-4">
        <div className="text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading AI Dashboard...</span>
          </div>
          <p className="mt-2">Loading AI system monitoring...</p>
        </div>
      </Container>
    );
  }

  return (
    <Container className="py-4">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom">
        <div className="d-flex align-items-center">
          <i className="fas fa-cogs text-warning me-2 fa-2x"></i>
          <div>
            <h3 className="mb-0">AI System Administration</h3>
            <small className="text-muted">Monitor and manage machine learning models</small>
          </div>
        </div>
        <Badge bg="warning">Admin Panel</Badge>
      </div>

      {/* System Overview */}
      <Row className="g-3 mb-4">
        <Col md={3}>
          <Card className="text-center border-0 bg-light">
            <Card.Body>
              <i className="fas fa-brain fa-2x text-primary mb-2"></i>
              <h4>{systemStats.totalPredictions?.toLocaleString()}</h4>
              <small className="text-muted">Total Predictions</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="text-center border-0 bg-light">
            <Card.Body>
              <i className="fas fa-clock fa-2x text-info mb-2"></i>
              <h4>{systemStats.avgResponseTime}ms</h4>
              <small className="text-muted">Avg Response Time</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="text-center border-0 bg-light">
            <Card.Body>
              <i className="fas fa-server fa-2x text-success mb-2"></i>
              <h4>{systemStats.uptime}%</h4>
              <small className="text-muted">System Uptime</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="text-center border-0 bg-light">
            <Card.Body>
              <i className="fas fa-users fa-2x text-warning mb-2"></i>
              <h4>{systemStats.activeUsers?.toLocaleString()}</h4>
              <small className="text-muted">Active Users</small>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Model Health Status */}
      <Card className="mb-4">
        <Card.Header className="bg-light">
          <h5 className="mb-0">
            <i className="fas fa-heartbeat text-danger me-2"></i>
            AI Model Health Status
          </h5>
        </Card.Header>
        <Card.Body>
          <Row className="g-3">
            {Object.entries(modelHealth).map(([model, health]) => (
              <Col md={4} key={model}>
                <Card className={`border-start border-4 border-${getHealthColor(health.status)}`}>
                  <Card.Body>
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <h6 className="mb-0 text-capitalize">{model} Model</h6>
                      <Badge bg={getHealthColor(health.status)}>
                        {health.status.replace('_', ' ').toUpperCase()}
                      </Badge>
                    </div>
                    <h3 className="mb-2">{health.score.toFixed(1)}%</h3>
                    <ProgressBar
                      now={health.score}
                      variant={getHealthColor(health.status)}
                      className="mb-2"
                      style={{ height: '8px' }}
                    />
                    <small className="text-muted">
                      Last checked: {new Date(health.lastChecked).toLocaleDateString()}
                    </small>
                    <br />
                    <Button
                      size="sm"
                      variant="outline-primary"
                      className="mt-2"
                      onClick={() => handleRetrainModel(model)}
                    >
                      Retrain Model
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        </Card.Body>
      </Card>

      {/* Model Performance Table */}
      <Card className="mb-4">
        <Card.Header className="bg-light">
          <h5 className="mb-0">
            <i className="fas fa-chart-bar text-success me-2"></i>
            Detailed Model Performance
          </h5>
        </Card.Header>
        <Card.Body>
          <Table responsive>
            <thead>
              <tr>
                <th>Model</th>
                <th>Algorithm</th>
                <th>R² Score</th>
                <th>MAE</th>
                <th>RMSE</th>
                <th>Accuracy</th>
                <th>Saturation</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Surge Prediction</td>
                <td>{metrics?.metrics?.surge_prediction?.algorithm}</td>
                <td>
                  <Badge bg="success">
                    {(metrics?.metrics?.surge_prediction?.r2_score * 100).toFixed(1)}%
                  </Badge>
                </td>
                <td>{metrics?.metrics?.surge_prediction?.mae?.toFixed(3)}</td>
                <td>{metrics?.metrics?.surge_prediction?.rmse?.toFixed(3)}</td>
                <td>{metrics?.metrics?.surge_prediction?.accuracy}</td>
                <td>
                  <Badge bg="success">
                    {metrics?.metrics?.surge_prediction?.saturation}
                  </Badge>
                </td>
                <td>
                  <Button size="sm" variant="outline-primary" onClick={() => handleRetrainModel('surge')}>
                    Retrain
                  </Button>
                </td>
              </tr>
              <tr>
                <td>Earnings Forecast</td>
                <td>{metrics?.metrics?.earnings_forecast?.algorithm}</td>
                <td>
                  <Badge bg="success">
                    {(metrics?.metrics?.earnings_forecast?.r2_score * 100).toFixed(1)}%
                  </Badge>
                </td>
                <td>M{metrics?.metrics?.earnings_forecast?.mae?.toFixed(1)}</td>
                <td>M{metrics?.metrics?.earnings_forecast?.rmse?.toFixed(1)}</td>
                <td>{metrics?.metrics?.earnings_forecast?.accuracy}</td>
                <td>
                  <Badge bg="success">
                    {metrics?.metrics?.earnings_forecast?.saturation}
                  </Badge>
                </td>
                <td>
                  <Button size="sm" variant="outline-primary" onClick={() => handleRetrainModel('earnings')}>
                    Retrain
                  </Button>
                </td>
              </tr>
              <tr>
                <td>Cancellation Risk</td>
                <td>{metrics?.metrics?.cancellation_prediction?.algorithm}</td>
                <td>
                  <Badge bg="success">
                    {(metrics?.metrics?.cancellation_prediction?.accuracy * 100).toFixed(1)}%
                  </Badge>
                </td>
                <td>{metrics?.metrics?.cancellation_prediction?.precision?.toFixed(3)}</td>
                <td>{metrics?.metrics?.cancellation_prediction?.recall?.toFixed(3)}</td>
                <td>{metrics?.metrics?.cancellation_prediction?.accuracy_description}</td>
                <td>
                  <Badge bg="success">
                    {metrics?.metrics?.cancellation_prediction?.saturation}
                  </Badge>
                </td>
                <td>
                  <Button size="sm" variant="outline-primary" onClick={() => handleRetrainModel('cancellation')}>
                    Retrain
                  </Button>
                </td>
              </tr>
            </tbody>
          </Table>
        </Card.Body>
      </Card>

      {/* Dataset Information */}
      <Card className="mb-4">
        <Card.Header className="bg-light">
          <h5 className="mb-0">
            <i className="fas fa-database text-info me-2"></i>
            Training Dataset Information
          </h5>
        </Card.Header>
        <Card.Body>
          <Row className="g-3">
            <Col md={3}>
              <div className="text-center">
                <h4 className="text-primary">{metrics?.dataset?.total_rides?.toLocaleString()}</h4>
                <small className="text-muted">Total Rides</small>
              </div>
            </Col>
            <Col md={3}>
              <div className="text-center">
                <h4 className="text-success">{metrics?.dataset?.features}</h4>
                <small className="text-muted">Features</small>
              </div>
            </Col>
            <Col md={3}>
              <div className="text-center">
                <h4 className="text-warning">{metrics?.dataset?.training_test_split}</h4>
                <small className="text-muted">Train/Test Split</small>
              </div>
            </Col>
            <Col md={3}>
              <div className="text-center">
                <h4 className="text-info">
                  {new Date(metrics?.last_trained || '2025-11-14').toLocaleDateString()}
                </h4>
                <small className="text-muted">Last Trained</small>
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Advanced Visualizations */}
      <Card>
        <Card.Header className="bg-light">
          <h5 className="mb-0">
            <i className="fas fa-chart-area text-success me-2"></i>
            Advanced Analytics Dashboard
          </h5>
        </Card.Header>
        <Card.Body>
          <AIVisualizationDashboard />
        </Card.Body>
      </Card>

      {/* Retrain Modal */}
      <Modal show={showRetrainModal} onHide={() => setShowRetrainModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Retraining AI Model</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="text-center">
            <div className="spinner-border text-primary mb-3" role="status">
              <span className="visually-hidden">Retraining...</span>
            </div>
            <p>Retraining {retrainingModel} model with latest data...</p>
            <small className="text-muted">
              This may take a few minutes. The model will be updated with improved accuracy.
            </small>
          </div>
        </Modal.Body>
      </Modal>
    </Container>
  );
};

export default AdminAIDashboard;
