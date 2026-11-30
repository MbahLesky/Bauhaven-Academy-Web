"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TermsMarkdownView } from "@/components/terms/TermsMarkdownView";
import { acceptHubTermsAction } from "@/lib/terms-actions";
import type { HubPolicyDocumentItem } from "@/lib/terms-queries";

export function TermsAcceptanceGate({
  pendingPolicies,
}: {
  pendingPolicies: HubPolicyDocumentItem[];
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (pendingPolicies.length === 0 || accepted) return null;

  function handleAccept() {
    if (!checked) {
      setError("Please confirm that you accept the Terms and Conditions.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await acceptHubTermsAction(pendingPolicies.map((p) => p.id));
      if (!res.ok) {
        setError(res.error ?? "Could not save your acceptance. Please try again.");
        return;
      }
      setAccepted(true);
      router.refresh();
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-terms-gate-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-neutral-200 bg-neutral-50 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 id="hub-terms-gate-title" className="font-display text-base font-bold text-neutral-900">
              Bauhaven Hub Terms &amp; Conditions
            </h2>
            <p className="text-xs text-neutral-500">
              Please review and accept to continue using Bauhaven Hub.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {pendingPolicies.map((policy, idx) => (
            <div key={policy.id} className={idx > 0 ? "mt-6 border-t border-neutral-200 pt-5" : ""}>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                <span className="rounded-full bg-accent/10 px-2.5 py-0.5 font-semibold text-accent">
                  Version {policy.version}
                </span>
                <span>
                  Effective {new Date(policy.effectiveAt).toLocaleDateString()}
                </span>
              </div>
              <TermsMarkdownView markdown={policy.contentMarkdown} />
            </div>
          ))}
        </div>

        <div className="border-t border-neutral-200 bg-neutral-50 px-5 py-4">
          {error && (
            <div className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <label className="mb-3 flex cursor-pointer items-start gap-2.5 text-xs text-neutral-800">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => {
                setChecked(e.target.checked);
                if (e.target.checked) setError(null);
              }}
              className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-accent focus:ring-accent"
            />
            <span>
              I have read and agree to the{" "}
              <strong>
                {pendingPolicies.map((p) => `${p.title} (v${p.version})`).join(", ")}
              </strong>
              .
            </span>
          </label>

          <Button
            type="button"
            onClick={handleAccept}
            disabled={!checked || isPending}
            className="w-full"
          >
            {isPending ? "Saving..." : "Accept and Continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}
