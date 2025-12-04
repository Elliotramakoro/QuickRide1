// src/components/shared/Chatbot.js - AI-Powered Chatbot for Quick Ride
import React, { useState, useEffect, useRef } from 'react';
import { Card, Button, Form, Spinner, Badge, Modal } from 'react-bootstrap';
import { MessageCircle, Send, ThumbsUp, ThumbsDown, X, Bot, User as UserIcon, HelpCircle } from 'lucide-react';
import { aiService } from '../../services/AIAnalyticsService';
import './Chatbot.css';

const Chatbot = ({ user, userType = 'rider' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [topics, setTopics] = useState([]);
  const [showFeedback, setShowFeedback] = useState(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (isOpen && topics.length === 0) {
      loadTopics();
      addWelcomeMessage();
    }
  }, [isOpen]);

  const loadTopics = async () => {
    try {
      const response = await aiService.getChatTopics();
      if (response.success) {
        setTopics(response.topics);
      }
    } catch (error) {
      console.error('Failed to load topics:', error);
    }
  };

  const addWelcomeMessage = () => {
    const welcomeMessage = {
      id: Date.now(),
      type: 'bot',
      content: `Hello! I'm your AI assistant for Quick Ride. I can help you with questions about rides, payments, safety, traffic conditions, and app features. What can I help you with today?`,
      timestamp: new Date(),
      suggestions: userType === 'rider'
        ? ['How do I book a ride?', 'When is the best time to travel?', 'How does payment work?']
        : ['How do I go online?', 'How much can I earn?', 'What are the requirements?']
    };
    setMessages([welcomeMessage]);
  };

  // Local knowledge base for basic responses when API is unavailable
  const localKnowledgeBase = {
    ride: {
      booking: "To book a ride, open the app, set your pickup location, enter destination, and confirm your ride. You can choose between Economy, Premium, or Pool options.",
      pricing: "Our pricing is dynamic and based on distance, time, demand, and traffic conditions. You can see the fare estimate before booking.",
      tracking: "Track your ride in real-time through the app. You'll see the driver's location and ETA.",
      payment: "We accept wallet payments, M-Pesa, and cash. Wallet payments are processed instantly."
    },
    traffic: {
      best_time: "The best times to travel in Lesotho are early morning (5:00-7:00 AM) and late evening (8:00-10:00 PM) when traffic is lightest. Avoid rush hours (7:00-9:00 AM and 5:00-7:00 PM).",
      congestion: "Traffic congestion is highest during morning and evening rush hours. Use the Traffic Intelligence dashboard to see real-time conditions.",
      alternatives: "Consider pool rides during peak hours, or travel during off-peak times to avoid congestion and save money."
    },
    driver: {
      online: "To go online, open the driver app and tap 'Go Online'. Make sure you have an active internet connection and GPS enabled.",
      earnings: "Driver earnings depend on rides completed, distance, and surge pricing. Check your dashboard for detailed earnings reports.",
      requirements: "Drivers need a valid license, registered vehicle, and clean criminal record. Complete verification in your profile."
    },
    general: {
      lesotho: "Lesotho is a beautiful landlocked country in Southern Africa, known for its mountains and traditional culture.",
      currency: "The official currency is the Lesotho Loti (LSL), pegged 1:1 with South African Rand.",
      weather: "Lesotho has a temperate climate with warm summers and cold winters."
    }
  };

  const getLocalResponse = (message) => {
    const msg = message.toLowerCase();

    // Ride-related questions
    if (msg.includes('book') || msg.includes('how to') || msg.includes('ride')) {
      return { message: localKnowledgeBase.ride.booking, confidence: 0.9 };
    }
    if (msg.includes('price') || msg.includes('cost') || msg.includes('fare')) {
      return { message: localKnowledgeBase.ride.pricing, confidence: 0.8 };
    }
    if (msg.includes('track') || msg.includes('where') || msg.includes('location')) {
      return { message: localKnowledgeBase.ride.tracking, confidence: 0.8 };
    }
    if (msg.includes('pay') || msg.includes('payment') || msg.includes('wallet')) {
      return { message: localKnowledgeBase.ride.payment, confidence: 0.8 };
    }

    // Traffic questions
    if (msg.includes('traffic') || msg.includes('best time') || msg.includes('when')) {
      return { message: localKnowledgeBase.traffic.best_time, confidence: 0.9 };
    }
    if (msg.includes('congestion') || msg.includes('jam') || msg.includes('busy')) {
      return { message: localKnowledgeBase.traffic.congestion, confidence: 0.8 };
    }

    // Driver questions
    if (msg.includes('online') || msg.includes('start') || msg.includes('work')) {
      return { message: localKnowledgeBase.driver.online, confidence: 0.9 };
    }
    if (msg.includes('earn') || msg.includes('money') || msg.includes('income')) {
      return { message: localKnowledgeBase.driver.earnings, confidence: 0.8 };
    }

    // General questions
    if (msg.includes('lesotho')) {
      return { message: localKnowledgeBase.general.lesotho, confidence: 0.9 };
    }
    if (msg.includes('currency') || msg.includes('loti') || msg.includes('rand')) {
      return { message: localKnowledgeBase.general.currency, confidence: 0.9 };
    }
    if (msg.includes('weather')) {
      return { message: localKnowledgeBase.general.weather, confidence: 0.8 };
    }

    // Default response
    return {
      message: "I can help you with questions about rides, traffic, payments, and app features. Try asking about booking a ride, traffic conditions, or payment methods!",
      confidence: 0.6
    };
  };

  const handleSendMessage = async (message = currentMessage) => {
    if (!message.trim()) return;

    // Add user message
    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: message,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setCurrentMessage('');
    setIsTyping(true);

    try {
      // Try to send to AI service first
      console.log('🤖 Sending chat message:', message);
      const response = await aiService.sendChatMessage(message, messages.slice(-5));
      console.log('🤖 Chat response:', response);

      if (response.success && response.response && !response.response.message.includes('technical difficulties')) {
        // Use AI response if it's successful and not an error
        const botMessage = {
          id: Date.now() + 1,
          type: 'bot',
          content: response.response.message,
          timestamp: new Date(),
          confidence: response.response.confidence,
          intent: response.response.intent,
          data: response.response.data,
          contextAware: response.response.contextAware
        };

        setMessages(prev => [...prev, botMessage]);
      } else {
        // Fall back to local knowledge base
        console.log('🤖 Using local knowledge base fallback');
        const localResponse = getLocalResponse(message);
        const botMessage = {
          id: Date.now() + 1,
          type: 'bot',
          content: localResponse.message,
          timestamp: new Date(),
          confidence: localResponse.confidence,
          intent: 'local_fallback',
          isOffline: true
        };

        setMessages(prev => [...prev, botMessage]);
      }
    } catch (error) {
      console.error('❌ Chat API failed, using local knowledge base');
      console.error('❌ Error details:', error.response?.data || error.message);

      // Use local knowledge base as fallback
      const localResponse = getLocalResponse(message);
      const botMessage = {
        id: Date.now() + 1,
        type: 'bot',
        content: localResponse.message,
        timestamp: new Date(),
        confidence: localResponse.confidence,
        intent: 'local_fallback',
        isOffline: true
      };

      setMessages(prev => [...prev, botMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setCurrentMessage(suggestion);
    handleSendMessage(suggestion);
  };

  const handleFeedback = async (messageId, rating) => {
    try {
      // In a real implementation, you'd send this to your backend
      console.log(`Feedback for message ${messageId}: ${rating}`);

      // Close feedback modal
      setShowFeedback(null);

      // Show thank you message
      const thankYouMessage = {
        id: Date.now(),
        type: 'bot',
        content: 'Thank you for your feedback! It helps me improve.',
        timestamp: new Date(),
        isFeedback: true
      };
      setMessages(prev => [...prev, thankYouMessage]);

    } catch (error) {
      console.error('Feedback submission error:', error);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return 'success';
    if (confidence >= 0.6) return 'info';
    if (confidence >= 0.4) return 'warning';
    return 'danger';
  };

  const getConfidenceLabel = (confidence) => {
    if (confidence >= 0.8) return 'High';
    if (confidence >= 0.6) return 'Good';
    if (confidence >= 0.4) return 'Fair';
    return 'Low';
  };

  return (
    <>
      {/* Chatbot Toggle Button */}
      {!isOpen && (
        <Button
          className="chatbot-toggle btn-primary rounded-circle position-fixed"
          style={{
            bottom: '20px',
            right: '20px',
            width: '60px',
            height: '60px',
            zIndex: 1050,
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
          }}
          onClick={() => setIsOpen(true)}
        >
          <MessageCircle size={24} />
        </Button>
      )}

      {/* Chatbot Modal */}
      <Modal
        show={isOpen}
        onHide={() => setIsOpen(false)}
        size="lg"
        className="chatbot-modal"
        style={{ zIndex: 1060 }}
      >
        <Modal.Header className="bg-primary text-white">
          <div className="d-flex align-items-center">
            <Bot size={24} className="me-2" />
            <div>
              <h5 className="mb-0">Quick Ride AI Assistant</h5>
              <small>Your personal ride and payment expert</small>
            </div>
          </div>
          <Button variant="link" className="text-white p-0" onClick={() => setIsOpen(false)}>
            <X size={24} />
          </Button>
        </Modal.Header>

        <Modal.Body className="p-0" style={{ height: '500px', overflow: 'hidden' }}>
          {/* Messages Container */}
          <div className="messages-container p-3" style={{
            height: '400px',
            overflowY: 'auto',
            backgroundColor: '#f8f9fa'
          }}>
            {messages.map((message) => (
              <div key={message.id} className={`message mb-3 ${message.type === 'user' ? 'text-end' : ''}`}>
                <div className={`d-inline-flex align-items-start ${message.type === 'user' ? 'flex-row-reverse' : ''}`}>
                  {/* Avatar */}
                  <div className={`avatar me-2 ${message.type === 'user' ? 'ms-2 me-0' : ''}`}>
                    {message.type === 'bot' ? (
                      <Bot size={32} className="text-primary" />
                    ) : (
                      <UserIcon size={32} className="text-secondary" />
                    )}
                  </div>

                  {/* Message Bubble */}
                  <div className={`message-bubble p-3 rounded ${
                    message.type === 'user'
                      ? 'bg-primary text-white'
                      : message.isError
                        ? 'bg-danger text-white'
                        : message.isOffline
                        ? 'bg-info text-white'
                        : 'bg-white border'
                  }`} style={{ maxWidth: '300px' }}>
                    <div className="message-content">
                      {message.content}
                    </div>

                    {/* Message Metadata */}
                    <div className="message-meta mt-2 d-flex justify-content-between align-items-center">
                      <small className={message.type === 'user' ? 'text-white-50' : 'text-muted'}>
                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </small>

                      {/* Bot message confidence and actions */}
                      {message.type === 'bot' && message.confidence !== undefined && (
                        <div className="d-flex align-items-center gap-1">
                          <Badge bg={getConfidenceColor(message.confidence)} className="small">
                            {getConfidenceLabel(message.confidence)}
                          </Badge>
                          {message.isOffline && (
                            <Badge bg="secondary" className="small">Offline</Badge>
                          )}
                          {!message.isError && !message.isFeedback && (
                            <Button
                              size="sm"
                              variant="link"
                              className="p-0 text-muted"
                              onClick={() => setShowFeedback(message.id)}
                              style={{ fontSize: '12px' }}
                            >
                              Feedback
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Data Display for structured responses */}
                    {message.data && (
                      <div className="message-data mt-2 p-2 bg-light rounded small">
                        {Object.entries(message.data).map(([key, value]) => (
                          <div key={key}>
                            <strong>{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:</strong> {value}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Suggestions */}
                    {message.suggestions && message.suggestions.length > 0 && (
                      <div className="suggestions mt-2">
                        {message.suggestions.map((suggestion, idx) => (
                          <Button
                            key={idx}
                            size="sm"
                            variant="outline-primary"
                            className="me-1 mb-1"
                            onClick={() => handleSuggestionClick(suggestion)}
                          >
                            {suggestion}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="message mb-3">
                <div className="d-inline-flex align-items-center">
                  <Bot size={32} className="text-primary me-2" />
                  <div className="message-bubble p-3 bg-white border rounded">
                    <div className="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="input-area p-3 border-top bg-white">
            <Form onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}>
              <div className="d-flex gap-2">
                <Form.Control
                  ref={inputRef}
                  type="text"
                  placeholder="Ask me anything about rides, payments, or safety..."
                  value={currentMessage}
                  onChange={(e) => setCurrentMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  disabled={isTyping}
                  className="flex-grow-1"
                />
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!currentMessage.trim() || isTyping}
                >
                  {isTyping ? <Spinner size="sm" /> : <Send size={18} />}
                </Button>
              </div>
            </Form>

            {/* Quick Topics */}
            {topics.length > 0 && (
              <div className="quick-topics mt-2 d-flex flex-wrap gap-1">
                <small className="text-muted me-2">Quick help:</small>
                {topics.slice(0, 4).map((topic, idx) => (
                  <Button
                    key={idx}
                    size="sm"
                    variant="outline-secondary"
                    onClick={() => handleSuggestionClick(topic)}
                    disabled={isTyping}
                  >
                    {topic}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </Modal.Body>
      </Modal>

      {/* Feedback Modal */}
      <Modal show={!!showFeedback} onHide={() => setShowFeedback(null)} size="sm">
        <Modal.Header closeButton>
          <Modal.Title>Rate Response</Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-center">
          <p>How was this response?</p>
          <div className="d-flex justify-content-center gap-3">
            <Button
              variant="outline-success"
              size="lg"
              onClick={() => handleFeedback(showFeedback, 'helpful')}
            >
              <ThumbsUp size={24} />
              <div>Helpful</div>
            </Button>
            <Button
              variant="outline-danger"
              size="lg"
              onClick={() => handleFeedback(showFeedback, 'not_helpful')}
            >
              <ThumbsDown size={24} />
              <div>Not Helpful</div>
            </Button>
          </div>
        </Modal.Body>
      </Modal>
    </>
  );
};

export default Chatbot;
