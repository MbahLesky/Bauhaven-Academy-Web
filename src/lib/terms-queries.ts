import { createClient } from "@/lib/supabase/server";

export interface HubPolicyDocumentItem {
  id: string;
  policyKey: string;
  version: string;
  title: string;
  audience: "all" | "admin" | "hub";
  summary: string | null;
  contentUrl: string;
  contentMarkdown: string;
  effectiveAt: string;
  isRequired: boolean;
}

export interface HubPolicyAcceptanceRecord {
  policyDocumentId: string;
  acceptedAt: string;
  sourceApplication: string;
}

export interface HubTermsStatusResult {
  policies: HubPolicyDocumentItem[];
  pendingPolicies: HubPolicyDocumentItem[];
  acceptances: Record<string, HubPolicyAcceptanceRecord>;
}

const FALLBACK_HUB_TERMS_MD = `# Bauhaven Hub & Academy Terms and Conditions

**Version:** 1.0  
**Applies To:** Bauhaven Hub Mobile and Bauhaven Academy Web

---

## 1. Acceptance & Programme Eligibility
Welcome to **Bauhaven Hub**, operated by **Bauhaven Creative Technology**. By activating your account or using Bauhaven Hub, you agree to abide by these Terms throughout your programme enrolment.

## 2. Code of Conduct & Academic Integrity
Treat mentors, staff, and fellow participants with respect. Submit original work for tasks and assessments, and report absences honestly.

## 3. Shared Resources & Bauhaven Documents
Programme materials and any Bauhaven files shared with you are for your personal educational use only and may not be redistributed without written permission.

## 4. Privacy & Platform Records
Bauhaven collects only the records necessary to run your programme, including profile, attendance, submissions, feedback, and shared document access logs.`;

export async function getHubPolicies(): Promise<HubPolicyDocumentItem[]> {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from("policy_documents")
    .select(
      "id, policy_key, version, title, audience, summary, content_url, content_markdown, effective_at, is_required"
    )
    .in("audience", ["hub", "all"])
    .lte("effective_at", nowIso)
    .order("effective_at", { ascending: false });

  if (error || !data || data.length === 0) {
    return [
      {
        id: "fallback-hub-terms-1.0",
        policyKey: "hub_terms",
        version: "1.0",
        title: "Bauhaven Hub & Academy Terms and Conditions",
        audience: "hub",
        summary: "Governs participant conduct, submissions, shared materials, and privacy on Bauhaven Hub.",
        contentUrl: "https://hub.bauhaven.com/terms",
        contentMarkdown: FALLBACK_HUB_TERMS_MD,
        effectiveAt: "2026-11-30T00:00:00Z",
        isRequired: true,
      },
    ];
  }

  const latestByKey = new Map<string, HubPolicyDocumentItem>();
  for (const row of data) {
    if (latestByKey.has(row.policy_key)) continue;
    latestByKey.set(row.policy_key, {
      id: row.id,
      policyKey: row.policy_key,
      version: row.version,
      title: row.title,
      audience: row.audience,
      summary: row.summary,
      contentUrl: row.content_url,
      contentMarkdown: row.content_markdown || FALLBACK_HUB_TERMS_MD,
      effectiveAt: row.effective_at,
      isRequired: row.is_required,
    });
  }

  return [...latestByKey.values()];
}

export async function getHubTermsStatus(userId: string): Promise<HubTermsStatusResult> {
  const supabase = await createClient();
  const [policies, acceptancesRes] = await Promise.all([
    getHubPolicies(),
    supabase
      .from("policy_acceptances")
      .select("policy_document_id, accepted_at, source_application")
      .eq("profile_id", userId),
  ]);

  const acceptances: Record<string, HubPolicyAcceptanceRecord> = {};
  for (const row of acceptancesRes.data ?? []) {
    acceptances[row.policy_document_id] = {
      policyDocumentId: row.policy_document_id,
      acceptedAt: row.accepted_at,
      sourceApplication: row.source_application,
    };
  }

  const pendingPolicies = policies.filter(
    (p) => p.isRequired && !p.id.startsWith("fallback-") && !acceptances[p.id]
  );

  return { policies, pendingPolicies, acceptances };
}
