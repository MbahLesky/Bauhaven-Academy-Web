"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function acceptHubTermsAction(
  policyDocumentIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  if (!policyDocumentIds || policyDocumentIds.length === 0) {
    return { ok: false, error: "No terms document selected." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in to accept Terms and Conditions." };
  }

  for (const policyId of policyDocumentIds) {
    const { error } = await supabase.rpc("accept_policy_document", {
      p_policy_document_id: policyId,
      p_source_application: "academy_web",
      p_metadata: { accepted_via: "bauhaven_academy_web" },
    });

    if (error) {
      return { ok: false, error: error.message };
    }
  }

  revalidatePath("/", "layout");
  revalidatePath("/terms");
  revalidatePath("/profile");
  return { ok: true };
}
