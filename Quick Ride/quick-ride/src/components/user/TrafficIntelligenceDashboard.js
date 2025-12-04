// src/components/user/TrafficIntelligenceDashboard.js - AI-Powered Traffic Intelligence for Riders
import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Badge, Alert, Spinner, ProgressBar, Button, Modal, Table } from 'react-bootstrap';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from 'recharts';
import { aiService } from '../../services/AIAnalyticsService';
import { TrafficCone, Clock, AlertTriangle, TrendingUp, MapPin, Car, Users, Zap } from 'lucide-react';
import './TrafficIntelligenceDashboard.css';

const TrafficIntelligenceDashboard = ({ userLocation, userPreferences }) => {
  const [trafficData, setTrafficData] = useState(null);
  const [congestionAlerts, setCongestionAlerts] = useState([]);
  const [bestTravelTimes, setBestTravelTimes] = useState([]);
  const [routeAlternatives, setRouteAlternatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [showRouteModal, setShowRouteModal] = useState(false);

  // Traffic pattern data for Lesotho
  const [trafficPatterns, setTrafficPatterns] = useState([]);

  useEffect(() => {
    if (!userLocation?.lat || !userLocation?.lng) {
      setLoading(false);
      return;
    }

    const loadTrafficIntelligence = async () => {
      try {
        setLoading(true);
        setError(null);

        // Load AI traffic insights from backend
        const trafficIntelligence = await aiService.getTrafficIntelligence(userLocation);

        if (trafficIntelligence.success) {
          setTrafficData(trafficIntelligence.trafficData);
          setCongestionAlerts(trafficIntelligence.congestionAlerts || []);
          setBestTravelTimes(trafficIntelligence.bestTravelTimes || []);
          setRouteAlternatives(trafficIntelligence.routeAlternatives || []);
          setTrafficPatterns(trafficIntelligence.trafficPattern || []);
        } else {
          throw new Error('Failed to load traffic data');
        }

      } catch (err) {
        console.error('Failed to load traffic intelligence:', err);
        setError('Unable to load traffic insights. Using basic data.');
        // Set fallback mock data
        setTrafficData(generateMockTrafficData());
        setCongestionAlerts(generateMockCongestionAlerts());
        setBestTravelTimes(generateMockBestTimes());
        setRouteAlternatives(generateMockRoutes());
        setTrafficPatterns(generateTrafficPatterns());
      } finally {
        setLoading(false);
      }
    };

    loadTrafficIntelligence();

    // Update traffic data every 5 minutes
    const interval = setInterval(() => {
      loadTrafficIntelligence();
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [userLocation, userPreferences]);

  const generateTrafficIntelligence = (surgeData, location) => {
    const currentHour = new Date().getHours();
    const currentDay = new Date().getDay();

    // Traffic data based on AI surge predictions
    const trafficData = {
      currentLevel: surgeData.multiplier > 1.5 ? 'heavy' : surgeData.multiplier > 1.2 ? 'moderate' : 'light',
      congestionIndex: Math.round((surgeData.multiplier - 1) * 100),
      averageSpeed: surgeData.multiplier > 1.5 ? 25 : surgeData.multiplier > 1.2 ? 35 : 50,
      travelTimeMultiplier: surgeData.multiplier,
      incidents: Math.floor(Math.random() * 3)
    };

    // Congestion alerts
    const congestionAlerts = [];
    if (surgeData.multiplier > 1.3) {
      congestionAlerts.push({
        type: 'high_congestion',
        severity: 'high',
        message: 'Heavy traffic detected in your area',
        affectedRoutes: ['Main Road', 'Kingsway'],
        estimatedDelay: '15-25 minutes',
        recommendation: 'Consider alternative routes or pool rides'
      });
    }

    // Peak hour alerts
    if ((currentHour >= 7 && currentHour <= 9) || (currentHour >= 17 && currentHour <= 19)) {
      congestionAlerts.push({
        type: 'peak_hour',
        severity: 'medium',
        message: 'Peak hour traffic expected',
        affectedRoutes: ['Business District', 'Shopping Areas'],
        estimatedDelay: '10-20 minutes',
        recommendation: 'Book in advance or choose off-peak times'
      });
    }

    // Best travel times
    const bestTravelTimes = [
      {
        timeSlot: '6:00 AM - 7:00 AM',
        congestion: 'Very Low',
        travelTime: '15 mins',
        recommendation: 'Excellent time to travel'
      },
      {
        timeSlot: '10:00 AM - 3:00 PM',
        congestion: 'Low',
        travelTime: '18 mins',
        recommendation: 'Good time for errands'
      },
      {
        timeSlot: '8:00 PM - 10:00 PM',
        congestion: 'Low to Moderate',
        travelTime: '20 mins',
        recommendation: 'Good for evening travel'
      }
    ];

    // Route alternatives
    const routeAlternatives = [
      {
        name: 'Main Highway',
        currentTraffic: 'Heavy',
        alternativeTime: '+15 mins',
        distance: '12.5 km',
        estimatedTime: '35 mins'
      },
      {
        name: 'Old Europa Road',
        currentTraffic: 'Light',
        alternativeTime: '+5 mins',
        distance: '14.2 km',
        estimatedTime: '25 mins'
      },
      {
        name: 'Maseru Ring Road',
        currentTraffic: 'Moderate',
        alternativeTime: '+8 mins',
        distance: '13.8 km',
        estimatedTime: '28 mins'
      }
    ];

    return {
      trafficData,
      congestionAlerts,
      bestTravelTimes,
      routeAlternatives
    };
  };

  // Mock data generators for fallback
  const generateMockTrafficData = () => ({
    currentLevel: 'moderate',
    congestionIndex: 35,
    averageSpeed: 35,
    travelTimeMultiplier: 1.4,
    incidents: 2
  });

  const generateMockCongestionAlerts = () => [
    {
      type: 'construction',
      severity: 'medium',
      message: 'Road construction on Kingsway',
      affectedRoutes: ['Kingsway'],
      estimatedDelay: '10 minutes',
      recommendation: 'Use alternative routes'
    }
  ];

  const generateMockBestTimes = () => [
    {
      timeSlot: 'Early Morning',
      congestion: 'Very Low',
      travelTime: '15 mins',
      recommendation: 'Best time to travel'
    }
  ];

  const generateMockRoutes = () => [
    {
      name: 'Express Route',
      currentTraffic: 'Light',
      alternativeTime: '+3 mins',
      distance: '12 km',
      estimatedTime: '22 mins'
    }
  ];

  const generateTrafficPatterns = () => {
    const patterns = [];
    for (let hour = 0; hour < 24; hour++) {
      let congestion = 20; // Base congestion

      // Morning peak
      if (hour >= 7 && hour <= 9) {
        congestion += 60;
      }
      // Evening peak
      else if (hour >= 17 && hour <= 19) {
        congestion += 70;
      }
      // Lunch time
      else if (hour >= 12 && hour <= 14) {
        congestion += 30;
      }
      // Night time
      else if (hour >= 22 || hour <= 5) {
        congestion += 15;
      }

      patterns.push({
        hour: `${hour}:00`,
        congestion: Math.min(congestion, 100),
        speed: Math.max(60 - (congestion * 0.4), 15),
        incidents: Math.floor(Math.random() * 3)
      });
    }
    return patterns;
  };

  const getTrafficColor = (level) => {
    switch (level) {
      case 'heavy': return 'danger';
      case 'moderate': return 'warning';
      case 'light': return 'success';
      default: return 'secondary';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return 'danger';
      case 'medium': return 'warning';
      case 'low': return 'info';
      default: return 'secondary';
    }
  };

  if (loading) {
    return (
      <Card className="shadow-sm border-0">
        <Card.Body className="text-center py-5">
          <Spinner animation="border" variant="primary" role="status">
            <span className="visually-hidden">Analyzing traffic patterns...</span>
          </Spinner>
          <p className="mt-3 text-muted">AI analyzing traffic patterns and congestion data...</p>
        </Card.Body>
      </Card>
    );
  }

  return (
    <div className="traffic-intelligence-dashboard">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom">
        <div className="d-flex align-items-center">
          <TrafficCone className="text-warning me-2 fa-2x" size={32} />
          <div>
            <h4 className="mb-0">Traffic Intelligence</h4>
            <small className="text-muted">AI-powered traffic insights for smarter travel</small>
          </div>
        </div>
        <Badge bg="warning">Real-time</Badge>
      </div>

      {error && (
        <Alert variant="light" className="small mb-3">
          <AlertTriangle className="me-1" size={16} />
          {error}
        </Alert>
      )}

      {/* Current Traffic Status */}
      <Row className="g-3 mb-4">
        <Col md={6} lg={3}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div className="w-100">
                  <h6 className="text-muted mb-2">Current Traffic</h6>
                  <h2 className="mb-2 text-primary">
                    {trafficData?.congestionIndex}%
                  </h2>
                  <Badge bg={getTrafficColor(trafficData?.currentLevel)} className="mb-2">
                    {trafficData?.currentLevel?.toUpperCase()}
                  </Badge>
                  <small className="d-block text-muted">
                    Congestion Index
                  </small>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col md={6} lg={3}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div className="w-100">
                  <h6 className="text-muted mb-2">Avg Speed</h6>
                  <h2 className="mb-2 text-success">
                    {trafficData?.averageSpeed} km/h
                  </h2>
                  <Car className="text-success mb-2" size={20} />
                  <small className="d-block text-muted">
                    Current conditions
                  </small>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col md={6} lg={3}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div className="w-100">
                  <h6 className="text-muted mb-2">Travel Time</h6>
                  <h2 className="mb-2 text-info">
                    {trafficData?.travelTimeMultiplier?.toFixed(1)}x
                  </h2>
                  <Clock className="text-info mb-2" size={20} />
                  <small className="d-block text-muted">
                    vs normal time
                  </small>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col md={6} lg={3}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div className="w-100">
                  <h6 className="text-muted mb-2">Incidents</h6>
                  <h2 className="mb-2 text-warning">
                    {trafficData?.incidents}
                  </h2>
                  <AlertTriangle className="text-warning mb-2" size={20} />
                  <small className="d-block text-muted">
                    Active incidents
                  </small>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Traffic Pattern Visualization */}
      <Row className="g-3 mb-4">
        <Col lg={8}>
          <Card className="shadow-sm border-0">
            <Card.Header className="bg-light">
              <h6 className="mb-0">
                <TrendingUp className="me-2" size={16} />
                24-Hour Traffic Pattern Analysis
              </h6>
            </Card.Header>
            <Card.Body>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={trafficPatterns}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="hour" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip
                    formatter={(value, name) => [
                      name === 'congestion' ? `${value}%` : `${value} km/h`,
                      name === 'congestion' ? 'Congestion Level' : 'Avg Speed'
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="congestion"
                    stroke="#dc3545"
                    fill="#dc3545"
                    fillOpacity={0.3}
                    name="congestion"
                  />
                  <Line
                    type="monotone"
                    dataKey="speed"
                    stroke="#28a745"
                    strokeWidth={2}
                    name="speed"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="shadow-sm border-0 h-100">
            <Card.Header className="bg-light">
              <h6 className="mb-0">Best Travel Times</h6>
            </Card.Header>
            <Card.Body>
              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {bestTravelTimes.map((time, idx) => (
                  <div key={idx} className="mb-3 p-2 border-start border-success border-3 bg-light">
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <strong className="text-success">{time.timeSlot}</strong>
                        <br />
                        <small className="text-muted">
                          {time.congestion} congestion • {time.travelTime}
                        </small>
                      </div>
                      <Badge bg="success" className="small">RECOMMENDED</Badge>
                    </div>
                    <small className="text-muted mt-1 d-block">
                      {time.recommendation}
                    </small>
                  </div>
                ))}
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Congestion Alerts */}
      {congestionAlerts.length > 0 && (
        <Card className="mb-4 border-warning">
          <Card.Header className="bg-warning bg-opacity-10">
            <h6 className="mb-0 text-warning">
              <AlertTriangle className="me-2" size={16} />
              Traffic Alerts & Recommendations
            </h6>
          </Card.Header>
          <Card.Body>
            <Row className="g-3">
              {congestionAlerts.map((alert, idx) => (
                <Col md={6} key={idx}>
                  <Alert variant={getSeverityColor(alert.severity)} className="mb-0">
                    <div className="d-flex align-items-start">
                      <AlertTriangle className="me-2 mt-1" size={16} />
                      <div className="flex-grow-1">
                        <strong>{alert.message}</strong>
                        <br />
                        <small>
                          <strong>Affected:</strong> {alert.affectedRoutes.join(', ')}
                          <br />
                          <strong>Delay:</strong> {alert.estimatedDelay}
                          <br />
                          <strong>Tip:</strong> {alert.recommendation}
                        </small>
                      </div>
                    </div>
                  </Alert>
                </Col>
              ))}
            </Row>
          </Card.Body>
        </Card>
      )}

      {/* Route Alternatives */}
      <Card className="shadow-sm border-0">
        <Card.Header className="bg-light">
          <h6 className="mb-0">
            <MapPin className="me-2" size={16} />
            Smart Route Alternatives
          </h6>
        </Card.Header>
        <Card.Body>
          <Row className="g-3">
            {routeAlternatives.map((route, idx) => (
              <Col md={4} key={idx}>
                <Card className="h-100 border-start border-primary border-3">
                  <Card.Body>
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <h6 className="mb-0">{route.name}</h6>
                      <Badge bg={getTrafficColor(route.currentTraffic.toLowerCase())}>
                        {route.currentTraffic}
                      </Badge>
                    </div>
                    <div className="text-muted small mb-2">
                      <div>Distance: {route.distance}</div>
                      <div>Est. Time: {route.estimatedTime}</div>
                      <div className="text-info">vs direct: {route.alternativeTime}</div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline-primary"
                      className="w-100"
                      onClick={() => {
                        setSelectedRoute(route);
                        setShowRouteModal(true);
                      }}
                    >
                      View Route
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        </Card.Body>
      </Card>

      {/* Route Detail Modal */}
      <Modal show={showRouteModal} onHide={() => setShowRouteModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Route Details: {selectedRoute?.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedRoute && (
            <div>
              <Row className="g-3">
                <Col md={6}>
                  <Card className="border-0 bg-light">
                    <Card.Body>
                      <h6>Route Information</h6>
                      <Table size="sm" borderless>
                        <tbody>
                          <tr>
                            <td><strong>Distance:</strong></td>
                            <td>{selectedRoute.distance}</td>
                          </tr>
                          <tr>
                            <td><strong>Est. Time:</strong></td>
                            <td>{selectedRoute.estimatedTime}</td>
                          </tr>
                          <tr>
                            <td><strong>Traffic:</strong></td>
                            <td>
                              <Badge bg={getTrafficColor(selectedRoute.currentTraffic.toLowerCase())}>
                                {selectedRoute.currentTraffic}
                              </Badge>
                            </td>
                          </tr>
                          <tr>
                            <td><strong>vs Direct:</strong></td>
                            <td className="text-info">{selectedRoute.alternativeTime}</td>
                          </tr>
                        </tbody>
                      </Table>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={6}>
                  <Card className="border-0 bg-light">
                    <Card.Body>
                      <h6>Traffic Conditions</h6>
                      <div className="mb-3">
                        <small className="text-muted">Current congestion level</small>
                        <ProgressBar
                          now={selectedRoute.currentTraffic === 'Light' ? 25 :
                               selectedRoute.currentTraffic === 'Moderate' ? 50 : 75}
                          variant={getTrafficColor(selectedRoute.currentTraffic.toLowerCase())}
                          className="mt-2"
                        />
                      </div>
                      <p className="small text-muted mb-0">
                        This route provides a {selectedRoute.alternativeTime.replace('+', '')} time savings
                        compared to the main highway during peak hours.
                      </p>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowRouteModal(false)}>
            Close
          </Button>
          <Button variant="primary">
            Book This Route
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default TrafficIntelligenceDashboard;
