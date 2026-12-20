/* ==========================================================================
   Борисовские Мануфактуры — Main App Router, Lightbox, Hotkeys & State
   ========================================================================== */

window.BMApp = (function () {
  const STORAGE_KEY = 'bm_trainer_state_v2';

  const defaultState = {
    currentView: 'hub',
    b1Module: 0,
    b1Role: 'base',
    b1Completed: [],
    b1QuizScore: null,
    b2CaseScores: {},     // { caseId: bestPct }
    b2BestScore: null,
    b2Completed: false,
    b3Completed: [],      // lab ids
    userName: '',
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...defaultState, ...JSON.parse(raw) };
      // Migrate v1 state if present
      const v1 = localStorage.getItem('bm_trainer_state_v1');
      if (v1) {
        const parsed = JSON.parse(v1);
        return { ...defaultState, ...parsed, b2CaseScores: parsed.b2BestScore != null ? { zarechnaya: parsed.b2BestScore } : {} };
      }
      return { ...defaultState };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    updateGlobalUI();
  }

  function playCurtain(onMidpoint) {
    const curtain = document.getElementById('bm-curtain');
    if (!curtain) {
      onMidpoint();
      return;
    }
    curtain.classList.remove('is-animating');
    void curtain.offsetWidth;
    curtain.classList.add('is-animating');
    setTimeout(() => {
      onMidpoint();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }, 260);
    setTimeout(() => {
      curtain.classList.remove('is-animating');
    }, 720);
  }

  function navigate(viewName, skipAnimation = false) {
    const doSwitch = () => {
      if (state.currentView === 'block1' && viewName !== 'block1') {
        if (window.BMManuformAnimator) window.BMManuformAnimator.stopAnim();
        if (window.BMPieceTileAnimator) window.BMPieceTileAnimator.stopAnim();
      }
      if (state.currentView === 'block3' && viewName !== 'block3') {
        if (window.BMBlock3) window.BMBlock3.stopAll();
      }
      state.currentView = viewName;
      ['hub', 'block1', 'block2', 'block3'].forEach((v) => {
        const el = document.getElementById(`view-${v}`);
        if (el) el.classList.toggle('hidden', v !== viewName);
      });
      document.querySelectorAll('.bm-nav-btn').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.nav === viewName);
      });
      if (viewName === 'block1' && window.BMBlock1) window.BMBlock1.render();
      if (viewName === 'block2' && window.BMBlock2) window.BMBlock2.render();
      if (viewName === 'block3' && window.BMBlock3) window.BMBlock3.render();
      saveState();
    };

    if (skipAnimation || viewName === state.currentView) {
      doSwitch();
    } else {
      playCurtain(doSwitch);
    }
  }

  function updateGlobalUI() {
    const b1Done = state.b1Completed.length;
    const validB3Ids = ['pauses', 'stress', 'tempo', 'articulation'];
    const b3Done = Array.isArray(state.b3Completed)
      ? state.b3Completed.filter((id) => validB3Ids.includes(id)).length
      : 0;
    const b1Badge = document.getElementById('nav-b1-badge');
    const b2Badge = document.getElementById('nav-b2-badge');
    const b3Badge = document.getElementById('nav-b3-badge');
    const hubB1 = document.getElementById('hub-b1-status');
    const hubB2 = document.getElementById('hub-b2-status');
    const hubB3 = document.getElementById('hub-b3-status');
    const fill = document.getElementById('global-progress-fill');
    const pctEl = document.getElementById('global-progress-pct');

    if (b1Badge) b1Badge.textContent = `${b1Done}/8`;
    if (hubB1) hubB1.textContent = `Пройдено модулей: ${b1Done} из 8` + (state.b1QuizScore !== null ? ` · Квиз: ${state.b1QuizScore}/5` : '');
    if (b3Badge) b3Badge.textContent = `${b3Done}/4`;
    if (hubB3) hubB3.textContent = `Пройдено лабораторий: ${b3Done} из 4`;

    const solvedCases = Object.keys(state.b2CaseScores || {}).length;
    if (state.b2BestScore !== null) {
      if (b2Badge) b2Badge.textContent = `${state.b2BestScore}%`;
      if (hubB2) hubB2.textContent = `Пройдено кейсов: ${solvedCases}/4 · Лучший: ${state.b2BestScore}%`;
    } else {
      if (b2Badge) b2Badge.textContent = '4 кейса';
      if (hubB2) hubB2.textContent = 'Статус: не пройден · Доступно 4 кейса';
    }

    const pct = Math.min(100, Math.round((b1Done / 8) * 45 + (state.b2Completed ? 35 : 0) + (b3Done / 4) * 20));
    if (fill) fill.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;
  }

  function markB1ModuleDone(idx) {
    if (!state.b1Completed.includes(idx)) {
      state.b1Completed.push(idx);
      saveState();
    }
  }

  function markB3LabDone(labId) {
    if (!Array.isArray(state.b3Completed)) state.b3Completed = [];
    if (!state.b3Completed.includes(labId)) {
      state.b3Completed.push(labId);
      saveState();
    }
  }

  function setB1QuizScore(score) {
    state.b1QuizScore = score;
    markB1ModuleDone(7);
    saveState();
  }

  function setUserName(name) {
    state.userName = (name || '').trim();
    saveState();
  }

  function recordB2Result(pct, caseId = 'zarechnaya', passed = null) {
    state.b2Completed = true;
    if (!state.b2CaseScores) state.b2CaseScores = {};
    if (state.b2CaseScores[caseId] === undefined || pct > state.b2CaseScores[caseId]) {
      state.b2CaseScores[caseId] = pct;
    }
    if (state.b2BestScore === null || pct > state.b2BestScore) {
      state.b2BestScore = pct;
    }
    if (window.BMSCORM) {
      window.BMSCORM.reportScore(pct, passed === null ? pct >= 75 : passed);
    }
    saveState();
  }

  function resetAll() {
    state = { ...defaultState, b1Completed: [], b2CaseScores: {}, b3Completed: [] };
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('bm_trainer_state_v1');
    if (window.BMBlock2) window.BMBlock2.reset(true);
    if (window.BMBlock3) window.BMBlock3.reset(true);
    updateGlobalUI();
    navigate('hub', true);
  }

  // ==================== FULLSCREEN LIGHTBOX ====================
  function openLightbox(src, caption = '') {
    const lb = document.getElementById('bm-lightbox');
    const img = document.getElementById('bm-lightbox-img');
    const cap = document.getElementById('bm-lightbox-caption');
    if (!lb || !img) return;
    img.src = src;
    img.alt = caption;
    if (cap) cap.textContent = caption;
    lb.classList.remove('hidden');
  }

  function closeLightbox() {
    const lb = document.getElementById('bm-lightbox');
    if (lb) lb.classList.add('hidden');
  }

  function isLightboxOpen() {
    const lb = document.getElementById('bm-lightbox');
    return lb && !lb.classList.contains('hidden');
  }

  function init() {
    if (window.BMSCORM) window.BMSCORM.init();

    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => navigate(el.dataset.nav));
      if (el.classList.contains('bm-brand')) {
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(el.dataset.nav);
          }
        });
      }
    });

    const resetBtn = document.getElementById('btn-reset-progress');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm('Сбросить весь прогресс по Блоку 1, Блоку 2 и Блоку 3?')) resetAll();
      });
    }

    // Lightbox events & delegation
    const lb = document.getElementById('bm-lightbox');
    const lbClose = document.getElementById('bm-lightbox-close');
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lb) lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });

    document.addEventListener('click', (e) => {
      const img = e.target.closest('.b1-ref-thumb img, .b1-ref-main-photo img, .b1-decor-img img, [data-lightbox]');
      if (img && img.getAttribute('src')) {
        openLightbox(img.getAttribute('src'), img.getAttribute('alt') || '');
      }
    });

    const kbFab = document.getElementById('bm-kb-fab');
    const kbBackdrop = document.getElementById('bm-kb-backdrop');
    if (kbFab) kbFab.addEventListener('click', () => { if (window.BMKB) window.BMKB.toggle(); });
    if (kbBackdrop) kbBackdrop.addEventListener('click', () => { if (window.BMKB) window.BMKB.close(); });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'Escape') {
        if (isLightboxOpen()) { closeLightbox(); return; }
        if (window.BMKB && window.BMKB.isOpen && window.BMKB.isOpen()) { window.BMKB.close(); return; }
        if (window.BMBlock2 && window.BMBlock2.closeOverlays) window.BMBlock2.closeOverlays();
        return;
      }

      if (window.BMKB && window.BMKB.isOpen && window.BMKB.isOpen()) return;

      if (state.currentView === 'block1' && !isLightboxOpen()) {
        if (e.key === 'ArrowRight' && window.BMBlock1 && window.BMBlock1.stepModule) {
          window.BMBlock1.stepModule(1);
        } else if (e.key === 'ArrowLeft' && window.BMBlock1 && window.BMBlock1.stepModule) {
          window.BMBlock1.stepModule(-1);
        } else if (e.code === 'Space' && window.BMBlock1 && window.BMBlock1.toggleActive3D) {
          const handled = window.BMBlock1.toggleActive3D();
          if (handled) e.preventDefault();
        }
      }

      if (state.currentView === 'block2' && !isLightboxOpen()) {
        if (['1', '2', '3', '4'].includes(e.key) && window.BMBlock2 && window.BMBlock2.pickByIndex) {
          window.BMBlock2.pickByIndex(Number(e.key) - 1);
        }
      }

      if (state.currentView === 'block3' && !isLightboxOpen()) {
        if (e.key === 'ArrowRight' && window.BMBlock3 && window.BMBlock3.stepSlide) {
          window.BMBlock3.stepSlide(1);
        } else if (e.key === 'ArrowLeft' && window.BMBlock3 && window.BMBlock3.stepSlide) {
          window.BMBlock3.stepSlide(-1);
        }
      }
    });

    updateGlobalUI();
    navigate('hub', true);
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    getState: () => state,
    saveState,
    navigate,
    playCurtain,
    markB1ModuleDone,
    markB3LabDone,
    setB1QuizScore,
    setUserName,
    recordB2Result,
    openLightbox,
    closeLightbox,
  };
})();
