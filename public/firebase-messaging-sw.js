// firebase-messaging-sw.js
// Background Service Worker for Firebase Cloud Messaging (FCM) Web Push

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Native Push listener: routes to focused window clients in foreground,
// or displays a system notification in the background.
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch (err) {
    console.error("Error parsing push notification payload:", err);
    return;
  }

  const notification = payload.notification || {};
  const title = notification.title || "Bauhaven Hub";
  const options = {
    body: notification.body || "",
    icon: notification.icon || "/favicon.ico",
    badge: "/favicon.ico",
    data: {
      url: (payload.data && payload.data.url) || payload.fcmOptions?.link || "/dashboard",
    },
  };

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        const visibleClients = windowClients.filter(
          (client) => client.focused || client.visibilityState === "visible"
        );
        if (visibleClients.length > 0) {
          for (const client of visibleClients) {
            client.postMessage({
              type: "FCM_FOREGROUND_MESSAGE",
              payload,
            });
          }
          return;
        }
        return self.registration.showNotification(title, options);
      })
  );
});

// Click listener to focus an existing tab or open the target page
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || "/dashboard";
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url === targetUrl && "focus" in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
