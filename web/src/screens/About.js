/**
 * About — Enhanced game info, credits, and privacy policy
 */
export const About = {
  render() {
    return `
      <div class="about-screen screen">
        <button class="back-btn" id="btn-about-back">Back</button>
        
        <h1 class="screen-title" style="animation: fadeInUp 0.4s ease forwards;">
          About
        </h1>
        
        <div class="about-screen__content scrollable" style="animation: fadeInUp 0.4s ease 0.15s forwards; opacity: 0;">
          
          <!-- Game Overview -->
          <div class="about-section">
            <div class="about-section__title">Game Overview</div>
            <div class="about-section__text">
              <strong>Bata, Takbo!</strong> (Filipino for "Kid, Run!") is an innovative gesture-controlled
              survival game that puts YOU in control. Train your own hand gestures to dodge
              projectiles, battle fearsome bosses, and survive through 3 challenging chapters.
              <br/><br/>
              <strong>Key Features:</strong><br/>
              • Custom gesture training — teach the game YOUR movements<br/>
              • 3 epic boss battles with unique attack patterns<br/>
              • Both characters support all controls<br/>
              • Gesture training saved in this browser<br/>
              • Optional camera privacy mode<br/>
              • Endless mode for high score chasing<br/>
              <br/>
              <strong>Version:</strong> 0.1.0 (Beta)
            </div>
          </div>

          <!-- How to Play -->
          <div class="about-section">
            <div class="about-section__title">How to Play</div>
            <div class="about-section__text">
              <strong>1. Choose a control</strong><br/>
              Use the keyboard or on-screen arrows to play immediately. For hand controls,
              open Gesture Setup and train UP, DOWN, LEFT, RIGHT and REST first.
              <br/><br/>
              <strong>2. Choose your character</strong><br/>
              Pick either character, then select your controls.
              <br/><br/>
              <strong>3. Battle the Bosses</strong><br/>
              Each chapter features a unique boss with attack patterns to learn.
              Dodge projectiles, survive as long as possible, and defeat the boss!
              <br/><br/>
              <strong>4. Endless mode</strong><br/>
              Defeat a boss to unlock Endless for that chapter. Survive waves, collect
              swords and dodge close to attacks to earn points.
            </div>
          </div>
          <div class="about-section">
            <div class="about-section__title">Camera and saves</div>
            <div class="about-section__text">
              Hand tracking runs on this device. Training saves hand coordinates in this
              browser. Clearing site data removes training and chapter progress.<br/><br/>
              In gesture mode the game keeps up to four webcam snapshots in memory
              for the results collage. Turn on Privacy Mode in Settings to hide the
              gameplay feed and skip snapshots.
            </div>
          </div>

          <!-- Asset Credits -->
          <div class="about-section">
            <div class="about-section__title">Asset Credits</div>
            <div class="about-section__text">
              <strong>Visual Assets</strong><br/>
              • Character Sprites — Pixel art from itch.io and OpenGameArt<br/>
              • Platform Tilesets — Free dungeon environment tiles<br/>
              • Game FX — Open source explosion and spell effects<br/>
              • UI Elements — Free health bars, buttons, frames<br/>
              • Item Icons — Open source loot and projectile sprites<br/>
              • Fonts — VCR OSD Neue by Riciery Leal, DirtyHarold
              <br/><br/>
              <strong>Audio Assets</strong><br/>
              • Sound effects from freesound.org and OpenGameArt<br/>
              • Music tracks from royalty-free sources
            </div>
          </div>

          <!-- Technology Stack -->
          <div class="about-section">
            <div class="about-section__title">Technology Stack</div>
            <div class="about-section__text">
              <strong>Core Technologies</strong><br/>
              • Phaser 4 — Game engine (MIT License)<br/>
              • MediaPipe — Hand tracking by Google (Apache 2.0)<br/>
              • Local nearest-neighbor gesture recognition<br/>
              • Vite (MIT License)
            </div>
          </div>
          
          <!-- Legal -->
          <div class="about-section">
            <div class="about-section__title">Legal</div>
            <div class="about-section__text">
              <strong>Copyright</strong><br/>
              © 2026 Bata, Takbo! All rights reserved.
              <br/><br/>
              <strong>License</strong><br/>
              This game and its original code are proprietary and confidential.
              Unauthorized copying, distribution, or modification is prohibited.
            </div>
          </div>

        </div>
      </div>
    `;
  },

  onEnter(el) {
    el.querySelector('#btn-about-back').addEventListener('click', () => {
      window.__screenManager.back();
    });
  },
};
