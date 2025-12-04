// src/components/driver/DriverMapComponent.js - FIXED VERSION
import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css';
import 'leaflet-routing-machine';

// Fix for default markers in Leaflet with Webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Enhanced custom icons with better visibility
const driverIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [30, 46],
  iconAnchor: [15, 46],
  popupAnchor: [1, -34],
  shadowSize: [46, 46]
});

const pickupIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [30, 46],
  iconAnchor: [15, 46],
  popupAnchor: [1, -34],
  shadowSize: [46, 46]
});

const destinationIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [30, 46],
  iconAnchor: [15, 46],
  popupAnchor: [1, -34],
  shadowSize: [46, 46]
});

const availableRideIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const DriverMapComponent = ({ 
  driverLocation, 
  pickupLocation, 
  destinationLocation, 
  availableRides = [],
  showRoute = false,
  routeFromDriver = false,
  onMapClick,
  onRideSelect,
  height = "400px",
  className = "",
  showControls = true,
  interactive = true,
  showAvailableRides = false
}) => {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const containerIdRef = useRef(`leaflet-map-${Date.now()}-${Math.random().toString(36).slice(2,8)}`);
  const locateControlRef = useRef(null);
  const markersRef = useRef([]);
  const routingControlRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [selectedRide, setSelectedRide] = useState(null);
  const [isMounted, setIsMounted] = useState(true);

  useEffect(() => {
    setIsMounted(true);
    return () => {
      setIsMounted(false);
    };
  }, []);

  // ✅ FIXED: Safe cleanup function for routing control
  const safeRemoveRoutingControl = useCallback(() => {
    if (!routingControlRef.current) return;
    
    try {
      // Remove event listeners first
      if (routingControlRef.current.off) {
        routingControlRef.current.off();
      }
      
      // Clear waypoints to prevent route recalculation
      if (routingControlRef.current.getPlan && routingControlRef.current.getPlan()) {
        routingControlRef.current.getPlan().setWaypoints([]);
      }
      
      // Remove from map if map still exists
      if (mapInstanceRef.current && routingControlRef.current._container) {
        mapInstanceRef.current.removeControl(routingControlRef.current);
      } else if (routingControlRef.current.remove) {
        // Fallback: use the control's own remove method
        routingControlRef.current.remove();
      }
      
      routingControlRef.current = null;
    } catch (error) {
      console.warn('Error during routing control cleanup:', error);
      routingControlRef.current = null;
    }
  }, []);

  useEffect(() => {
    // Initialize map
    if (!mapInstanceRef.current && mapRef.current && isMounted) {
      try {
        const defaultCenter = driverLocation || { lat: -29.3100, lng: 27.4800 };

        if (mapRef.current && !mapRef.current.id) {
          mapRef.current.id = containerIdRef.current;
        }

        mapInstanceRef.current = L.map(containerIdRef.current, {
          zoomControl: false,
          dragging: interactive,
          touchZoom: interactive,
          scrollWheelZoom: interactive,
          doubleClickZoom: interactive,
          boxZoom: interactive,
          zoomAnimation: false,
          fadeAnimation: false
        });

        mapInstanceRef.current.setView([defaultCenter.lat, defaultCenter.lng], 13, { animate: false });

        // Add tile layer with better contrast for driving
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
          maxZoom: 18
        }).addTo(mapInstanceRef.current);

        // Add custom zoom control
        L.control.zoom({
          position: 'topright'
        }).addTo(mapInstanceRef.current);

        // Add enhanced location control
        if (showControls) {
          const locateControl = L.control({ position: 'topright' });
          locateControl.onAdd = function(map) {
            const div = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-custom');
            div.innerHTML = `
              <a href="#" title="Locate me" class="px-2 py-1 bg-white border-0 rounded" 
                 style="display: block; text-decoration: none; box-shadow: 0 1px 5px rgba(0,0,0,0.4);">
                <i class="fas fa-location-arrow text-primary"></i>
              </a>
            `;
            div.onclick = (e) => {
              e.preventDefault();
              locateUser();
            };
            return div;
          };
          locateControl.addTo(mapInstanceRef.current);
          locateControlRef.current = locateControl;
        }

        // Add click handler
        if (onMapClick && interactive) {
          mapInstanceRef.current.on('click', onMapClick);
        }

        setMapReady(true);
        
      } catch (error) {
        console.error('Error initializing map:', error);
      }
    }

    return () => {
      if (!isMounted) return;
      
      // Cleanup locate control
      try {
        if (locateControlRef.current && mapInstanceRef.current) {
          mapInstanceRef.current.removeControl(locateControlRef.current);
          locateControlRef.current = null;
        }
      } catch (error) {
        console.warn('Error during locate control cleanup:', error);
      }

      // Cleanup routing control first (most important!)
      safeRemoveRoutingControl();

      // Cleanup markers
      try {
        markersRef.current.forEach(marker => {
          if (marker && marker.remove && mapInstanceRef.current) {
            marker.remove();
          }
        });
        markersRef.current = [];
      } catch (error) {
        console.warn('Error during markers cleanup:', error);
      }

      // Cleanup map instance last
      try {
        if (mapInstanceRef.current) {
          // Remove all event listeners
          mapInstanceRef.current.off();
          
          // Remove all layers
          mapInstanceRef.current.eachLayer(layer => {
            try {
              if (layer.remove) layer.remove();
            } catch (e) {
              // Ignore errors during cleanup
            }
          });
          
          // Remove the map
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }
      } catch (error) {
        console.warn('Error during map instance cleanup:', error);
      }
    };
  }, [onMapClick, showControls, interactive, isMounted, safeRemoveRoutingControl]);

  const locateUser = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setCurrentLocation(location);
          if (mapInstanceRef.current) {
            mapInstanceRef.current.setView([location.lat, location.lng], 16, { animate: false });
            
            const currentLocationMarker = L.marker([location.lat, location.lng], {
              icon: new L.Icon({
                iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
                shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
                iconSize: [25, 41],
                iconAnchor: [12, 41],
              })
            })
            .addTo(mapInstanceRef.current)
            .bindPopup('<div class="text-center"><strong>📍 Current Location</strong></div>')
            .openPopup();

            setTimeout(() => {
              if (currentLocationMarker && mapInstanceRef.current) {
                currentLocationMarker.remove();
              }
            }, 5000);
          }
        },
        (error) => {
          console.error('Error getting location:', error);
          if (error.code === error.PERMISSION_DENIED) {
            alert('Location access denied. Please enable location permissions in your browser settings to use this feature.');
          } else {
            alert('Unable to get your current location. Please check your connection and try again.');
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
      );
    }
  };

  useEffect(() => {
    if (!mapInstanceRef.current || !mapReady || !isMounted) return;

    // Clear existing markers
    markersRef.current.forEach(marker => {
      if (marker && marker.remove && mapInstanceRef.current) {
        try {
          marker.remove();
        } catch (error) {
          console.warn('Error removing marker:', error);
        }
      }
    });
    markersRef.current = [];

    const markers = [];
    const bounds = [];

    // Add driver marker
    if (driverLocation) {
      const driverMarker = L.marker([driverLocation.lat, driverLocation.lng], { 
        icon: driverIcon,
        zIndexOffset: 1000
      })
        .addTo(mapInstanceRef.current)
        .bindPopup(`
          <div class="text-center">
            <strong>🚗 Your Location</strong>
            <br>
            <small>Driver Position</small>
            ${driverLocation.accuracy ? `<br><small class="text-muted">Accuracy: ±${Math.round(driverLocation.accuracy)}m</small>` : ''}
          </div>
        `);
      markers.push(driverMarker);
      bounds.push([driverLocation.lat, driverLocation.lng]);
    }

    // Add available rides markers
    if (showAvailableRides && availableRides.length > 0) {
      availableRides.forEach((ride) => {
        if (ride.pickup?.coordinates) {
          const rideMarker = L.marker([ride.pickup.coordinates.lat, ride.pickup.coordinates.lng], { 
            icon: availableRideIcon,
            rideId: ride._id
          })
            .addTo(mapInstanceRef.current)
            .bindPopup(`
              <div class="text-center">
                <strong>💰 Available Ride</strong>
                <br>
                <small>Fare: M${ride.fare?.totalFare?.toFixed(2) || '0.00'}</small>
                <br>
                <small>Distance: ${ride.distance?.toFixed(1) || '?'} km</small>
                ${onRideSelect ? `
                  <br>
                  <button class="btn btn-sm btn-success mt-1 w-100" 
                    onclick="window.selectRide('${ride._id}')">
                    View Details
                  </button>
                ` : ''}
              </div>
            `)
            .on('click', () => {
              if (onRideSelect) {
                setSelectedRide(ride);
                onRideSelect(ride);
              }
            });
          
          markers.push(rideMarker);
          bounds.push([ride.pickup.coordinates.lat, ride.pickup.coordinates.lng]);
        }
      });

      // Add global function for popup buttons
      window.selectRide = (rideId) => {
        const ride = availableRides.find(r => r._id === rideId);
        if (ride && onRideSelect) {
          setSelectedRide(ride);
          onRideSelect(ride);
        }
      };
    }

    // Add pickup marker
    if (pickupLocation) {
      const pickupMarker = L.marker([pickupLocation.lat, pickupLocation.lng], { 
        icon: pickupIcon,
        zIndexOffset: 900
      })
        .addTo(mapInstanceRef.current)
        .bindPopup(`
          <div class="text-center">
            <strong>📍 Pickup Location</strong>
            <br>
            <small>Passenger waiting here</small>
          </div>
        `);
      markers.push(pickupMarker);
      bounds.push([pickupLocation.lat, pickupLocation.lng]);
    }

    // Add destination marker
    if (destinationLocation) {
      const destinationMarker = L.marker([destinationLocation.lat, destinationLocation.lng], { 
        icon: destinationIcon,
        zIndexOffset: 800
      })
        .addTo(mapInstanceRef.current)
        .bindPopup(`
          <div class="text-center">
            <strong>🎯 Destination</strong>
            <br>
            <small>Drop-off point</small>
          </div>
        `);
      markers.push(destinationMarker);
      bounds.push([destinationLocation.lat, destinationLocation.lng]);
    }

    markersRef.current = markers;

    // Fit bounds to show all markers with padding
    if (bounds.length > 0) {
      try {
        mapInstanceRef.current.fitBounds(bounds, { 
          padding: [20, 20],
          maxZoom: 15,
          animate: false
        });
      } catch (error) {
        console.error('Error fitting bounds:', error);
      }
    }

    // ✅ FIXED: Enhanced routing control handling
    if (showRoute && mapInstanceRef.current) {
      // Remove existing routing control safely
      safeRemoveRoutingControl();

      try {
        let waypoints = [];
        
        if (routeFromDriver && driverLocation && pickupLocation) {
          waypoints = [
            L.latLng(driverLocation.lat, driverLocation.lng),
            L.latLng(pickupLocation.lat, pickupLocation.lng)
          ];
        } else if (pickupLocation && destinationLocation) {
          waypoints = [
            L.latLng(pickupLocation.lat, pickupLocation.lng),
            L.latLng(destinationLocation.lat, destinationLocation.lng)
          ];
        }

        if (waypoints.length >= 2) {
          // Create routing control with error handling
          const routingControl = L.Routing.control({
            waypoints: waypoints,
            routeWhileDragging: false,
            showAlternatives: false,
            show: false,
            lineOptions: {
              styles: [{ 
                color: routeFromDriver ? '#28a745' : '#0066cc', 
                weight: 6, 
                opacity: 0.8,
                dashArray: routeFromDriver ? '10, 10' : undefined
              }]
            },
            createMarker: function() { return null; }
          });

          // Add error handling for routing
          routingControl.on('routingerror', (error) => {
            console.warn('Routing error:', error);
            // Don't try to clean up here as it might cause race conditions
          });

          routingControl.on('routesfound', (e) => {
            console.log('Route found with', e.routes.length, 'alternatives');
          });

          routingControl.addTo(mapInstanceRef.current);
          routingControlRef.current = routingControl;

          // Customize routing control appearance
          const container = routingControl.getContainer();
          if (container) {
            container.classList.add('leaflet-routing-container-driver');
          }
        }
      } catch (error) {
        console.error('Error initializing routing:', error);
      }
    }

    // Cleanup function
    return () => {
      // Cleanup global function
      if (window.selectRide) {
        delete window.selectRide;
      }
      
      // Don't cleanup routing control here - let the main cleanup handle it
      // This prevents race conditions during rapid re-renders
    };
  }, [
    driverLocation, 
    pickupLocation, 
    destinationLocation, 
    availableRides,
    showRoute, 
    routeFromDriver,
    mapReady, 
    showAvailableRides,
    onRideSelect,
    isMounted,
    safeRemoveRoutingControl // ✅ ADD: Include the cleanup function in dependencies
  ]);

  // Handle window resize for mobile responsiveness
  useEffect(() => {
    const handleResize = () => {
      if (mapInstanceRef.current && isMounted) {
        setTimeout(() => {
          if (mapInstanceRef.current && isMounted) {
            try {
              mapInstanceRef.current.invalidateSize();
            } catch (e) {
              // ignore errors during teardown
            }
          }
        }, 150);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMounted]);

  // Invalidate map size when component becomes visible
  useEffect(() => {
    if (mapInstanceRef.current && isMounted) {
      const timeoutId = setTimeout(() => {
        if (mapInstanceRef.current && isMounted) {
          try {
            mapInstanceRef.current.invalidateSize();
          } catch (e) {
            // map may be torn down - ignore
          }
        }
      }, 400);
      
      return () => clearTimeout(timeoutId);
    }
  }, [mapReady, isMounted]);

  return (
    <div className={`position-relative ${className}`}>
      {/* Enhanced Map Controls Overlay for Mobile */}
      {showControls && (
        <div className="d-block d-md-none position-absolute bottom-0 start-0 end-0 p-2 z-index-1000">
          <div className="d-flex justify-content-center gap-2">
            <button
              className="btn btn-primary btn-sm shadow-sm"
              onClick={locateUser}
              title="Locate My Position"
            >
              <i className="fas fa-location-arrow me-1"></i>
              My Location
            </button>
            {driverLocation && (
              <button
                className="btn btn-outline-primary btn-sm shadow-sm"
                onClick={() => {
                  if (mapInstanceRef.current && driverLocation) {
                    mapInstanceRef.current.setView([driverLocation.lat, driverLocation.lng], 16, { animate: false });
                  }
                }}
                title="Focus on Driver Position"
              >
                <i className="fas fa-car me-1"></i>
                Driver
              </button>
            )}
            {showAvailableRides && availableRides.length > 0 && (
              <button
                className="btn btn-warning btn-sm shadow-sm"
                onClick={() => {
                  if (mapInstanceRef.current && availableRides.length > 0) {
                    const bounds = availableRides
                      .filter(ride => ride.pickup?.coordinates)
                      .map(ride => [ride.pickup.coordinates.lat, ride.pickup.coordinates.lng]);
                    
                    if (bounds.length > 0) {
                      mapInstanceRef.current.fitBounds(bounds, { padding: [20, 20], animate: false });
                    }
                  }
                }}
                title="Show All Available Rides"
              >
                <i className="fas fa-map-marker-alt me-1"></i>
                All Rides
              </button>
            )}
          </div>
        </div>
      )}

      {/* Enhanced Map Legend */}
      <div className="d-block d-md-none position-absolute top-0 start-0 m-2 z-index-1000">
        <div className="card shadow-sm border-0">
          <div className="card-body py-2 px-3">
            <h6 className="card-title mb-2 small fw-bold">Map Legend</h6>
            <div className="d-flex align-items-center gap-2 mb-1">
              <div className="rounded-circle bg-success" style={{ width: '12px', height: '12px' }}></div>
              <small className="text-muted">Driver</small>
            </div>
            {showAvailableRides && (
              <div className="d-flex align-items-center gap-2 mb-1">
                <div className="rounded-circle bg-warning" style={{ width: '12px', height: '12px' }}></div>
                <small className="text-muted">Available Ride</small>
              </div>
            )}
            <div className="d-flex align-items-center gap-2 mb-1">
              <div className="rounded-circle bg-primary" style={{ width: '12px', height: '12px' }}></div>
              <small className="text-muted">Pickup</small>
            </div>
            <div className="d-flex align-items-center gap-2">
              <div className="rounded-circle bg-danger" style={{ width: '12px', height: '12px' }}></div>
              <small className="text-muted">Destination</small>
            </div>
          </div>
        </div>
      </div>

      {/* Status Indicator */}
      {selectedRide && (
        <div className="position-absolute top-0 end-0 m-2 z-index-1000">
          <div className="alert alert-info alert-dismissible fade show mb-0" role="alert">
            <small>
              <strong>Selected Ride:</strong> {selectedRide.pickup.address?.split(',')[0]}
              <br />
              <strong>Fare:</strong> M{selectedRide.fare?.totalFare?.toFixed(2)}
            </small>
            <button 
              type="button" 
              className="btn-close btn-close-sm" 
              onClick={() => setSelectedRide(null)}
            ></button>
          </div>
        </div>
      )}

      {/* Map Container */}
      <div 
        ref={mapRef} 
        className="w-100 rounded-3 shadow-sm border"
        style={{ 
          height: height,
          minHeight: '300px',
          backgroundColor: '#f8f9fa'
        }}
      >
        {/* Enhanced Loading State */}
        {!mapReady && (
          <div className="d-flex align-items-center justify-content-center h-100 bg-light rounded-3">
            <div className="text-center">
              <div className="spinner-border text-primary mb-3" style={{ width: '3rem', height: '3rem' }}>
                <span className="visually-hidden">Loading map...</span>
              </div>
              <h6 className="text-muted mb-1">Loading Driver Map</h6>
              <p className="text-muted small mb-0">Preparing navigation and ride data...</p>
            </div>
          </div>
        )}
      </div>

      {/* Enhanced Error State */}
      {!mapRef.current && (
        <div className="alert alert-warning text-center rounded-3">
          <i className="fas fa-exclamation-triangle me-2"></i>
          <strong>Map Loading Issue</strong>
          <br />
          <small>Please check your internet connection and refresh the page.</small>
        </div>
      )}
    </div>
  );
};

// Enhanced CSS for better mobile experience
const mapStyles = `
  .leaflet-routing-container-driver {
    max-height: 120px !important;
    font-size: 11px !important;
    background: rgba(255, 255, 255, 0.95) !important;
    backdrop-filter: blur(10px);
  }
  
  .leaflet-control-zoom {
    margin-top: 70px !important;
    border: none !important;
  }
  
  .leaflet-control-zoom a {
    background: white !important;
    border: none !important;
    box-shadow: 0 2px 6px rgba(0,0,0,0.2) !important;
    color: #007bff !important;
    font-weight: bold;
  }
  
  .leaflet-control-custom {
    border: none !important;
  }
  
  .leaflet-popup-content {
    font-size: 14px !important;
    min-width: 180px !important;
  }
  
  .leaflet-control-attribution {
    font-size: 9px !important;
    background: rgba(255, 255, 255, 0.8) !important;
  }
  
  @media (max-width: 768px) {
    .leaflet-popup-content {
      font-size: 12px !important;
    }
    
    .leaflet-control-zoom {
      margin-top: 80px !important;
    }
  }
  
  .z-index-1000 {
    z-index: 1000;
  }
`;

// Inject enhanced styles
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.innerText = mapStyles;
  document.head.appendChild(styleSheet);
}

export default DriverMapComponent;