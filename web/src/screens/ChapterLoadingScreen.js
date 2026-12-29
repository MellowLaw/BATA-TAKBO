import { art } from '../utils/art.js';
export const ChapterLoadingScreen = {
  tips: [
    "Babala: Maraming masasamang elemento sa paligid.",
    "TIP: MAKE SURE YOUR WEBCAM IS WELL-LIT FOR BETTER GESTURE RECOGNITION.",
    "TIP: CHECK THE SETTINGS MENU TO ADJUST GESTURE SENSITIVITY.",
    "Marami raw multo ngayon, kaya mag-iingat ka.",
    "Nagsisimula na ang orasyon. Huwag kang kukurap.",
    "Minsan, ang ating mga anino ay may sariling buhay.",
    "Igalang mo ang mga espiritu, at baka pagpalain ka nila.",
    "Listen to the Manananggal's wings. If the sound is faint, she is closer than you think."
  ],

  render() {
    return `
      <div id="game-loading-overlay" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; background-color:#100d09; background-image: url('${art('/assets/ui/backgrounds/loading_screen.png')}'); background-size: cover; background-position: center; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: 3%; z-index: 9999; transition: opacity 0.5s ease;">
        <h1 id="chapter-load-status" role="status" style="font-family:var(--font-display);color:#E4CFC0;font-size:clamp(20px,5vh,38px);letter-spacing:2px;">PREPARING...</h1>
        <progress id="chapter-progress" aria-label="Chapter assets" max="100" style="width:min(48vw,360px);height:14px;accent-color:#ffc24a;margin:10px 0;"></progress>
        <p id="loading-tip-chapter" style="font-family: var(--font-display); color: #a89b8c; font-size: 16px; text-align: center; max-width: 60%; line-height: 1.5; text-shadow: 1px 1px 2px rgba(0,0,0,0.8); margin-bottom: 30px;"></p>
        <div class="loading-dots-container">
          <div class="loading-dot"></div>
          <div class="loading-dot"></div>
          <div class="loading-dot"></div>
        </div>
      </div>
    `;
  }
};
