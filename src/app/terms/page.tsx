import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getHubPolicies, getHubTermsStatus } from "@/lib/terms-queries";
import { TermsMarkdownView } from "@/components/terms/TermsMarkdownView";
import { TermsAcceptButton } from "@/components/terms/TermsAcceptButton";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Terms and Conditions — Bauhaven Hub",
};

export default async function HubTermsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const status = user ? await getHubTermsStatus(user.id) : null;
  const policies = status ? status.policies : await getHubPolicies();

  return (
    <div className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto max-w-md space-y-5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={user ? "/dashboard" : "/login"}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-accent"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {user ? "Back to Hub" : "Back to Sign in"}
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
            <ShieldCheck className="h-3 w-3" />
            Bauhaven Hub
          </span>
        </div>

        {policies.map((policy) => {
          const acceptance = status?.acceptances[policy.id];
          return (
            <Card key={policy.id} className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-mono font-semibold text-neutral-700">
                    v{policy.version}
                  </span>
                  <span>
                    Effective {new Date(policy.effectiveAt).toLocaleDateString()}
                  </span>
                </div>

                {user && acceptance ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                    <CheckCircle2 className="h-3 w-3" />
                    Accepted {new Date(acceptance.acceptedAt).toLocaleDateString()}
                  </span>
                ) : user && !policy.id.startsWith("fallback-") ? (
                  <TermsAcceptButton policyIds={[policy.id]} />
                ) : null}
              </div>

              <TermsMarkdownView markdown={policy.contentMarkdown} />
            </Card>
          );
        })}

        <p className="text-center text-[11px] text-neutral-400">
          © 2026 Bauhaven Creative Technology. All rights reserved.
        </p>
      </div>
    </div>
  );
}
