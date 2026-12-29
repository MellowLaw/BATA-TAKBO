// Vite provides the generated variants only for packaged builds.
export function art(url) {
  if (typeof __PHONE_ART__ === 'undefined' || !matchMedia(__PHONE_QUERY__).matches) return url;
  return __PHONE_ART__[url] || url;
}
