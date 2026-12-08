import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type StorageBucketName = 'brand-logos' | 'product-images';

/**
 * Extracts the bucket-relative object key from a Supabase Storage public URL.
 * Returns null for local seed paths, data URLs, or external URLs.
 */
export function extractStoragePathFromPublicUrl(
  url: string | null | undefined,
  bucket: StorageBucketName
): string | null {
  if (!url || !url.startsWith('http')) return null;

  try {
    const parsed = new URL(url);
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;

    const relativePath = parsed.pathname.slice(idx + marker.length);
    return relativePath ? decodeURIComponent(relativePath) : null;
  } catch {
    return null;
  }
}

/**
 * Deletes unused object keys from the specified Supabase Storage bucket.
 * Safely ignores local/non-storage URLs and runs in best-effort mode so
 * storage cleanup never blocks primary user workflows.
 */
export async function deleteStorageObjectsByUrls(
  bucket: StorageBucketName,
  urls: Array<string | null | undefined>
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || urls.length === 0) {
    return;
  }

  const paths = Array.from(
    new Set(
      urls
        .map((url) => extractStoragePathFromPublicUrl(url, bucket))
        .filter((p): p is string => Boolean(p))
    )
  );

  if (paths.length === 0) {
    return;
  }

  try {
    await supabase.storage.from(bucket).remove(paths);
  } catch {
    // Non-blocking storage cleanup
  }
}
