import { createClient } from "@/lib/supabase/server";

export interface SharedDocumentItem {
  id: string;
  title: string;
  description: string | null;
  kind: "file" | "link";
  classification: "public" | "internal" | "confidential" | "highly_confidential";
  currentVersion: number;
  folderName: string | null;
  filename: string | null;
  sizeBytes: number | null;
  storageObjectPath: string | null;
  externalUrl: string | null;
  expiresAt: string | null;
  updatedAt: string;
}

export async function getMySharedDocuments(): Promise<SharedDocumentItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: docs, error } = await supabase
    .from("asset_documents")
    .select(
      "id, folder_id, title, description, kind, classification, current_version, updated_at"
    )
    .is("deleted_at", null)
    .eq("status", "active")
    .order("updated_at", { ascending: false });

  if (error || !docs || docs.length === 0) return [];

  const docIds = docs.map((d) => d.id);
  const folderIds = [
    ...new Set(docs.map((d) => d.folder_id).filter((id): id is string => Boolean(id))),
  ];

  const [versionsRes, foldersRes, accessRes] = await Promise.all([
    supabase
      .from("asset_document_versions")
      .select("document_id, version_number, storage_object_id, external_url")
      .in("document_id", docIds),
    folderIds.length > 0
      ? supabase
          .from("asset_folders")
          .select("id, name")
          .in("id", folderIds)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] }),
    supabase
      .from("asset_document_access")
      .select("document_id, folder_id, expires_at")
      .eq("profile_id", user.id),
  ]);

  const folderMap = new Map((foldersRes.data ?? []).map((f) => [f.id, f.name]));

  const expiryByDoc = new Map<string, string>();
  const expiryByFolder = new Map<string, string>();
  for (const a of accessRes.data ?? []) {
    if (!a.expires_at) continue;
    if (a.document_id) expiryByDoc.set(a.document_id, a.expires_at);
    if (a.folder_id) expiryByFolder.set(a.folder_id, a.expires_at);
  }

  const allVersions = versionsRes.data ?? [];
  const currentVerByDoc = new Map<
    string,
    { storageObjectId: string | null; externalUrl: string | null }
  >();
  for (const d of docs) {
    const match = allVersions.find(
      (v) => v.document_id === d.id && v.version_number === d.current_version
    );
    if (match) {
      currentVerByDoc.set(d.id, {
        storageObjectId: match.storage_object_id,
        externalUrl: match.external_url,
      });
    }
  }

  const storageIds = [
    ...new Set(
      [...currentVerByDoc.values()]
        .map((v) => v.storageObjectId)
        .filter((id): id is string => Boolean(id))
    ),
  ];

  const storageRes =
    storageIds.length > 0
      ? await supabase
          .from("storage_objects")
          .select("id, object_path, original_filename, size_bytes")
          .in("id", storageIds)
      : { data: [] };

  const storageMap = new Map((storageRes.data ?? []).map((s) => [s.id, s]));

  return docs.map((d) => {
    const ver = currentVerByDoc.get(d.id);
    const so = ver?.storageObjectId ? storageMap.get(ver.storageObjectId) : null;
    return {
      id: d.id,
      title: d.title,
      description: d.description,
      kind: d.kind,
      classification: d.classification,
      currentVersion: d.current_version,
      folderName: d.folder_id ? (folderMap.get(d.folder_id) ?? null) : null,
      filename: so?.original_filename ?? null,
      sizeBytes: so?.size_bytes ?? null,
      storageObjectPath: so?.object_path ?? null,
      externalUrl: ver?.externalUrl ?? null,
      expiresAt:
        expiryByDoc.get(d.id) ?? (d.folder_id ? (expiryByFolder.get(d.folder_id) ?? null) : null),
      updatedAt: d.updated_at,
    };
  });
}
