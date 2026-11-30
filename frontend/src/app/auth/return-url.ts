export function internalReturnUrl(value: string | null): string | null {
  if (!value || !value.startsWith('/') || /^\/(?:[\/\\]|%(?:2f|5c))/i.test(value) ||
      /[\\\u0000-\u0020\u007f]/.test(value)) return null;

  // Resolve dot segments before checking that the browser would remain on the same origin.
  const base = 'https://melories.invalid';
  try {
    const url = new URL(value, base);
    if (url.origin !== base || /^\/(?:\/|%(?:2f|5c))/i.test(url.pathname)) return null;
    return value;
  } catch {
    return null;
  }
}
