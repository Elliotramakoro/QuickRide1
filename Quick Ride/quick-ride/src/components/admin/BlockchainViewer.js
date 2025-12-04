// src/components/admin/BlockchainViewer.js - BLOCKCHAIN RECORDS VIEWER
import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Badge, Button, Table, Alert, Modal, Form, Spinner } from 'react-bootstrap';
import { Link2, CheckCircle, XCircle, Eye, Download, Search } from 'lucide-react';
import { driverAPI } from '../../config/api';

const BlockchainViewer = () => {
  const [stats, setStats] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [selectedBlock, setSelectedBlock] = useState(null);
  const [rideVerification, setRideVerification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifyingRide, setVerifyingRide] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [rideId, setRideId] = useState('');

  useEffect(() => {
    loadBlockchainStats();
  }, []);

  const loadBlockchainStats = async () => {
    try {
      setLoading(true);

      // Note: Using driverAPI as proxy since it has the same auth headers
      // In production, you'd want a dedicated admin API
      const response = await driverAPI.get('/blockchain/stats');
      setStats(response.data);

      // Load recent blocks (last 10)
      const blockPromises = [];
      for (let i = Math.max(0, response.data.blockchain.totalBlocks - 10);
           i < response.data.blockchain.totalBlocks; i++) {
        blockPromises.push(driverAPI.get(`/blockchain/blocks/${i}`));
      }

      const blockResponses = await Promise.all(blockPromises);
      setBlocks(blockResponses.map(res => res.data.block).reverse());

    } catch (error) {
      console.error('Error loading blockchain data:', error);
    } finally {
      setLoading(false);
    }
  };

  const verifyRide = async () => {
    if (!rideId.trim()) return;

    setVerifyingRide(true);
    try {
      const response = await driverAPI.get(`/blockchain/verify-ride/${rideId}`);
      setRideVerification(response.data);
    } catch (error) {
      console.error('Error verifying ride:', error);
      setRideVerification({
        verified: false,
        error: error.response?.data?.message || 'Verification failed'
      });
    } finally {
      setVerifyingRide(false);
    }
  };

  const viewBlock = (block) => {
    setSelectedBlock(block);
    setShowBlockModal(true);
  };

  if (loading) {
    return (
      <Card className="shadow-sm">
        <Card.Body className="text-center py-5">
          <Spinner animation="border" variant="primary" role="status">
            <span className="visually-hidden">Loading blockchain data...</span>
          </Spinner>
          <p className="mt-3 text-muted">Loading blockchain records...</p>
        </Card.Body>
      </Card>
    );
  }

  return (
    <div className="blockchain-viewer">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom">
        <div className="d-flex align-items-center">
          <Link2 className="text-primary me-2" size={32} />
          <div>
            <h4 className="mb-0">Blockchain Records</h4>
            <small className="text-muted">View immutable ride and payment data</small>
          </div>
        </div>
        <Badge bg="primary">Live Network</Badge>
      </div>

      {/* Network Statistics */}
      {stats && (
        <Row className="g-3 mb-4">
          <Col md={3}>
            <Card className="text-center border-0 bg-light">
              <Card.Body>
                <h3 className="text-primary">{stats.blockchain.totalBlocks}</h3>
                <small className="text-muted">Total Blocks</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center border-0 bg-light">
              <Card.Body>
                <h3 className="text-success">{stats.blockchain.totalTransactions}</h3>
                <small className="text-muted">Transactions</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center border-0 bg-light">
              <Card.Body>
                <h3 className="text-warning">{stats.blockchain.pendingTransactions}</h3>
                <small className="text-muted">Pending TX</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center border-0 bg-light">
              <Card.Body>
                <div className="d-flex align-items-center justify-content-center">
                  {stats.blockchain.isChainValid ? (
                    <CheckCircle className="text-success me-2" size={24} />
                  ) : (
                    <XCircle className="text-danger me-2" size={24} />
                  )}
                  <div>
                    <h6 className="mb-0">
                      {stats.blockchain.isChainValid ? 'Valid' : 'Invalid'}
                    </h6>
                    <small className="text-muted">Chain Status</small>
                  </div>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      {/* Ride Verification Tool */}
      <Card className="mb-4">
        <Card.Header className="bg-light">
          <h6 className="mb-0">
            <Search className="me-2" size={16} />
            Verify Ride Data Integrity
          </h6>
        </Card.Header>
        <Card.Body>
          <Row className="g-3">
            <Col md={8}>
              <Form.Control
                type="text"
                placeholder="Enter Ride ID (e.g., RIDE-12345)"
                value={rideId}
                onChange={(e) => setRideId(e.target.value)}
              />
            </Col>
            <Col md={4}>
              <Button
                onClick={verifyRide}
                disabled={verifyingRide || !rideId.trim()}
                className="w-100"
              >
                {verifyingRide ? (
                  <>
                    <Spinner size="sm" className="me-2" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Search size={16} className="me-2" />
                    Verify Ride
                  </>
                )}
              </Button>
            </Col>
          </Row>

          {rideVerification && (
            <Alert
              variant={rideVerification.verified ? 'success' : 'danger'}
              className="mt-3"
            >
              <div className="d-flex align-items-start">
                {rideVerification.verified ? (
                  <CheckCircle className="me-2 mt-1" size={16} />
                ) : (
                  <XCircle className="me-2 mt-1" size={16} />
                )}
                <div>
                  <strong>
                    {rideVerification.verified ? '✅ Ride Verified' : '❌ Verification Failed'}
                  </strong>
                  <br />
                  {rideVerification.verified ? (
                    <small>
                      Found {rideVerification.transactions} transactions across blocks
                      {rideVerification.firstBlock} to {rideVerification.lastBlock}.
                      Data integrity confirmed!
                    </small>
                  ) : (
                    <small>
                      {rideVerification.error || rideVerification.reason}
                    </small>
                  )}
                </div>
              </div>
            </Alert>
          )}
        </Card.Body>
      </Card>

      {/* Recent Blocks */}
      <Card>
        <Card.Header className="bg-light">
          <h6 className="mb-0">Recent Blocks</h6>
        </Card.Header>
        <Card.Body>
          <div className="table-responsive">
            <Table hover>
              <thead>
                <tr>
                  <th>Block #</th>
                  <th>Timestamp</th>
                  <th>Transactions</th>
                  <th>Hash</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {blocks.map((block) => (
                  <tr key={block.index}>
                    <td>
                      <Badge bg="primary">#{block.index}</Badge>
                    </td>
                    <td>
                      {new Date(block.timestamp).toLocaleString()}
                    </td>
                    <td>
                      <Badge bg="info">
                        {block.data.transactions?.length || 0} TX
                      </Badge>
                    </td>
                    <td>
                      <code className="small">
                        {block.hash.substring(0, 16)}...
                      </code>
                    </td>
                    <td>
                      <Button
                        size="sm"
                        variant="outline-primary"
                        onClick={() => viewBlock(block)}
                      >
                        <Eye size={14} className="me-1" />
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Card.Body>
      </Card>

      {/* Block Detail Modal */}
      <Modal show={showBlockModal} onHide={() => setShowBlockModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Block #{selectedBlock?.index} Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedBlock && (
            <div>
              <Row className="g-3 mb-4">
                <Col md={6}>
                  <div className="p-3 bg-light rounded">
                    <h6>Block Information</h6>
                    <table className="table table-sm table-borderless">
                      <tbody>
                        <tr>
                          <td><strong>Index:</strong></td>
                          <td>{selectedBlock.index}</td>
                        </tr>
                        <tr>
                          <td><strong>Timestamp:</strong></td>
                          <td>{new Date(selectedBlock.timestamp).toLocaleString()}</td>
                        </tr>
                        <tr>
                          <td><strong>Nonce:</strong></td>
                          <td>{selectedBlock.nonce}</td>
                        </tr>
                        <tr>
                          <td><strong>Previous Hash:</strong></td>
                          <td>
                            <code className="small">
                              {selectedBlock.previousHash.substring(0, 20)}...
                            </code>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </Col>
                <Col md={6}>
                  <div className="p-3 bg-light rounded">
                    <h6>Hash Information</h6>
                    <p className="small mb-2">
                      <strong>Block Hash:</strong>
                    </p>
                    <code className="d-block small bg-white p-2 rounded border">
                      {selectedBlock.hash}
                    </code>
                  </div>
                </Col>
              </Row>

              <div className="mb-3">
                <h6>Transactions ({selectedBlock.data.transactions?.length || 0})</h6>
                {selectedBlock.data.transactions?.map((tx, index) => (
                  <Card key={index} className="mb-2">
                    <Card.Body className="py-2">
                      <Row className="align-items-center">
                        <Col md={3}>
                          <Badge bg={
                            tx.type === 'ride_data' ? 'primary' :
                            tx.type === 'payment' ? 'success' :
                            tx.type === 'mining_reward' ? 'warning' : 'secondary'
                          }>
                            {tx.type.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </Col>
                        <Col md={6}>
                          {tx.rideId && (
                            <small className="text-muted">Ride: {tx.rideId}</small>
                          )}
                          {tx.amount && (
                            <div className="small fw-bold">
                              Amount: ${tx.amount}
                            </div>
                          )}
                        </Col>
                        <Col md={3} className="text-end">
                          <small className="text-muted">
                            {new Date(tx.timestamp).toLocaleTimeString()}
                          </small>
                        </Col>
                      </Row>
                    </Card.Body>
                  </Card>
                )) || (
                  <p className="text-muted small">No transactions in this block</p>
                )}
              </div>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowBlockModal(false)}>
            Close
          </Button>
          <Button variant="primary" onClick={() => {
            // Download block data as JSON
            const dataStr = JSON.stringify(selectedBlock, null, 2);
            const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
            const exportFileDefaultName = `block-${selectedBlock.index}.json`;
            const linkElement = document.createElement('a');
            linkElement.setAttribute('href', dataUri);
            linkElement.setAttribute('download', exportFileDefaultName);
            linkElement.click();
          }}>
            <Download size={16} className="me-2" />
            Export Block
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default BlockchainViewer;