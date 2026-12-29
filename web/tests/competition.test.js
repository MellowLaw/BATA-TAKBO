import test from 'node:test';
import assert from 'node:assert/strict';
import { chapterTotal, endlessPoints, nextCombo } from '../src/game/Scoring.js';
import { GestureClassifier } from '../src/gesture/GestureClassifier.js';

test('normal chapter bonuses and full health', () => {
  const base = 5 * 1000 + 130 * 10;
  assert.equal(chapterTotal(base, false, 0, 6), 6300);
  assert.equal(chapterTotal(base, true, 5, 6), 11300);
  assert.equal(chapterTotal(base, true, 6, 6), 14300);
});

test('combo caps, drops and shields', () => {
  let combo = 1;
  for (let wave = 1; wave <= 25; wave++) combo = nextCombo(combo, false);
  assert.equal(combo, 5);
  assert.equal(nextCombo(2.2, true, true), 2.2);
  assert.equal(nextCombo(4.2, true, false), 2.2);
  assert.equal(nextCombo(1.2, true, false), 1);
});

test('wave, graze and sword arithmetic', () => {
  assert.equal(endlessPoints(100, nextCombo(1, false), 1), 126);
  assert.equal(endlessPoints(25, 1.4, 0), 35);
  assert.equal(endlessPoints(500, 1.6, 4), 960);
  assert.equal(endlessPoints(100, 5, 100, 2), 6000);
});

const vector = index => Array.from({ length: 63 }, (_, i) => i === index ? 1 : 0);
test('classifies all five poses and round-trips exported samples', async () => {
  const model = new GestureClassifier();
  for (const [i, label] of model.labels.entries()) {
    for (let j = 0; j < 200; j++) model.addExample(vector(i), label);
  }
  const copy = new GestureClassifier();
  copy.importData(JSON.parse(JSON.stringify(model.exportData())));
  for (const [i, label] of model.labels.entries()) {
    assert.deepEqual(await copy.predict(vector(i)), { label, confidence: 1 });
  }
  assert.throws(() => copy.importData({ up: [1], up_shape: [1,63] }));
  assert.equal(copy.getClassExampleCount().up, 200);
});

test('ties, missing hands and empty models stay neutral', async () => {
  const model = new GestureClassifier();
  assert.equal((await model.predict(vector(1))).label, 'idle');
  for (const label of ['left', 'right', 'left', 'right']) model.addExample(vector(1), label);
  assert.equal((await model.predict(vector(1))).label, 'idle');
  assert.equal((await model.predict([])).label, 'idle');
});

test('unfamiliar and ambiguous poses do not move the player', async () => {
  const model = new GestureClassifier();
  for (let i = 0; i < 8; i++) model.addExample(vector(0), 'up');
  assert.equal((await model.predict(vector(2))).label, 'idle');
  const similar = vector(0);
  similar[1] = 0.05;
  model.addExample(similar, 'right');
  assert.equal((await model.predict(vector(0))).label, 'idle');
  assert.equal((await model.predict(Array(63).fill(NaN))).label, 'idle');
});

test('guest saves retain legacy keys and separate all four slots', async () => {
  const { guestKey, slots } = await import('../src/utils/GuestSlot.js');
  for (const key of ['custom_knn_v1', 'bata_takbo_progress', 'bata_takbo_tutorial']) {
    assert.equal(guestKey(key, 1), key);
    assert.equal(new Set(slots.map(n => guestKey(key, n))).size, 4);
  }
});

test('editing a guest keeps the existing preset and progress, with unique local names', async t => {
  const saved = new Map([
    ['bata_takbo_preset_avatar', '/assets/ui/User Profiles/Icons_03.png'],
    ['bata_takbo_progress', 'existing progress'],
    ['bata_takbo_profile_guest_2', JSON.stringify({ name: 'PlayerTwo', avatar: 2 })]
  ]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value)
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const { activeProfile, readProfile, saveProfile } = await import('../src/utils/GuestProfiles.js');
  assert.match(activeProfile.name, /^Guest_\d{4}$/);
  assert.equal(activeProfile.avatar, 3);
  assert.throws(() => saveProfile('  ', 1));
  assert.throws(() => saveProfile('playertwo', 1));
  assert.throws(() => saveProfile('Player', 41));
  saveProfile('  Player  ', 40);
  assert.deepEqual(readProfile(1), { name: 'Player', avatar: 40 });
  assert.equal(readProfile(2).name, 'PlayerTwo');
  assert.equal(saved.get('bata_takbo_progress'), 'existing progress');
});
