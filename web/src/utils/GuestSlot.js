// Capture once per page so another tab switching slots cannot redirect a save.
export const slots = [1, 2, 3, 4];
const key = 'bata_takbo_active_guest';
export const guest = (() => {
  try {
    const slot = Number(localStorage.getItem(key));
    if (slots.includes(slot)) return slot;
  } catch { /* Storage may be restricted in embedded browsers. */ }
  return 1;
})();

// Guest 1 keeps the original progress and IndexedDB model keys.
export function guestKey(name, slot = guest) {
  return slot === 1 ? name : name + '_guest_' + slot;
}

export function switchGuest(slot) {
  if (!slots.includes(slot) || slot === guest) return;
  localStorage.setItem(key, String(slot));
  // Recreate all state, gesture buffers and camera resources together.
  location.reload();
}
