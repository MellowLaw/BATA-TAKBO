/**
 * main.js — Application entry point
 * Initializes the screen manager and navigates to the main menu
 */
import './index.css';
import { ScreenManager } from './utils/ScreenManager.js';
import { state } from './utils/StateManager.js';
import { orientationManager } from './utils/OrientationManager.js';
import { GuestProfile } from './screens/GuestProfile.js';
import { MainMenu } from './screens/MainMenu.js';
import { ChapterSelect } from './screens/ChapterSelect.js';
import { CharacterSelect } from './screens/CharacterSelect.js';
import { ModeSelect } from './screens/ModeSelect.js';
import { Settings } from './screens/Settings.js';
import { GestureTraining } from './screens/GestureTraining.js';
import { HowToPlay } from './screens/HowToPlay.js';
import { About } from './screens/About.js';
import { GameScreen } from './screens/GameScreen.js';
import { ResultsScreen } from './screens/ResultsScreen.js';
import { gestureController } from './gesture/GestureController.js';

// Initialize screen manager
const screenManager = new ScreenManager('screen-container');

// Expose globally for screen button handlers
window.__screenManager = screenManager;
window.__gestureController = gestureController;

// Register all screens
screenManager.register('main-menu', MainMenu);
screenManager.register('profile-screen', GuestProfile);
screenManager.register('chapter-select', ChapterSelect);
screenManager.register('character-select', CharacterSelect);
screenManager.register('mode-select', ModeSelect);
screenManager.register('settings', Settings);
screenManager.register('gesture-training', GestureTraining);
screenManager.register('how-to-play', HowToPlay);
screenManager.register('about', About);
screenManager.register('game-screen', GameScreen);
screenManager.register('results-screen', ResultsScreen);

async function init() {
  // The menu does not depend on a camera or a saved model.
  await screenManager.navigate('main-menu', {}, false);
  const title = document.getElementById('main-title-img');
  if (title) await title.decode().catch(() => {});

  // Hide loading overlay
  const loadingOverlay = document.getElementById('loading-overlay');
  if (loadingOverlay) {
    loadingOverlay.classList.add('hidden');
    setTimeout(() => loadingOverlay.remove(), 600);
  }

}

// Prevent default mobile behaviors
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('gesturechange', e => e.preventDefault());

// Global click sound
const clickAudio = new Audio('/assets/audio/click_sound.mp3');
clickAudio.volume = 0.5; // Optional: set a reasonable volume
document.addEventListener('click', (e) => {
  const target = e.target.closest('button, .menu-btn, .back-btn, .ch-flip-wrapper');
  if (target && !target.classList.contains('dpad-btn') && !target.closest('.game-dpad')) {
    const audio = state.get('settings').audio;
    clickAudio.volume = audio.muted ? 0 : audio.master * audio.sfx * 0.5;
    clickAudio.currentTime = 0;
    clickAudio.play().catch(() => {});
  }
});

// Global mobile tap fix — forward touchend to click for all interactive elements
// This eliminates the 300ms delay and tap-cancellation on mobile browsers
(function mobileTapFix() {
  const SELECTORS = 'button, .menu-btn, .back-btn, .gesture-dir-btn, .ch-flip-wrapper, .cs-item, .leaderboard-tab, .char-option, #icon-profile, .main-menu__logout-btn, .toggle';
  let touchMoved = false;

  document.addEventListener('touchstart', () => { touchMoved = false; }, { passive: true });
  document.addEventListener('touchmove',  () => { touchMoved = true;  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (touchMoved) return;
    const target = e.target.closest(SELECTORS);
    if (!target) return;
    // Only preventDefault on the matched target to avoid swallowing unrelated clicks
    e.preventDefault();
    target.click();
  }, { passive: false });
})();

// Global hover sound
const hoverAudio = new Audio('/assets/audio/hovering_sound.mp3');
hoverAudio.volume = 0.5;
document.addEventListener('mouseover', (e) => {
  const target = e.target.closest('button, .menu-btn, .back-btn, .ch-flip-wrapper');
  if (target) {
    if (!e.relatedTarget || !target.contains(e.relatedTarget)) {
      const audio = state.get('settings').audio;
      hoverAudio.volume = audio.muted ? 0 : audio.master * audio.sfx * 0.5;
      hoverAudio.currentTime = 0;
      hoverAudio.play().catch(() => {});
    }
  }
});

