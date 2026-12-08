"use client";

import { useEffect, useState } from "react";
import { Bell, Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  getNotificationPermissionStatus,
  requestAndRegisterFcmToken,
  triggerLocalTestNotification,
  type BrowserNotificationPermission,
} from "@/lib/firebase/fcm";
import { sendTestPushNotificationAction } from "@/lib/notification-actions";

interface TestFeedback {
  tone: "success" | "error";
  message: string;
}

export function NotificationTestCard() {
  const [permission, setPermission] = useState<BrowserNotificationPermission>("default");
  const [testingLocal, setTestingLocal] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [feedback, setFeedback] = useState<TestFeedback | null>(null);

  useEffect(() => {
    setPermission(getNotificationPermissionStatus());
  }, []);

  async function handleTestLocal() {
    setTestingLocal(true);
    setFeedback(null);
    const result = await triggerLocalTestNotification();
    setPermission(getNotificationPermissionStatus());
    setTestingLocal(false);

    if (result.ok) {
      setFeedback({
        tone: "success",
        message: "Local notification triggered. Check your system notification tray.",
      });
    } else {
      setFeedback({
        tone: "error",
        message: result.error || "Could not trigger local notification.",
      });
    }
  }

  async function handleTestPush() {
    setTestingPush(true);
    setFeedback(null);

    try {
      // Ensure this browser is registered before triggering a round-trip FCM push
      const reg = await requestAndRegisterFcmToken();
      setPermission(getNotificationPermissionStatus());

      const res = await sendTestPushNotificationAction();
      if (!res.ok) {
        setFeedback({
          tone: "error",
          message: res.error || "Push notification dispatch failed.",
        });
      } else if ((res.successCount ?? 0) > 0) {
        const failureNote =
          (res.failureCount ?? 0) > 0 ? ` (${res.failureCount} failed on stale/mismatched tokens)` : "";
        setFeedback({
          tone: "success",
          message: `Push notification delivered to ${res.successCount} device(s)${failureNote}.`,
        });
      } else if ((res.tokenCount ?? 0) === 0) {
        setFeedback({
          tone: "error",
          message: reg.ok
            ? "No registered device tokens were found for your account yet. Reload and try again."
            : reg.error || "No registered devices found. Allow browser notifications first.",
        });
      } else {
        const firstErr = res.errors?.[0];
        setFeedback({
          tone: "error",
          message: firstErr
            ? `FCM delivery failed (${firstErr.code}): ${firstErr.message}`
            : "Push dispatch ran, but no device accepted the notification.",
        });
      }
    } catch (err) {
      setFeedback({
        tone: "error",
        message: err instanceof Error ? err.message : "Unexpected error sending test push.",
      });
    } finally {
      setTestingPush(false);
    }
  }

  const permissionBadge =
    permission === "granted"
      ? { label: "Enabled", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
      : permission === "denied"
        ? { label: "Blocked", cls: "bg-red-50 text-red-700 border-red-200" }
        : permission === "unsupported"
          ? { label: "Unsupported", cls: "bg-neutral-100 text-neutral-600 border-neutral-200" }
          : { label: "Not Enabled", cls: "bg-amber-50 text-amber-700 border-amber-200" };

  return (
    <Card className="mt-5 p-4 border-neutral-200">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-sm text-neutral-900">Notifications &amp; Diagnostics</div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Test local browser notifications and end-to-end push delivery to your registered devices.
          </p>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${permissionBadge.cls}`}>
          Browser: {permissionBadge.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handleTestLocal}
          disabled={testingLocal || testingPush}
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:border-accent hover:text-accent disabled:opacity-50 transition"
        >
          {testingLocal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />}
          {testingLocal ? "Sending..." : "Test Local Notification"}
        </button>

        <button
          type="button"
          onClick={handleTestPush}
          disabled={testingLocal || testingPush}
          className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-90 disabled:opacity-50 transition"
        >
          {testingPush ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {testingPush ? "Dispatching..." : "Test Push Notification"}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}
    </Card>
  );
}
