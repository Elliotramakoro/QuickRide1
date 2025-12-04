// src/components/driver/AIAnalytics.js - ENHANCED WITH ML DASHBOARDS
import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Badge, Alert, Spinner, ProgressBar, Table } from 'react-bootstrap';
import { aiService } from '../../services/AIAnalyticsService';
import './AIAnalytics.css';

const AIAnalytics = ({ driverLocation, stats }) => {
  const [surge, setSurge] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [bestTime, setBestTime] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('insights');

  useEffect(() => {
    if (!driverLocation?.lat || !driverLocation?.lng) {
      setLoading(false);
      return;
    }

    const loadAnalytics = async () => {
      try {
        setLoading(true);
        setError(null);

        const [surgeData, forecastData, bestTimeData, perfData, metricsData] = await Promise.all([
          aiService.getSurgePrediction(driverLocation),
          aiService.getEarningsForecast(4, driverLocation),
          aiService.getBestTimeToDrive(),
          aiService.getDriverPerformance(),
          aiService.getModelMetrics()
        ]);

        setSurge(surgeData);
        setForecast(forecastData);
        setBestTime(bestTimeData);
        setPerformance(perfData);
        setMetrics(metricsData);
      } catch (err) {
        console.error('Failed to load AI analytics:', err);
        setError('Unable to load AI insights. Using mock data.');
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, [driverLocation]);

  if (loading) {
    return (
      <Card className="shadow-sm border-0">
        <Card.Body className="text-center py-5">
          <Spinner animation="border" variant="primary" role="status">
            <span className="visually-hidden">Loading AI insights...</span>
          </Spinner>
          <p className="mt-3 text-muted">Analyzing ride patterns with ML models...</p>
        </Card.Body>
      </Card>
    );
  }

  const getSurgeColor = (multiplier) => {
    if (multiplier > 1.5) return 'danger';
    if (multiplier > 1.2) return 'warning';
    return 'success';
  };

  const getPerformanceTier = (score) => {
    if (score >= 80) return { tier: 'Premium', color: 'success' };
    if (score >= 60) return { tier: 'Standard', color: 'info' };
    return { tier: 'Basic', color: 'secondary' };
  };

  const getAccuracyColor = (accuracy) => {
    const acc = parseFloat(accuracy);
    if (acc >= 0.85) return 'success';
    if (acc >= 0.75) return 'info';
    return 'warning';
  };

  return (
    <div className="ai-analytics">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom">
        <div className="d-flex align-items-center">
          <i className="fas fa-brain text-info me-2 fa-2x"></i>
          <div>
            <h4 className="mb-0">AI-Powered Driver Insights</h4>
            <small className="text-muted">Machine Learning Analytics & Predictions</small>
          </div>
        </div>
        <Badge bg="info">ML v1.0</Badge>
      </div>

      {error && (
        <Alert variant="light" className="small mb-3">
          <i className="fas fa-info-circle me-1"></i>
          {error}
        </Alert>
      )}

      {/* Tab Navigation */}
      <div className="nav nav-tabs mb-4" role="tablist">
        <button
          className={`nav-link ${activeTab === 'insights' ? 'active' : ''}`}
          onClick={() => setActiveTab('insights')}
        >
          <i className="fas fa-chart-line me-2"></i>Real-Time Insights
        </button>
        <button
          className={`nav-link ${activeTab === 'metrics' ? 'active' : ''}`}
          onClick={() => setActiveTab('metrics')}
        >
          <i className="fas fa-tachometer-alt me-2"></i>Model Metrics
        </button>
      </div>

      {/* ===== INSIGHTS TAB ===== */}
      {activeTab === 'insights' && (
        <>
          {/* Row 1: Key Metrics */}
          <Row className="g-3 mb-4">
            {/* Current Surge */}
            <Col md={6} lg={4}>
              <Card className="h-100 shadow-sm border-0">
                <Card.Body>
                  <div className="d-flex justify-content-between align-items-start">
                    <div className="w-100">
                      <h6 className="text-muted mb-2">Current Surge Multiplier</h6>
                      <h2 className="mb-2 text-primary">
                        {surge?.multiplier ? `${surge.multiplier.toFixed(1)}x` : '1.0x'}
                      </h2>
                      <small className="d-block text-muted mb-2">{surge?.reason}</small>
                      <Badge bg={getSurgeColor(surge?.multiplier || 1)}>
                        {surge?.multiplier > 1.3 ? '🔴 HIGH DEMAND' : surge?.multiplier > 1.0 ? '🟡 MODERATE' : '🟢 NORMAL'}
                      </Badge>
                    </div>
                  </div>
                </Card.Body>
              </Card>
            </Col>

            {/* Performance Score */}
            {performance && (
              <Col md={6} lg={4}>
                <Card className="h-100 shadow-sm border-0">
                  <Card.Body>
                    <h6 className="text-muted mb-2">Your Performance Score</h6>
                    <h2 className="mb-2 text-primary">{performance.performanceScore}%</h2>
                    <Badge bg={getPerformanceTier(performance.performanceScore).color} className="mb-2">
                      {getPerformanceTier(performance.performanceScore).tier} Tier
                    </Badge>
                    <ProgressBar
                      now={performance.performanceScore}
                      variant={getPerformanceTier(performance.performanceScore).color}
                      style={{ height: '8px' }}
                    />
                    <small className="d-block text-muted mt-2">
                      Rating: {performance.stats?.userRating?.toFixed(1) || 'N/A'} ⭐
                    </small>
                  </Card.Body>
                </Card>
              </Col>
            )}

            {/* 4-Hour Earnings Forecast */}
            {forecast && (
              <Col md={12} lg={4}>
                <Card className="h-100 shadow-sm border-0">
                  <Card.Body>
                    <h6 className="text-muted mb-2">4-Hour Earnings Forecast</h6>
                    <h2 className="mb-1 text-success">M{forecast.forecast?.totalEstimatedEarnings || 0}</h2>
                    <small className="text-muted d-block mb-2">
                      ~{forecast.forecast?.estimatedRides || 0} rides at M{forecast.forecast?.averagePerHour || 0}/hr
                    </small>
                    <div className="text-small">
                      <Badge bg="light" text="dark">
                        {forecast.forecast?.confidenceLevel} Confidence
                      </Badge>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            )}
          </Row>

          {/* Row 2: Best Times & Recommendations */}
          <Row className="g-3 mb-4">
            {/* Best Time to Drive */}
            {bestTime && (
              <Col md={6} lg={6}>
                <Card className="h-100 shadow-sm border-0">
                  <Card.Body>
                    <h6 className="text-muted mb-2">Best Time to Drive</h6>
                    <h3 className="mb-3 text-success">{bestTime.analysis?.bestDay}</h3>
                    <div>
                      <p className="text-muted small mb-2"><strong>Peak Hours:</strong></p>
                      <div className="mb-3">
                        {(bestTime.analysis?.peakHours || []).map((hour, idx) => (
                          <Badge key={idx} bg="warning" text="dark" className="me-1 mb-1">
                            {hour}
                          </Badge>
                        ))}
                      </div>
                      <div className="text-small">
                        <p className="mb-1">📈 Peak Earnings: <strong>M{bestTime.analysis?.averagePeakEarnings}</strong></p>
                        <p className="mb-0">📊 Off-Peak: <strong>M{bestTime.analysis?.offPeakEarnings}</strong></p>
                      </div>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            )}

            {/* Hourly Breakdown */}
            {forecast?.forecast?.hourlyBreakdown && (
              <Col md={6} lg={6}>
                <Card className="h-100 shadow-sm border-0">
                  <Card.Body>
                    <h6 className="text-muted mb-3">Next 4 Hours Breakdown</h6>
                    <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                      <Table size="sm" borderless>
                        <thead>
                          <tr>
                            <th>Hour</th>
                            <th className="text-end">Earnings</th>
                          </tr>
                        </thead>
                        <tbody>
                          {forecast.forecast.hourlyBreakdown.map((hour, idx) => (
                            <tr key={idx}>
                              <td>
                                <Badge bg="light" text="dark">
                                  {hour.hour}:00
                                </Badge>
                              </td>
                              <td className="text-end">
                                <span className="text-success fw-bold">
                                  M{hour.estimatedEarnings}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            )}
          </Row>

          {/* Pro Recommendations */}
          <Alert variant="light" className="border-start border-info border-4">
            <div className="d-flex align-items-start">
              <i className="fas fa-lightbulb text-warning me-2 mt-1"></i>
              <div>
                <strong>🚀 AI Recommendation:</strong>
                <p className="mb-0 mt-1">
                  {bestTime?.analysis?.recommendation || 'Drive during peak hours for maximum earnings potential.'}
                </p>
              </div>
            </div>
          </Alert>
        </>
      )}

      {/* ===== MODEL METRICS TAB ===== */}
      {activeTab === 'metrics' && metrics && (
        <>
          <h5 className="mb-4">📊 AI Model Performance & Accuracy</h5>

          {/* Surge Prediction Model */}
          <Row className="g-3 mb-4">
            <Col lg={6}>
              <Card className="h-100 shadow-sm border-0">
                <Card.Header className="bg-light">
                  <h6 className="mb-0">🔮 Surge Prediction Model</h6>
                </Card.Header>
                <Card.Body>
                  <Table size="sm" borderless>
                    <tbody>
                      <tr>
                        <td><strong>Algorithm</strong></td>
                        <td>{metrics.metrics?.surge_prediction?.algorithm}</td>
                      </tr>
                      <tr>
                        <td><strong>R² Score</strong></td>
                        <td>
                          <Badge bg={getAccuracyColor(metrics.metrics?.surge_prediction?.r2_score)}>
                            {(metrics.metrics?.surge_prediction?.r2_score * 100).toFixed(1)}%
                          </Badge>
                        </td>
                      </tr>
                      <tr>
                        <td><strong>Mean Absolute Error</strong></td>
                        <td>{metrics.metrics?.surge_prediction?.mae?.toFixed(3)}</td>
                      </tr>
                      <tr>
                        <td><strong>RMSE</strong></td>
                        <td>{metrics.metrics?.surge_prediction?.rmse?.toFixed(3)}</td>
                      </tr>
                      <tr>
                        <td><strong>Accuracy</strong></td>
                        <td>{metrics.metrics?.surge_prediction?.accuracy}</td>
                      </tr>
                      <tr>
                        <td><strong>Saturation</strong></td>
                        <td>
                          <Badge bg="success">
                            {metrics.metrics?.surge_prediction?.saturation}
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>

            {/* Earnings Forecast Model */}
            <Col lg={6}>
              <Card className="h-100 shadow-sm border-0">
                <Card.Header className="bg-light">
                  <h6 className="mb-0">💰 Earnings Forecast Model</h6>
                </Card.Header>
                <Card.Body>
                  <Table size="sm" borderless>
                    <tbody>
                      <tr>
                        <td><strong>Algorithm</strong></td>
                        <td>{metrics.metrics?.earnings_forecast?.algorithm}</td>
                      </tr>
                      <tr>
                        <td><strong>R² Score</strong></td>
                        <td>
                          <Badge bg={getAccuracyColor(metrics.metrics?.earnings_forecast?.r2_score)}>
                            {(metrics.metrics?.earnings_forecast?.r2_score * 100).toFixed(1)}%
                          </Badge>
                        </td>
                      </tr>
                      <tr>
                        <td><strong>Mean Absolute Error</strong></td>
                        <td>M{metrics.metrics?.earnings_forecast?.mae?.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td><strong>RMSE</strong></td>
                        <td>M{metrics.metrics?.earnings_forecast?.rmse?.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td><strong>Variance Explained</strong></td>
                        <td>{metrics.metrics?.earnings_forecast?.accuracy}</td>
                      </tr>
                      <tr>
                        <td><strong>Saturation</strong></td>
                        <td>
                          <Badge bg="success">
                            {metrics.metrics?.earnings_forecast?.saturation}
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Cancellation & Best Times Models */}
          <Row className="g-3">
            <Col lg={6}>
              <Card className="h-100 shadow-sm border-0">
                <Card.Header className="bg-light">
                  <h6 className="mb-0">🚨 Cancellation Prediction Model</h6>
                </Card.Header>
                <Card.Body>
                  <Table size="sm" borderless>
                    <tbody>
                      <tr>
                        <td><strong>Algorithm</strong></td>
                        <td>{metrics.metrics?.cancellation_prediction?.algorithm}</td>
                      </tr>
                      <tr>
                        <td><strong>Accuracy</strong></td>
                        <td>
                          <Badge bg={getAccuracyColor(metrics.metrics?.cancellation_prediction?.accuracy)}>
                            {(metrics.metrics?.cancellation_prediction?.accuracy * 100).toFixed(1)}%
                          </Badge>
                        </td>
                      </tr>
                      <tr>
                        <td><strong>Precision</strong></td>
                        <td>{(metrics.metrics?.cancellation_prediction?.precision * 100).toFixed(1)}%</td>
                      </tr>
                      <tr>
                        <td><strong>Recall</strong></td>
                        <td>{(metrics.metrics?.cancellation_prediction?.recall * 100).toFixed(1)}%</td>
                      </tr>
                      <tr>
                        <td><strong>F1 Score</strong></td>
                        <td>{(metrics.metrics?.cancellation_prediction?.f1_score * 100).toFixed(1)}%</td>
                      </tr>
                      <tr>
                        <td><strong>Saturation</strong></td>
                        <td>
                          <Badge bg="success">
                            {metrics.metrics?.cancellation_prediction?.saturation}
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>

            <Col lg={6}>
              <Card className="h-100 shadow-sm border-0">
                <Card.Header className="bg-light">
                  <h6 className="mb-0">⏰ Best Times Analysis</h6>
                </Card.Header>
                <Card.Body>
                  <Table size="sm" borderless>
                    <tbody>
                      <tr>
                        <td><strong>Methodology</strong></td>
                        <td>{metrics.metrics?.best_times_analysis?.methodology}</td>
                      </tr>
                      <tr>
                        <td><strong>Peak Hours</strong></td>
                        <td>{metrics.metrics?.best_times_analysis?.peak_hours_identified?.join(', ')}</td>
                      </tr>
                      <tr>
                        <td><strong>Best Days</strong></td>
                        <td>{metrics.metrics?.best_times_analysis?.best_days?.join(', ')}</td>
                      </tr>
                      <tr>
                        <td><strong>Avg Completion Rate</strong></td>
                        <td>
                          <Badge bg="success">
                            {(metrics.metrics?.best_times_analysis?.completion_rate_average * 100).toFixed(1)}%
                          </Badge>
                        </td>
                      </tr>
                      <tr>
                        <td colSpan="2" className="pt-2">
                          <strong>Dataset:</strong> {metrics.dataset?.total_rides} rides | {metrics.dataset?.date_range}
                        </td>
                      </tr>
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Metric Definitions */}
          <Alert variant="info" className="mt-4">
            <h6 className="mb-2">📖 Understanding the Metrics</h6>
            <small>
              <p className="mb-1"><strong>R² Score:</strong> How well the model explains the data (0-1, higher is better)</p>
              <p className="mb-1"><strong>MAE/RMSE:</strong> Average prediction error (lower is better)</p>
              <p className="mb-1"><strong>Precision/Recall:</strong> How accurate and complete predictions are</p>
              <p className="mb-0"><strong>Saturation:</strong> Whether the model has learned patterns optimally</p>
            </small>
          </Alert>
        </>
      )}
    </div>
  );
};

export default AIAnalytics;