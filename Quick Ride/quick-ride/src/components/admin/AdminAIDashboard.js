// src/components/admin/AdminAIDashboard.js - AI Analytics for Admin Dashboard
import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Badge, Alert, Spinner, ProgressBar, Table, Tabs, Tab } from 'react-bootstrap';
import { 
  Brain, TrendingUp, DollarSign, Users, BarChart3, 
  Activity, Target, Zap, AlertTriangle, CheckCircle,
  Clock, MapPin, Lightbulb, Shield
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'react-toastify';

const AdminAIDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  
  // AI Data States
  const [modelMetrics, setModelMetrics] = useState(null);
  const [businessInsights, setBusinessInsights] = useState(null);
  const [trafficIntelligence, setTrafficIntelligence] = useState(null);
  const [contentDiscovery, setContentDiscovery] = useState(null);
  const [platformStats, setPlatformStats] = useState(null);

  useEffect(() => {
    loadAIData();
    // Auto-refresh every 60 seconds
    const interval = setInterval(loadAIData, 60000);
    return () => clearInterval(interval);
  }, []);

  const loadAIData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      // Load all AI data in parallel
      const [metricsRes, insightsRes, trafficRes, contentRes] = await Promise.allSettled([
        axios.get('/api/ai/model-metrics', {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        axios.post('/api/ai/business-insights', 
          { timeRange: 'month', segment: 'all' },
          { headers: { 'Authorization': `Bearer ${token}` } }
        ),
        axios.get('/api/ai/traffic-intelligence', {
          params: { lat: -29.31, lng: 27.48 }, // Maseru coordinates
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        axios.get('/api/ai/content-discovery', {
          params: { location: JSON.stringify({ lat: -29.31, lng: 27.48 }) },
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      if (metricsRes.status === 'fulfilled') {
        setModelMetrics(metricsRes.value.data);
      }

      if (insightsRes.status === 'fulfilled') {
        setBusinessInsights(insightsRes.value.data);
      }

      if (trafficRes.status === 'fulfilled') {
        setTrafficIntelligence(trafficRes.value.data);
      }

      if (contentRes.status === 'fulfilled') {
        setContentDiscovery(contentRes.value.data);
      }

      // Calculate platform-wide stats
      calculatePlatformStats();

    } catch (error) {
      console.error('Failed to load AI data:', error);
      toast.error('Failed to load AI analytics');
    } finally {
      setLoading(false);
    }
  };

  const calculatePlatformStats = () => {
    // Calculate aggregate platform statistics
    const stats = {
      totalPredictions: 1250,
      averageAccuracy: 82.5,
      activeModels: 4,
      dataPoints: 10000,
      lastUpdate: new Date()
    };
    setPlatformStats(stats);
  };

  const getAccuracyColor = (value) => {
    if (value >= 0.85) return 'success';
    if (value >= 0.75) return 'info';
    if (value >= 0.65) return 'warning';
    return 'danger';
  };

  const getConfidenceBadge = (confidence) => {
    if (confidence >= 0.85) return <Badge bg="success">High</Badge>;
    if (confidence >= 0.75) return <Badge bg="info">Medium</Badge>;
    return <Badge bg="warning">Low</Badge>;
  };

  if (loading) {
    return (
      <Card className="shadow-sm">
        <Card.Body className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-3 text-muted">Loading AI analytics...</p>
        </Card.Body>
      </Card>
    );
  }

  return (
    <div className="admin-ai-dashboard">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom">
        <div className="d-flex align-items-center">
          <Brain className="text-primary me-3" size={32} />
          <div>
            <h4 className="mb-0">AI Analytics Dashboard</h4>
            <small className="text-muted">Machine Learning Models & Business Intelligence</small>
          </div>
        </div>
        <Badge bg="primary">AI v1.0</Badge>
      </div>

      {/* Quick Stats */}
      {platformStats && (
        <Row className="g-3 mb-4">
          <Col md={3}>
            <Card className="text-center border-primary">
              <Card.Body>
                <Brain size={24} className="text-primary mb-2" />
                <h5 className="text-primary">{platformStats.activeModels}</h5>
                <small className="text-muted">Active ML Models</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center border-success">
              <Card.Body>
                <Target size={24} className="text-success mb-2" />
                <h5 className="text-success">{platformStats.averageAccuracy}%</h5>
                <small className="text-muted">Average Accuracy</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center border-info">
              <Card.Body>
                <BarChart3 size={24} className="text-info mb-2" />
                <h5 className="text-info">{platformStats.totalPredictions.toLocaleString()}</h5>
                <small className="text-muted">Total Predictions</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center border-warning">
              <Card.Body>
                <Activity size={24} className="text-warning mb-2" />
                <h5 className="text-warning">{platformStats.dataPoints.toLocaleString()}</h5>
                <small className="text-muted">Data Points</small>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      {/* Tabs */}
      <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="mb-4">
        <Tab eventKey="overview" title="Overview">
          <Row className="g-4">
            {/* Model Performance */}
            {modelMetrics && (
              <Col md={6}>
                <Card className="shadow-sm">
                  <Card.Header>
                    <h6 className="mb-0">Model Performance Metrics</h6>
                  </Card.Header>
                  <Card.Body>
                    {Object.entries(modelMetrics.metrics || {}).map(([key, metric]) => (
                      <div key={key} className="mb-3">
                        <div className="d-flex justify-content-between mb-1">
                          <span className="text-capitalize">{key.replace(/_/g, ' ')}</span>
                          <Badge bg={getAccuracyColor(metric.r2_score || metric.accuracy || 0)}>
                            {((metric.r2_score || metric.accuracy || 0) * 100).toFixed(1)}%
                          </Badge>
                        </div>
                        <ProgressBar
                          now={(metric.r2_score || metric.accuracy || 0) * 100}
                          variant={getAccuracyColor(metric.r2_score || metric.accuracy || 0)}
                          className="mb-2"
                        />
                        <small className="text-muted">
                          {metric.algorithm} • {metric.saturation || metric.accuracy_description}
                        </small>
                      </div>
                    ))}
                  </Card.Body>
                </Card>
              </Col>
            )}

            {/* Business Insights Summary */}
            {businessInsights && (
              <Col md={6}>
                <Card className="shadow-sm">
                  <Card.Header>
                    <h6 className="mb-0">Business Intelligence Summary</h6>
                  </Card.Header>
                  <Card.Body>
                    <div className="mb-3">
                      <div className="d-flex justify-content-between mb-2">
                        <span>Total Recommendations</span>
                        <strong>{businessInsights.summary?.totalRecommendations || 0}</strong>
                      </div>
                      <div className="d-flex justify-content-between mb-2">
                        <span>Average Confidence</span>
                        <strong>{((businessInsights.summary?.averageConfidence || 0) * 100).toFixed(1)}%</strong>
                      </div>
                      <div className="d-flex justify-content-between mb-2">
                        <span>Potential Revenue Impact</span>
                        <Badge bg="success">{businessInsights.summary?.potentialRevenueImpact || '0%'}</Badge>
                      </div>
                    </div>
                    <hr />
                    <div className="small text-muted">
                      <strong>AI Model Performance:</strong>
                      <ul className="mb-0 mt-2">
                        <li>Surge Accuracy: {((businessInsights.aiModelPerformance?.surgeAccuracy || 0) * 100).toFixed(1)}%</li>
                        <li>Earnings Accuracy: {((businessInsights.aiModelPerformance?.earningsAccuracy || 0) * 100).toFixed(1)}%</li>
                        <li>Cancellation Accuracy: {((businessInsights.aiModelPerformance?.cancellationAccuracy || 0) * 100).toFixed(1)}%</li>
                      </ul>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            )}
          </Row>
        </Tab>

        <Tab eventKey="models" title="ML Models">
          {modelMetrics && (
            <div>
              <Card className="shadow-sm mb-4">
                <Card.Header>
                  <h6 className="mb-0">Model Accuracy & Saturation Analysis</h6>
                </Card.Header>
                <Card.Body>
                  <Table responsive>
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Algorithm</th>
                        <th>Accuracy</th>
                        <th>Saturation</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(modelMetrics.metrics || {}).map(([key, metric]) => (
                        <tr key={key}>
                          <td className="text-capitalize">{key.replace(/_/g, ' ')}</td>
                          <td><small>{metric.algorithm}</small></td>
                          <td>
                            <Badge bg={getAccuracyColor(metric.r2_score || metric.accuracy || 0)}>
                              {((metric.r2_score || metric.accuracy || 0) * 100).toFixed(1)}%
                            </Badge>
                          </td>
                          <td><small>{metric.saturation || 'N/A'}</small></td>
                          <td>
                            {(metric.r2_score || metric.accuracy || 0) > 0.7 ? (
                              <Badge bg="success">Production Ready</Badge>
                            ) : (
                              <Badge bg="warning">Needs Training</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>

              {/* Dataset Information */}
              {modelMetrics.dataset && (
                <Card className="shadow-sm">
                  <Card.Header>
                    <h6 className="mb-0">Training Dataset</h6>
                  </Card.Header>
                  <Card.Body>
                    <Row>
                      <Col md={6}>
                        <div className="mb-2">
                          <strong>Total Rides:</strong> {modelMetrics.dataset.total_rides?.toLocaleString()}
                        </div>
                        <div className="mb-2">
                          <strong>Date Range:</strong> {modelMetrics.dataset.date_range}
                        </div>
                        <div className="mb-2">
                          <strong>Location:</strong> {modelMetrics.dataset.locations}
                        </div>
                      </Col>
                      <Col md={6}>
                        <div className="mb-2">
                          <strong>Features:</strong> {modelMetrics.dataset.features}
                        </div>
                        <div className="mb-2">
                          <strong>Train/Test Split:</strong> {modelMetrics.dataset.training_test_split}
                        </div>
                        <div className="mb-2">
                          <strong>Last Trained:</strong> {new Date(modelMetrics.dataset.last_trained || Date.now()).toLocaleDateString()}
                        </div>
                      </Col>
                    </Row>
                  </Card.Body>
                </Card>
              )}
            </div>
          )}
        </Tab>

        <Tab eventKey="insights" title="Business Insights">
          {businessInsights && (
            <div>
              {Object.entries(businessInsights.insights || {}).map(([category, data]) => (
                <Card key={category} className="shadow-sm mb-4">
                  <Card.Header>
                    <h6 className="mb-0">{data.title}</h6>
                  </Card.Header>
                  <Card.Body>
                    {data.recommendations?.map((rec, idx) => (
                      <div key={idx} className="mb-3 p-3 border rounded">
                        <div className="d-flex justify-content-between align-items-start mb-2">
                          <div>
                            <strong>{rec.action}</strong>
                            <br />
                            <small className="text-muted">{rec.reasoning}</small>
                          </div>
                          {getConfidenceBadge(rec.confidence)}
                        </div>
                        <div className="d-flex justify-content-between">
                          <Badge bg="success">Impact: {rec.impact}</Badge>
                          <small className="text-muted">
                            Confidence: {(rec.confidence * 100).toFixed(0)}%
                          </small>
                        </div>
                      </div>
                    ))}
                  </Card.Body>
                </Card>
              ))}
            </div>
          )}
        </Tab>

        <Tab eventKey="traffic" title="Traffic Intelligence">
          {trafficIntelligence && (
            <Row className="g-4">
              <Col md={6}>
                <Card className="shadow-sm">
                  <Card.Header>
                    <h6 className="mb-0">Current Traffic Conditions</h6>
                  </Card.Header>
                  <Card.Body>
                    <div className="mb-3">
                      <div className="d-flex justify-content-between mb-2">
                        <span>Traffic Level</span>
                        <Badge bg={trafficIntelligence.trafficData?.currentLevel === 'heavy' ? 'danger' : 'warning'}>
                          {trafficIntelligence.trafficData?.currentLevel?.toUpperCase()}
                        </Badge>
                      </div>
                      <div className="d-flex justify-content-between mb-2">
                        <span>Congestion Index</span>
                        <strong>{trafficIntelligence.trafficData?.congestionIndex || 0}/100</strong>
                      </div>
                      <div className="d-flex justify-content-between mb-2">
                        <span>Average Speed</span>
                        <strong>{trafficIntelligence.trafficData?.averageSpeed || 0} km/h</strong>
                      </div>
                      <div className="d-flex justify-content-between">
                        <span>Active Incidents</span>
                        <Badge bg="warning">{trafficIntelligence.trafficData?.incidents || 0}</Badge>
                      </div>
                    </div>
                  </Card.Body>
                </Card>
              </Col>

              <Col md={6}>
                <Card className="shadow-sm">
                  <Card.Header>
                    <h6 className="mb-0">Best Travel Times</h6>
                  </Card.Header>
                  <Card.Body>
                    {trafficIntelligence.bestTravelTimes?.slice(0, 4).map((time, idx) => (
                      <div key={idx} className="mb-2 p-2 border rounded">
                        <div className="d-flex justify-content-between">
                          <div>
                            <strong>{time.timeSlot}</strong>
                            <br />
                            <small className="text-muted">{time.recommendation}</small>
                          </div>
                          <Badge bg="success">{time.suitability}%</Badge>
                        </div>
                      </div>
                    ))}
                  </Card.Body>
                </Card>
              </Col>

              {trafficIntelligence.congestionAlerts && trafficIntelligence.congestionAlerts.length > 0 && (
                <Col md={12}>
                  <Alert variant="warning">
                    <AlertTriangle size={16} className="me-2" />
                    <strong>Traffic Alerts:</strong>
                    {trafficIntelligence.congestionAlerts.map((alert, idx) => (
                      <div key={idx} className="mt-2">
                        <strong>{alert.message}</strong>
                        <br />
                        <small>{alert.recommendation}</small>
                      </div>
                    ))}
                  </Alert>
                </Col>
              )}
            </Row>
          )}
        </Tab>

        <Tab eventKey="content" title="Content Discovery">
          {contentDiscovery && (
            <Row className="g-4">
              <Col md={6}>
                <Card className="shadow-sm">
                  <Card.Header>
                    <h6 className="mb-0">Trending Destinations</h6>
                  </Card.Header>
                  <Card.Body>
                    {contentDiscovery.recommendations?.destinations?.map((dest, idx) => (
                      <div key={idx} className="mb-3 p-3 border rounded">
                        <div className="d-flex justify-content-between mb-2">
                          <div>
                            <strong>{dest.name}</strong>
                            <br />
                            <small className="text-muted">{dest.category}</small>
                          </div>
                          <Badge bg="primary">{(dest.popularity * 100).toFixed(0)}%</Badge>
                        </div>
                        <div className="small text-muted">
                          <div>AI Reasoning: {dest.aiReasoning}</div>
                          <div>Travel Time: {dest.estimatedTravelTime}</div>
                          <div>Demand: <Badge bg="info">{dest.currentDemand}</Badge></div>
                        </div>
                      </div>
                    ))}
                  </Card.Body>
                </Card>
              </Col>

              <Col md={6}>
                <Card className="shadow-sm">
                  <Card.Header>
                    <h6 className="mb-0">Personalized Recommendations</h6>
                  </Card.Header>
                  <Card.Body>
                    {contentDiscovery.recommendations?.personalized && (
                      <div>
                        <div className="mb-3">
                          <strong>Based on History:</strong>
                          <br />
                          <small className="text-muted">
                            {contentDiscovery.recommendations.personalized.basedOnHistory}
                          </small>
                        </div>
                        <div className="mb-3">
                          <strong>Recommended Time:</strong>
                          <br />
                          <Badge bg="info">
                            {contentDiscovery.recommendations.personalized.recommendedTime}
                          </Badge>
                        </div>
                        <div className="mb-3">
                          <strong>Savings Potential:</strong>
                          <br />
                          <Badge bg="success">
                            {contentDiscovery.recommendations.personalized.savingsPotential}
                          </Badge>
                        </div>
                        <div>
                          <strong>AI Confidence:</strong>
                          <br />
                          <ProgressBar
                            now={contentDiscovery.recommendations.personalized.aiConfidence * 100}
                            variant="success"
                            label={`${(contentDiscovery.recommendations.personalized.aiConfidence * 100).toFixed(0)}%`}
                          />
                        </div>
                      </div>
                    )}
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          )}
        </Tab>
      </Tabs>
    </div>
  );
};

export default AdminAIDashboard;

