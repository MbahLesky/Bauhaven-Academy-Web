"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { acceptHubTermsAction } from "@/lib/terms-actions";

export function TermsAcceptButton({ policyIds }: { policyIds: string[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Accepted
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {error && <p className="text-xs text-danger">{error}</p>}
      <Button
        type="button"
        size="sm"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const res = await acceptHubTermsAction(policyIds);
            if (!res.ok) {
              setError(res.error ?? "Failed to accept terms.");
              return;
            }
            setDone(true);
            router.refresh();
          });
        }}
      >
        {isPending ? "Saving..." : "Accept Terms"}
      </Button>
    </div>
  );
}
