/* ==========================================================================
   SCORM 1.2 Bridge (безопасный no-op при локальном запуске без СДО)
   ========================================================================== */
window.BMSCORM = (function () {
  let api = null;
  let initialized = false;

  function findAPI(win) {
    let attempts = 0;
    while (!win.API && win.parent && win.parent !== win && attempts < 10) {
      attempts++;
      win = win.parent;
    }
    return win.API || null;
  }

  function init() {
    try {
      api = findAPI(window);
      if (api && typeof api.LMSInitialize === 'function') {
        initialized = api.LMSInitialize('') === 'true' || api.LMSInitialize('') === true;
        if (initialized) {
          api.LMSSetValue('cmi.core.lesson_status', 'incomplete');
          api.LMSCommit('');
        }
      }
    } catch {
      api = null;
      initialized = false;
    }
  }

  function reportScore(pct, passed) {
    if (!initialized || !api) return;
    try {
      api.LMSSetValue('cmi.core.score.min', '0');
      api.LMSSetValue('cmi.core.score.max', '100');
      api.LMSSetValue('cmi.core.score.raw', String(Math.round(pct)));
      api.LMSSetValue('cmi.core.lesson_status', passed ? 'passed' : 'failed');
      api.LMSCommit('');
    } catch {}
  }

  function finish() {
    if (!initialized || !api) return;
    try {
      api.LMSFinish('');
      initialized = false;
    } catch {}
  }

  window.addEventListener('beforeunload', finish);
  return { init, reportScore, finish, isActive: () => initialized };
})();
