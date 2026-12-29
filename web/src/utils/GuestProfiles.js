import { guest, guestKey, slots, switchGuest } from './GuestSlot.js';

export const avatarCount = 40;
export const avatarPath = n => '/assets/ui/User Profiles/Icons_' + String(n).padStart(2, '0') + '.png';
const profileKey = n => guestKey('bata_takbo_profile', n);

export function readProfile(n) {
  try {
    const data = JSON.parse(localStorage.getItem(profileKey(n)));
    if (typeof data?.name === 'string' && data.name.trim() && Number.isInteger(data.avatar)
        && data.avatar >= 1 && data.avatar <= avatarCount) return data;
  } catch { /* Corrupt or unavailable browser storage. */ }
  return null;
}

function newProfile(n) {
  let avatar = 1 + Math.floor(Math.random() * avatarCount);
  if (n === 1) {
    try {
      const preset = localStorage.getItem('bata_takbo_preset_avatar');
      for (let i = 1; i <= avatarCount; i++) if (preset === avatarPath(i)) avatar = i;
    } catch { /* This session can still play. */ }
  }
  let number = 1000 + Math.floor(Math.random() * 9000);
  const names = slots.map(slot => readProfile(slot)?.name?.toLowerCase());
  while (names.includes('guest_' + number)) number = number === 9999 ? 1000 : number + 1;
  return { name: 'Guest_' + number, avatar };
}

export const activeProfile = readProfile(guest) ?? newProfile(guest);
export let temporary = false;
try {
  if (!readProfile(guest)) localStorage.setItem(profileKey(guest), JSON.stringify(activeProfile));
} catch { temporary = true; }

export function saveProfile(name, avatar) {
  name = name.trim();
  if (!name || name.length > 20) throw new Error('Enter a name with 1 to 20 characters.');
  if (slots.some(n => n !== guest && readProfile(n)?.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('Another guest already uses that name.');
  }
  if (!Number.isInteger(avatar) || avatar < 1 || avatar > avatarCount) throw new Error('Choose an avatar.');
  try { localStorage.setItem(profileKey(guest), JSON.stringify({ name, avatar })); }
  catch { throw new Error('Enable browser storage to save your profile.'); }
  Object.assign(activeProfile, { name, avatar });
  temporary = false;
}

export function openGuest(n) {
  if (!slots.includes(n) || n === guest) return;
  if (!readProfile(n)) localStorage.setItem(profileKey(n), JSON.stringify(newProfile(n)));
  switchGuest(n);
}
