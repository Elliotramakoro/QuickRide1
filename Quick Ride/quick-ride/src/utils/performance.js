// src/utils/performance.js
export const reportWebVitals = (onPerfEntry) => {
  if (onPerfEntry && onPerfEntry instanceof Function) {
    import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
      getCLS(onPerfEntry);
      getFID(onPerfEntry);
      getFCP(onPerfEntry);
      getLCP(onPerfEntry);
      getTTFB(onPerfEntry);
    });
  }
};

// Custom performance monitoring
export const trackPageView = (path) => {
  // In a production app, you would send this to an analytics service
  console.log(`Page view: ${path}`);
  
  // Example with Google Analytics
  if (window.gtag) {
    window.gtag('config', 'GA_MEASUREMENT_ID', {
      page_path: path,
    });
  }
};

export const trackEvent = (action, category, label) => {
  // In a production app, you would send this to an analytics service
  console.log(`Event: ${action} in ${category}: ${label}`);
  
  // Example with Google Analytics
  if (window.gtag) {
    window.gtag('event', action, {
      event_category: category,
      event_label: label,
    });
  }
};