// BCA Buddy Service Worker — offline shell + Firebase Cloud Messaging background alerts

const CACHE_NAME = 'bca-buddy-v2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './setup.html',
  './timetable.html',
  './homework.html',
  './announcements.html',
  './notes.html',
  './exams.html',
  './todo.html',
  './settings.html',
  './admin.html',
  './manifest.json',
  './assets/css/style.css',
  './assets/css/dark.css',
  './assets/css/animations.css',
  './assets/js/firebase.js',
  './assets/js/auth.js',
  './assets/js/timetable.js',
  './assets/js/notifications.js',
  './assets/js/ui.js',
  './assets/js/admin.js',
  './assets/js/app.js',
  './assets/data/timetable.json',
  './assets/data/subjects.json',
  './assets/images/app-icon.svg',
  './assets/images/college/sdc-logo.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {});
      return response;
    }).catch(() => caches.match(event.request).then(r => r || caches.match('./index.html')))
  );
});

// Firebase Messaging background notifications.
// This uses the same Firebase project as firebase.js.
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyAISw1flGFO3KRDPU_SA02uruKYx24cjo0",
  authDomain: "bca-buddy-mysuru.firebaseapp.com",
  projectId: "bca-buddy-mysuru",
  storageBucket: "bca-buddy-mysuru.firebasestorage.app",
  messagingSenderId: "671054584559",
  appId: "1:671054584559:web:c38a6c2a8a57c20f8ad91a"
});

try {
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(payload => {
    const title = payload.notification?.title || 'BCA Buddy';
    const body = payload.notification?.body || 'New update available.';
    const url = payload.data?.url || './index.html';

    self.registration.showNotification(title, {
      body,
      icon: './assets/images/college/sdc-logo.png',
      data: { url },
      tag: 'bca-buddy-update'
    });
  });
} catch (e) {
  console.warn('FCM background messaging unavailable:', e);
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || './index.html';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const client of list) {
      if ('focus' in client) {
        client.navigate(url);
        return client.focus();
      }
    }
    return clients.openWindow(url);
  }));
});
