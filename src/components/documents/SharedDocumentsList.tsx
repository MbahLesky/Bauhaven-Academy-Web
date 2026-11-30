"use client";

import { useState } from "react";
import { Download, ExternalLink, FileText, Folder, Link2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SharedDocumentItem } from "@/lib/document-queries";
import {
  getSharedDocumentSignedUrlAction,
  recordSharedDocumentLinkOpenAction,
} from "@/lib/document-actions";

function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SharedDocumentsList({ documents }: { documents: SharedDocumentItem[] }) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleOpen(doc: SharedDocumentItem) {
    setError(null);
    setBusyId(doc.id);
    try {
      if (doc.kind === "link" && doc.externalUrl) {
        await recordSharedDocumentLinkOpenAction({
          documentId: doc.id,
          versionNumber: doc.currentVersion,
          externalUrl: doc.externalUrl,
        });
        window.open(doc.externalUrl, "_blank", "noopener,noreferrer");
        return;
      }

      if (!doc.storageObjectPath) {
        setError("This document currently has no file attached.");
        return;
      }

      const res = await getSharedDocumentSignedUrlAction({
        documentId: doc.id,
        versionNumber: doc.currentVersion,
        objectPath: doc.storageObjectPath,
      });

      if (!res.ok || !res.url) {
        setError(res.error ?? "Could not open document.");
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    } finally {
      setBusyId(null);
    }
  }

  if (documents.length === 0) {
    return (
      <Card className="p-8 text-center">
        <FileText className="mx-auto mb-3 h-8 w-8 text-neutral-300" />
        <p className="text-sm font-semibold text-neutral-800">No shared documents yet</p>
        <p className="mt-1 text-xs text-neutral-500">
          When a Bauhaven administrator shares a file or link with you, it will appear here.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}

      {documents.map((doc) => {
        const sizeLabel = formatBytes(doc.sizeBytes);
        return (
          <Card key={doc.id} className="p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                {doc.kind === "link" ? (
                  <Link2 className="h-5 w-5" />
                ) : (
                  <FileText className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="font-semibold text-sm text-neutral-900">{doc.title}</h2>
                  <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-neutral-600">
                    v{doc.currentVersion}
                  </span>
                </div>
                {doc.description && (
                  <p className="mt-1 text-xs text-neutral-600">{doc.description}</p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
                  {doc.folderName && (
                    <span className="inline-flex items-center gap-1">
                      <Folder className="h-3 w-3" /> {doc.folderName}
                    </span>
                  )}
                  {sizeLabel && <span>{sizeLabel}</span>}
                  {doc.expiresAt && (
                    <Badge variant="warning">
                      Until {new Date(doc.expiresAt).toLocaleDateString()}
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={busyId === doc.id}
                onClick={() => handleOpen(doc)}
                className="w-full"
              >
                {doc.kind === "link" ? (
                  <>
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    {busyId === doc.id ? "Opening..." : "Open Link"}
                  </>
                ) : (
                  <>
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    {busyId === doc.id ? "Preparing link..." : "Download File"}
                  </>
                )}
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
