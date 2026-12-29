// Score in integer fifths of a combo and twentieths of depth to avoid
// losing points to floating-point rounding just below an integer.
export function endlessPoints(base, combo, wave, multiplier = 1) {
  return Math.floor(base * Math.round(combo * 5) * (20 + wave) * multiplier / 100);
}

export function nextCombo(combo, hit, shield) {
  const steps = Math.round(combo * 5) + (hit ? (shield ? 0 : -10) : 1);
  return Math.min(25, Math.max(5, steps)) / 5;
}

export function chapterTotal(score, victory, hp, maxHp) {
  return score + (victory ? 5000 + (hp === maxHp ? 3000 : 0) : 0);
}
