// Cordova placeholder for web environment
// This prevents errors when Cordova plugins are referenced in web builds
if (typeof window !== 'undefined' && !window.cordova) {
  console.log('📱 Cordova placeholder loaded for web environment');
  
  window.cordova = {
    plugins: {},
    require: function() { return {}; },
    define: function() { return {}; }
  };
  
  // Mock device ready event for web
  setTimeout(() => {
    const event = new Event('deviceready');
    document.dispatchEvent(event);
  }, 100);
}