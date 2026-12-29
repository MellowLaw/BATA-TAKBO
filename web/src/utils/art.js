// Vite provides the generated variants only for packaged builds.
export function art(url) {
  if (typeof __PHONE_ART__ === 'undefined' || !matchMedia(__PHONE_QUERY__).matches) return url;
  return __PHONE_ART__[url] || url;
}

export function dpadIcon(dir, pressed = false) {
  const key = dir + (pressed ? '-pressed' : '');
  return typeof __DPAD_IMAGES__ === 'undefined'
    ? '/assets/ui/dpad/arrow-' + key + '.png'
    : __DPAD_IMAGES__[key];
}
