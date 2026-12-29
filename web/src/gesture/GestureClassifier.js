import { guestKey } from '../utils/GuestSlot.js';

// Cosine KNN on unit vectors, compatible with the original TF.js dataset.
const DIM = 63;
function unit(features) {
  if (features?.length !== DIM || !features.every(Number.isFinite)) return null;
  const norm = Math.hypot(...features);
  return norm ? Float32Array.from(features, v => v / norm) : null;
}

// Basic IndexedDB Promisified wrapper for model persistence
const DB_NAME = 'BataTakboGestureDB';
const STORE_NAME = 'models';
const MODEL_KEY = guestKey('custom_knn_v1');

async function getDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = (e) => {
      e.target.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveToIDB(data) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    db.close();
    const store = tx.objectStore(STORE_NAME);
    store.put(data, MODEL_KEY);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

async function loadFromIDB() {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    db.close();
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(MODEL_KEY);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function clearIDB() {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    db.close();
    const store = tx.objectStore(STORE_NAME);
    store.delete(MODEL_KEY);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export class GestureClassifier {
  samples = new Map();
  isLoaded = false;
  labels = ['up', 'down', 'left', 'right', 'idle'];
  K_VALUE = 4;

  async initialize() {
    await this.loadModel();
  }

  addExample(features, label) {
    const vector = unit(features);
    if (!vector || !this.labels.includes(label)) return;
    if (!this.samples.has(label)) this.samples.set(label, []);
    this.samples.get(label).push(vector);
  }

  getClassExampleCount() {
    return Object.fromEntries(Array.from(this.samples, ([label, rows]) => [label, rows.length]));
  }

  async predict(features) {
    const input = unit(features);
    const nearest = [];
    const best = new Map();
    if (input) for (const [label, rows] of this.samples) {
      for (const row of rows) {
        let score = 0;
        for (let i = 0; i < DIM; i++) score += input[i] * row[i];
        if (score > (best.get(label) ?? -Infinity)) best.set(label, score);
        if (nearest.length === this.K_VALUE && score <= nearest.at(-1).score) continue;
        nearest.push({ score, label });
        nearest.sort((a, b) => b.score - a.score);
        if (nearest.length > this.K_VALUE) nearest.pop();
      }
    }
    if (!nearest.length) return { label: 'idle', confidence: 1 };
    const votes = {};
    for (const { label } of nearest) votes[label] = (votes[label] || 0) + 1;
    const count = Math.max(...Object.values(votes));
    const winners = Object.keys(votes).filter(label => votes[label] === count);
    // Four votes can agree even on an unfamiliar pose or duplicated samples.
    // Reject distant inputs and near-ties across different directions.
    const winner = winners[0];
    const similarity = best.get(winner);
    best.delete(winner);
    if (winners.length !== 1 || similarity < 0.90 ||
        similarity - Math.max(...best.values()) < 0.005) {
      return { label: 'idle', confidence: 0 };
    }
    return { label: winner, confidence: count / nearest.length };
  }

  _dataset() {
    const dataset = {};
    for (const [label, rows] of this.samples) {
      dataset[label] = { shape: [rows.length, DIM], data: rows.flatMap(row => Array.from(row)) };
    }
    return dataset;
  }

  _restore(dataset) {
    const restored = new Map();
    for (const [label, { data, shape }] of Object.entries(dataset)) {
      if (!this.labels.includes(label) || !Array.isArray(data) || !data.length ||
          shape?.length !== 2 || shape[1] !== DIM || shape[0] * DIM !== data.length) {
        throw new Error('Invalid gesture dataset');
      }
      const rows = [];
      for (let i = 0; i < data.length; i += DIM) {
        const row = unit(data.slice(i, i + DIM));
        if (!row) throw new Error('Invalid gesture sample');
        rows.push(row);
      }
      restored.set(label, rows);
    }
    if (!restored.size) throw new Error('Empty gesture dataset');
    this.samples = restored;
    this.isLoaded = true;
  }

  async saveModel() {
    if (!this.samples.size) return false;
    await saveToIDB(JSON.stringify(this._dataset()));
    this.isLoaded = true;
    return true;
  }

  async loadModel() {
    try {
      const saved = await loadFromIDB();
      if (!saved) return false;
      this._restore(JSON.parse(saved));
      return true;
    } catch (error) {
      console.warn('Gesture model could not be restored', error);
      return false;
    }
  }

  async resetClass(label) {
    if (!this.samples.delete(label)) return;
    if (this.samples.size) await this.saveModel();
    else await this.resetModel();
  }

  async resetModel() {
    this.samples.clear();
    this.isLoaded = false;
    await clearIDB();
  }

  exportData() {
    const result = {};
    for (const [label, { shape, data }] of Object.entries(this._dataset())) {
      result[label] = data.map(v => Math.round(v * 10000) / 10000);
      result[label + '_shape'] = shape;
    }
    return result;
  }

  importData(data) {
    const dataset = {};
    for (const label of this.labels) {
      if (Object.hasOwn(data, label)) dataset[label] = { data: data[label], shape: data[label + '_shape'] };
    }
    this._restore(dataset);
  }
}
