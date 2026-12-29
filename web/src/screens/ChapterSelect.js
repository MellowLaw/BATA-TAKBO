import { art } from '../utils/art.js';
/**
 * ChapterSelect — Chapter selection screen with tarot card flip mechanic
 */
import { state } from '../utils/StateManager.js';

export const ChapterSelect = {
  render() {
    const progress = state.get('chapterProgress') || {};
    const unlocked = progress.chaptersUnlocked || [1];
    const completed = progress.chaptersCompleted || [];

    const chapters = [
      { id: 1, img: '/assets/ui/chapter-selection/chapter1.png', idle: '/assets/ui/chapter-selection/chapter-select-idle/chapter1_idle.png', cover: '/assets/ui/chapter-selection/chapter1a.png', name: 'Manananggal' },
      { id: 2, img: '/assets/ui/chapter-selection/chapter2.png', idle: '/assets/ui/chapter-selection/chapter-select-idle/chapter2_idle.png', cover: '/assets/ui/chapter-selection/chapter2a.png', name: 'Bungisngis' },
      { id: 3, img: '/assets/ui/chapter-selection/chapter3.png', idle: '/assets/ui/chapter-selection/chapter-select-idle/chapter3_idle.png', cover: '/assets/ui/chapter-selection/chapter3a.png', name: 'Kataw' },
    ];

    const cardsHtml = chapters.map((ch, i) => {
      const isUnlocked = unlocked.includes(ch.id);
      const isCompleted = completed.includes(ch.id);
      let frontImg = '/assets/ui/chapter-selection/chapter-front.png';
      if (isCompleted) frontImg = ch.cover;
      else if (isUnlocked) frontImg = ch.img;
      
      const idleImg = isUnlocked ? ch.idle : null;
      const backImg = '/assets/ui/chapter-selection/chapter-back.png';

      return `
        <div class="ch-flip-wrapper ${isUnlocked ? 'unlocked' : 'locked'} ${isCompleted ? 'completed' : ''}"
             data-chapter="${ch.id}"
             style="animation-delay: ${i * 0.12}s">
          <div class="ch-flip-inner">
            <div class="ch-face ch-face--back">
              <img src="${art(backImg)}" alt="Chapter ${ch.id}" />
            </div>
            <div class="ch-face ch-face--front">
              <img class="ch-front-static" src="${art(frontImg)}" alt="${ch.name}" />
              ${isUnlocked ? `<canvas class="ch-front-idle-canvas" data-idle="${idleImg}"></canvas>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="chapter-select screen">
        <div class="ambient-stars"></div>
        <div class="ambient-glow"></div>
        <button class="back-btn" id="btn-ch-back">Back</button>

        <h1 class="screen-title" style="animation: fadeInUp 0.5s ease forwards;">
          BARAHA NG KATOTOHANAN
        </h1>

        <p class="ch-hint" id="ch-tap-hint">Ipakita ang hinaharap &nbsp;·&nbsp; at huwag kang kukurap.</p>

        <div class="chapter-select__cards">
          ${cardsHtml}
        </div>
      </div>
    `;
  },

  onEnter(el) {
    this._animations = new Set();

    // Back button
    el.querySelector('#btn-ch-back').addEventListener('click', () => {
      window.__screenManager.back();
    });

    // Card interactions - click navigates to game (CSS :hover handles flip)
    el.querySelectorAll('.ch-flip-wrapper.unlocked').forEach(card => {
      const canvas = card.querySelector('.ch-front-idle-canvas');
      // A full card sheet is 16–17 MB. Fetch it only for an actual hover.
      if (canvas && window.matchMedia('(hover: hover)').matches) {
        const ctx = canvas.getContext('2d');
        const img = new Image();
        let raf, start;
        const animate = now => {
          start ??= now;
          const frame = Math.floor((now - start) / 70) % 100;
          const w = img.width / 11, h = img.height / 10;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, (frame % 11) * w, Math.floor(frame / 11) * h,
            w, h, 0, 0, canvas.width, canvas.height);
          raf = requestAnimationFrame(animate);
        };
        const stop = () => {
          cancelAnimationFrame(raf);
          raf = start = undefined;
        };
        const play = () => {
          if (!raf && card.isConnected && card.matches(':hover')) raf = requestAnimationFrame(animate);
        };
        img.onload = () => {
          canvas.width = img.width / 11;
          canvas.height = img.height / 10;
          card.classList.add('idle-ready');
          play();
        };
        card.addEventListener('mouseenter', () => {
          if (!img.src) img.src = canvas.dataset.idle;
          else if (img.naturalWidth) play();
        });
        card.addEventListener('mouseleave', stop);
        this._animations.add(() => { img.onload = null; stop(); });
      }

      card.addEventListener('click', () => {
        const chapterId = parseInt(card.dataset.chapter);

        // Since unlocked cards are already face-up, any click (mobile or desktop) 
        // navigates immediately.
        window.__screenManager.navigate('mode-select', { chapterId });
      });
    });

    // Locked cards - no click handler (can't be clicked)
  },

  onLeave() {
    this._animations.forEach(stop => stop());
    this._animations.clear();
  },
};
