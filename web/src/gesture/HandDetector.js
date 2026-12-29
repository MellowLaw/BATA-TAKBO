/**
 * HandDetector
 * Wraps MediaPipe Hands to process video frames and extract normalized landmarks.
 */
// Vite emits the installed MediaPipe runtime as static assets. Only load it on camera use.
const assets = import.meta.glob([
  '../../node_modules/@mediapipe/hands/*.{js,data,wasm,binarypb}',
  '../../node_modules/@mediapipe/hands/hand_landmark_lite.tflite'
], {
  query: '?url&no-inline', import: 'default', eager: true
});
const locateFile = name => assets['../../node_modules/@mediapipe/hands/' + name];

async function loadHands() {
  if (window.Hands) return;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = locateFile('hands.js');
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export class HandDetector {
  constructor(videoElement, canvasElement) {
    this.hands = null;
    this.frameId = null;
    this.bindElements(videoElement, canvasElement);
    this.lastLandmarks = [];
    this.onResultsCallback = null;
    this.showSkeleton = true;
    this.privacyMode = false;
  }

  bindElements(videoElement, canvasElement) {
    this.video = videoElement;
    this.canvas = canvasElement;
    this.ctx = canvasElement ? canvasElement.getContext('2d') : null;

    this.stop();
    this._frameInterval = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 50 : 33;
  }

  async initialize() {
    await loadHands();
    this.hands = new window.Hands({ locateFile });
    this.hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 0,          // Always use lite model — fast enough for KNN
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.5,
      selfieMode: true,
    });

    this.hands.onResults(this._onResults.bind(this)); // register ONCE

    await this.hands.initialize();
  }

  // CameraManager owns the only stream. Never queue inference behind a slow frame.
  start() {
    this.stop();
    const generation = this.generation;
    let last = -Infinity;
    const tick = async now => {
      if (generation !== this.generation) return;
      if (this.video.readyState >= 2 && !this.video.paused && now - last >= this._frameInterval) {
        last = now;
        try {
          await this.hands.send({ image: this.video });
        } catch (error) {
          console.warn('Hand tracking stopped', error);
          this.onResultsCallback?.([], false);
          return;
        }
      }
      if (generation === this.generation) this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  stop() {
    this.generation = (this.generation || 0) + 1;
    cancelAnimationFrame(this.frameId);
    this.frameId = null;
  }

  onResults(callback) {
    this.onResultsCallback = callback;
  }

  setPrivacyMode(isPrivate) {
    this.privacyMode = isPrivate;
  }

  setShowSkeleton(show) {
    this.showSkeleton = show;
  }

  _onResults(results) {
    // 1. Draw results visually (if canvas provided)
    if (this.ctx && this.canvas) {
      this.ctx.save();
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      // Privacy Mode: Draw black background covering actual video feed
      if (this.privacyMode) {
        this.ctx.fillStyle = '#0a0a1a'; // Match UI dark background
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      } else {
        // Draw real camera frame
        // selfieMode=true mirrors it naturally for us
        this.ctx.drawImage(results.image, 0, 0, this.canvas.width, this.canvas.height);
      }

      if (this.showSkeleton && results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        // Simple manual drawing for performance
        // (Alternatively use @mediapipe/drawing_utils, but writing manually avoids another dep)
        const landmarks = results.multiHandLandmarks[0];
        
        // Draw Connections
        this.ctx.strokeStyle = '#ff6b1a';
        this.ctx.lineWidth = 3;
        window.HAND_CONNECTIONS.forEach(pair => {
          const pt1 = landmarks[pair[0]];
          const pt2 = landmarks[pair[1]];
          if (!pt1 || !pt2) return;
          
          this.ctx.beginPath();
          // Map normalized coords back to canvas resolution
          this.ctx.moveTo(pt1.x * this.canvas.width, pt1.y * this.canvas.height);
          this.ctx.lineTo(pt2.x * this.canvas.width, pt2.y * this.canvas.height);
          this.ctx.stroke();
        });

        // Draw Landmarks
        this.ctx.fillStyle = '#ffd700';
        landmarks.forEach(pt => {
          if (!pt) return;
          this.ctx.beginPath();
          this.ctx.arc(pt.x * this.canvas.width, pt.y * this.canvas.height, 4, 0, 2 * Math.PI);
          this.ctx.fill();
        });
      }
      this.ctx.restore();
    }

    // 2. Process logic
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const landmarks = results.multiHandLandmarks[0];
      const normalizedFeatures = this.normalizeLandmarks(landmarks);
      this.lastLandmarks = normalizedFeatures;

      if (this.onResultsCallback) {
        this.onResultsCallback(normalizedFeatures, true);
      }
    } else {
      this.lastLandmarks = [];
      if (this.onResultsCallback) {
        this.onResultsCallback([], false);
      }
    }
  }

  /**
   * Translates to wrist origin and scales by hand size.
   * Flattens to a 1D array of 63 elements (x,y,z for 21 marks)
   */
  normalizeLandmarks(landmarks) {
    if (!landmarks || landmarks.length !== 21) return [];

    const wrist = landmarks[0];
    const indexBase = landmarks[5]; // approx hand width metric or distance along metacarpals

    // Calculate a rough scale for the hand (euclidean distance wrist to index base)
    const dx = indexBase.x - wrist.x;
    const dy = indexBase.y - wrist.y;
    const dz = indexBase.z - wrist.z;
    const scale = Math.sqrt(dx*dx + dy*dy + dz*dz) || 1; 

    const flatFeatures = [];
    for (let pt of landmarks) {
      flatFeatures.push((pt.x - wrist.x) / scale);
      flatFeatures.push((pt.y - wrist.y) / scale);
      flatFeatures.push((pt.z - wrist.z) / scale);
    }

    return flatFeatures;
  }
}
