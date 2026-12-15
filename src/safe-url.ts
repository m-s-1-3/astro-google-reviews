/** Returns the URL when it is an absolute http(s) URL, otherwise `undefined`.
 *
 *  Data from the service or from a site's own source ends up in `href` and
 *  `src`; `javascript:`, `data:`, relative and broken values must not.
 */
export const safeHttpUrl = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    return /^https?:\/\//i.test(trimmed) && (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname ? trimmed : undefined;
  } catch {
    return undefined;
  }
};
