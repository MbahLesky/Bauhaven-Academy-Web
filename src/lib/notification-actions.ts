"use server";

import { createClient } from "@/lib/supabase/server";
import { sendPushNotification, type PushDispatchResult } from "@/lib/push-dispatcher";

/**
 * Dispatches a test FCM push notification to all devices registered
 * to the currently signed-in Hub participant.
 */
export async function sendTestPushNotificationAction(): Promise<PushDispatchResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Your session has expired. Sign in again to test push notifications." };
  }

  const hubBaseUrl = (process.env.NEXT_PUBLIC_HUB_URL || "https://hub.bauhaven.com").replace(/\/+$/, "");

  return sendPushNotification({
    recipientIds: [user.id],
    title: "Bauhaven Hub — Test Push",
    body: "Push notifications are working end-to-end on Bauhaven Hub.",
    url: `${hubBaseUrl}/profile`,
    type: "test_push",
    data: {
      source: "hub_web_settings",
    },
  });
}
