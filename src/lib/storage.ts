import { createClient } from "@/lib/supabase/client";

export async function uploadFile(params: {
  bucket: "client-files" | "os-photos" | "signatures" | "avatars" | "org-logos";
  organizationId: string;
  path: string;
  file: File | Blob;
  contentType?: string;
}): Promise<string> {
  const supabase = createClient();
  const fullPath = `${params.organizationId}/${params.path}`;

  const { error } = await supabase.storage
    .from(params.bucket)
    .upload(fullPath, params.file, {
      upsert: true,
      contentType: params.contentType ?? (params.file instanceof File ? params.file.type : undefined),
    });

  if (error) throw error;
  return fullPath;
}

export async function getSignedUrl(
  bucket: string,
  path: string,
  expiresIn = 3600,
): Promise<string | null> {
  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error) return null;
  return data.signedUrl;
}

export async function getPublicUrl(bucket: string, path: string): Promise<string> {
  const supabase = createClient();
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
