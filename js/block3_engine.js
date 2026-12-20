/* ==========================================================================
   БЛОК 3: Движок риторики и артикуляции МАНУФОРМ v3.0 («Колода слайдов»)
   - 1 экран = 1 упражнение (никаких длинных вертикальных лент)
   - Паузы и интонации (7 слайдов), Ударения (5 слайдов),
     Темпо-ритм и суфлёр (2 слайда), Артикуляция и дикция (4 слайда)
   - Поддержка стрелок ← / → и свайпа на мобильных
   ========================================================================== */

window.BMBlock3 = (function () {
  let activeLab = 'pauses'; // 'pauses' | 'stress' | 'tempo' | 'articulation'
  let labStep = { pauses: 0, stress: 0, tempo: 0, articulation: 0 };

  // Lab 01: Pauses & Intonation
  let pauseMarks = {};        // { drillId: { slotIdx: '/' | '//' | '' } }
  let pauseChecked = {};      // { drillId: true }
  let pauseShowTarget = {};   // { drillId: true }
  let intonationAnswers = {}; // { caseId: optIdx }

  // Lab 02: Stress
  let stressSelected = {};    // { drillId: tokenIdx }
  let stressCorrectSet = new Set();

  // Lab 03: Tempo & Teleprompter
  let tpScriptIdx = 0;
  let tpBaseWpm = 120;
  let tpAdaptive = true;
  let tpShowScore = true;
  let tpPlaying = false;
  let tpChunkIdx = -1;
  let tpPhase = 'idle';
  let tpTimer = null;
  let tpElapsedSec = 0;
  let tpElapsedInterval = null;

  let readMeasuring = false;
  let readStartMs = 0;
  let readResult = null;

  // Lab 04: Articulation & Voice Studio
  let warmupActiveIdx = null;
  let warmupLeftSec = 0;
  let warmupTimer = null;
  let warmupDone = new Set();

  let activeTermIdx = 0;
  let ttActiveIdx = 0;
  let ttSpeed = 1.0;
  let ttPlaying = false;
  let ttWordIdx = -1;
  let ttTimer = null;

  let voiceChecklistDone = new Set();

  // Local Web Audio Recorder
  let recStatus = 'idle';
  let recErrorMsg = '';
  let recStream = null;
  let recMediaRecorder = null;
  let recChunks = [];
  let recAudioUrl = null;
  let recAudioCtx = null;
  let recAnalyser = null;
  let recRaf = null;
  let recStartMs = 0;
  let recDurationSec = 0;
  let recPauseCount = 0;
  let recSilenceStart = 0;
  let recHadSpeech = false;

  function d() {
    return window.BM_BLOCK3_DATA;
  }

  function getTotalSlides(labId) {
    const data = d();
    if (labId === 'pauses') return data.pauseDrills.length + data.intonationCases.length;
    if (labId === 'stress') return data.stressDrills.length;
    if (labId === 'tempo') return 2;
    if (labId === 'articulation') return 4;
    return 1;
  }

  function getSlideLabel(labId, step) {
    const data = d();
    if (labId === 'pauses') {
      const pLen = data.pauseDrills.length;
      return step < pLen ? `Партитура пауз ${step + 1}/${pLen}` : `Интонация ${step - pLen + 1}/${data.intonationCases.length}`;
    }
    if (labId === 'stress') return `Фраза ${step + 1} из ${data.stressDrills.length}`;
    if (labId === 'tempo') return step === 0 ? 'Речевой суфлёр' : 'Замер скорости вслух';
    if (labId === 'articulation') return ['Разминка 90 с', 'Словарь дикции', 'Скороговорки', 'Диктофон и чек-лист'][step] || '';
    return '';
  }

  function isSlideDone(labId, step) {
    const data = d();
    if (labId === 'pauses') {
      const pLen = data.pauseDrills.length;
      if (step < pLen) return !!pauseChecked[data.pauseDrills[step].id];
      return intonationAnswers[data.intonationCases[step - pLen].id] !== undefined;
    }
    if (labId === 'stress') return stressCorrectSet.has(data.stressDrills[step].id);
    if (labId === 'tempo') return step === 0 ? tpPhase === 'done' : !!readResult;
    if (labId === 'articulation') {
      if (step === 0) return warmupDone.size >= 1;
      if (step === 3) return voiceChecklistDone.size >= 3 || recStatus === 'ready';
      return false;
    }
    return false;
  }

  function markDone(labId) {
    if (window.BMApp && window.BMApp.markB3LabDone) window.BMApp.markB3LabDone(labId);
  }

  function isDone(labId) {
    const st = window.BMApp ? window.BMApp.getState() : null;
    return st && Array.isArray(st.b3Completed) && st.b3Completed.includes(labId);
  }

  function stopTeleprompter() {
    tpPlaying = false;
    if (tpTimer) { clearTimeout(tpTimer); tpTimer = null; }
    if (tpElapsedInterval) { clearInterval(tpElapsedInterval); tpElapsedInterval = null; }
    if (tpPhase !== 'done') tpPhase = 'idle';
  }

  function stopWarmup() {
    if (warmupTimer) { clearInterval(warmupTimer); warmupTimer = null; }
    warmupActiveIdx = null;
    warmupLeftSec = 0;
  }

  function stopMetronome() {
    ttPlaying = false;
    if (ttTimer) { clearTimeout(ttTimer); ttTimer = null; }
    ttWordIdx = -1;
  }

  function stopRecorderStreams() {
    if (recRaf) { cancelAnimationFrame(recRaf); recRaf = null; }
    if (recMediaRecorder && recMediaRecorder.state === 'recording') {
      try { recMediaRecorder.stop(); } catch {}
    }
    if (recStream) {
      recStream.getTracks().forEach((t) => t.stop());
      recStream = null;
    }
    if (recAudioCtx) {
      try { recAudioCtx.close(); } catch {}
      recAudioCtx = null;
    }
    recAnalyser = null;
  }

  function stopAll() {
    stopTeleprompter();
    stopWarmup();
    stopMetronome();
    if (recStatus === 'recording') recStatus = 'idle';
    stopRecorderStreams();
  }

  function reset(silent = false) {
    stopAll();
    if (recAudioUrl) {
      try { URL.revokeObjectURL(recAudioUrl); } catch {}
      recAudioUrl = null;
    }
    activeLab = 'pauses';
    labStep = { pauses: 0, stress: 0, tempo: 0, articulation: 0 };
    pauseMarks = {};
    pauseChecked = {};
    pauseShowTarget = {};
    intonationAnswers = {};
    stressSelected = {};
    stressCorrectSet = new Set();
    tpScriptIdx = 0;
    tpBaseWpm = 120;
    tpAdaptive = true;
    tpShowScore = true;
    tpChunkIdx = -1;
    tpPhase = 'idle';
    tpElapsedSec = 0;
    readMeasuring = false;
    readResult = null;
    warmupDone = new Set();
    activeTermIdx = 0;
    ttActiveIdx = 0;
    ttSpeed = 1.0;
    voiceChecklistDone = new Set();
    recStatus = 'idle';
    recErrorMsg = '';
    recPauseCount = 0;
    recDurationSec = 0;
    if (!silent) render();
  }

  function countWords(text) {
    return (text || '').trim().split(/\s+/).filter(Boolean).length;
  }

  function renderContourSvg(type, compact = false) {
    const h = compact ? 44 : 52;
    if (type === 'compare') {
      return `
        <div class="b3-contour-compare">
          <div class="b3-contour-card is-good">
            <div class="b3-contour-label">Экспертная точка (↘)</div>
            <svg viewBox="0 0 220 48" class="b3-contour-svg" aria-hidden="true">
              <line x1="10" y1="34" x2="210" y2="34" stroke="rgba(44,43,41,0.12)" stroke-dasharray="3 3"/>
              <path d="M14 24 C55 18, 110 16, 152 22 C174 26, 192 36, 206 42" fill="none" stroke="#2F5C58" stroke-width="3"/>
              <circle cx="206" cy="42" r="4" fill="#2F5C58"/>
            </svg>
          </div>
          <div class="b3-contour-card is-bad">
            <div class="b3-contour-label">Интонация просителя (↗)</div>
            <svg viewBox="0 0 220 48" class="b3-contour-svg" aria-hidden="true">
              <line x1="10" y1="34" x2="210" y2="34" stroke="rgba(44,43,41,0.12)" stroke-dasharray="3 3"/>
              <path d="M14 26 C60 26, 115 26, 155 22 C176 19, 192 10, 206 6" fill="none" stroke="#944040" stroke-width="3"/>
              <circle cx="206" cy="6" r="4" fill="#944040"/>
            </svg>
          </div>
        </div>
      `;
    }
    const paths = {
      down: 'M12 22 C65 18, 125 20, 165 26 C184 30, 198 38, 208 42',
      contrast: 'M12 28 C45 28, 82 26, 102 26 M118 20 C148 14, 178 22, 208 42',
      question: 'M12 22 C50 20, 85 30, 105 38 M122 20 C156 16, 182 30, 208 40',
      list: 'M12 30 C38 20, 62 16, 72 14 M84 26 C110 20, 134 20, 144 20 M156 24 C178 26, 194 36, 208 42',
    };
    return `
      <svg viewBox="0 0 220 ${h}" class="b3-contour-svg b3-contour-svg--inline" aria-hidden="true">
        <line x1="8" y1="34" x2="212" y2="34" stroke="rgba(47,92,88,0.18)" stroke-dasharray="3 3"/>
        <path d="${paths[type] || paths.down}" fill="none" stroke="#2F5C58" stroke-width="2.6" stroke-linecap="round"/>
      </svg>
    `;
  }

  function render() {
    const container = document.getElementById('view-block3');
    if (!container || !d()) return;

    const labs = d().labs;
    const currentLab = labs.find((l) => l.id === activeLab) || labs[0];
    const doneCount = labs.filter((l) => isDone(l.id)).length;
    const totalSlides = getTotalSlides(activeLab);
    const step = Math.min(labStep[activeLab] || 0, totalSlides - 1);
    labStep[activeLab] = step;

    container.innerHTML = `
      <div class="b3-wrap">
        <header class="b3-hero">
          <div class="b3-hero-inner">
            <div>
              <div class="bm-kicker" style="color: rgba(243,241,236,0.68);">Блок 03 · Риторика и артикуляция МАНУФОРМ</div>
              <h1 class="bm-serif b3-hero-title">${currentLab.title}</h1>
            </div>
            <div class="b3-hero-pill">${doneCount} / ${labs.length} готово</div>
          </div>

          <div class="b3-lab-tabs" role="tablist" aria-label="Лаборатории Блока 3">
            ${labs
              .map((l) => {
                const act = l.id === activeLab ? 'is-active' : '';
                const done = isDone(l.id) ? 'is-done' : '';
                return `
                  <button class="b3-lab-tab ${act} ${done}" data-b3-lab="${l.id}" role="tab" aria-selected="${l.id === activeLab}">
                    <span class="b3-lab-num">${isDone(l.id) ? '✓' : l.num}</span>
                    <span class="b3-lab-short">${l.short}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </header>

        <div class="b3-deck-stage" id="b3-deck-stage">
          <div class="b3-slide-card">
            ${renderDeckTopBar(activeLab, step, totalSlides)}
            <div class="b3-slide-body">
              ${renderSlideContent(activeLab, step)}
            </div>
            ${renderDeckBottomBar(activeLab, step, totalSlides)}
          </div>
        </div>
      </div>
    `;

    bindEvents(container);
  }

  function renderDeckTopBar(labId, step, total) {
    return `
      <div class="b3-deck-top">
        <span class="b3-role-tag">${getSlideLabel(labId, step)}</span>
        <div class="bm-deck-dots">
          ${Array.from({ length: total })
            .map((_, i) => {
              const cls = i === step ? 'is-active' : isSlideDone(labId, i) ? 'is-done' : '';
              return `<button class="bm-deck-dot ${cls}" data-b3-step="${i}" aria-label="Шаг ${i + 1}"></button>`;
            })
            .join('')}
        </div>
        <span class="b3-step-counter">${step + 1} / ${total}</span>
      </div>
    `;
  }

  function renderDeckBottomBar(labId, step, total) {
    const labs = d().labs;
    const labIdx = labs.findIndex((l) => l.id === labId);
    const isFirstGlobal = labIdx === 0 && step === 0;
    const isLastGlobal = labIdx === labs.length - 1 && step === total - 1;
    return `
      <div class="b3-deck-bottom">
        <button class="bm-btn bm-btn--sm" id="b3-slide-prev" ${isFirstGlobal ? 'disabled' : ''}>← Назад</button>
        <span class="b3-deck-hint">Можно листать стрелками ← → или свайпом</span>
        <button class="bm-btn bm-btn--primary bm-btn--sm" id="b3-slide-next" ${isLastGlobal ? 'disabled' : ''}>
          ${step < total - 1 ? 'Далее →' : 'Следующая лаборатория →'}
        </button>
      </div>
    `;
  }

  function renderSlideContent(labId, step) {
    if (labId === 'pauses') {
      const pLen = d().pauseDrills.length;
      return step < pLen ? renderPauseSlide(d().pauseDrills[step]) : renderIntonationSlide(d().intonationCases[step - pLen]);
    }
    if (labId === 'stress') return renderStressSlide(d().stressDrills[step], step);
    if (labId === 'tempo') return step === 0 ? renderTeleprompterSlide() : renderMeasureSlide();
    if (labId === 'articulation') {
      if (step === 0) return renderWarmupSlide();
      if (step === 1) return renderTermsSlide();
      if (step === 2) return renderTwistersSlide();
      return renderRecorderSlide();
    }
    return '';
  }

  // ==================== LAB 01 SLIDES ====================
  function renderPauseSlide(dr) {
    const marks = pauseMarks[dr.id] || {};
    const checked = !!pauseChecked[dr.id];
    const showingTarget = !!pauseShowTarget[dr.id];
    const totalSlots = dr.segments.length - 1;
    let exactHits = 0;
    if (checked) {
      for (let i = 0; i < totalSlots; i++) {
        if ((marks[i] || '') === (dr.target[i] || '')) exactHits++;
      }
    }

    return `
      <h2 class="b3-section-title">${dr.title}</h2>
      <p class="b3-muted-p">Нажимайте на разделители: <strong>нет паузы</strong> → <strong>/ 0,5 с</strong> → <strong>// 1,2 с</strong>.</p>

      <div class="b3-context-bar">
        <span><strong>Для кого:</strong> ${dr.context}</span>
        <span class="b3-legend">
          <span><mark class="b3-p-badge is-short">/</mark> логическая</span>
          <span><mark class="b3-p-badge is-long">//</mark> акцентная</span>
        </span>
      </div>

      <div class="b3-pause-stage">
        ${dr.segments
          .map((seg, idx) => {
            let slotHtml = '';
            if (idx < totalSlots) {
              const userVal = marks[idx] || '';
              const targetVal = dr.target[idx] || '';
              const shownVal = showingTarget ? targetVal : userVal;
              let stateCls = '';
              if (showingTarget) stateCls = targetVal ? 'is-target' : 'is-empty';
              else if (checked) stateCls = userVal === targetVal ? 'is-ok' : 'is-err';
              const slotLabel = shownVal === '//' ? '// 1,2с' : shownVal === '/' ? '/ 0,5с' : '+ пауза';
              slotHtml = `<button class="b3-pause-slot ${shownVal ? 'has-pause' : ''} ${shownVal === '//' ? 'is-long' : ''} ${stateCls}" data-pause-slot="${idx}">${slotLabel}</button>`;
            }
            return `<span class="b3-pause-seg">${seg}</span>${slotHtml}`;
          })
          .join('')}
      </div>

      <div class="b3-actions">
        <button class="bm-btn bm-btn--primary bm-btn--sm" id="b3-pause-check">Проверить партитуру</button>
        <button class="bm-btn bm-btn--sm" id="b3-pause-target">${showingTarget ? 'Скрыть эталон' : 'Показать эталон'}</button>
        <button class="bm-btn bm-btn--sm" id="b3-pause-reset">Сбросить</button>
      </div>

      ${
        checked || showingTarget
          ? `<div class="b3-feedback ${checked && exactHits === totalSlots ? 'is-ok' : 'is-info'}">
              <strong>${checked ? `Точность: ${exactHits} из ${totalSlots}` : 'Эталонная партитура БМ'}.</strong>
              <p>${dr.explain}</p>
            </div>`
          : ''
      }
    `;
  }

  function renderIntonationSlide(ic) {
    const chosen = intonationAnswers[ic.id];
    const answered = chosen !== undefined;
    return `
      <div class="b3-subcard-meta" style="margin-bottom: 0.75rem;">
        <h2 class="b3-section-title" style="margin-top: 0;">Интонационный контур · ${ic.role}</h2>
        ${answered ? renderContourSvg(ic.contourType, true) : ''}
      </div>
      ${renderContourSvg('compare')}
      <p class="b3-quote">${ic.phrase}</p>
      <div class="b3-opt-list">
        ${ic.opts
          .map((opt, oi) => {
            let cls = '';
            if (answered) {
              if (oi === ic.correct) cls = 'is-correct';
              else if (oi === chosen) cls = 'is-wrong';
            }
            return `<button class="b3-opt-btn ${cls}" data-ic-id="${ic.id}" data-ic-opt="${oi}" ${answered ? 'disabled' : ''}>${opt}</button>`;
          })
          .join('')}
      </div>
      ${answered ? `<div class="b3-feedback is-ok"><p>${ic.explain}</p></div>` : ''}
    `;
  }

  // ==================== LAB 02 SLIDE ====================
  function renderStressSlide(dr, idx) {
    const chosenIdx = stressSelected[dr.id];
    const hasChoice = chosenIdx !== undefined;
    const isHit = hasChoice && dr.targetIndexes.includes(chosenIdx);
    const chosenToken = hasChoice ? dr.tokens[chosenIdx] : null;
    return `
      <div class="b3-stress-head">
        <span class="b3-role-tag">0${idx + 1} · ${dr.role}</span>
        <span class="b3-stress-goal">Задача: ${dr.goal}</span>
      </div>
      <h2 class="b3-section-title" style="margin-bottom: 1rem;">Нажмите на главное слово для этой роли</h2>
      <div class="b3-stress-box">
        <div class="b3-stress-sentence">
          ${dr.tokens
            .map((tok, ti) => {
              if (!tok.clickable) return `<span class="b3-word is-static">${tok.word}</span>`;
              const isSel = chosenIdx === ti;
              const isTarget = dr.targetIndexes.includes(ti);
              let cls = 'is-clickable';
              if (isSel) cls += isTarget ? ' is-sel-ok' : ' is-sel-warn';
              return `<button class="b3-word ${cls}" data-st-id="${dr.id}" data-st-idx="${ti}">${isSel ? '<span class="b3-stress-mark">▲</span>' : ''}${tok.word}</button>`;
            })
            .join(' ')}
        </div>
      </div>
      ${
        hasChoice
          ? `<div class="b3-feedback ${isHit ? 'is-ok' : 'is-warn'}">
              <strong>${isHit ? 'Точный логический центр!' : 'Смысловой сдвиг — попробуйте другое слово:'}</strong>
              <p>«${chosenToken.word}» — ${chosenToken.meaning}</p>
              ${isHit ? `<p class="b3-feedback-note">${dr.explain}</p>` : ''}
            </div>`
          : `<p class="b3-muted-p" style="margin-top: 0.9rem;">Подсветкой отмечены кликабельные слова — выберите одно.</p>`
      }
    `;
  }

  // ==================== LAB 03 SLIDES ====================
  function renderTeleprompterSlide() {
    const scripts = d().teleprompterScripts;
    const sc = scripts[tpScriptIdx] || scripts[0];
    const totalWords = sc.chunks.reduce((acc, ch) => acc + countWords(ch.text), 0);
    const estSec = Math.round((totalWords / tpBaseWpm) * 60 + (tpAdaptive ? 10 : 0));
    const progressPct = tpChunkIdx >= 0 ? Math.min(100, Math.round(((tpChunkIdx + 1) / sc.chunks.length) * 100)) : 0;
    const phaseLabels = {
      idle: 'Готов к запуску',
      speak: 'Рабочий темп',
      slow: 'Акцентное замедление',
      pause: 'Пауза дыхания',
      done: 'Питч завершён',
    };

    return `
      <div class="b3-card-head" style="margin-bottom: 0.85rem;">
        <div>
          <h2 class="b3-section-title" style="margin-top: 0;">${sc.title}</h2>
          <p class="b3-muted-p">${totalWords} слов · ~${estSec} с · целевой темп ${sc.targetWpm} сл/мин</p>
        </div>
        <div class="b3-pill-switch">
          ${scripts.map((s, idx) => `<button class="b3-pill-btn ${idx === tpScriptIdx ? 'is-active' : ''}" data-tp-script="${idx}">${s.role}</button>`).join('')}
        </div>
      </div>

      <div class="b3-tp-controls">
        <div class="b3-tp-group">
          <span class="b3-ctrl-label">Темп:</span>
          ${[105, 120, 140].map((w) => `<button class="b3-rate-btn ${tpBaseWpm === w ? 'is-active' : ''}" data-tp-wpm="${w}">${w} сл/мин</button>`).join('')}
        </div>
        <label class="b3-check-inline">
          <input type="checkbox" id="b3-tp-adaptive" ${tpAdaptive ? 'checked' : ''} />
          <span>Замедление и паузы</span>
        </label>
        <label class="b3-check-inline">
          <input type="checkbox" id="b3-tp-score" ${tpShowScore ? 'checked' : ''} />
          <span>Партитура</span>
        </label>
      </div>

      <div class="b3-tp-stage">
        <div class="b3-tp-hud">
          <span id="b3-tp-phase" class="b3-tp-phase ${tpPhase === 'slow' ? 'is-slow' : tpPhase === 'pause' ? 'is-pause' : tpPhase === 'speak' ? 'is-speak' : ''}">${phaseLabels[tpPhase] || 'Готов'}</span>
          <span id="b3-tp-timer" class="b3-tp-timer">${tpElapsedSec} с</span>
        </div>
        <div class="b3-tp-bar"><span id="b3-tp-bar-fill" style="width: ${progressPct}%"></span></div>
        <div class="b3-tp-text">
          ${sc.chunks
            .map((ch, idx) => {
              const cls = ['b3-tp-chunk', idx === tpChunkIdx ? 'is-active' : '', tpChunkIdx > idx ? 'is-past' : '', tpShowScore && ch.stress ? 'is-stress' : ''].filter(Boolean).join(' ');
              const pauseTag = tpShowScore && ch.pauseAfter ? `<span class="b3-tp-pause ${ch.pauseAfter === '//' ? 'is-long' : ''}">${ch.pauseAfter}</span>` : '';
              const toneTag = tpShowScore && ch.tone === 'down' ? `<span class="b3-tp-tone">↘</span>` : '';
              return `<span class="${cls}" data-tp-chunk="${idx}">${ch.text}${toneTag}</span>${pauseTag} `;
            })
            .join('')}
        </div>
      </div>

      <div class="b3-actions">
        <button class="bm-btn bm-btn--primary bm-btn--sm" id="b3-tp-play">${tpPlaying ? '⏸ Пауза суфлёра' : '▶ Запустить суфлёр'}</button>
        <button class="bm-btn bm-btn--sm" id="b3-tp-reset">В начало</button>
      </div>
    `;
  }

  function renderMeasureSlide() {
    const scripts = d().teleprompterScripts;
    const sc = scripts[tpScriptIdx] || scripts[0];
    const fullText = sc.chunks.map((c) => c.text).join(' ');
    return `
      <div class="b3-card-head" style="margin-bottom: 0.85rem;">
        <div>
          <h2 class="b3-section-title" style="margin-top: 0;">Прочитайте питч вслух и замерьте темп</h2>
          <p class="b3-muted-p">Нажмите «Начать замер», уверенно произнесите текст с паузами, затем остановите таймер.</p>
        </div>
        <div class="b3-pill-switch">
          ${scripts.map((s, idx) => `<button class="b3-pill-btn ${idx === tpScriptIdx ? 'is-active' : ''}" data-tp-script="${idx}">${s.role}</button>`).join('')}
        </div>
      </div>
      <div class="b3-read-box">${fullText}</div>
      <div class="b3-actions">
        <button class="bm-btn ${readMeasuring ? 'bm-btn--dark' : 'bm-btn--primary'} bm-btn--sm" id="b3-read-toggle">
          ${readMeasuring ? '⏹ Завершить и посчитать сл/мин' : '▶ Начать замер вслух'}
        </button>
      </div>
      ${renderReadResult()}
    `;
  }

  function renderReadResult() {
    if (!readResult) return '';
    const { wpm, sec, words } = readResult;
    const pct = Math.max(4, Math.min(96, Math.round(((wpm - 70) / 110) * 100)));
    const cls = wpm >= 100 && wpm <= 135 ? 'is-ok' : 'is-warn';
    const verdict = wpm < 100
      ? 'Слишком медленно — попробуйте чуть бодрее без затяжек между связками слов.'
      : wpm <= 135
      ? 'Отличный деловой темп! Вы попадаете в коридор уверенного эксперта БМ (110–130 сл/мин).'
      : 'Темп ускорен — добавьте паузу (//) перед терминами и ключевыми цифрами.';
    return `
      <div class="b3-feedback ${cls}">
        <div class="b3-wpm-head"><strong>Ваша скорость: ${wpm} сл/мин</strong><span>${words} слов за ${sec} с</span></div>
        <div class="b3-wpm-scale">
          <div class="b3-wpm-zone">Коридор 110–130</div>
          <div class="b3-wpm-pin" style="left: ${pct}%"></div>
        </div>
        <p>${verdict}</p>
      </div>
    `;
  }

  // ==================== LAB 04 SLIDES ====================
  function renderWarmupSlide() {
    return `
      <h2 class="b3-section-title" style="margin-bottom: 0.35rem;">Разминка перед переговорами (90 секунд)</h2>
      <p class="b3-muted-p" style="margin-bottom: 1.1rem;">Запустите 2–4 шага, чтобы снять зажим и поставить грудной тембр эксперта.</p>
      <div class="b3-warmup-grid">
        ${d().warmupSteps
          .map((w, idx) => {
            const isAct = warmupActiveIdx === idx;
            const isW = warmupDone.has(w.id);
            return `
              <article class="b3-warmup-card ${isAct ? 'is-active' : ''} ${isW ? 'is-done' : ''}">
                <div class="b3-warmup-top">
                  <span class="b3-role-tag">0${idx + 1} · ${isAct ? `${warmupLeftSec} с` : `${w.sec} с`}</span>
                  ${isW ? '<span class="b3-done-dot">✓</span>' : ''}
                </div>
                <h3>${w.title}</h3>
                <p>${w.desc}</p>
                <button class="bm-btn bm-btn--sm ${isAct ? 'bm-btn--dark' : ''}" data-warmup-idx="${idx}">
                  ${isAct ? '⏹ Стоп' : '▶ Старт'}
                </button>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderTermsSlide() {
    const terms = d().dictionTerms;
    const term = terms[activeTermIdx] || terms[0];
    return `
      <h2 class="b3-section-title" style="margin-bottom: 0.35rem;">Словарь дикции МАНУФОРМ</h2>
      <p class="b3-muted-p" style="margin-bottom: 1rem;">Нажмите на термин, чтобы увидеть слоговый ритм и подсказку артикуляции.</p>
      <div class="b3-term-pills">
        ${terms.map((t, idx) => `<button class="b3-pill-btn ${idx === activeTermIdx ? 'is-active' : ''}" data-term-idx="${idx}">${t.term}</button>`).join('')}
      </div>
      <div class="b3-term-focus">
        <div class="b3-term-rate">${term.rate}</div>
        <div class="b3-term-syl">${term.syllables}</div>
        <p>${term.tip}</p>
      </div>
    `;
  }

  function renderTwistersSlide() {
    const twisters = d().tongueTwisters;
    const tt = twisters[ttActiveIdx] || twisters[0];
    return `
      <div class="b3-card-head" style="margin-bottom: 0.85rem;">
        <div>
          <h2 class="b3-section-title" style="margin-top: 0;">${tt.title}</h2>
          <p class="b3-muted-p">${tt.tip}</p>
        </div>
        <div class="b3-pill-switch">
          ${twisters.map((_, idx) => `<button class="b3-pill-btn ${idx === ttActiveIdx ? 'is-active' : ''}" data-tt-idx="${idx}">0${idx + 1}</button>`).join('')}
        </div>
      </div>
      <div class="b3-tt-stage">
        ${tt.words.map((w, wi) => `<span class="b3-tt-word ${wi === ttWordIdx ? 'is-active' : ''}" data-tt-word="${wi}">${w}</span>`).join(' ')}
      </div>
      <div class="b3-tp-controls" style="margin-top: 1.1rem; margin-bottom: 0;">
        <div class="b3-tp-group">
          ${[{ v: 0.8, l: '×0.8 Чётко' }, { v: 1.0, l: '×1.0 Рабочий' }, { v: 1.2, l: '×1.2 Быстро' }]
            .map((s) => `<button class="b3-rate-btn ${ttSpeed === s.v ? 'is-active' : ''}" data-tt-speed="${s.v}">${s.l}</button>`)
            .join('')}
        </div>
        <button class="bm-btn bm-btn--primary bm-btn--sm" id="b3-tt-play">${ttPlaying ? '⏹ Стоп' : '▶ Пуск метронома'}</button>
      </div>
    `;
  }

  function renderRecorderSlide() {
    return `
      <h2 class="b3-section-title" style="margin-bottom: 0.35rem;">Голосовая проба и самооценка</h2>
      <p class="b3-muted-p" style="margin-bottom: 1rem;">Запись остаётся строго в вашем браузере — проверьте паузы, дикцию и уверенную точку вниз.</p>
      <div class="b3-rec-box">
        <canvas id="b3-wave-canvas" class="b3-wave-canvas" width="680" height="84"></canvas>
        <div class="b3-rec-meta">
          <button class="bm-btn ${recStatus === 'recording' ? 'bm-btn--dark' : 'bm-btn--primary'} bm-btn--sm" id="b3-rec-toggle">
            ${recStatus === 'recording' ? '⏹ Остановить запись' : '● Записать пробу'}
          </button>
          <span class="b3-muted-p">
            ${
              recStatus === 'recording' ? 'Идёт запись… Говорите уверенно с паузами.'
              : recStatus === 'ready' ? `Готово: ${recDurationSec} с · Выявлено пауз: ${recPauseCount}`
              : recStatus === 'error' ? recErrorMsg
              : 'Нажмите кнопку для локальной проверки голоса.'
            }
          </span>
        </div>
        ${recAudioUrl ? `<audio controls src="${recAudioUrl}" class="b3-audio-player"></audio>` : ''}
      </div>
      <div class="b3-checklist">
        ${d().voiceChecklist
          .map(
            (item) => `
            <label class="b3-check-row ${voiceChecklistDone.has(item.id) ? 'is-checked' : ''}">
              <input type="checkbox" data-vc-id="${item.id}" ${voiceChecklistDone.has(item.id) ? 'checked' : ''} />
              <span>${item.text}</span>
            </label>`
          )
          .join('')}
      </div>
    `;
  }

  // ==================== TELEPROMPTER & METRONOME ====================
  function advanceTeleprompter() {
    if (!tpPlaying) return;
    const sc = d().teleprompterScripts[tpScriptIdx];
    if (!sc) return;
    tpChunkIdx++;
    if (tpChunkIdx >= sc.chunks.length) {
      tpPlaying = false;
      tpPhase = 'done';
      if (tpElapsedInterval) { clearInterval(tpElapsedInterval); tpElapsedInterval = null; }
      markDone('tempo');
      render();
      return;
    }
    const ch = sc.chunks[tpChunkIdx];
    const speakMs = Math.max(650, Math.round(countWords(ch.text) * (60000 / tpBaseWpm) * (tpAdaptive && (ch.slow || ch.stress) ? 1.28 : 1.0)));
    const pauseMs = tpAdaptive ? (ch.pauseAfter === '//' ? 1200 : ch.pauseAfter === '/' ? 520 : 0) : 0;
    tpPhase = tpAdaptive && ch.slow ? 'slow' : 'speak';
    updateTeleprompterDom(sc);
    tpTimer = setTimeout(() => {
      if (!tpPlaying) return;
      if (pauseMs > 0) {
        tpPhase = 'pause';
        updateTeleprompterDom(sc);
        tpTimer = setTimeout(() => advanceTeleprompter(), pauseMs);
      } else advanceTeleprompter();
    }, speakMs);
  }

  function updateTeleprompterDom(sc) {
    const phaseEl = document.getElementById('b3-tp-phase');
    const fillEl = document.getElementById('b3-tp-bar-fill');
    const timerEl = document.getElementById('b3-tp-timer');
    if (timerEl) timerEl.textContent = `${tpElapsedSec} с`;
    if (fillEl) fillEl.style.width = `${tpChunkIdx >= 0 ? Math.min(100, Math.round(((tpChunkIdx + 1) / sc.chunks.length) * 100)) : 0}%`;
    if (phaseEl) {
      const labels = { idle: 'Готов к запуску', speak: 'Рабочий темп', slow: 'Акцентное замедление', pause: 'Пауза дыхания', done: 'Питч завершён' };
      phaseEl.textContent = labels[tpPhase] || 'Готов';
      phaseEl.className = `b3-tp-phase ${tpPhase === 'slow' ? 'is-slow' : tpPhase === 'pause' ? 'is-pause' : tpPhase === 'speak' ? 'is-speak' : ''}`;
    }
    document.querySelectorAll('[data-tp-chunk]').forEach((el) => {
      const idx = Number(el.dataset.tpChunk);
      el.classList.toggle('is-active', idx === tpChunkIdx);
      el.classList.toggle('is-past', idx < tpChunkIdx);
    });
  }

  function advanceMetronome() {
    if (!ttPlaying) return;
    const tt = d().tongueTwisters[ttActiveIdx];
    if (!tt) return;
    ttWordIdx = (ttWordIdx + 1) % tt.words.length;
    document.querySelectorAll('[data-tt-word]').forEach((el) => {
      el.classList.toggle('is-active', Number(el.dataset.ttWord) === ttWordIdx);
    });
    ttTimer = setTimeout(advanceMetronome, Math.round(520 / ttSpeed + (tt.words[ttWordIdx].length > 12 ? 180 : 0)));
  }

  async function toggleRecorder() {
    if (recStatus === 'recording') {
      recStatus = 'ready';
      recDurationSec = Math.max(1, Math.round((Date.now() - recStartMs) / 1000));
      stopRecorderStreams();
      markDone('articulation');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      recStatus = 'error';
      recErrorMsg = 'Браузер не поддерживает запись звука — используйте разминку, словарь и метроном.';
      render();
      return;
    }
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recChunks = []; recPauseCount = 0; recSilenceStart = 0; recHadSpeech = false; recStartMs = Date.now();
      if (recAudioUrl) { try { URL.revokeObjectURL(recAudioUrl); } catch {} recAudioUrl = null; }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        recAudioCtx = new AudioCtx();
        const src = recAudioCtx.createMediaStreamSource(recStream);
        recAnalyser = recAudioCtx.createAnalyser();
        recAnalyser.fftSize = 256;
        src.connect(recAnalyser);
      }
      recMediaRecorder = new MediaRecorder(recStream);
      recMediaRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) recChunks.push(ev.data); };
      recMediaRecorder.onstop = () => {
        if (recChunks.length > 0) recAudioUrl = URL.createObjectURL(new Blob(recChunks, { type: recChunks[0].type || 'audio/webm' }));
        render();
      };
      recMediaRecorder.start();
      recStatus = 'recording';
      render();
      drawWaveLoop();
    } catch {
      recStatus = 'error';
      recErrorMsg = 'Доступ к микрофону отклонён. Разрешите его в настройках браузера или работайте без записи.';
      stopRecorderStreams();
      render();
    }
  }

  function drawWaveLoop() {
    if (recStatus !== 'recording' || !recAnalyser) return;
    const canvas = document.getElementById('b3-wave-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const data = new Uint8Array(recAnalyser.frequencyBinCount);
      recAnalyser.getByteTimeDomainData(data);
      ctx.fillStyle = '#222120';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#467D78';
      ctx.lineWidth = 2;
      ctx.beginPath();
      let sumSq = 0;
      const slice = canvas.width / data.length;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sumSq += v * v;
        const y = canvas.height / 2 + v * (canvas.height * 0.42);
        if (i === 0) ctx.moveTo(0, y);
        else ctx.lineTo(i * slice, y);
      }
      ctx.stroke();
      const rms = Math.sqrt(sumSq / data.length);
      const now = Date.now();
      if (rms > 0.045) {
        recHadSpeech = true;
        if (recSilenceStart && now - recSilenceStart >= 450) recPauseCount++;
        recSilenceStart = 0;
      } else if (recHadSpeech && !recSilenceStart) recSilenceStart = now;
    }
    recRaf = requestAnimationFrame(drawWaveLoop);
  }

  function stepSlide(delta) {
    const labs = d().labs;
    const labIdx = labs.findIndex((l) => l.id === activeLab);
    const total = getTotalSlides(activeLab);
    const cur = labStep[activeLab] || 0;
    if (delta > 0) {
      if (cur < total - 1) {
        stopAll();
        labStep[activeLab] = cur + 1;
        render();
      } else if (labIdx < labs.length - 1) {
        stopAll();
        activeLab = labs[labIdx + 1].id;
        render();
      }
    } else if (delta < 0) {
      if (cur > 0) {
        stopAll();
        labStep[activeLab] = cur - 1;
        render();
      } else if (labIdx > 0) {
        stopAll();
        activeLab = labs[labIdx - 1].id;
        labStep[activeLab] = getTotalSlides(activeLab) - 1;
        render();
      }
    }
  }

  function bindEvents(container) {
    container.querySelectorAll('[data-b3-lab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.b3Lab === activeLab) return;
        stopAll();
        activeLab = btn.dataset.b3Lab;
        render();
      });
    });

    container.querySelectorAll('[data-b3-step]').forEach((dot) => {
      dot.addEventListener('click', () => {
        stopAll();
        labStep[activeLab] = Number(dot.dataset.b3Step);
        render();
      });
    });

    const prevSlideBtn = container.querySelector('#b3-slide-prev');
    const nextSlideBtn = container.querySelector('#b3-slide-next');
    if (prevSlideBtn) prevSlideBtn.addEventListener('click', () => stepSlide(-1));
    if (nextSlideBtn) nextSlideBtn.addEventListener('click', () => stepSlide(1));

    // Lab 01: Pauses
    container.querySelectorAll('[data-pause-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dr = d().pauseDrills[labStep.pauses];
        const idx = Number(btn.dataset.pauseSlot);
        if (!pauseMarks[dr.id]) pauseMarks[dr.id] = {};
        const cur = pauseMarks[dr.id][idx] || '';
        pauseMarks[dr.id][idx] = cur === '' ? '/' : cur === '/' ? '//' : '';
        pauseChecked[dr.id] = false;
        pauseShowTarget[dr.id] = false;
        render();
      });
    });
    const pCheck = container.querySelector('#b3-pause-check');
    if (pCheck) pCheck.addEventListener('click', () => {
      const dr = d().pauseDrills[labStep.pauses];
      pauseChecked[dr.id] = true;
      pauseShowTarget[dr.id] = false;
      if (Object.keys(pauseChecked).length >= 1 && Object.keys(intonationAnswers).length >= 1) markDone('pauses');
      render();
    });
    const pTarget = container.querySelector('#b3-pause-target');
    if (pTarget) pTarget.addEventListener('click', () => {
      const dr = d().pauseDrills[labStep.pauses];
      pauseShowTarget[dr.id] = !pauseShowTarget[dr.id];
      render();
    });
    const pReset = container.querySelector('#b3-pause-reset');
    if (pReset) pReset.addEventListener('click', () => {
      const dr = d().pauseDrills[labStep.pauses];
      pauseMarks[dr.id] = {};
      pauseChecked[dr.id] = false;
      pauseShowTarget[dr.id] = false;
      render();
    });

    container.querySelectorAll('[data-ic-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        intonationAnswers[btn.dataset.icId] = Number(btn.dataset.icOpt);
        if (Object.keys(intonationAnswers).length >= 2 || (Object.keys(intonationAnswers).length >= 1 && Object.keys(pauseChecked).length >= 1)) {
          markDone('pauses');
        }
        render();
      });
    });

    // Lab 02: Stress
    container.querySelectorAll('[data-st-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.stId;
        const idx = Number(btn.dataset.stIdx);
        stressSelected[id] = idx;
        const dr = d().stressDrills.find((x) => x.id === id);
        if (dr && dr.targetIndexes.includes(idx)) stressCorrectSet.add(id);
        if (stressCorrectSet.size >= 3 || Object.keys(stressSelected).length >= 4) markDone('stress');
        render();
      });
    });

    // Lab 03: Teleprompter
    container.querySelectorAll('[data-tp-script]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopTeleprompter();
        tpScriptIdx = Number(btn.dataset.tpScript);
        tpChunkIdx = -1;
        tpPhase = 'idle';
        tpElapsedSec = 0;
        readMeasuring = false;
        readResult = null;
        render();
      });
    });
    container.querySelectorAll('[data-tp-wpm]').forEach((btn) => {
      btn.addEventListener('click', () => { tpBaseWpm = Number(btn.dataset.tpWpm); render(); });
    });
    const adaptCb = container.querySelector('#b3-tp-adaptive');
    if (adaptCb) adaptCb.addEventListener('change', () => { tpAdaptive = adaptCb.checked; });
    const scoreCb = container.querySelector('#b3-tp-score');
    if (scoreCb) scoreCb.addEventListener('change', () => { tpShowScore = scoreCb.checked; render(); });
    const tpPlayBtn = container.querySelector('#b3-tp-play');
    if (tpPlayBtn) tpPlayBtn.addEventListener('click', () => {
      if (tpPlaying) { stopTeleprompter(); render(); }
      else {
        if (tpPhase === 'done' || tpChunkIdx >= d().teleprompterScripts[tpScriptIdx].chunks.length - 1) {
          tpChunkIdx = -1; tpElapsedSec = 0;
        }
        tpPlaying = true; tpPhase = 'speak';
        if (tpElapsedInterval) clearInterval(tpElapsedInterval);
        tpElapsedInterval = setInterval(() => {
          tpElapsedSec++;
          const el = document.getElementById('b3-tp-timer');
          if (el) el.textContent = `${tpElapsedSec} с`;
        }, 1000);
        render();
        advanceTeleprompter();
      }
    });
    const tpResetBtn = container.querySelector('#b3-tp-reset');
    if (tpResetBtn) tpResetBtn.addEventListener('click', () => {
      stopTeleprompter(); tpChunkIdx = -1; tpPhase = 'idle'; tpElapsedSec = 0; render();
    });
    const readBtn = container.querySelector('#b3-read-toggle');
    if (readBtn) readBtn.addEventListener('click', () => {
      const sc = d().teleprompterScripts[tpScriptIdx];
      if (!readMeasuring) {
        readMeasuring = true; readStartMs = Date.now(); readResult = null;
      } else {
        readMeasuring = false;
        const sec = Math.max(1, Math.round((Date.now() - readStartMs) / 1000));
        const words = sc.chunks.reduce((acc, ch) => acc + countWords(ch.text), 0);
        readResult = { wpm: Math.round((words / sec) * 60), sec, words };
        markDone('tempo');
      }
      render();
    });

    // Lab 04: Articulation
    container.querySelectorAll('[data-warmup-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.warmupIdx);
        if (warmupActiveIdx === idx) { stopWarmup(); render(); return; }
        stopWarmup();
        const w = d().warmupSteps[idx];
        warmupActiveIdx = idx; warmupLeftSec = w.sec;
        warmupTimer = setInterval(() => {
          warmupLeftSec--;
          if (warmupLeftSec <= 0) {
            warmupDone.add(w.id); stopWarmup();
            if (warmupDone.size >= 2) markDone('articulation');
          }
          render();
        }, 1000);
        render();
      });
    });
    container.querySelectorAll('[data-term-idx]').forEach((btn) => {
      btn.addEventListener('click', () => { activeTermIdx = Number(btn.dataset.termIdx); render(); });
    });
    container.querySelectorAll('[data-tt-idx]').forEach((btn) => {
      btn.addEventListener('click', () => { stopMetronome(); ttActiveIdx = Number(btn.dataset.ttIdx); render(); });
    });
    container.querySelectorAll('[data-tt-speed]').forEach((btn) => {
      btn.addEventListener('click', () => { ttSpeed = Number(btn.dataset.ttSpeed); render(); });
    });
    const ttPlayBtn = container.querySelector('#b3-tt-play');
    if (ttPlayBtn) ttPlayBtn.addEventListener('click', () => {
      if (ttPlaying) { stopMetronome(); render(); }
      else { ttPlaying = true; ttWordIdx = -1; render(); advanceMetronome(); }
    });
    const recBtn = container.querySelector('#b3-rec-toggle');
    if (recBtn) recBtn.addEventListener('click', () => toggleRecorder());
    container.querySelectorAll('[data-vc-id]').forEach((cb) => {
      cb.addEventListener('change', () => {
        if (cb.checked) voiceChecklistDone.add(cb.dataset.vcId);
        else voiceChecklistDone.delete(cb.dataset.vcId);
        if (voiceChecklistDone.size >= 3) markDone('articulation');
        render();
      });
    });

    // Swipe navigation for mobile deck
    const stage = container.querySelector('#b3-deck-stage');
    if (stage) {
      let sx = 0; let sy = 0; let skip = false;
      stage.addEventListener('touchstart', (e) => {
        skip = !!e.target.closest('canvas, input, audio');
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (skip) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.4) stepSlide(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
  }

  return { render, stepSlide, stopAll, reset };
})();
