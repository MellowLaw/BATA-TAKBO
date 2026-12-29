import { art } from '../utils/art.js';
/**
 * GameScreen — The bridge between the web UI and the Phaser Engine
 */
import { orientationManager } from '../utils/OrientationManager.js';
import { state } from '../utils/StateManager.js';
import { audioManager } from '../game/AudioManager.js';
import { ChapterLoadingScreen } from './ChapterLoadingScreen.js';
import { gestureController } from '../gesture/GestureController.js';

export const GameScreen = {
  render() {
    return `
      <div class="game-screen screen">
        ${ChapterLoadingScreen.render()}
        <div id="game-stage" style="position:absolute;left:50%;top:50%;transform-origin:center;">
        <div id="phaser-container" style="width: 100%; height: 100%;"></div>
        
        <!-- Live Camera feed overlay (positioned by HUDScene over the bottom-left box) -->
        <div class="game-screen__camera-pip" id="game-camera-pip" style="
          position: absolute; 
          bottom: 40px; 
          left: 40px;
          width: 200px;
          height: 200px;
          border: none;
          overflow: hidden;
          background: #000;
          z-index: 50;
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.5s ease;
        ">
          <video id="game-video" style="visibility:hidden; width: 100%; height: 100%; object-fit: contain;"></video>
          <canvas id="game-canvas" width="640" height="480" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: contain;"></canvas>
        </div>

        <!-- Timer Display (positioned by HUDScene) -->
        <div id="game-timer-dom" style="
          position: absolute; 
          top: 8px; 
          left: 60px;
          z-index: 50;
          padding: 4px 8px;
          font-family: 'VCR', monospace;
          font-size: 16px;
          color: #f0e6d3;
          pointer-events: none;
        ">00:00</div>

        <!-- DOM Pause button — sits above Phaser canvas, works reliably on mobile -->
        <button id="btn-pause-dom" style="
          position: absolute;
          top: 10px;
          left: 10px;
          z-index: 60;
          background: transparent;
          border: none;
          color: #f0e6d3;
          font-family: 'DungeonFont', sans-serif;
          font-size: 22px;
          padding: 12px 16px;
          cursor: pointer;
          min-width: 48px;
          min-height: 48px;
          line-height: 1;
          touch-action: manipulation;
        ">&#9612;&#9612;</button>

        </div>

        <div id="run-outcome" role="status" hidden></div>
        <div id="pause-menu" class="hidden" style="
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background-image: url('${art('/assets/ui/backgrounds/paused_background.png')}');
          background-size: cover;
          background-position: center;
          z-index: 100;
          display: flex;
          align-items: center;
          padding-left: 12%;
        ">
          <div class="pause-content" style="display: flex; flex-direction: column; align-items: flex-start; width: clamp(200px, 40vw, 450px); z-index: 2;">
            <h2 class="pause-title" style="font-family: 'DirtyHarold', sans-serif; font-size: clamp(3rem, 8vw, 8rem); color: white; margin-bottom: clamp(0.8rem, 2vh, 2rem); margin-left: 10px; text-shadow: 4px 4px 0px #000, 0 0 20px rgba(255,255,255,0.2); letter-spacing: 2px; line-height: 1;">PAUSED</h2>
            
            <div class="pause-btn-group" style="display: flex; flex-direction: column; align-items: flex-start; gap: 0.2rem; margin-bottom: clamp(0.8rem, 2vh, 2rem);">
              <button class="menu-btn" id="btn-resume" style="padding: 0.2rem 0 !important; padding-left: 0 !important; margin: 0 !important; text-align: left !important; font-size: clamp(1rem, 2.5vw, 1.5rem); color: white; text-shadow: 1px 1px 2px #000; letter-spacing: 1px; min-width: 0;">RESUME</button>
              <button class="menu-btn" id="btn-restart" style="padding: 0.2rem 0 !important; padding-left: 0 !important; margin: 0 !important; text-align: left !important; font-size: clamp(1rem, 2.5vw, 1.5rem); color: white; text-shadow: 1px 1px 2px #000; letter-spacing: 1px; min-width: 0;">RESTART</button>
              <button class="menu-btn" id="btn-quit" style="padding: 0.2rem 0 !important; padding-left: 0 !important; margin: 0 !important; text-align: left !important; font-size: clamp(1rem, 2.5vw, 1.5rem); color: white; text-shadow: 1px 1px 2px #000; letter-spacing: 1px; min-width: 0;">QUIT TO MENU</button>
            </div>

            <!-- Audio Toggles -->
            <div style="display: flex; gap: clamp(12px,3vw,28px); margin-bottom: clamp(0.6rem,1.5vh,1.2rem);">
              <button id="btn-pause-music" class="menu-btn" style="
                padding: 0.15rem 0.7rem !important; margin: 0 !important;
                font-family: var(--font-display); font-size: clamp(0.65rem,1.4vw,0.9rem);
                letter-spacing: 1px; border: 1.5px solid rgba(255,255,255,0.45);
                border-radius: 3px; color: white; background: transparent;
                min-width: 0; min-height: 0; line-height: 1.6;
                transition: color 0.2s, border-color 0.2s;
              ">♪ MUSIC: ON</button>
              <button id="btn-pause-sfx" class="menu-btn" style="
                padding: 0.15rem 0.7rem !important; margin: 0 !important;
                font-family: var(--font-display); font-size: clamp(0.65rem,1.4vw,0.9rem);
                letter-spacing: 1px; border: 1.5px solid rgba(255,255,255,0.45);
                border-radius: 3px; color: white; background: transparent;
                min-width: 0; min-height: 0; line-height: 1.6;
                transition: color 0.2s, border-color 0.2s;
              ">♪ SFX: ON</button>
            </div>

            <!-- Settings Panel -->
            <div class="pause-settings" style="width: 100%; max-width: 380px; display: flex; flex-direction: column; gap: var(--space-md); padding-left: 0;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                 <span style="color: white; font-family: var(--font-display); font-size: var(--text-sm); letter-spacing: 1px;">Gesture Sensitivity</span>
                 <span id="pause-val-sensitivity" style="color: white; font-family: var(--font-display); font-size: var(--text-sm); font-weight: bold;">${Math.round(state.get('settings').gesture.sensitivity * 100)}%</span>
              </div>
              <input type="range" class="slider" id="pause-slider-sensitivity" min="40" max="95" value="${Math.round(state.get('settings').gesture.sensitivity * 100)}" style="width: 100%;">
              
              <div style="display: flex; justify-content: space-between; align-items: center; margin-top: var(--space-xs);">
                 <span style="color: white; font-family: var(--font-display); font-size: var(--text-sm); letter-spacing: 1px;">Gesture Debounce</span>
                 <span id="pause-val-debounce" style="color: white; font-family: var(--font-display); font-size: var(--text-sm); font-weight: bold;">${state.get('settings').gesture.debounce}ms</span>
              </div>
              <input type="range" class="slider" id="pause-slider-debounce" min="50" max="300" step="10" value="${state.get('settings').gesture.debounce}" style="width: 100%;">
            </div>
          </div>
        </div>
      </div>
    `;
  },

  async onEnter(el, params) {
    const overlay = el.querySelector('#game-loading-overlay');
    const status = overlay.querySelector('#chapter-load-status');
    const progress = overlay.querySelector('#chapter-progress');
    const failed = () => {
      gestureController.stopCamera();
      overlay.innerHTML = '<p>Chapter download failed. Check your connection.</p><button class="menu-btn">Retry</button>';
      overlay.querySelector('button').onclick = () => window.__screenManager.navigate('game-screen', params, false);
    };
    // Leave Phaser out of the first menu download.
    let Phaser, GameScene, HUDScene;
    try {
      [Phaser, { GameScene }, { HUDScene }] = await Promise.all([
        import('phaser'), import('../game/GameScene.js'), import('../game/HUDScene.js')
      ]);
    } catch (error) {
      console.error('Game download failed', error);
      failed();
      return;
    }
    this.videoEl = el.querySelector('#game-video');
    this.canvasEl = el.querySelector('#game-canvas');
    this.pauseMenu = el.querySelector('#pause-menu');
    this.isPaused = false;
    
    // Set random loading tip for the overlay
    const tipEl = el.querySelector('#loading-tip-chapter');
    if (tipEl) {
      tipEl.textContent = ChapterLoadingScreen.tips[Math.floor(Math.random() * ChapterLoadingScreen.tips.length)];
    }

    this.unsubProgress = state.on('game:progress', fraction => {
      const percent = Math.min(99, Math.floor(100 * fraction));
      progress.value = percent;
      status.textContent = 'LOADING ' + percent + '%';
    });
    this.unsubFailure = state.on('game:load_failed', failed);
    let scenesReady = false;
    this.unsubGameReady = state.on('game:scene_created', () => {
      this.unsubProgress?.();
      this.unsubProgress = null;
      scenesReady = true;
      this._onWindowResize();
      this._pauseIfObscured?.();
      progress.value = 100;
      status.textContent = 'READY';
      overlay.style.pointerEvents = 'none';
      overlay.style.opacity = '0';
      setTimeout(() => overlay.remove(), 500);
    });

    const chapterId = params.chapterId || 1;
    this.chapterId = chapterId;
    // Remember run context so RESTART can reproduce the exact same mode
    this._runParams = {
      chapterId,
      character: params.character || state.get('selectedCharacter') || 'male',
      control: params.control || state.get('selectedControl') || 'keyboard',
      isTutorial: params.isTutorial || false,
      isPracticeTutorial: params.isPracticeTutorial || false,
      isEndless: params.isEndless || false
    };
    const isTutorial = this._runParams.isTutorial;
    const isPracticeTutorial = this._runParams.isPracticeTutorial;
    const isEndless = this._runParams.isEndless;
    const character = this._runParams.character;
    let control = this._runParams.control;
    state.set('selectedCharacter', character);
    state.set('selectedControl', control);

    // 1. Boot up ML Gestures only if gesture control was selected
    const pip = el.querySelector('#game-camera-pip');
    if (control === 'gesture') {
      status.textContent = 'STARTING CAMERA...';
      try {
        await gestureController.initialize(this.videoEl, this.canvasEl);
        await gestureController.startCamera();
      } catch (e) {
        gestureController.stopCamera();
        control = this._runParams.control = 'keyboard';
        state.set('selectedControl', control);
        pip.style.display = 'none';
        alert('Camera unavailable. Use WASD, arrow keys or the on-screen controls for this run.');
      }

      // Camera permission popup exits fullscreen — restore on next touch
      if (window.__scheduleRestoreFullscreen) window.__scheduleRestoreFullscreen();

      // 2. Adjust PiP view depending on settings
      const currentSettings = state.get('settings');
      if (!currentSettings.camera.showSkeleton && currentSettings.camera.privacyMode) {
        pip.style.display = 'none';
      }
    } else {
      // Keyboard/D-pad: hide camera PiP entirely
      if (pip) pip.style.display = 'none';
    }

    if (control === 'keyboard') {
      // Decode the controls before starting the first attack on a slow link.
      status.textContent = 'LOADING CONTROLS...';
      try {
        await Promise.all(['up', 'down', 'left', 'right'].map(dir => {
          const arrow = new Image();
          arrow.src = '/assets/ui/dpad/arrow-' + dir + '.png';
          return arrow.decode();
        }));
      } catch {
        failed();
        return;
      }
    }
    // One coordinate space for attacks, movement tweens, camera and touch controls.
    const stage = el.querySelector('#game-stage');
    const width = 1280, height = 720;
    stage.style.width = width + 'px';
    stage.style.height = height + 'px';
    this._onWindowResize = () => {
      const scale = Math.min(el.clientWidth / width, el.clientHeight / height);
      if (!scale) return;
      // Expand only the view. Movement and in-flight tweens stay in the
      // original coordinate system even when the browser chrome changes.
      const viewWidth = scenesReady ? Math.max(width, Math.ceil(el.clientWidth / scale)) : width;
      stage.style.width = viewWidth + 'px';
      stage.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
      if (scenesReady) {
        const extra = viewWidth - width;
        if (this.game.scale.width !== viewWidth) this.game.scale.resize(viewWidth, height);
        const scene = this.game.scene.getScene('GameScene');
        const hud = this.game.scene.getScene('HUDScene');
        // Keep the outer arrow clear of a phone edge or camera cutout.
        const side = hud.isPanelRight ? 'right' : 'left';
        const safe = parseFloat(getComputedStyle(stage).getPropertyValue('scroll-padding-' + side)) || 0;
        const inset = hud.isPracticeTutorial ? 0 : Math.min(extra, Math.ceil(Math.max(safe,
          matchMedia('(pointer: coarse)').matches ? 18 : 0) / scale));
        const boardShift = (extra + (hud.isPanelRight ? -inset : inset)) / 2;
        scene.cameras.main.setScroll(-boardShift, 0);
        const { panelImg, panelRect } = scene.grid;
        panelImg.setScale(Math.max(height / panelImg.height, (panelRect.w + extra) / panelImg.width));
        hud.layoutWideView(extra, inset);
        el.querySelector('#btn-pause-dom').style.translate = (hud.isPanelRight ? 0 : inset) + 'px 0';
      }
      this.game?.scale?.updateBounds();
    };
    this._onWindowResize();
    window.addEventListener('resize', this._onWindowResize);
    if (window.ResizeObserver) {
      this._containerObserver = new ResizeObserver(this._onWindowResize);
      this._containerObserver.observe(el);
    }
    const config = {
      type: Phaser.AUTO,
      parent: 'phaser-container',
      scale: { mode: Phaser.Scale.NONE, width, height },
      pixelArt: true,
      transparent: true,
      physics: {
        default: 'arcade',
        arcade: { debug: false }
      },
      scene: [] // Empty — we add scenes manually below
    };

    this.game = new Phaser.Game(config);

    // Add scenes manually ONCE with the correct data, preventing double-start
    this.game.events.on('ready', () => {
      this.game.scene.add('GameScene', GameScene, true, { chapterId, isTutorial, isPracticeTutorial, isEndless, character, control });
      this.game.scene.add('HUDScene', HUDScene, false);
      // GameScene.create() will call scene.launch('HUDScene') when ready
    });
    
    state.set('currentScreen', 'game');

    // 4. Bind UI Controls
    const domPauseBtn = el.querySelector('#btn-pause-dom');
    if (domPauseBtn) {
      domPauseBtn.addEventListener('click', () => state.emit('game:pause'));
    }

    this.unsubGamePause = state.on('game:pause', () => {
      if (this.isPaused || this.game?.scene.getScene('GameScene')?.isGameOver) return;
      if (domPauseBtn) domPauseBtn.style.display = 'none';
      this.togglePause(true);
    });
    this._pauseIfObscured = () => {
      if ((document.hidden || !orientationManager.isLandscape) &&
          this.game?.scene.getScene('GameScene')?.player) state.emit('game:pause');
    };
    orientationManager.onOrientationChange(this._pauseIfObscured);
    document.addEventListener('visibilitychange', this._pauseIfObscured);
    el.querySelector('#btn-resume').addEventListener('click', () => {
      if (domPauseBtn) domPauseBtn.style.display = '';
      this.togglePause(false);
    });

    // Wire up Pause Audio Toggles
    const btnPauseMusic = el.querySelector('#btn-pause-music');
    const btnPauseSfx   = el.querySelector('#btn-pause-sfx');

    const _savedMusicVol = { v: state.get('settings').audio.music };

    const _updateMusicBtn = () => {
      const off = state.get('settings').audio.music === 0;
      if (!btnPauseMusic) return;
      btnPauseMusic.textContent = off ? '♪ MUSIC: OFF' : '♪ MUSIC: ON';
      btnPauseMusic.style.color = off ? 'rgba(255,255,255,0.35)' : 'white';
      btnPauseMusic.style.borderColor = off ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.45)';
    };
    const _updateSfxBtn = () => {
      const off = state.get('settings').audio.muted;
      if (!btnPauseSfx) return;
      btnPauseSfx.textContent = off ? '♪ SFX: OFF' : '♪ SFX: ON';
      btnPauseSfx.style.color = off ? 'rgba(255,255,255,0.35)' : 'white';
      btnPauseSfx.style.borderColor = off ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.45)';
    };

    _updateMusicBtn();
    _updateSfxBtn();

    if (btnPauseMusic) {
      btnPauseMusic.addEventListener('click', () => {
        const s = state.get('settings');
        if (s.audio.music > 0) {
          _savedMusicVol.v = s.audio.music;
          s.audio.music = 0;
        } else {
          s.audio.music = _savedMusicVol.v > 0 ? _savedMusicVol.v : 0.7;
        }
        state.set('settings', s);
        state.saveSettings();
        audioManager.updateVolume();
        _updateMusicBtn();
      });
    }

    if (btnPauseSfx) {
      btnPauseSfx.addEventListener('click', () => {
        const s = state.get('settings');
        s.audio.muted = !s.audio.muted;
        state.set('settings', s);
        state.saveSettings();
        audioManager.setMuted(s.audio.muted);
        _updateSfxBtn();
      });
    }

    // Wire up Pause Menu Live Setting Sliders (only in full layout)
    const sensSlider = el.querySelector('#pause-slider-sensitivity');
    const sensVal = el.querySelector('#pause-val-sensitivity');
    if (sensSlider && sensVal) {
      sensSlider.addEventListener('input', (e) => {
          const raw = parseInt(e.target.value);
          sensVal.textContent = `${raw}%`;
          const s = state.get('settings');
          s.gesture.sensitivity = raw / 100;
          state.set('settings', s);
          state.saveSettings();
      });
    }

    const debSlider = el.querySelector('#pause-slider-debounce');
    const debVal = el.querySelector('#pause-val-debounce');
    if (debSlider && debVal) {
      debSlider.addEventListener('input', (e) => {
          const raw = parseInt(e.target.value);
          debVal.textContent = `${raw}ms`;
          const s = state.get('settings');
          s.gesture.debounce = raw;
          state.set('settings', s);
          state.saveSettings();
      });
    }
    
    // Restart/Quit buttons (with null checks for PracticeTutorial)
    const btnRestart = el.querySelector('#btn-restart');
    const btnQuit = el.querySelector('#btn-quit');
    if (btnRestart) {
      btnRestart.addEventListener('click', () => {
        // Reuse the full captured run context — restarting a tutorial or
        // practice run must not silently boot it as a normal lethal game.
        window.__screenManager.navigate('game-screen', { ...(this._runParams || { chapterId, character, control, isEndless }) }, false);
      });
    }
    if (btnQuit) {
      btnQuit.addEventListener('click', () => {
        window.__screenManager.navigate('main-menu', {}, false);
      });
    }
  },

  onLeave() {
    if (this._pauseIfObscured) {
      orientationManager.offOrientationChange(this._pauseIfObscured);
      document.removeEventListener('visibilitychange', this._pauseIfObscured);
      this._pauseIfObscured = null;
    }
    this.unsubProgress?.();
    this.unsubFailure?.();
    if (this.unsubGameReady) {
      this.unsubGameReady();
      this.unsubGameReady = null;
    }
    if (this.unsubGamePause) {
      this.unsubGamePause();
      this.unsubGamePause = null;
    }
    if (this.game) {
      audioManager.stopMusic();
      this.game.destroy(true);
      this.game = null;
    }
    if (this._containerObserver) {
      this._containerObserver.disconnect();
      this._containerObserver = null;
    }
    if (this._onWindowResize) {
      window.removeEventListener('resize', this._onWindowResize);
      this._onWindowResize = null;
    }
    if (state.get('selectedControl') === 'gesture') gestureController.stopCamera();
    state.set('currentScreen', null);
  },

  togglePause(shouldPause) {
    this.isPaused = shouldPause;
    const isCh1to3 = this.chapterId >= 1 && this.chapterId <= 3;
    
    if (shouldPause) {
      const scene = this.game?.scene.getScene('GameScene');
      if (scene) scene._heldGesture = null;
      this.pauseMenu.classList.remove('hidden');
      // Trigger entrance animation
      this.pauseMenu.classList.remove('animating-in');
      void this.pauseMenu.offsetWidth; // force reflow to restart animation
      this.pauseMenu.classList.add('animating-in');
      if (this.game) {
        this.game.scene.pause('GameScene');
        this.game.scene.pause('HUDScene');
      }
      if (isCh1to3) audioManager.pauseMusicWithFade(500);
    } else {
      gestureController.lastEmittedGesture = 'idle';
      this.pauseMenu.classList.add('hidden');
      this.pauseMenu.classList.remove('animating-in');
      if (this.game) {
        this.game.scene.resume('GameScene');
        this.game.scene.resume('HUDScene');
      }
      if (isCh1to3) audioManager.resumeMusicWithFade(500);
    }
  }
};
