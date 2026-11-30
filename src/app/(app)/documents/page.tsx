import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getMySharedDocuments } from "@/lib/document-queries";
import { SharedDocumentsList } from "@/components/documents/SharedDocumentsList";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Shared Documents — Bauhaven Hub",
};

export default async function SharedDocumentsPage() {
  const documents = await getMySharedDocuments();

  return (
    <div className="pt-2 space-y-4">
      <Link
        href="/profile"
        className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 hover:text-accent"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Profile
      </Link>

      <div>
        <h1 className="font-display text-xl font-bold text-neutral-900">Shared Documents</h1>
        <p className="mt-1 text-xs text-neutral-500">
          Bauhaven files and links specifically shared with your account.
        </p>
      </div>

      <SharedDocumentsList documents={documents} />
    </div>
  );
}
