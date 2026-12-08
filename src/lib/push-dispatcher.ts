import { createClient } from "@/lib/supabase/server";

export interface PushNotificationPayload {
  recipientIds?: string[];
  targetRoles?: string[];
  topic?: string;
  title: string;
  body: string;
  url?: string;
  type?: string;
  data?: Record<string, string>;
  skipInAppLog?: boolean;
}

export interface PushDispatchResult {
  ok: boolean;
  error?: string;
  recipientCount?: number;
  tokenCount?: number;
  successCount?: number;
  failureCount?: number;
  errors?: Array<{ platform: string; code: string; message: string }>;
}

interface EdgePushResponse {
  ok?: boolean;
  error?: string;
  recipient_count?: number;
  token_count?: number;
  success_count?: number;
  failure_count?: number;
  warning?: string;
  errors?: Array<{ platform: string; code: string; message: string }>;
}

/**
 * Dispatches a push notification via the `send-push-notification` Edge Function.
 * Delivers to FCM mobile apps and Web push subscribers.
 * Best-effort and non-blocking.
 */
export async function sendPushNotification(
  payload: PushNotificationPayload
): Promise<PushDispatchResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.functions.invoke<EdgePushResponse>("send-push-notification", {
      body: {
        recipient_ids: payload.recipientIds,
        target_roles: payload.targetRoles,
        topic: payload.topic,
        title: payload.title,
        body: payload.body,
        url: payload.url,
        type: payload.type || "system",
        data: payload.data,
        skip_in_app_log: payload.skipInAppLog,
      },
    });

    if (error) {
      let message = error instanceof Error ? error.message : String(error);
      const ctx = (error as { context?: unknown })?.context;
      if (ctx instanceof Response) {
        try {
          const parsed = (await ctx.clone().json()) as { error?: string };
          if (parsed?.error) message = parsed.error;
        } catch {
          // keep default message
        }
      }
      console.warn("sendPushNotification warning:", message);
      return { ok: false, error: message };
    }

    if (data?.error) {
      return { ok: false, error: data.error };
    }

    return {
      ok: true,
      recipientCount: data?.recipient_count ?? 0,
      tokenCount: data?.token_count ?? 0,
      successCount: data?.success_count ?? 0,
      failureCount: data?.failure_count ?? 0,
      errors: data?.errors,
      ...(data?.warning ? { error: data.warning } : {}),
    };
  } catch (err) {
    console.error("sendPushNotification exception:", err);
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
