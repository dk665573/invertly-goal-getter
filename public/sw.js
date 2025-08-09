const CACHE_NAME = 'inverso-v1';
const urlsToCache = [
  '/',
  '/static/js/bundle.js',
  '/static/css/main.css',
  '/manifest.json'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) {
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('fetch', function(event) {
  event.respondWith(
    caches.match(event.request)
      .then(function(response) {
        if (response) {
          return response;
        }
        return fetch(event.request);
      })
  );
});

// Enhanced notification support for web platforms
self.addEventListener('notificationshow', function(event) {
  console.log('Notification shown:', event.notification.title);
});

self.addEventListener('notificationclick', function(event) {
  console.log('Notification clicked:', event.notification.title);
  event.notification.close();
  
  // Open the app and navigate to habits page
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then(function(clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if (client.url === self.registration.scope && 'focus' in client) {
          client.postMessage({ type: 'NAVIGATE_TO_HABITS' });
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

// Better notification scheduling persistence for web
let scheduledNotifications = new Map();

self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SCHEDULE_WEB_NOTIFICATION') {
    const { habitTitle, time, id } = event.data;
    
    // Clear existing timeout for this habit
    if (scheduledNotifications.has(habitTitle)) {
      clearTimeout(scheduledNotifications.get(habitTitle));
    }
    
    const timeUntilNotification = new Date(time).getTime() - Date.now();
    
    if (timeUntilNotification > 0) {
      const timeoutId = setTimeout(() => {
        const motivationalMessages = [
          "Let's lock it in! 🔒",
          "Build the streak! 🔥", 
          "Let's go! 💪",
          "One step closer. 🚶‍♀️",
          "Make it stick! 🧠",
          "You've got this! 🙌",
          "Habit mode: ON. ✅",
          "Stack that win! 🧱",
          "Keep building! 🔧",
          "Start strong! 🚀"
        ];
        
        const randomMessage = motivationalMessages[Math.floor(Math.random() * motivationalMessages.length)];
        
        self.registration.showNotification(habitTitle, {
          body: randomMessage,
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          tag: `habit-${habitTitle}`,
          requireInteraction: true,
          actions: [
            { action: 'mark-done', title: 'Mark Done' },
            { action: 'snooze', title: 'Remind Later' }
          ]
        });
        
        scheduledNotifications.delete(habitTitle);
      }, timeUntilNotification);
      
      scheduledNotifications.set(habitTitle, timeoutId);
    }
  }
});