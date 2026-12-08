import { getToken, onMessage, type MessagePayload } from "firebase/messaging";
import { getFirebaseMessagingInstance } from "./client";
import { createClient } from "@/lib/supabase/client";

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || "";

export type BrowserNotificationPermission = NotificationPermission | "unsupported";

export function getNotificationPermissionStatus(): BrowserNotificationPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

/**
 * Displays a notification using the registered Service Worker when available
 * (works reliably on both desktop and mobile browsers), falling back to `new Notification`.
 */
export async function showBrowserNotification(
  title: string,
  options: NotificationOptions = {}
): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    throw new Error("Notifications are not supported on this browser.");
  }
  if (Notification.permission !== "granted") {
    throw new Error("Notification permission has not been granted.");
  }

  const mergedOptions: NotificationOptions = {
    icon: "/favicon.ico",
    badge: "/favicon.ico",
    ...options,
  };

  if ("serviceWorker" in navigator) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration("/")) ??
        (await navigator.serviceWorker.register("/firebase-messaging-sw.js", { scope: "/" }));
      await navigator.serviceWorker.ready;
      await reg.showNotification(title, mergedOptions);
      return;
    } catch {
      // Fall back to direct Notification constructor below
    }
  }

  new Notification(title, mergedOptions);
}

/**
 * Requests browser notification permission if needed and triggers an immediate local notification.
 */
export async function triggerLocalTestNotification(): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return { ok: false, error: "Notifications are not supported in this browser." };
  }

  try {
    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    if (permission !== "granted") {
      return {
        ok: false,
        error: "Notification permission was denied. Enable notifications in your browser settings.",
      };
    }

    await showBrowserNotification("Bauhaven Hub — Local Test", {
      body: "Local browser notifications are working on this device.",
      data: { url: "/profile" },
    });

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Requests browser push notification permission and retrieves an FCM registration token.
 */
export async function requestAndRegisterFcmToken(): Promise<{
  ok: boolean;
  token?: string;
  error?: string;
}> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return { ok: false, error: "Push notifications are not supported on this browser." };
  }

  try {
    const permission =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, error: "Notification permission was denied." };
    }

    const messaging = await getFirebaseMessagingInstance();
    if (!messaging) {
      return { ok: false, error: "Firebase messaging is not configured." };
    }

    // Register service worker if not already registered
    let registration: ServiceWorkerRegistration | undefined;
    if ("serviceWorker" in navigator) {
      registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js", {
        scope: "/",
      });
      await navigator.serviceWorker.ready;
    }

    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY || undefined,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return { ok: false, error: "No registration token available." };
    }

    // Persist token in Supabase fcm_device_tokens table
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();

    if (userData?.user?.id) {
      const { error: upsertError } = await (supabase.from("fcm_device_tokens" as any) as any).upsert(
        {
          profile_id: userData.user.id,
          token,
          platform: "web",
          device_info: {
            app: "hub_web",
            userAgent: navigator.userAgent,
            language: navigator.language,
          },
          last_used_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "profile_id,token" }
      );

      if (upsertError) {
        console.warn("Could not save FCM token to database:", upsertError.message);
      }
    }

    return { ok: true, token };
  } catch (err) {
    console.error("Error obtaining FCM token:", err);
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Listens for FCM push notifications arriving while the app is in the foreground
 * (via both the Firebase SDK channel and our custom Service Worker postMessage relay).
 */
export function onForegroundFcmMessage(callback: (payload: MessagePayload) => void): (() => void) | undefined {
  if (typeof window === "undefined") return undefined;

  let unsubscribeSdk: (() => void) | undefined;
  let cancelled = false;

  getFirebaseMessagingInstance().then((messaging) => {
    if (messaging && !cancelled) {
      unsubscribeSdk = onMessage(messaging, (payload) => {
        callback(payload);
      });
    }
  });

  const handleSwMessage = (event: MessageEvent) => {
    if (event.data?.type === "FCM_FOREGROUND_MESSAGE" && event.data?.payload) {
      callback(event.data.payload as MessagePayload);
    }
  };

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", handleSwMessage);
  }

  return () => {
    cancelled = true;
    if (unsubscribeSdk) unsubscribeSdk();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.removeEventListener("message", handleSwMessage);
    }
  };
}