// Handle back button / escape
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.repeat || screenManager.transitioning) return;
  if (screenManager.activeScreenName === 'game-screen') {
    if (screenManager.activeScreen.isPaused) document.getElementById('btn-resume')?.click();
    else if (screenManager.activeScreen.game?.scene.getScene('GameScene')?.player) state.emit('game:pause');
  } else if (screenManager.canGoBack()) screenManager.back();
});

// Double-tap anywhere to toggle fullscreen
(function doubleTapFullscreen() {
  if (!document.fullscreenEnabled) return;

  // Show a one-time hint overlay when the app first opens (mobile only)
  const isTouchDevice = () => window.matchMedia('(hover: none)').matches;
  let showHint = false;
  try {
    if (isTouchDevice() && !sessionStorage.getItem('fs_hint_shown')) {
      sessionStorage.setItem('fs_hint_shown', '1');
      showHint = true;
    }
  } catch { /* Embedded browsers can disable storage. Keep fullscreen available. */ }
  if (showHint) {
    const hint = document.createElement('div');
    hint.id = 'fs-hint';
    hint.innerHTML = `
      <div style="
        position: fixed; inset: 0; z-index: 99999;
        background: rgba(0,0,0,0.72);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
        display: flex; flex-direction: column;
        align-items: center; justify-content: center;
        gap: 0.75rem;
        animation: fsFadeIn 0.5s ease forwards;
        pointer-events: none;
      ">
        <p style="
          font-family: 'GigaSaturn', sans-serif;
          font-size: clamp(1rem, 3vw, 1.4rem);
          color: white; letter-spacing: 3px;
          text-shadow: 0 2px 8px rgba(0,0,0,0.8);
          text-align: center; margin: 0; line-height: 1.5;
        ">DOUBLE-TAP<br>FOR FULLSCREEN</p>
      </div>
    `;
    // Inject keyframe if not already present
    if (!document.getElementById('fs-hint-style')) {
      const s = document.createElement('style');
      s.id = 'fs-hint-style';
      s.textContent = `
        @keyframes fsFadeIn { from { opacity:0; } to { opacity:1; } }
        @keyframes fsFadeOut { from { opacity:1; } to { opacity:0; } }
      `;
      document.head.appendChild(s);
    }
    document.body.appendChild(hint);
    // Fade out and remove after 2.5s
    setTimeout(() => {
      const inner = hint.querySelector('div');
      if (inner) inner.style.animation = 'fsFadeOut 0.6s ease forwards';
      setTimeout(() => hint.remove(), 650);
    }, 2500);
  }

  // Double-tap anywhere that isn't an interactive element to toggle fullscreen
  const BLOCK_FS = [
    'button', 'a', 'input', 'select', 'textarea',
    '[role="button"]',
    '.menu-btn', '.back-btn', '.gesture-dir-btn', '.dpad-btn',
    '.cs-item', '.ch-flip-wrapper',
    '.leaderboard-tab', '.htp-slide',
    '.dialogue-box', '.dialogue-box__buttons',
    '.tutorial-overlay',
    '#icon-profile', '#btn-logout',
    '#webcam-canvas',
    '#gesture-recording-hint', '#fs-hint', '#fs-lost-toast',
    // UI images that aren't backgrounds
    '.main-menu__title', '.cs-portrait', '.cs-ctrl-icon',
    '.dpad-arrow-icon',
  ].join(', ');

  let lastTap = 0;
  const DOUBLE_TAP_MS = 300;

  // Called when fullscreen is lost (camera popup, etc.) — re-enable double-tap recovery
  // This does NOT add a single-tap handler; it just clears the flag so normal double-tap works.
  const markFullscreenNeedsRestore = () => {
    // No-op placeholder — normal onTap double-tap logic handles restoration
    // This function exists so callers have a hook to know restore was attempted
  };

  // Expose globally so GestureTraining and GameScreen can call it after startCamera()
  window.__scheduleRestoreFullscreen = markFullscreenNeedsRestore;

  const requestFS = () => {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
      // Blocked after popup — show hint again so user can double-tap to retry
      try { sessionStorage.removeItem('fs_hint_shown'); } catch { /* Optional hint. */ }
    });
  };

  const onTap = (e) => {
    // If mobileTapFix already handled this touch (a button was tapped), skip
    if (e.defaultPrevented) return;
    // Block if tapped on or inside any interactive / UI element
    if (e.target.closest(BLOCK_FS)) return;

    const now = Date.now();
    if (now - lastTap < DOUBLE_TAP_MS) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        requestFS();
      }
      lastTap = 0;
    } else {
      lastTap = now;
    }
  };

  // When fullscreen exits unexpectedly (system popup, back gesture, etc.)
  // show a small persistent toast so user knows they can double-tap to restore
  let _fsToast = null;
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      if (_fsToast) return;
      _fsToast = document.createElement('button');
      _fsToast.id = 'fs-lost-toast';
      _fsToast.textContent = '⛶  Tap to go fullscreen';
      _fsToast.style.cssText = `
        position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
        background: rgba(0,0,0,0.88); color: white; border: 1px solid rgba(255,255,255,0.25);
        padding: 10px 22px; border-radius: 20px; cursor: pointer;
        font-family: 'GigaSaturn', sans-serif;
        font-size: clamp(0.6rem, 2vw, 0.82rem);
        letter-spacing: 2px; z-index: 99999;
        pointer-events: auto; white-space: nowrap;
        animation: fsFadeIn 0.3s ease forwards;
      `;
      _fsToast.addEventListener('click', () => {
        requestFS();
      });
      _fsToast.addEventListener('touchend', (e) => {
        e.preventDefault();
        requestFS();
      }, { passive: false });
      document.body.appendChild(_fsToast);
    } else {
      // Fullscreen restored — remove toast if visible
      if (_fsToast) { _fsToast.remove(); _fsToast = null; }
    }
  });

  document.addEventListener('touchend', onTap, { passive: true });
})();

