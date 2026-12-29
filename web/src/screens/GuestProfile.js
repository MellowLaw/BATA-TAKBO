import { guest, slots } from '../utils/GuestSlot.js';
import { activeProfile, avatarPath, avatarCount, readProfile, saveProfile, openGuest, temporary } from '../utils/GuestProfiles.js';
import { state } from '../utils/StateManager.js';
import { gestureController } from '../gesture/GestureController.js';

export const GuestProfile = {
  render() {
    return `
      <div class="settings-screen screen guest-screen">
        <div class="guest-layout">
          <nav class="profile-sidebar" aria-label="Guest profile">
            <button class="back-btn" id="btn-profile-back">Back to menu</button>
            <button class="profile-tab-btn active" data-tab="stats">ID card</button>
            <button class="profile-tab-btn" data-tab="edit">Edit profile</button>
            <button class="profile-tab-btn" data-tab="switch">Switch guest</button>
          </nav>
          <section class="profile-panel active">
            <div data-page="stats">
              <div class="id-card-header">
                <img class="id-card-avatar" alt="">
                <div><small>GUEST ID</small><h2 id="profile-username"></h2></div>
              </div>
              <table><thead><tr><th>Chapter</th><th>Progress</th><th>Best</th><th>Endless</th></tr></thead>
                <tbody></tbody>
              </table>
              <p class="guest-training" role="status">Checking gesture training…</p>
              <small class="guest-storage"></small>
            </div>
            <form data-page="edit" hidden>
              <label>Guest name <input maxlength="20" required autocomplete="off" name="nickname"></label>
              <button class="guest-save">Save</button>
              <div class="guest-error" role="alert"></div>
              <fieldset><legend>Choose an avatar</legend></fieldset>
            </form>
            <div data-page="switch" hidden>
              <h2>Switch guest</h2>
              <p>Each guest has separate scores, settings and gestures on this browser.</p>
              <div class="guest-list"></div>
              <div class="guest-error" role="alert"></div>
            </div>
          </section>
        </div>
      </div>`;
  },

  onEnter(el) {
    const find = selector => el.querySelector(selector);
    const progress = state.get('chapterProgress');
    const form = find('form');
    const table = find('tbody');
    const score = n => Number.isFinite(n) ? n.toLocaleString() : '—';
    ['Manananggal', 'Bungisngis', 'Kataw'].forEach((name, i) => {
      const id = i + 1;
      const status = progress.chaptersCompleted?.includes(id) ? 'Cleared'
        : progress.chaptersUnlocked.includes(id) ? 'Open' : 'Locked';
      const row = table.insertRow();
      for (const value of [name, status, score(progress.bestScores?.[id]), score(progress.endlessBest?.[id])]) {
        row.insertCell().textContent = value;
      }
    });

    const show = tab => {
      el.querySelectorAll('[data-tab]').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tab));
      el.querySelectorAll('[data-page]').forEach(page => { page.hidden = page.dataset.page !== tab; });
      find('.profile-panel').scrollTop = 0;
      find('#profile-username').textContent = activeProfile.name;
      find('.id-card-avatar').src = avatarPath(activeProfile.avatar);
      find('.guest-storage').textContent = temporary ? 'Browser storage unavailable. Progress may be lost.' : 'Saved on this browser only';
      if (tab === 'edit') {
        form.elements.nickname.value = activeProfile.name;
        form.querySelector('.guest-error').textContent = '';
        const field = find('fieldset');
        if (!field.querySelector('input')) {
          for (let i = 1; i <= avatarCount; i++) {
            const label = document.createElement('label');
            label.innerHTML = `<input type="radio" name="avatar" value="${i}"><img alt="Avatar ${i}" src="${avatarPath(i)}">`;
            field.append(label);
          }
        }
        form.elements.avatar.value = String(activeProfile.avatar);
      }
      if (tab === 'switch') {
        const list = find('.guest-list');
        list.replaceChildren();
        let addedNew = false;
        for (const n of slots) {
          const profile = n === guest ? activeProfile : readProfile(n);
          if (!profile && addedNew) continue;
          const button = document.createElement('button');
          button.disabled = n === guest;
          if (profile) {
            const image = new Image();
            image.alt = '';
            image.src = avatarPath(profile.avatar);
            button.append(image, profile.name);
            if (button.disabled) button.append(' (you)');
          } else {
            button.textContent = '+ New guest';
            addedNew = true;
          }
          button.onclick = () => {
            try { openGuest(n); }
            catch { find('[data-page="switch"] .guest-error').textContent = 'Enable browser storage to switch guests.'; }
          };
          list.append(button);
        }
      }
    };

    find('#btn-profile-back').onclick = () => window.__screenManager.navigate('main-menu');
    el.querySelectorAll('[data-tab]').forEach(btn => { btn.onclick = () => show(btn.dataset.tab); });
    form.onsubmit = event => {
      event.preventDefault();
      try {
        saveProfile(form.elements.nickname.value, Number(form.elements.avatar.value));
        show('stats');
      } catch (error) { find('.guest-error').textContent = error.message; }
    };
    show('stats');
    // Load saved samples without requesting a camera stream.
    gestureController.initialize(null, null).then(() => {
      const { ready, total, complete } = gestureController.getTrainingProgress();
      find('.guest-training').textContent = complete ? 'Gesture training complete' : 'Gesture training · ' + ready + ' of ' + total + ' poses ready';
    }).catch(() => { find('.guest-training').textContent = 'Gesture training unavailable'; });
  }
};
