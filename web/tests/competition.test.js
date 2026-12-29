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