// PWA: Register service worker & install prompt tracking
window.deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.deferredPrompt = e;
  window.dispatchEvent(new CustomEvent('pwa-installable'));
});

// Reset deferredPrompt if app is installed
window.addEventListener('appinstalled', () => {
  window.deferredPrompt = null;
  window.dispatchEvent(new CustomEvent('pwa-installed'));
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .catch(err => console.warn('SW registration failed:', err));
  });
}

// Offline Detection & Premium Banner UI
function initOfflineDetector() {
  let offlineBanner = null;

  function showBanner(isOffline) {
    if (offlineBanner) {
      offlineBanner.remove();
      offlineBanner = null;
    }

    offlineBanner = document.createElement('div');
    offlineBanner.id = 'network-status-banner';
    
    if (isOffline) {
      offlineBanner.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; gap: 10px;">
          <span style="color: #ffb703; font-size: 1.2rem;">⚠️</span>
          <span><strong>Offline Mode</strong> — Only previously loaded assets may be available.</span>
        </div>
      `;
      offlineBanner.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0;
        background: rgba(26, 18, 10, 0.95);
        color: #e4cfc0;
        border-bottom: 2px solid #ffb703;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
        padding: 12px 24px;
        text-align: center;
        font-family: 'Outfit', sans-serif;
        font-size: clamp(0.75rem, 2.5vw, 0.9rem);
        z-index: 999999;
        transform: translateY(-100%);
        transition: transform 0.4s cubic-bezier(0.1, 0.9, 0.2, 1);
        pointer-events: auto;
      `;
    } else {
      offlineBanner.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; gap: 10px;">
          <span style="color: #2ec4b6; font-size: 1.2rem;">✓</span>
          <span>Connection Restored — Online features active!</span>
        </div>
      `;
      offlineBanner.style.cssText = `
        position: fixed; top: 0; left: 0; right: 0;
        background: rgba(10, 26, 18, 0.95);
        color: #e4cfc0;
        border-bottom: 2px solid #2ec4b6;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
        padding: 12px 24px;
        text-align: center;
        font-family: 'Outfit', sans-serif;
        font-size: clamp(0.75rem, 2.5vw, 0.9rem);
        z-index: 999999;
        transform: translateY(-100%);
        transition: transform 0.4s cubic-bezier(0.1, 0.9, 0.2, 1);
        pointer-events: auto;
      `;
    }

    document.body.appendChild(offlineBanner);

    // Trigger sliding animation
    requestAnimationFrame(() => {
      offlineBanner.style.transform = 'translateY(0)';
    });

    if (!isOffline) {
      // Auto-hide online banner after 3 seconds
      setTimeout(() => {
        if (offlineBanner) {
          offlineBanner.style.transform = 'translateY(-100%)';
          setTimeout(() => {
            if (offlineBanner) {
              offlineBanner.remove();
              offlineBanner = null;
            }
          }, 400);
        }
      }, 3000);
    }
  }

  window.addEventListener('offline', () => showBanner(true));
  window.addEventListener('online', () => showBanner(false));

  if (!navigator.onLine) {
    showBanner(true);
  }
}

// Start the app
initOfflineDetector();
init();
