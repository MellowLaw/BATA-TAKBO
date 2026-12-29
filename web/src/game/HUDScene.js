import * as Phaser from 'phaser';
import { state } from '../utils/StateManager.js';
import { audioManager } from './AudioManager.js';

export class HUDScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HUDScene' });
  }

  init(data) {
    this.chapterId = data.chapterId;
    this.character = data.character || 'male';
    this.control = data.control || 'keyboard';
    this.isPracticeTutorial = data.isPracticeTutorial || false;
    this.isInfMode = data.isEndless || data.isInfMode || false;
    this.elapsed = 0;
  }

  create() {
    const { width, height } = this.scale;

    // ========== PRACTICE TUTORIAL: Simplified layout ==========
    if (this.isPracticeTutorial) {
      this._createPracticeTutorialLayout(width, height);
      state.emit('game:scene_created');
      return;
    }

    // ========== REGULAR GAME: Full layout with side panel ==========
    const settings = state.get('settings');
    this.panelPosition = settings?.display?.panelPosition || 'left';
    this.isPanelRight = this.panelPosition === 'right';

    const panelWidth = Math.max(width < 768 ? 160 : 250, Math.min(450, width * 0.28));
    this.panelWidth = panelWidth;

    // Calculate positions based on panel side
    const panelX = this.isPanelRight ? width - panelWidth : 0;
    const panelEdgeX = this.isPanelRight ? width - panelWidth : panelWidth;
    const gameAreaX = this.isPanelRight ? 0 : panelWidth;

    // ========== SIDE PANEL BACKGROUND ==========
    this.panelBg = this.add.image(panelX, 0, 'left_panel_bg');
    this.panelBg.setOrigin(0, 0);
    this.panelBg.setDisplaySize(panelWidth, height);
    this.panelBg.setDepth(0);

    // Panel divider line (keep for visual separation)
    this.panelDivider = this.add.graphics();
    this.panelDivider.lineStyle(4, 0x201c11, 1);
    this.panelDivider.beginPath();
    this.panelDivider.moveTo(panelEdgeX, 0);
    this.panelDivider.lineTo(panelEdgeX, height);
    this.panelDivider.strokePath();

    // Panel position indicator (small label at bottom corner)
    const positionLabelX = this.isPanelRight ? width - 8 : 8;
    this.panelPositionLabel = this.add.text(positionLabelX, height - 20, `PANEL: ${this.panelPosition.toUpperCase()}`, {
      fontFamily: 'VCR', fontSize: '10px', color: '#666'
    }).setOrigin(this.isPanelRight ? 1 : 0, 0.5).setDepth(1);

    // ========== TOP BAR (moved to top of Grid panel) ==========
    const topBarX = gameAreaX + 40;
    const topBarY = 28;

    // Scale top-bar text based on available width
    const isSmall = width < 600;
    const pauseFontSize = isSmall ? '16px' : '24px';
    const labelFontSize = isSmall ? '11px' : '16px';
    const valueFontSize = isSmall ? '18px' : '26px';
    const heartScale   = isSmall ? 1.8 : 3.0;
    const heartSpacing = isSmall ? 24 : 36;

    // In INF mode squeeze 4 columns into the top bar; in normal mode keep 2
    const gameAreaW = width - panelWidth;
    // Hearts occupy ~(heartSpacing*3 + margin) on the right
    const heartsW = heartSpacing * 3 + (isSmall ? 20 : 60);
    const usableW = gameAreaW - heartsW - (isSmall ? 80 : 120); // space after topBarX offset
    const cols = this.isInfMode ? 4 : 2;
    const colStep = Math.floor(usableW / cols);
    const timeOffsetX  = isSmall ? 60 : 80;
    const scoreOffsetX = timeOffsetX + colStep;
    const waveOffsetX  = scoreOffsetX + colStep;
    const speedOffsetX = waveOffsetX + colStep;

    // TIME
    this._topBarLabels = [];
    this._topBarLabels.push(this.add.text(topBarX + timeOffsetX, topBarY - 12, 'TIME:', {
      fontFamily: 'VCR', fontSize: labelFontSize, color: '#a89b8c'
    }).setDepth(20));
    this.timerText = this.add.text(topBarX + timeOffsetX, topBarY + 6, '00:00', {
      fontFamily: 'VCR', fontSize: valueFontSize, color: '#f0e6d3'
    }).setDepth(20);

    // Score
    this._topBarLabels.push(this.add.text(topBarX + scoreOffsetX, topBarY - 12, 'SCORE:', {
      fontFamily: 'VCR', fontSize: labelFontSize, color: '#a89b8c'
    }).setDepth(20));
    this.scoreText = this.add.text(topBarX + scoreOffsetX, topBarY + 6, '0', {
      fontFamily: 'VCR', fontSize: valueFontSize, color: '#ffd700'
    }).setDepth(20);

    // WAVE + COMBO — INF/Endless mode only, in top bar
    if (this.isInfMode) {
      this._topBarLabels.push(this.add.text(topBarX + waveOffsetX, topBarY - 12, 'WAVE:', {
        fontFamily: 'VCR', fontSize: labelFontSize, color: '#a89b8c'
      }).setDepth(20));
      this.infWaveText = this.add.text(topBarX + waveOffsetX, topBarY + 6, '0', {
        fontFamily: 'VCR', fontSize: valueFontSize, color: '#00cfff'
      }).setDepth(20);

      this._topBarLabels.push(this.add.text(topBarX + speedOffsetX, topBarY - 12, 'COMBO:', {
        fontFamily: 'VCR', fontSize: labelFontSize, color: '#a89b8c'
      }).setDepth(20));
      this.infComboText = this.add.text(topBarX + speedOffsetX, topBarY + 6, '1.0x', {
        fontFamily: 'VCR', fontSize: valueFontSize, color: '#ff9900'
      }).setDepth(20);
    }

    // Remember top-bar style so the resize relayout mirrors create() exactly
    this._topBar = { isSmall, heartScale, heartSpacing, topBarY, labelFontSize, valueFontSize };

    // Hearts (top-right of game area, consistent regardless of panel position)
    this.hearts = [];
    const heartStartX = gameAreaX + gameAreaW - (isSmall ? 20 : 60) - (2 * heartSpacing);
    for (let i = 0; i < 3; i++) {
      const heart = this.add.sprite(heartStartX + (i * heartSpacing), topBarY + 6, 'ui_buttons', 147);
      heart.setScale(heartScale).setOrigin(0.5, 0.5).setDepth(20);
      this.hearts.push(heart);
    }

    // Buff-timer strip (populated via GameScene buff:add/update/remove events)
    this._buffStripParts = [];
    this._setupBuffStrip();

    // ========== BOSS DISPLAY BOX ==========
    const boxPadX = 24;
    const bossBoxW = panelWidth - boxPadX * 2;
    // When panel is on right, we need to adjust the X position
    const bossBoxBaseX = this.isPanelRight ? panelX + boxPadX : boxPadX;

    // Chapter Title and description headers
    let bossName = `CHAPTER ${this.chapterId}`;
    let bossTitle = "";

    if (this.isInfMode) {
      // Endless mode: show chapter-specific endless title
      const chapterBossName = this.chapterId === 1 ? 'MANANANGGAL' : this.chapterId === 2 ? 'BUNGISNGIS' : 'KATAW';
      bossName = `CHAPTER ${this.chapterId}`;
      bossTitle = `${chapterBossName} ENDLESS MODE`;
    } else if (this.chapterId == 1) {
      bossName = "SI IMELDA";
      bossTitle = "ANG UNANG MANANANGGAL";
    } else if (this.chapterId == 2) {
      bossName = "BUNGISNGIS";
      bossTitle = "ANG HIGANTENG SIKLOP";
    } else if (this.chapterId == 3) {
      bossName = "KATAW";
      bossTitle = "ABYSSAL SIREN";
    }

    // Scale boss name/subtitle to fit bossBoxW (actual usable text width) - BIGGER sizes
    const bossNamePx    = bossBoxW < 160 ? 18 : bossBoxW < 200 ? 24 : bossBoxW < 250 ? 28 : 34;
    const bossTitlePx   = bossBoxW < 160 ? 12 : bossBoxW < 200 ? 14 : bossBoxW < 250 ? 16 : 18;
    const bossNameSize  = `${bossNamePx}px`;
    const bossTitleSize = `${bossTitlePx}px`;

    // Stack from top bar: name → subtitle → hp bar → boss box (with padding)
    const textGap   = 8;
    const bossNameY = topBarY + 35;                              // just below top bar
    const bossTitleY = bossNameY + bossNamePx + textGap;
    const hpBarY     = bossTitleY + bossTitlePx + textGap + 8;  // +8 extra gap before HP bar
    const bossBoxY   = hpBarY + 28 + 12;                       // 28 = hp bar height, 12 = gap before frame

    const remainingHeight = height - bossBoxY;
    // On small screens give the boss box less room so camera/dpad fits
    const bossBoxRatio = height < 500 ? 0.28 : height < 650 ? 0.32 : 0.38;
    const bossBoxH = Math.floor(remainingHeight * bossBoxRatio);

    // Border only (background is now the panel image)
    this.bossBoxBorder = this.add.graphics();
    this.bossBoxBorder.lineStyle(3, 0x100c04, 1);
    this.bossBoxBorder.strokeRect(bossBoxBaseX, bossBoxY, bossBoxW, bossBoxH);

    // Live layout record — the resize relayout reads and updates these
    this._bossBox = { w: bossBoxW, h: bossBoxH, baseX: bossBoxBaseX, y: bossBoxY };

    // Main Title (Giga Saturn) - CENTERED
    this.bossNameText = this.add.text(bossBoxBaseX + bossBoxW / 2, bossNameY, bossName, {
      fontFamily: 'GigaSaturn', fontSize: bossNameSize, color: '#ffd700', align: 'center',
      wordWrap: { width: bossBoxW, useAdvancedWrap: true }
    }).setOrigin(0.5, 0);

    // Subtitle - CENTERED
    this.bossTitleText = this.add.text(bossBoxBaseX + bossBoxW / 2, bossTitleY, bossTitle, {
      fontFamily: 'VCR', fontSize: bossTitleSize, color: '#f0e6d3', align: 'center',
      wordWrap: { width: bossBoxW, useAdvancedWrap: true }
    }).setOrigin(0.5, 0);

    // *** BOSS ANIMATED SPRITE — rendered HERE in HUDScene so it's visible ***
    // GameScene preloads the idle portrait for the first frame.
    const bossCenterX = bossBoxBaseX + bossBoxW / 2;
    const bossCenterY = bossBoxY + bossBoxH / 2;

    // Chapter checks
    const isCh1 = this.chapterId === 1;
    const isCh2 = this.chapterId === 2;
    const isCh3 = this.chapterId === 3;

    // Create boss animations + sprite + HP bar (shown in all modes)
    if (!this.anims.exists('anim_boss_idle')) {
      this.anims.create({
        key: 'anim_boss_idle',
        frames: isCh1 ? this.anims.generateFrameNumbers('boss_idle', { start: 0, end: 54 })
                      : isCh2 ? this.anims.generateFrameNumbers('boss_idle', { start: 0, end: 24 })
                      : isCh3 ? this.anims.generateFrameNumbers('boss_idle', { start: 0, end: 33 })
                      : this.anims.generateFrameNumbers('boss_idle'),
        frameRate: 24,
        repeat: -1
      });
      if (!isCh1 && !isCh2 && !isCh3) {
        this.anims.create({
          key: 'anim_boss_attack',
          frames: this.anims.generateFrameNumbers('boss_cast'),
          frameRate: 10,
          repeat: 0
        });
      }
    }
    // Only the portrait changes during an ultimate. Keep the idle portrait
    // until its alternate animation arrives, without delaying attack cues.
    const ultimate = {
      1: ['boss_ult_attack', '/assets/entity/boss/chapter1/chapter-1-attack-sprite.png', 336, 189, 56],
      2: ['boss_ch2_ult_attack', '/assets/entity/boss/chapter2/chapter-2-attack-sprite.png', 672, 378, 35],
      3: ['boss_ch3_ult_attack', '/assets/entity/boss/chapter3/chapter-3-attack-sprite.png', 672, 378, 29]
    }[this.chapterId];
    if (ultimate) {
      const [key, url, frameWidth, frameHeight, end] = ultimate;
      const register = () => {
        if (!this.textures.exists(key) || this.anims.exists('anim_' + key)) return;
        this.anims.create({
          key: 'anim_' + key,
          frames: this.anims.generateFrameNumbers(key, { start: 0, end }),
          frameRate: 12, repeat: 0
        });
      };
      if (this.textures.exists(key)) register();
      else {
        this.load.once('complete', register);
        this.load.spritesheet(key, url, { frameWidth, frameHeight });
        this.load.start();
      }
    }

    // Create boss sprite with fallback if texture fails to load
    let hasBossTexture = this.textures.exists('boss_idle');
    if (hasBossTexture) {
      this.bossSprite = this.add.sprite(bossCenterX, bossCenterY, 'boss_idle');
    } else {
      console.warn('[HUDScene] boss_idle texture not found, creating placeholder');
      this.bossSprite = this.add.rectangle(bossCenterX, bossCenterY, bossBoxW - 20, bossBoxH - 20, 0x444444);

      // Listen for texture load to replace placeholder
      this.textures.on('add', (key) => {
        if (key === 'boss_idle' && this.bossSprite && this.bossSprite.type === 'Rectangle') {
          this.bossSprite.destroy();
          this.bossSprite = this.add.sprite(bossCenterX, bossCenterY, 'boss_idle');
          this.bossSprite.setOrigin(0.5, 0.5);
          updateBossScale();
          if (this.anims.exists('anim_boss_idle')) {
            this.bossSprite.play('anim_boss_idle');
          }
        }
      });
    }
    this.bossSprite.setOrigin(0.5, 0.5);

    const updateBossScale = () => {
      if (!this.bossSprite || !this.bossSprite.setScale) return;
      const w = this.bossSprite.width || 122;
      const h = this.bossSprite.height || 110;
      const boxW = this._bossBox ? this._bossBox.w : bossBoxW;
      const boxH = this._bossBox ? this._bossBox.h : bossBoxH;
      const fitScale = Math.min((boxW - 10) / w, (boxH - 10) / h);
      this.bossSprite.setScale(fitScale);
    };
    this._updateBossScale = updateBossScale;

    updateBossScale();

    // Only register animation events if bossSprite supports them (not a placeholder)
    if (hasBossTexture && this.bossSprite.on) {
      // Revert to idle after attacking (ch2+)
      this.bossSprite.on('animationcomplete-anim_boss_attack', () => {
        if (hasBossTexture && this.bossSprite.setTexture) this.bossSprite.setTexture('boss_idle');
        updateBossScale();
        if (hasBossTexture && this.anims.exists('anim_boss_idle') && this.bossSprite.play) this.bossSprite.play('anim_boss_idle');
      });

      // Revert to idle after ult attack (ch1)
      this.bossSprite.on('animationcomplete-anim_boss_ult_attack', () => {
        if (hasBossTexture && this.bossSprite.setTexture) this.bossSprite.setTexture('boss_idle');
        updateBossScale();
        if (hasBossTexture && this.anims.exists('anim_boss_idle') && this.bossSprite.play) this.bossSprite.play('anim_boss_idle');
      });

      // Revert to idle after ult attack (ch2)
      this.bossSprite.on('animationcomplete-anim_boss_ch2_ult_attack', () => {
        if (hasBossTexture && this.bossSprite.setTexture) this.bossSprite.setTexture('boss_idle');
        updateBossScale();
        if (hasBossTexture && this.anims.exists('anim_boss_idle') && this.bossSprite.play) this.bossSprite.play('anim_boss_idle');
      });

      // Revert to idle after ult attack (ch3)
      this.bossSprite.on('animationcomplete-anim_boss_ch3_ult_attack', () => {
        if (hasBossTexture && this.bossSprite.setTexture) this.bossSprite.setTexture('boss_idle');
        updateBossScale();
        if (hasBossTexture && this.anims.exists('anim_boss_idle') && this.bossSprite.play) this.bossSprite.play('anim_boss_idle');
      });
    }

    // Play animation only if it exists and sprite supports it
    if (hasBossTexture && this.anims.exists('anim_boss_idle') && this.bossSprite.play) {
      this.bossSprite.play('anim_boss_idle');
    }

    // Boss Frame Overlay
    this.bossFrameOverlay = this.add.image(bossBoxBaseX + bossBoxW / 2, bossBoxY + bossBoxH / 2, 'boss_frame');
    this.bossFrameOverlay.setOrigin(0.5, 0.5);
    this.bossFrameOverlay.setDisplaySize(bossBoxW, bossBoxH);
    this.bossFrameOverlay.setDepth(15);
    this.playBossAttack = () => {
      if (this.chapterId === 1 || this.chapterId === 2 || this.chapterId === 3) return;
      if (!this.bossSprite || !this.bossSprite.play) return;
      if (hasBossTexture && this.textures.exists('boss_cast')) this.bossSprite.setTexture('boss_cast');
      if (updateBossScale) updateBossScale();
      if (this.anims.exists('anim_boss_attack')) this.bossSprite.play('anim_boss_attack');
    };

    this.playBossUltAttack = () => {
      // Guard: skip if bossSprite is a placeholder (no animation support)
      if (!this.bossSprite || !this.bossSprite.play) return;

      if (this.chapterId === 1) {
        if (hasBossTexture && this.textures.exists('boss_ult_attack')) this.bossSprite.setTexture('boss_ult_attack');
        updateBossScale();
        if (this.anims.exists('anim_boss_ult_attack')) this.bossSprite.play('anim_boss_ult_attack');
      } else if (this.chapterId === 2) {
        if (hasBossTexture && this.textures.exists('boss_ch2_ult_attack')) this.bossSprite.setTexture('boss_ch2_ult_attack');
        updateBossScale();
        if (this.anims.exists('anim_boss_ch2_ult_attack')) this.bossSprite.play('anim_boss_ch2_ult_attack');
      } else if (this.chapterId === 3) {
        if (hasBossTexture && this.textures.exists('boss_ch3_ult_attack')) this.bossSprite.setTexture('boss_ch3_ult_attack');
        updateBossScale();
        if (this.anims.exists('anim_boss_ch3_ult_attack')) this.bossSprite.play('anim_boss_ch3_ult_attack');
      }
    };



    // ========== HP BAR ==========
    {
    const HP_BAR_FRAMES = 50;
    const hpBarScaleY = 2.2;
    const hpBarScaleX = Math.min(3, (bossBoxW - 8) / 64);
    // In endless mode, center the HP bar; otherwise left-align it
    const hpBarX = (this.chapterId === 4 || this.isInfMode)
      ? bossBoxBaseX + bossBoxW / 2 - (64 * hpBarScaleX) / 2  // centered
      : bossBoxBaseX;  // left-aligned
    this.hpBarSprite = this.add.sprite(hpBarX, hpBarY + 8, 'boss_hp_bar', 0);
    this.hpBarSprite.setOrigin(0, 0.5);
    this.hpBarSprite.setScale(hpBarScaleX, hpBarScaleY);
    this.hpBarSprite.setDepth(10);
    this.hpBarSprite.setFrame(0);
    this._hpBarFrames = HP_BAR_FRAMES;
    this._hpBarMaxHp = 1;
    this._hpBarCurrent = 1;
    this._hpBarState = 0;
    const hpTextSize = bossBoxW < 200 ? '11px' : '13px';
    
    if (this.chapterId === 4 || this.isInfMode) {
      // In endless mode, hide the HP text completely (boss is immortal)
      this.bossHpText = null;
    } else {
      // Initial placeholder text — actual HP will update from boss data (in thousands format)
      this.bossHpText = this.add.text(bossBoxBaseX + (64 * hpBarScaleX) + 8, hpBarY + 8, '5,000/5,000', {
        fontFamily: 'VCR', fontSize: hpTextSize, color: '#f0e6d3', align: 'left'
      }).setOrigin(0, 0.5).setDepth(11);
    }
    }

    // ========== CAMERA BOX or D-PAD — based on control method ==========
    const camStartY = bossBoxY + bossBoxH + 8;
    const availCamH = height - camStartY - 8;
    const targetCamH = Math.floor(bossBoxW * 0.75);
    const camBoxH = Math.min(targetCamH, availCamH);
    const camBoxY = camStartY + Math.floor((availCamH - camBoxH) / 2);

    if (this.control === 'keyboard') {
      // ── D-PAD (on-screen arrow buttons) ──────────────────────────────────
      // Use the full panel, including the boss frame's horizontal margins.
      this._buildDpad(panelX + 3, camStartY, panelWidth - 6, availCamH);
    } else {
      // ── CAMERA PiP (gesture mode) ────────────────────────────────
      // Background is now the side panel image

      // Position the live camera PiP to fill the reserved camera box area
      const pip = document.getElementById('game-camera-pip');
      if (pip) {
        pip.style.left = `${bossBoxBaseX + 2}px`;
        pip.style.top = `${camBoxY + 2}px`;
        pip.style.width = `${bossBoxW - 4}px`;
        pip.style.height = `${camBoxH - 4}px`;
        pip.style.bottom = 'auto';
        pip.style.borderRadius = '0px';
        pip.style.border = 'none';
        pip.style.boxShadow = 'none';
        pip.style.opacity = '1';

        let overlay = document.getElementById('cam-eye-overlay');
        if (!overlay) {
          overlay = document.createElement('img');
          overlay.id = 'cam-eye-overlay';
          overlay.src = '/assets/ui/game-ui/eye-camera.png';
          overlay.style.position = 'absolute';
          overlay.style.pointerEvents = 'none';
          overlay.style.zIndex = '51';
          pip.parentNode.appendChild(overlay);
        }
        overlay.style.left = pip.style.left;
        overlay.style.top = pip.style.top;
        overlay.style.width = pip.style.width;
        overlay.style.height = pip.style.height;
        overlay.style.display = pip.style.display;
      }
    }

    // Hide duplicate DOM timer (we use Phaser text)
    const domTimer = document.getElementById('game-timer-dom');
    if (domTimer) domTimer.style.display = 'none';

    // Listen for boss attack events from GameScene
    const gameScene = this.scene.get('GameScene');
    if (gameScene) {
      if (!this.isInfMode) this.updateBossHp(gameScene.boss.hp, gameScene.boss.maxHp);
      gameScene.events.on('boss:healed', (current, max) => this.updateBossHp(current, max));
      gameScene.events.on('boss:attack', () => this.playBossAttack());
      gameScene.events.on('boss:damaged', (current, max) => {
        this.updateBossHp(current, max);
        this.playBossDamageVfx();
      });
      gameScene.events.on('boss:died', () => this.onBossDied());
      gameScene.events.on('boss:timestop', (isStopped) => {
        if (!this.bossSprite) return;
        if (isStopped) {
          if (this.bossSprite.setTint) this.bossSprite.setTint(0x00aaff); // Freeze frosty blue
          if (this.bossSprite.anims) this.bossSprite.anims.pause();
        } else {
          if (this.bossSprite.clearTint) this.bossSprite.clearTint();
          if (this.bossSprite.anims) this.bossSprite.anims.resume();
        }
      });
      gameScene.events.on('player:health_changed', (hp) => this.updateLives(hp));
    }

    // ========== BLOOD SCREEN OVERLAY (game area) ==========
    // Semi-transparent so grid/projectiles/player remain visible beneath it.
    // Depth 5 keeps it above the grid background but below all HUD controls (depth 20).
    this.bloodOverlay = this.add.image(gameAreaX, 0, 'blood_screen_2left');
    this.bloodOverlay.setOrigin(0, 0);
    this.bloodOverlay.setDisplaySize(width - panelWidth, height);
    this.bloodOverlay.setDepth(5);
    this.bloodOverlay.setAlpha(0); // hidden until needed
    this.charmNotice = this.add.text(0, height / 2, 'CONTROLS\nINVERTED', {
      fontFamily: 'GigaSaturn', fontStyle: 'bold', fontSize: '32px',
      color: '#ff77cc', align: 'center', stroke: '#100009', strokeThickness: 6,
      backgroundColor: '#190914', padding: { x: 6, y: 6 }
    }).setOrigin(0.5).setDepth(30).setVisible(false);
    state.emit('game:scene_created');

  }

  layoutWideView(extra, inset) {
    if (this.isPracticeTutorial) {
      this.cameras.main.scrollX = -extra / 2;
      this.practiceBg.setScale(Math.max(this.scale.width / this.practiceBg.width,
        this.scale.height / this.practiceBg.height));
      this.practiceShade.displayWidth = this.scale.width;
      return;
    }

    // The panel stays flush with its selected edge. Space the top bar
    // across the remaining area, preserving the original 16:9 positions.
    const shift = this.isPanelRight ? extra - inset : inset;
    this.panelBg.x = this.isPanelRight ? this.game.config.width - this.panelWidth : -inset;
    this.panelBg.displayWidth = this.panelWidth + inset;
    this.cameras.main.scrollX = -shift;
    const start = this.isPanelRight ? 0 : inset;
    const room = extra - inset;
    const move = (item, fraction) => {
      item.baseX ??= item.x;
      item.x = item.baseX + start + Math.round(room * fraction) - shift;
    };
    const values = [this.timerText, this.scoreText, this.infWaveText, this.infComboText];
    this._topBarLabels.forEach((label, i) => {
      const fraction = i / this._topBarLabels.length;
      move(label, fraction);
      move(values[i], fraction);
    });
    this.hearts.forEach(heart => move(heart, 1));
    this.bloodOverlay.x = this.isPanelRight ? -shift : this.panelWidth;
    this.bloodOverlay.displayWidth = this.scale.width - this.panelWidth - inset;
    const board = this.scene.get('GameScene').grid;
    const margin = (this.bloodOverlay.displayWidth - board.boardWidth) / 2;
    const edge = this.isPanelRight ? -shift : this.game.config.width + room;
    this.charmNotice.x = edge + (this.isPanelRight ? 1 : -1) * margin / 2;
    this.charmNotice.setScale(Math.min(1.35, (margin - 16) / this.charmNotice.width));
    for (const id of ['game-dpad', 'game-camera-pip', 'cam-eye-overlay']) {
      const element = document.getElementById(id);
      if (element) element.style.translate = shift + 'px 0';
    }
  }

  _buildDpad(boxX, boxY, boxW, boxH) {
    // Remove any pre-existing d-pad
    const existing = document.getElementById('game-dpad');
    if (existing) existing.remove();

    const dpad = document.createElement('div');
    dpad.id = 'game-dpad';
    dpad.className = 'game-dpad';
    dpad.style.left = `${boxX}px`;
    dpad.style.top = `${boxY}px`;
    dpad.style.width = `${boxW}px`;
    dpad.style.height = `${boxH}px`;

    const arrows = [
      { dir: 'up',    cls: 'dpad-up'    },
      { dir: 'left',  cls: 'dpad-left'  },
      { dir: 'right', cls: 'dpad-right' },
      { dir: 'down',  cls: 'dpad-down'  },
    ];

    arrows.forEach(({ dir, cls }) => {
      const btn = document.createElement('button');
      btn.className = `dpad-btn ${cls}`;
      btn.setAttribute('aria-label', dir);

      const img = document.createElement('img');
      img.className = 'dpad-arrow-icon';
      img.src = `/assets/ui/dpad/arrow-${dir}.png`;
      img.draggable = false;
      btn.appendChild(img);

      // Fetch the pressed state before the first tap.
      new Image().src = '/assets/ui/dpad/arrow-' + dir + '-pressed.png';
      dpad.appendChild(btn);
    });

    let pointer = null, active = null, first, repeat;
    const game = this.scene.get('GameScene');
    // A direction change during a step must survive until the tween finishes.
    let queued = null;
    const flushTurn = () => {
      if (queued && !game.player.isMoving) {
        const direction = queued;
        queued = null;
        game.player.move(direction);
      }
    };
    this.events.on('update', flushTurn);
    const press = btn => {
      if (active === btn) return;
      clearTimeout(first);
      clearInterval(repeat);
      if (active) {
        active.classList.remove('dpad-btn--active');
        active.firstChild.src = '/assets/ui/dpad/arrow-' + active.getAttribute('aria-label') + '.png';
      }
      active = btn;
      queued = null;
      if (!btn) return;
      const dir = btn.getAttribute('aria-label');
      btn.classList.add('dpad-btn--active');
      btn.firstChild.src = '/assets/ui/dpad/arrow-' + dir + '-pressed.png';
      const fire = () => game.player.move(dir);
      audioManager.play('sfx_dpad_click', { volume: 0.5 });
      if (game.player.isMoving && !game.player.vineInput) queued = dir;
      else fire();
      first = setTimeout(() => { fire(); repeat = setInterval(fire, 160); }, 300);
    };
    const release = () => {
      pointer = null;
      queued = null;
      press(null);
    };
    dpad.addEventListener('pointerdown', e => {
      if (pointer !== null || e.button !== 0) return;
      e.preventDefault();
      pointer = e.pointerId;
      dpad.setPointerCapture(pointer);
      press(e.target.closest('.dpad-btn'));
    });
    dpad.addEventListener('pointermove', e => {
      if (pointer !== e.pointerId) return;
      const btn = document.elementFromPoint(e.clientX, e.clientY)?.closest('.dpad-btn');
      press(btn && dpad.contains(btn) ? btn : null);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      dpad.addEventListener(type, e => { if (e.pointerId === pointer) release(); });
    }
    this.events.once('shutdown', () => {
      this.events.off('update', flushTurn);
      release();
    });
    this.events.once('destroy', release);
    this.events.on('pause', release);

    const gameContainer = document.getElementById('game-stage');
    if (gameContainer) gameContainer.appendChild(dpad);
  }

  playBossAttack() {
    if (!this.bossSprite || !this.bossSprite.play) return;
    if (this.chapterId === 1 || this.chapterId === 2 || this.chapterId === 3 || this.isInfMode) return;
    this.bossSprite.play('anim_boss_attack');
    this.bossSprite.once('animationcomplete', () => {
      if (this.bossSprite && this.bossSprite.play) this.bossSprite.play('anim_boss_idle');
    });
  }

  playBossDamageVfx() {
    if (!this.bossSprite) return;

    if (this.chapterId === 1) {
      // Chapter 1 specific boss damage VFX
      const explosion = this.add.sprite(this.bossSprite.x, this.bossSprite.y, 'eye_explosion');
      explosion.setScale(3.0).setDepth(200);
      explosion.play('anim_eye_explosion');
      explosion.once('animationcomplete', () => explosion.destroy());
    } else {
      // Universal fallback for Chapter 2+
      if (!this.anims.exists('anim_generic_damage')) {
        this.anims.create({
          key: 'anim_generic_damage',
          frames: this.anims.generateFrameNumbers('fx_damage'),
          frameRate: 20,
          repeat: 0
        });
      }
      const splat = this.add.sprite(this.bossSprite.x, this.bossSprite.y, 'fx_damage');
      splat.setScale(3.0).setDepth(200);
      splat.play('anim_generic_damage');
      splat.once('animationcomplete', () => splat.destroy());
    }

    // ── White-flash hit indicator ──────────────────────────────────────
    // Cancel any in-flight tint timer so rapid hits never stack/get stuck.
    if (this._tintTimer) {
      this._tintTimer.remove(false);
      this._tintTimer = null;
    }

    // Immediately flash the villain portrait white (if sprite supports tint)
    if (this.bossSprite.setTint) this.bossSprite.setTint(0xffffff);

    // Clear after a short 150ms — quick, snappy, never lingers
    this._tintTimer = this.time.delayedCall(150, () => {
      if (this.bossSprite && this.bossSprite.clearTint) this.bossSprite.clearTint();
      this._tintTimer = null;
    });
  }

  onBossDied() {
    if (!this.bossSprite) return;
    if (this.bossSprite.setTint) this.bossSprite.setTint(0xff0000);
    this.tweens.add({
      targets: this.bossSprite,
      scaleX: 0, scaleY: 0, alpha: 0,
      duration: 500
    });
  }

  updateScore(score) {
    if (this.scoreText) this.scoreText.setText(`${score}`);
  }

  updateInfWave(waveNum, combo, speed) {
    if (this.infWaveText) this.infWaveText.setText(`${waveNum}`);
    // Update combo + speed display
    if (this.infComboText) {
      const comboStr = combo !== undefined ? `${combo.toFixed(1)}x` : '1.0x';
      const speedStr = speed !== undefined ? ` [${speed.toFixed(2)}x spd]` : '';
      this.infComboText.setText(`${comboStr}${speedStr}`);
      const comboColor = (combo || 1) >= 4.0 ? '#ff2200' : (combo || 1) >= 3.0 ? '#ff6600' : (combo || 1) >= 2.0 ? '#ffcc00' : '#ff9900';
      this.infComboText.setColor(comboColor);
      this.tweens.add({
        targets: this.infComboText,
        scaleX: 1.3, scaleY: 1.3,
        duration: 100, yoyo: true, ease: 'Back.easeOut'
      });
    }
    // Subtle pop on the wave counter
    if (this.infWaveText) {
      this.tweens.add({
        targets: this.infWaveText,
        scaleX: 1.15, scaleY: 1.15,
        duration: 80, yoyo: true, ease: 'Power2'
      });
    }
  }

  updateLives(lives) {
    if (!this.hearts) return;
    for (let i = 0; i < 3; i++) {
      // Frame indexes: 147 (full), 146 (half), 145 (empty)
      let frame = 145;
      let isHalf = false;
      if (lives >= (i + 1) * 2) {
        frame = 147;
      } else if (lives === (i * 2) + 1) {
        frame = 146;
        isHalf = true;
      }
      if (this.hearts[i]) {
        this.hearts[i].setFrame(frame);
        // Flip half-heart horizontally to fix inverted appearance
        this.hearts[i].setFlipX(isHalf);
      }
    }

    // Blood screen overlay: show the correct image based on remaining HP
    if (this.bloodOverlay) {
      if (lives <= 1) {
        // half heart left
        this.bloodOverlay.setTexture('blood_screen_halfleft').setAlpha(0.55);
      } else if (lives === 2) {
        // 1 full heart left
        this.bloodOverlay.setTexture('blood_screen_1left').setAlpha(0.5);
      } else if (lives === 3) {
        // 1.5 hearts left
        this.bloodOverlay.setTexture('blood_screen_1_5left').setAlpha(0.45);
      } else if (lives === 4) {
        // 2 hearts left
        this.bloodOverlay.setTexture('blood_screen_2left').setAlpha(0.4);
      } else {
        // > 4 HP — hide overlay
        this.bloodOverlay.setAlpha(0);
      }
    }
  }

  updateBossHp(current, max) {
    if (!this.hpBarSprite) return;

    const tookDamage = current < this._hpBarCurrent;
    this._hpBarMaxHp = max;
    this._hpBarCurrent = current;

    const ratio = Math.max(0, current / max);

    // 8 damage states (each 6 frames), plus state 0 (base full HP, 2 frames)
    const maxStates = 8;
    // ratio 1.0 -> 0, ratio 0.0 -> 8
    const newState = Math.min(maxStates, Math.floor((1 - ratio) * (maxStates + 1)));
    // Wait, let's map ratio precisely: 
    // If ratio > 0.875 -> state 0, ratio 0.75-0.875 -> state 1...
    // Actually Math.round((1 - ratio) * maxStates) maps evenly.
    const mappedState = Math.round((1 - ratio) * maxStates);

    if (this._hpBarState !== mappedState || tookDamage) {
      if (mappedState === 0) {
        // Base state (frames 0 and 1)
        if (tookDamage) {
          const animKey = 'anim_hp_state_0';
          if (!this.anims.exists(animKey)) {
            this.anims.create({
              key: animKey,
              frames: this.anims.generateFrameNumbers('boss_hp_bar', { start: 0, end: 1 }),
              frameRate: 10,
              repeat: 0
            });
          }
          this.hpBarSprite.play(animKey);
        } else {
          this.hpBarSprite.setFrame(0);
        }
      } else {
        // Decrement states 1 to 8
        // State 1 = frames 2 to 7. State 8 = frames 44 to 49.
        const startFrame = (mappedState - 1) * 6 + 2;
        const endFrame = startFrame + 5;
        const animKey = 'anim_hp_state_' + mappedState;

        if (!this.anims.exists(animKey)) {
          this.anims.create({
            key: animKey,
            frames: this.anims.generateFrameNumbers('boss_hp_bar', { start: startFrame, end: endFrame }),
            frameRate: 15,
            repeat: 0
          });
        }
        this.hpBarSprite.play(animKey);
      }
      this._hpBarState = mappedState;
    }

    if (this.bossHpText) {
      // Show boss HP in thousands format (5 HP = 5000)
      const currentHp = Math.ceil(current) * 1000;
      const maxHp = Math.ceil(max) * 1000;
      this.bossHpText.setText(`${currentHp.toLocaleString()}/${maxHp.toLocaleString()}`);
    }
  }

  update(time, delta) {
    const game = this.scene.get('GameScene');
    this.elapsed = game?.runMs ?? this.elapsed;
    this.charmNotice?.setVisible(!!game?.player?.isCharmed && !game.isGameOver);
    const seconds = Math.floor(this.elapsed / 1000);
    const minutes = Math.floor(seconds / 60);
    const displaySecs = seconds % 60;
    if (this.timerText) {
      this.timerText.setText(`${minutes.toString().padStart(2, '0')}:${displaySecs.toString().padStart(2, '0')}`);
    }
    this._updateBuffStrip();
  }

  /**
   * Buff-timer strip: compact "SPD 4 · SHLD ✓" readout under the hearts,
   * fed by GameScene's buff:add / buff:update / buff:remove scene events.
   */
  _setupBuffStrip() {
    this._buffs = new Map(); // id -> { label, color, endAt|null }
    const gameScene = this.scene.get('GameScene');
    if (!gameScene) return;
    this._onBuffAdd = (b) => {
      if (!b || !b.id) return;
      this._buffs.set(b.id, {
        label: b.label || '?',
        color: b.color || '#ffffff',
        // durationMs null/0 = lasts until consumed (no countdown)
        endAt: b.durationMs ? this.elapsed + b.durationMs : null
      });
      this._renderBuffStrip();
    };
    this._onBuffUpdate = (b) => {
      if (this._buffs.has(b?.id)) {
        this._buffs.get(b.id).label = b.label || this._buffs.get(b.id).label;
        this._renderBuffStrip();
      }
    };
    this._onBuffRemove = (id) => {
      this._buffs.delete(id);
      this._renderBuffStrip();
    };
    gameScene.events.on('buff:add', this._onBuffAdd, this);
    gameScene.events.on('buff:update', this._onBuffUpdate, this);
    gameScene.events.on('buff:remove', this._onBuffRemove, this);
    this.events.once('shutdown', () => {
      gameScene.events.off('buff:add', this._onBuffAdd, this);
      gameScene.events.off('buff:update', this._onBuffUpdate, this);
      gameScene.events.off('buff:remove', this._onBuffRemove, this);
    });
  }

  _renderBuffStrip() {
    // One small text object per buff (Phaser core text can't do multi-color
    // runs in a single object) — laid out left-to-right under the hearts.
    this._buffStripParts.forEach(t => t.destroy());
    this._buffStripParts = [];

    const entries = [];
    for (const b of this._buffs.values()) {
      const label = b.endAt ? `${b.label} ${Math.max(1, Math.ceil((b.endAt - this.elapsed) / 1000))}` : `${b.label} ✓`;
      entries.push({ label, color: b.color });
    }
    if (entries.length === 0) return;

    const w = this.game.config.width;
    const pw = this.panelWidth - this.cameras.main.scrollX;
    const gameAreaX = this.isPanelRight ? 0 : pw;
    let cursorX = gameAreaX + 40;
    const y = 58;
    const fontSize = w < 600 ? '11px' : '13px';

    entries.forEach((e, i) => {
      if (i > 0) {
        const sep = this.add.text(cursorX, y, ' · ', {
          fontFamily: 'VCR', fontSize, color: '#666666'
        }).setOrigin(0, 0.5).setDepth(20);
        cursorX += sep.width + 2;
        sep.setScrollFactor(0);
        this._buffStripParts.push(sep);
      }
      const t = this.add.text(cursorX, y, e.label, {
        fontFamily: 'VCR', fontSize, color: e.color, stroke: '#000000', strokeThickness: 3
      }).setOrigin(0, 0.5).setDepth(20);
      cursorX += t.width + 4;
      t.setScrollFactor(0);
      this._buffStripParts.push(t);
    });
  }

  _updateBuffStrip() {
    if (!this._buffs || this._buffs.size === 0) return;
    // Re-render once per second-ish while any timed buff ticks down
    let needsRender = false;
    for (const b of this._buffs.values()) {
      if (b.endAt) { needsRender = true; break; }
    }
    if (needsRender && !this._lastBuffTick) this._lastBuffTick = 0;
    const nowSec = Math.floor(this.elapsed / 500);
    if (needsRender && nowSec !== this._lastBuffTick) {
      this._lastBuffTick = nowSec;
      this._renderBuffStrip();
    }
  }

  /**
   * Creates a simplified layout for practice tutorial
   * - Full screen background (chapter select bg)
   * - No left panel (no boss display, no camera/dpad)
   * - Grid centered
   * - Minimal UI
   */
  _createPracticeTutorialLayout(width, height) {
    // ========== FULL SCREEN BACKGROUND ==========
    // Use chapter select background (neutral, no spoilers)
    const bg = this.add.image(width / 2, height / 2, 'left_panel_bg');
    this.practiceBg = bg;
    bg.setDisplaySize(width, height);
    bg.setDepth(0);

    // Dark overlay for better contrast with grid
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x0a0a1a, 0.4);
    this.practiceShade = overlay;
    overlay.setDepth(1);

    // ========== TOP BAR (centered, minimal) ==========
    // Practice mode label at top center
    this.add.text(width / 2, 15, 'PRACTICE MODE', {
      fontFamily: 'VCR', fontSize: '12px', color: '#a89b8c', letterSpacing: 2
    }).setOrigin(0.5, 0).setDepth(20);

    // Hide DOM elements
    const domTimer = document.getElementById('game-timer-dom');
    if (domTimer) domTimer.style.display = 'none';

    // Hide camera PiP (not needed for practice, gesture indicators are in dialogue)
    const pip = document.getElementById('game-camera-pip');
    if (pip) {
      pip.style.display = 'none';
    }

    // Listen for boss events from GameScene
    const gameScene = this.scene.get('GameScene');
    if (gameScene) {
      gameScene.events.on('boss:damaged', (current, max) => {
        if (gameScene.isTutorial || gameScene.isPracticeTutorial) {
          state.emit('tutorial:bossDamaged');
        }
      });
    }
  }

  shutdown() {
    const dpad = document.getElementById('game-dpad');
    if (dpad) dpad.remove();
  }
}
