const fingerprints = new WeakMap<File, Promise<string>>();

export function trackFingerprint(file: File): Promise<string> {
  const cached = fingerprints.get(file);
  if (cached) return cached;

  const fingerprint = (async () => {
    if (!crypto.subtle || file.size > 100 * 1024 * 1024) return '';
    const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  })();
  fingerprints.set(file, fingerprint);
  return fingerprint;
}
