"use server";

import { createClient } from "@/lib/supabase/server";

export async function getSharedDocumentSignedUrlAction(input: {
  documentId: string;
  versionNumber: number;
  objectPath: string;
}): Promise<{ ok: boolean; url?: string; error?: string }> {
  const supabase = await createClient();

  const { data, error } = await supabase.storage
    .from("bauhaven-documents")
    .createSignedUrl(input.objectPath, 300, { download: true });

  if (error || !data?.signedUrl) {
    return {
      ok: false,
      error: error?.message || "Could not open document. Your access may have expired.",
    };
  }

  await supabase.rpc("record_asset_document_event", {
    p_document_id: input.documentId,
    p_event_type: "downloaded",
    p_version_number: input.versionNumber,
    p_metadata: { source: "academy_web" },
  });

  return { ok: true, url: data.signedUrl };
}

export async function recordSharedDocumentLinkOpenAction(input: {
  documentId: string;
  versionNumber: number;
  externalUrl: string;
}): Promise<{ ok: boolean; url: string }> {
  const supabase = await createClient();
  await supabase.rpc("record_asset_document_event", {
    p_document_id: input.documentId,
    p_event_type: "link_opened",
    p_version_number: input.versionNumber,
    p_metadata: { source: "academy_web", external_url: input.externalUrl },
  });
  return { ok: true, url: input.externalUrl };
}
