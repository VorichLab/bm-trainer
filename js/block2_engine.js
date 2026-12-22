/* ==========================================================================
   БЛОК 2: Движок диалогового тренажера v2.0
   - Библиотека из 4 кейсов (Страна Заречная, APEX, Тула, Секретарский барьер)
   - Перемешивание ответов (Fisher-Yates) + скрытие подсказок в режиме «Экзамен»
   - Опциональный таймер 30 сек на реплику
   - Полная матрица чек-листа (0/1/2) + вето по лояльности (< 35%)
   - Мобильная шторка (Drawer) для Карточки ПФ
   - «Альбом БМ» прямо внутри переговорной
   - Ввод ФИО, Печать/PDF и копирование отчёта для Telegram / ПланФикс
   ========================================================================== */

window.BMBlock2 = (function () {
  let activeCaseId = 'zarechnaya';
  let screen = 'briefing'; // 'briefing' | 'recon' | 'dialogue' | 'report'
  let mode = 'learning';   // 'learning' | 'exam'
  let timerEnabled = false;
  let timerLeft = 30;
  let timerId = null;

  let currentNodeId = 's1_start';
  let shuffledChoicesMap = {}; // nodeId -> shuffled array of choices
  let history = [];
  let unlockedCrm = [];
  let lastUnlockedCrm = [];
  let loyalty = {};
  let lastLoyaltyDeltas = {};
  let deltaSeq = 0;
  let criteriaScores = {};
  let lastFeedback = null;
  let mistakesLog = [];
  let drawerOpen = false;
  let albumOpen = false;
  let albumTab = 'dossier'; // 'dossier' | 'refs'
  let isTyping = false;
  let typingSpeaker = null;
  let typingTimerId = null;

  // Recon (pre-meeting blueprint & booklet hotspot inspection)
  let reconSlideIdx = 0;
  let foundReconPins = [];
  let activeReconPinId = null;
  let reconAnswers = {}; // pinId -> { optId, ok, explain }
  let reconShuffledOpts = {}; // pinId -> shuffled options

  // Interactive diagnosis & client-oriented pitch builder state
  let diagnosedRadicals = {}; // stakeholderId -> true
  let diagSelections = {}; // stakeholderId -> optionId
  let pitchSelections = {}; // blockId -> optionId
  let pitchShuffledOpts = {}; // blockId -> shuffled options

  function getAllCases() {
    return [window.BM_BLOCK2_CASE, ...(window.BM_EXTRA_CASES || [])].filter(Boolean);
  }

  function getCase() {
    return getAllCases().find((c) => c.id === activeCaseId) || window.BM_BLOCK2_CASE;
  }

  function shuffle(arr) {
    if (!Array.isArray(arr)) return [];
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getChoicesForNode(nodeId) {
    if (!shuffledChoicesMap[nodeId]) {
      const node = getCase().nodes[nodeId];
      shuffledChoicesMap[nodeId] = node && Array.isArray(node.choices) ? shuffle(node.choices) : [];
    }
    return shuffledChoicesMap[nodeId];
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (!timerEnabled || mode !== 'exam' || screen !== 'dialogue') return;
    timerLeft = 30;
    timerId = setInterval(() => {
      timerLeft--;
      const pill = document.getElementById('b2-timer-pill');
      if (pill) {
        pill.textContent = `⏱ ${timerLeft} сек`;
        pill.classList.toggle('is-urgent', timerLeft <= 8);
      }
      if (timerLeft <= 0) {
        stopTimer();
        // Gentle penalty on timeout without killing dialogue
        Object.keys(loyalty).forEach((k) => { loyalty[k] = Math.max(0, loyalty[k] - 5); });
        history.push({ kind: 'system', text: 'Время на ответ истекло (−5% лояльности участников). Выберите реплику быстрее!' });
        render();
      }
    }, 1000);
  }

  function clearTypingTimer() {
    if (typingTimerId) {
      clearTimeout(typingTimerId);
      typingTimerId = null;
    }
    isTyping = false;
    typingSpeaker = null;
  }

  function reset(silent = false) {
    stopTimer();
    clearTypingTimer();
    screen = 'briefing';
    currentNodeId = 's1_start';
    shuffledChoicesMap = {};
    history = [];
    unlockedCrm = [];
    lastUnlockedCrm = [];
    lastLoyaltyDeltas = {};
    criteriaScores = {};
    lastFeedback = null;
    mistakesLog = [];
    diagnosedRadicals = {};
    diagSelections = {};
    pitchSelections = {};
    pitchShuffledOpts = {};
    drawerOpen = false;
    albumOpen = false;
    reconSlideIdx = 0;
    foundReconPins = [];
    activeReconPinId = null;
    reconAnswers = {};
    reconShuffledOpts = {};
    diagnosedRadicals = {};
    diagSelections = {};
    pitchSelections = {};
    pitchShuffledOpts = {};
    const c = getCase();
    loyalty = {};
    Object.values(c.stakeholders).forEach((p) => { loyalty[p.id] = p.startLoyalty; });
    if (!silent) render();
  }

  function startRecon() {
    const c = getCase();
    if (!c.meta.recon || !c.meta.recon.length || mode === 'exam') {
      startDialogue();
      return;
    }
    stopTimer();
    clearTypingTimer();
    screen = 'recon';
    reconSlideIdx = 0;
    foundReconPins = [];
    activeReconPinId = null;
    reconAnswers = {};
    reconShuffledOpts = {};
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startDialogue(fromRecon = false) {
    stopTimer();
    clearTypingTimer();
    const c = getCase();
    screen = 'dialogue';
    currentNodeId = 's1_start';
    shuffledChoicesMap = {};
    history = [];
    unlockedCrm = [];
    lastUnlockedCrm = [];
    lastLoyaltyDeltas = {};
    criteriaScores = {};
    c.criteria.forEach((cr) => { criteriaScores[cr.id] = 0; });
    loyalty = {};
    Object.values(c.stakeholders).forEach((p) => { loyalty[p.id] = p.startLoyalty; });
    lastFeedback = null;
    mistakesLog = [];
    diagnosedRadicals = {};
    diagSelections = {};
    pitchSelections = {};
    pitchShuffledOpts = {};
    drawerOpen = false;
    albumOpen = false;
    albumTab = c.meta.dossier && c.meta.dossier.length ? 'dossier' : 'refs';
    if (fromRecon && c.meta.recon) {
      const totalPins = c.meta.recon.reduce((s, sl) => s + (sl.pins ? sl.pins.length : 0), 0);
      history.push({
        kind: 'system',
        text: `Подготовка завершена: найдено ${foundReconPins.length} из ${totalPins} скрытых зацепок в чертежах и буклете APEX.`,
      });
    }
    pushNodeToHistory('s1_start');
    render();
    startTimer();
  }

  function pushNodeToHistory(nodeId) {
    const c = getCase();
    const node = c.nodes[nodeId];
    if (!node) return;
    if (node.systemNote) {
      history.push({ kind: 'system', text: node.systemNote });
    }
    const sp = c.stakeholders[node.speaker];
    history.push({
      kind: 'client',
      speakerId: node.speaker,
      sender: `${sp.name} · ${sp.role}`,
      text: node.text,
    });
  }

  function computeResult(c) {
    const maxPts = c.criteria.length * 2;
    const totalPts = c.criteria.reduce((sum, cr) => sum + (criteriaScores[cr.id] || 0), 0);
    const pct = maxPts > 0 ? Math.round((totalPts / maxPts) * 100) : 0;
    const vetoThreshold = c.loyaltyVeto || 35;
    const vetoedBy = Object.values(c.stakeholders).filter((p) => (loyalty[p.id] || 0) < vetoThreshold);
    const passed = pct >= 75 && vetoedBy.length === 0;
    return { totalPts, maxPts, pct, vetoedBy, passed };
  }

  function selectChoice(choiceId) {
    if (isTyping) return;
    stopTimer();
    const c = getCase();
    const node = c.nodes[currentNodeId];
    if (!node) return;
    const ch = node.choices.find((x) => x.id === choiceId);
    if (!ch) return;

    history.push({
      kind: 'player',
      sender: 'Вы · Руководитель проекта БМ',
      text: ch.text,
      isNew: true,
    });

    if (ch.score) {
      Object.entries(ch.score).forEach(([k, pts]) => {
        criteriaScores[k] = Math.min(2, Math.max(0, pts));
      });
    }

    lastLoyaltyDeltas = {};
    deltaSeq++;
    if (ch.loyalty) {
      Object.entries(ch.loyalty).forEach(([k, delta]) => {
        if (loyalty[k] !== undefined) {
          loyalty[k] = Math.max(0, Math.min(100, loyalty[k] + delta));
          if (delta !== 0) lastLoyaltyDeltas[k] = { delta, seq: deltaSeq };
        }
      });
    }

    lastUnlockedCrm = [];
    if (ch.unlockCrm) {
      ch.unlockCrm.forEach((fid) => {
        if (!unlockedCrm.includes(fid)) {
          unlockedCrm.push(fid);
          lastUnlockedCrm.push(fid);
        }
      });
    }

    lastFeedback = {
      type: ch.feedbackType,
      title: ch.feedbackTitle,
      text: ch.feedback,
    };

    if (ch.feedbackType !== 'ok') {
      mistakesLog.push({
        stage: node.stage,
        title: ch.feedbackTitle,
        detail: ch.feedback,
      });
    }

    if (ch.next === 'END') {
      const res = computeResult(c);
      window.BMApp.recordB2Result(res.pct, c.id, res.passed);
      screen = 'report';
      drawerOpen = false;
      albumOpen = false;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const nextNode = c.nodes[ch.next];
      currentNodeId = ch.next;
      isTyping = true;
      typingSpeaker = nextNode ? nextNode.speaker : null;
      render();
      const scrollFeed = () => {
        const feed = document.getElementById('b2-feed');
        if (feed) feed.scrollTop = feed.scrollHeight;
      };
      setTimeout(scrollFeed, 25);

      typingTimerId = setTimeout(() => {
        clearTypingTimer();
        pushNodeToHistory(currentNodeId);
        render();
        startTimer();
        setTimeout(scrollFeed, 35);
      }, 420);
    }
  }

  function submitDiagnosis() {
    if (isTyping) return;
    stopTimer();
    const c = getCase();
    const node = c.nodes[currentNodeId];
    if (!node || node.type !== 'diagnose') return;
    const targets = node.targets || [];
    if (targets.some((t) => !diagSelections[t.stakeholderId])) return;

    let correctCount = 0;
    const notes = [];
    lastLoyaltyDeltas = {};
    deltaSeq++;

    targets.forEach((t) => {
      const ok = diagSelections[t.stakeholderId] === t.correct;
      diagnosedRadicals[t.stakeholderId] = true;
      if (ok) {
        correctCount++;
        if (loyalty[t.stakeholderId] !== undefined) {
          loyalty[t.stakeholderId] = Math.min(100, loyalty[t.stakeholderId] + 4);
          lastLoyaltyDeltas[t.stakeholderId] = { delta: +4, seq: deltaSeq };
        }
      }
      notes.push(`${ok ? '✓' : '×'} ${t.explain}`);
    });

    const pts = correctCount === targets.length ? 2 : correctCount >= Math.ceil(targets.length / 2) ? 1 : 0;
    if (node.scoreKey) criteriaScores[node.scoreKey] = pts;

    history.push({
      kind: 'player',
      sender: 'Вы · Диагностика команды ЛПР',
      text: targets.map((t) => {
        const picked = t.options.find((o) => o.id === diagSelections[t.stakeholderId]);
        return `${c.stakeholders[t.stakeholderId].name}: ${picked ? picked.label : '—'}`;
      }).join(' · '),
      isNew: true,
    });

    lastFeedback = {
      type: pts === 2 ? 'ok' : pts === 1 ? 'warn' : 'err',
      title: `Диагностика радикалов: ${correctCount} из ${targets.length} (+${pts}/2)`,
      text: notes.join('<br/>'),
    };
    if (pts < 2) {
      mistakesLog.push({
        stage: node.stage,
        title: lastFeedback.title,
        detail: notes.join(' '),
      });
    }

    const nextNode = c.nodes[node.next];
    currentNodeId = node.next;
    isTyping = true;
    typingSpeaker = nextNode ? nextNode.speaker : null;
    render();
    const scrollFeed = () => {
      const feed = document.getElementById('b2-feed');
      if (feed) feed.scrollTop = feed.scrollHeight;
    };
    setTimeout(scrollFeed, 25);
    typingTimerId = setTimeout(() => {
      clearTypingTimer();
      pushNodeToHistory(currentNodeId);
      render();
      startTimer();
      setTimeout(scrollFeed, 35);
    }, 360);
  }

  function submitPitchBuilder() {
    if (isTyping) return;
    stopTimer();
    const c = getCase();
    const node = c.nodes[currentNodeId];
    if (!node || node.type !== 'pitch_builder') return;
    const blocks = node.blocks || [];
    if (blocks.some((b) => !pitchSelections[b.id])) return;

    let rawSum = 0;
    const maxRaw = blocks.length * 2;
    const lines = [];
    const notes = [];
    lastLoyaltyDeltas = {};
    deltaSeq++;

    blocks.forEach((b) => {
      const opt = b.options.find((o) => o.id === pitchSelections[b.id]);
      if (!opt) return;
      rawSum += opt.pts || 0;
      const sh = c.stakeholders[b.stakeholderId];
      lines.push(`<strong>${sh ? sh.name : b.title}:</strong> ${opt.text}`);
      if (opt.loyalty) {
        Object.entries(opt.loyalty).forEach(([k, delta]) => {
          if (loyalty[k] !== undefined) {
            loyalty[k] = Math.max(0, Math.min(100, loyalty[k] + delta));
            lastLoyaltyDeltas[k] = { delta, seq: deltaSeq };
          }
        });
      }
      notes.push(`${opt.kind === 'ok' ? '✓' : opt.kind === 'warn' ? '!' : '×'} ${b.title} — ${opt.label}`);
    });

    const pts = rawSum === maxRaw ? 2 : rawSum >= Math.ceil(maxRaw * 0.6) ? 1 : 0;
    if (node.scoreKey) criteriaScores[node.scoreKey] = pts;

    lastUnlockedCrm = [];
    if (node.unlockCrm) {
      node.unlockCrm.forEach((fid) => {
        if (!unlockedCrm.includes(fid)) {
          unlockedCrm.push(fid);
          lastUnlockedCrm.push(fid);
        }
      });
    }

    history.push({
      kind: 'player',
      sender: 'Вы · Клиентоориентированное предложение',
      text: lines.join('<br/>'),
      isNew: true,
    });

    lastFeedback = {
      type: pts === 2 ? 'ok' : pts === 1 ? 'warn' : 'err',
      title: pts === 2
        ? 'Адресная презентация попала в каждого ЛПР (+2/2)!'
        : pts === 1
        ? 'Частично адресное предложение (+1/2)'
        : 'Типовая презентация мимо потребностей (0/2)',
      text: notes.join('<br/>'),
    };
    if (pts < 2) {
      mistakesLog.push({
        stage: node.stage,
        title: lastFeedback.title,
        detail: notes.join(' '),
      });
    }

    const nextNode = c.nodes[node.next];
    currentNodeId = node.next;
    isTyping = true;
    typingSpeaker = nextNode ? nextNode.speaker : null;
    render();
    const scrollFeed = () => {
      const feed = document.getElementById('b2-feed');
      if (feed) feed.scrollTop = feed.scrollHeight;
    };
    setTimeout(scrollFeed, 25);
    typingTimerId = setTimeout(() => {
      clearTypingTimer();
      pushNodeToHistory(currentNodeId);
      render();
      startTimer();
      setTimeout(scrollFeed, 35);
    }, 420);
  }

  function pickByIndex(idx) {
    if (screen !== 'dialogue' || albumOpen || isTyping) return;
    const node = getCase().nodes[currentNodeId];
    if (!node || !node.choices || node.type) return;
    const list = getChoicesForNode(currentNodeId);
    if (list && list[idx]) selectChoice(list[idx].id);
  }

  function closeOverlays() {
    let changed = false;
    if (drawerOpen) { drawerOpen = false; changed = true; }
    if (albumOpen) { albumOpen = false; changed = true; }
    if (changed) render();
  }

  function buildReportText(c, res) {
    const fio = window.BMApp.getState().userName || 'Не указано';
    const dt = new Date().toLocaleDateString('ru-RU');
    const lines = [
      `📊 ОТЧЁТ АТТЕСТАЦИИ — БОРИСОВСКИЕ МАНУФАКТУРЫ`,
      `Сотрудник: ${fio}`,
      `Дата: ${dt}`,
      `Кейс: ${c.meta.title}`,
      `Режим: ${mode === 'exam' ? 'Экзамен' : 'Обучение'}`,
      `Итог: ${res.pct}% (${res.totalPts}/${res.maxPts} баллов) — ${res.passed ? 'ЗАЧЁТ (≥75%)' : 'НЕ ЗАЧЁТ'}`,
    ];
    if (res.vetoedBy.length > 0) {
      lines.push(`⚠ Вето по лояльности: ${res.vetoedBy.map((p) => `${p.name} (${loyalty[p.id]}%)`).join(', ')}`);
    }
    lines.push(`Карточка ПФ: ${unlockedCrm.length}/${c.crmFields.length} полей`);
    lines.push('', 'Оценки по критериям (0/1/2):');
    c.criteria.forEach((cr) => {
      lines.push(`• ${cr.label}: ${criteriaScores[cr.id] || 0}/2`);
    });
    if (mistakesLog.length > 0) {
      lines.push('', 'Зоны роста:');
      mistakesLog.forEach((m) => lines.push(`– ${m.title}`));
    }
    return lines.join('\n');
  }

  function render() {
    const container = document.getElementById('view-block2');
    if (!container) return;

    const c = getCase();
    const currentNode = c.nodes[currentNodeId];
    const currentStageIdx = currentNode
      ? c.stages.findIndex((s) => s.id === currentNode.stage)
      : c.stages.length;

    container.innerHTML = `
      <div class="b2-wrap">
        <div class="b2-header">
          <div>
            <div class="bm-kicker" style="color: var(--bm-ash);">Блок 02 · Диалоговый тренажер (${c.badge})</div>
            <div class="b2-case-title">${c.meta.title}</div>
          </div>

          <div class="b2-stages">
            ${c.stages
              .map((st, idx) => {
                let cls = '';
                if (screen === 'report' || idx < currentStageIdx) cls = 'is-done';
                else if (screen === 'dialogue' && idx === currentStageIdx) cls = 'is-current';
                return `<span class="b2-stage-pill ${cls}">${st.label}</span>`;
              })
              .join('')}
          </div>

          <div class="b2-header-actions">
            ${
              screen === 'dialogue'
                ? `<button class="bm-btn bm-btn--light bm-btn--sm b2-drawer-toggle" id="b2-drawer-btn">📋 ПФ ${unlockedCrm.length}/${c.crmFields.length}</button>
                   <button class="bm-btn bm-btn--primary bm-btn--sm" id="b2-album-btn">📁 Материалы</button>
                   ${timerEnabled && mode === 'exam' ? `<span id="b2-timer-pill" class="b2-timer-pill ${timerLeft <= 8 ? 'is-urgent' : ''}">⏱ ${timerLeft} сек</span>` : ''}`
                : ''
            }
            <div class="b2-mode-switch" title="Режим подсказок во время диалога">
              <button class="b2-mode-btn ${mode === 'learning' ? 'is-active' : ''}" data-b2-mode="learning">Обучение</button>
              <button class="b2-mode-btn ${mode === 'exam' ? 'is-active' : ''}" data-b2-mode="exam">Экзамен</button>
            </div>
            ${screen !== 'briefing' ? `<button class="bm-btn bm-btn--light bm-btn--sm" id="b2-restart">К кейсам</button>` : ''}
          </div>
        </div>

        ${screen === 'briefing' ? renderBriefing(c) : screen === 'recon' ? renderRecon(c) : screen === 'dialogue' ? renderDialogue(c, currentNode) : renderReport(c)}

        ${albumOpen ? renderAlbumModal(c) : ''}
        <div class="b2-backdrop ${drawerOpen ? 'is-open' : ''}" id="b2-backdrop"></div>
      </div>
    `;

    bindEvents(container);
  }

  function renderBriefing(c) {
    const cases = getAllCases();
    const savedScores = window.BMApp.getState().b2CaseScores || {};
    const fio = window.BMApp.getState().userName || '';

    return `
      <div class="b2-briefing">
        <div class="bm-kicker" style="margin-bottom: 0.6rem;">Библиотека кейсов (выберите сценарий)</div>
        <div class="b2-case-grid">
          ${cases
            .map((cs) => {
              const best = savedScores[cs.id];
              return `
              <button class="b2-case-tile ${cs.id === activeCaseId ? 'is-active' : ''}" data-select-case="${cs.id}">
                <span class="b2-case-tile-num">${cs.badge}</span>
                <span class="b2-case-tile-title">${cs.shortTitle}</span>
                <span class="b2-case-tile-meta">${cs.criteria.length * 2} баллов · ${best !== undefined ? `Лучший: ${best}%` : 'Не пройден'}</span>
              </button>`;
            })
            .join('')}
        </div>

        <div class="b2-brief-grid">
          <div class="b2-brief-left">
            <div class="bm-kicker">Папка проекта · Вводные до встречи</div>
            <h1 class="bm-serif" style="font-size: var(--text-2xl);">${c.meta.title}</h1>
            <div style="font-size: 0.88rem; color: var(--bm-ash-dark);">
              <strong>Заказчик:</strong> ${c.meta.developer} · <strong>Участники / Архитектура:</strong> ${c.meta.architect}<br/>
              <strong>Локация и формат:</strong> ${c.meta.location}
            </div>
            <p style="font-size: 0.94rem; line-height: 1.6;">${c.meta.startContext}</p>

            <div>
              <div class="bm-kicker" style="margin-bottom: 0.5rem;">Что есть в исходниках перед встречей:</div>
              <ul class="bm-list" style="font-size: 0.89rem;">
                ${c.meta.knownFiles.map((f) => `<li>${f}</li>`).join('')}
              </ul>
            </div>

            <div style="background: var(--bm-warn-bg); border-left: 4px solid var(--bm-warn); padding: 0.9rem 1.1rem; font-size: 0.87rem;">
              <strong>${c.meta.ruleWarning}</strong>
            </div>

            <div style="display: flex; flex-direction: column; gap: 0.55rem; padding-top: 0.25rem;">
              <label for="b2-fio" class="bm-kicker">ФИО сотрудника (для отчёта аттестации РОПу):</label>
              <div style="display: flex; gap: 1rem; flex-wrap: wrap; align-items: center;">
                <input id="b2-fio" class="b2-fio-input" type="text" placeholder="Например: Иванов Иван" value="${fio.replace(/"/g, '&quot;')}" />
                <label style="font-size: 0.82rem; display: inline-flex; align-items: center; gap: 0.45rem; cursor: pointer;">
                  <input type="checkbox" id="b2-timer-chk" ${timerEnabled ? 'checked' : ''} />
                  Таймер 30 сек (в режиме «Экзамен»)
                </label>
              </div>
            </div>

            <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; margin-top: 0.4rem;">
              ${
                c.meta.recon && c.meta.recon.length && mode === 'learning'
                  ? `<button class="bm-btn bm-btn--primary" id="b2-recon-btn">🔍 Изучить исходники (Разведка) →</button>
                     <button class="bm-btn" id="b2-start-btn">Сразу в переговорную</button>`
                  : `<button class="bm-btn bm-btn--primary" id="b2-start-btn">Войти в переговорную →</button>`
              }
              <button class="bm-btn" id="b2-back-b1">Повторить теорию в Блоке 1</button>
            </div>
          </div>

          <div class="b2-brief-right">
            <div class="bm-kicker" style="color: var(--bm-ash);">За столом переговоров (${Object.keys(c.stakeholders).length})</div>
            ${Object.values(c.stakeholders)
              .map(
                (p) => `
              <div class="b2-person-mini">
                <strong>${p.name}</strong>
                <span>${p.role}</span>
                <span class="b2-radical-pill is-dark is-unknown-dark">Радикал и мотивы: выясните в диалоге</span>
              </div>`
              )
              .join('')}
            <div style="margin-top: auto; padding-top: 1rem; border-top: 1px solid rgba(255,255,255,0.14); font-size: 0.84rem; color: var(--bm-concrete);">
              <strong>Критерии зачёта:</strong><br/>
              • Итоговый балл: <strong>≥ 75%</strong> (${c.criteria.length} критериев × 0/1/2 = ${c.criteria.length * 2} б.)<br/>
              • <strong>Вето по лояльности:</strong> ни один участник не должен упасть ниже ${c.loyaltyVeto || 35}%.<br/>
              • Варианты ответов перемешиваются; в режиме «Экзамен» тактические подсказки скрыты.
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderRecon(c) {
    const slides = c.meta.recon || [];
    const cur = slides[reconSlideIdx] || slides[0];
    if (!cur) return '';
    const allPins = slides.flatMap((s) => s.pins || []);
    const foundCount = allPins.filter((p) => foundReconPins.includes(p.id)).length;
    const totalCount = allPins.length;
    const pct = totalCount ? Math.round((foundCount / totalCount) * 100) : 100;
    const activePin = (cur.pins || []).find((p) => p.id === activeReconPinId) || (cur.pins && cur.pins[0]);

    return `
      <div class="b2-recon">
        <div class="b2-recon-head">
          <div>
            <div class="bm-kicker">Подготовка к встрече · Разведка исходников</div>
            <h2 class="bm-serif" style="font-size: var(--text-xl); margin-top: 0.2rem;">Найдите ${totalCount} тактические зацепки в документах проекта</h2>
          </div>
          <div class="b2-recon-prog">
            <span>Найдено: <strong>${foundCount} / ${totalCount}</strong></span>
            <div class="b2-recon-bar"><span style="width: ${pct}%"></span></div>
          </div>
        </div>

        <div class="b2-recon-tabs">
          ${slides
            .map((sl, i) => {
              const done = (sl.pins || []).every((p) => foundReconPins.includes(p.id));
              return `<button class="b2-recon-tab ${i === reconSlideIdx ? 'is-active' : ''} ${done ? 'is-done' : ''}" data-recon-slide="${i}">${done ? '✓ ' : ''}${sl.label}</button>`;
            })
            .join('')}
        </div>

        <div class="b2-recon-grid">
          <div class="b2-recon-stage">
            <img src="${cur.img}" alt="${cur.label}" data-lightbox="1" />
            ${(cur.pins || [])
              .map((pin) => {
                const isFound = foundReconPins.includes(pin.id);
                const isAct = activePin && activePin.id === pin.id;
                return `<button class="b2-hotspot ${isFound ? 'is-found' : ''} ${isAct ? 'is-active' : ''}" style="left:${pin.x}%; top:${pin.y}%;" data-recon-pin="${pin.id}" aria-label="${pin.title}">${isFound ? '✓' : pin.badge}</button>`;
              })
              .join('')}
          </div>

          <div class="b2-recon-side">
            ${(() => {
              if (!activePin) {
                return `<div class="b2-recon-insight is-hint">
                  <div class="bm-kicker">Разведка исходников</div>
                  <p style="font-size: 0.9rem; line-height: 1.55; margin-top: 0.35rem;">Нажмите на <strong>пульсирующую точку</strong> на документе и выберите верный вывод. Это подготовит вас к сбору информации на встрече.</p>
                </div>`;
              }
              if (activePin.options && activePin.options.length) {
                if (!reconShuffledOpts[activePin.id]) reconShuffledOpts[activePin.id] = shuffle(activePin.options);
                const opts = reconShuffledOpts[activePin.id];
                const ans = reconAnswers[activePin.id];
                return `<div class="b2-recon-insight ${ans && ans.ok ? '' : 'is-hint'}">
                  <div class="bm-kicker" style="color: var(--bm-teal);">Точка ${activePin.badge} · ${activePin.title}</div>
                  <p style="font-size: 0.9rem; font-weight: 600; line-height: 1.45; margin: 0.4rem 0 0.7rem;">${activePin.question}</p>
                  <div class="b2-recon-opts">
                    ${opts.map((o) => {
                      const picked = ans && ans.optId === o.id;
                      const cls = picked ? (o.ok ? 'is-ok' : 'is-err') : '';
                      return `<button class="b2-recon-opt ${cls}" data-recon-opt="${o.id}" data-pin-id="${activePin.id}">${o.text}</button>`;
                    }).join('')}
                  </div>
                  ${ans ? `<div class="b2-recon-explain ${ans.ok ? 'is-ok' : 'is-err'}">${ans.explain}</div>` : ''}
                </div>`;
              }
              return `<div class="b2-recon-insight">
                <div class="bm-kicker" style="color: var(--bm-teal);">Зацепка ${activePin.badge} найдена</div>
                <h3 class="bm-serif" style="font-size: 1.25rem; margin: 0.3rem 0 0.55rem;">${activePin.title}</h3>
                <p style="font-size: 0.9rem; line-height: 1.55; color: var(--bm-graphite-soft);">${activePin.text || ''}</p>
              </div>`;
            })()}
            <div style="margin-top: auto; display: flex; flex-direction: column; gap: 0.55rem;">
              <button class="bm-btn bm-btn--primary" id="b2-recon-enter">Войти в переговорную с досье →</button>
              <button class="bm-btn bm-btn--sm" id="b2-recon-back">← Назад к описанию кейса</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderDialogue(c, node) {
    const letters = ['A', 'B', 'C', 'D'];
    const choices = getChoicesForNode(currentNodeId);
    const shList = Object.values(c.stakeholders);

    return `
      <div class="b2-room">
        <div class="b2-main-col">
          <!-- Stakeholders Loyalty Strip -->
          <div class="b2-table-strip" style="grid-template-columns: repeat(${shList.length}, 1fr);">
            ${shList
              .map((p) => {
                const val = loyalty[p.id];
                const barCls = val < 40 ? 'is-low' : val < 65 ? 'is-mid' : '';
                const speaking = (isTyping && typingSpeaker === p.id) || (!isTyping && node && node.speaker === p.id);
                const dObj = lastLoyaltyDeltas[p.id];
                const isDiag = !!diagnosedRadicals[p.id];
                return `
                <div class="b2-stakeholder ${speaking ? 'is-speaking' : ''}" ${isDiag && p.radicalTip ? `title="${p.radicalTip.replace(/"/g, '&quot;')}"` : ''}>
                  ${dObj ? `<span class="b2-delta-pop ${dObj.delta > 0 ? 'is-pos' : 'is-neg'}" data-seq="${dObj.seq}">${dObj.delta > 0 ? '+' : ''}${dObj.delta}%</span>` : ''}
                  <div class="b2-sh-head">
                    <div class="b2-avatar">${p.initials}</div>
                    <div style="min-width:0;">
                      <div class="b2-sh-name">${p.name}</div>
                      <div class="b2-sh-role">${p.role}</div>
                      ${
                        p.radical
                          ? (isDiag
                              ? `<span class="b2-radical-pill is-unlocked">${p.radical}</span>`
                              : `<span class="b2-radical-pill is-unknown">Психотип: ?</span>`)
                          : ''
                      }
                    </div>
                  </div>
                  <div class="b2-loyalty-row">
                    <span>Лояльность</span>
                    <strong>${val}%</strong>
                  </div>
                  <div class="b2-loyalty-bar ${barCls}"><span style="width: ${val}%"></span></div>
                </div>`;
              })
              .join('')}
          </div>

          <!-- Dialogue History Feed -->
          <div class="b2-feed" id="b2-feed">
            ${history
              .map((m) => {
                if (m.kind === 'system') return `<div class="b2-msg b2-msg--system">${m.text}</div>`;
                return `
                <div class="b2-msg b2-msg--${m.kind} ${m.isNew ? 'is-new' : ''}">
                  <div class="b2-msg-sender">${m.sender}</div>
                  <div class="b2-msg-text">${m.text}</div>
                </div>`;
              })
              .join('')}
            ${
              isTyping && typingSpeaker && c.stakeholders[typingSpeaker]
                ? `<div class="b2-typing-bubble">
                    <span class="b2-typing-dots"><i></i><i></i><i></i></span>
                    <span>${c.stakeholders[typingSpeaker].name} отвечает…</span>
                  </div>`
                : ''
            }
          </div>

          <!-- Coaching Feedback (Learning Mode only) -->
          ${
            mode === 'learning' && lastFeedback
              ? `
            <div class="b2-feedback ${lastFeedback.type === 'warn' ? 'is-warn' : lastFeedback.type === 'err' ? 'is-err' : ''}">
              <div class="b2-feedback-head">${lastFeedback.title}</div>
              <div>${lastFeedback.text}</div>
            </div>`
              : ''
          }

          <!-- Interactive Area: Diagnosis / Pitch Builder / Standard Choices -->
          ${(() => {
            if (node && node.type === 'diagnose') {
              const allPicked = (node.targets || []).every((t) => !!diagSelections[t.stakeholderId]);
              return `
                <div class="b2-diag-box ${isTyping ? 'is-disabled' : ''}">
                  <div class="b2-choices-prompt">
                    <span>Определите ведущий радикал каждого участника по его речи:</span>
                    <span>Этап 2 · Диагностика</span>
                  </div>
                  <div class="b2-diag-grid">
                    ${(node.targets || []).map((t) => {
                      const sh = c.stakeholders[t.stakeholderId];
                      const sel = diagSelections[t.stakeholderId];
                      return `
                        <div class="b2-diag-card">
                          <div class="b2-diag-head">
                            <strong>${sh.name}</strong>
                            <span>${sh.role}</span>
                          </div>
                          <div class="b2-diag-cue">${t.cue}</div>
                          <div class="b2-diag-chips">
                            ${t.options.map((o) => `
                              <button class="b2-diag-chip ${sel === o.id ? 'is-selected' : ''}" data-diag-sh="${t.stakeholderId}" data-diag-opt="${o.id}">${o.label}</button>
                            `).join('')}
                          </div>
                        </div>`;
                    }).join('')}
                  </div>
                  <button class="bm-btn bm-btn--primary" id="b2-diag-submit" ${allPicked && !isTyping ? '' : 'disabled'} style="margin-top:0.85rem;">
                    Зафиксировать портрет ЛПР и перейти к предложению →
                  </button>
                </div>`;
            }

            if (node && node.type === 'pitch_builder') {
              const blocks = node.blocks || [];
              const allPicked = blocks.every((b) => !!pitchSelections[b.id]);
              return `
                <div class="b2-pitch-builder ${isTyping ? 'is-disabled' : ''}">
                  <div class="b2-choices-prompt">
                    <span>Соберите клиентоориентированное (не типовое) предложение под каждого ЛПР:</span>
                    <span>Карточка ПФ: ${unlockedCrm.length}/${c.crmFields.length}</span>
                  </div>
                  ${blocks.map((b) => {
                    if (!pitchShuffledOpts[b.id]) pitchShuffledOpts[b.id] = shuffle(b.options);
                    const opts = pitchShuffledOpts[b.id];
                    const sh = c.stakeholders[b.stakeholderId];
                    const sel = pitchSelections[b.id];
                    return `
                      <div class="b2-pitch-slot">
                        <div class="b2-pitch-slot-head">
                          <strong>${b.title}</strong>
                          ${diagnosedRadicals[b.stakeholderId] && sh.radical ? `<span class="b2-radical-pill is-unlocked">${sh.radical}</span>` : ''}
                          <span class="b2-pitch-goal">${b.goal}</span>
                        </div>
                        <div class="b2-pitch-opts">
                          ${opts.map((o) => `
                            <button class="b2-pitch-opt ${sel === o.id ? 'is-selected' : ''}" data-pitch-block="${b.id}" data-pitch-opt="${o.id}">
                              ${mode === 'learning' ? `<span class="b2-pitch-lbl">${o.label}</span>` : ''}
                              <span>${o.text}</span>
                            </button>
                          `).join('')}
                        </div>
                      </div>`;
                  }).join('')}
                  ${allPicked ? `
                    <div class="b2-pitch-preview">
                      <div class="bm-kicker" style="color:var(--bm-teal); margin-bottom:0.35rem;">Ваше собранное предложение готово к озвучке</div>
                      ${blocks.map((b) => {
                        const o = b.options.find((x) => x.id === pitchSelections[b.id]);
                        return `<div style="font-size:0.84rem; margin-bottom:0.25rem;"><strong>${c.stakeholders[b.stakeholderId].name}:</strong> ${o.text}</div>`;
                      }).join('')}
                    </div>` : ''}
                  <button class="bm-btn bm-btn--primary" id="b2-pitch-submit" ${allPicked && !isTyping ? '' : 'disabled'} style="margin-top:0.85rem;">
                    Провести клиентоориентированную презентацию →
                  </button>
                </div>`;
            }

            return `
              <div class="b2-choices ${isTyping ? 'is-disabled' : ''}">
                <div class="b2-choices-prompt">
                  <span>${isTyping ? 'Собеседник формулирует ответ…' : `Выберите вашу реплику (клавиши 1–${choices.length}):`}</span>
                  <span>${mode === 'learning' ? 'Обучение (подсказки вкл.)' : 'Экзамен (стратегии скрыты)'}</span>
                </div>
                ${choices
                  .map(
                    (ch, idx) => `
                  <button class="b2-choice-btn" data-choice="${ch.id}" ${isTyping ? 'disabled' : ''}>
                    <span class="b2-choice-letter">${letters[idx]}</span>
                    <span>
                      ${
                        mode === 'learning'
                          ? `<strong style="display: block; margin-bottom: 3px; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--bm-teal);">${ch.label}</strong>`
                          : ''
                      }
                      ${ch.text}
                    </span>
                  </button>`
                  )
                  .join('')}
              </div>`;
          })()}
        </div>

        <!-- Right Sidebar / Mobile Drawer: CRM Card -->
        <aside class="b2-side-col ${drawerOpen ? 'is-open' : ''}">
          <div class="b2-crm-card">
            <div class="b2-crm-head">
              <span class="b2-crm-title">Карточка сделки (ПФ)</span>
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <strong style="font-size: 0.8rem;">${unlockedCrm.length} / ${c.crmFields.length}</strong>
                <button class="b2-side-close" id="b2-drawer-close" aria-label="Закрыть карточку">×</button>
              </div>
            </div>
            <div class="b2-crm-body">
              ${c.crmFields
                .map((f) => {
                  const ok = unlockedCrm.includes(f.id);
                  const fresh = lastUnlockedCrm.includes(f.id);
                  return `
                  <div class="b2-crm-field ${ok ? 'is-unlocked' : ''} ${fresh ? 'is-fresh' : ''}">
                    <div class="b2-crm-label">${f.label}</div>
                    <div class="b2-crm-val">${ok ? f.value : 'Скрыто — выясните в диалоге'}</div>
                  </div>`;
                })
                .join('')}
            </div>
          </div>

          <div style="background: var(--bm-white); border: 1px solid rgba(46,46,46,0.2); border-radius: var(--radius); padding: 1rem;">
            <div class="bm-kicker" style="margin-bottom: 0.5rem;">Визуал объекта</div>
            <img src="${c.meta.hintImage}" alt="${c.meta.title}" data-lightbox style="width: 100%; height: 115px; object-fit: cover; border-radius: var(--radius-sm); margin-bottom: 0.5rem; cursor: zoom-in;" />
            <div style="font-size: 0.78rem; color: var(--bm-ash-dark);">${c.meta.hintCaption}</div>
          </div>
        </aside>
      </div>
    `;
  }

  function renderAlbumModal(c) {
    const hasDossier = c && c.meta && c.meta.dossier && c.meta.dossier.length > 0;
    const showRefs = mode === 'learning';
    const curTab = (!hasDossier || (albumTab === 'refs' && showRefs)) ? 'refs' : 'dossier';

    return `
      <div class="b2-album-modal" id="b2-album-modal">
        <div class="b2-album-panel">
          <div class="b2-album-head">
            <div style="display:flex; align-items:center; gap:0.85rem; flex-wrap:wrap;">
              <span class="bm-serif" style="font-size: 1.3rem;">Материалы встречи</span>
              <div class="b2-album-tabs">
                ${hasDossier ? `<button class="b2-album-tab ${curTab === 'dossier' ? 'is-active' : ''}" data-album-tab="dossier">Исходники проекта (${c.meta.dossier.length})</button>` : ''}
                ${showRefs ? `<button class="b2-album-tab ${curTab === 'refs' ? 'is-active' : ''}" data-album-tab="refs">Референсы БМ</button>` : ''}
              </div>
            </div>
            <button class="bm-btn bm-btn--light bm-btn--sm" id="b2-album-close">Закрыть ×</button>
          </div>
          <div class="b2-album-body">
            ${
              curTab === 'dossier' && hasDossier
                ? c.meta.dossier
                    .map(
                      (doc) => `
                  <div class="b2-album-card">
                    <img src="${doc.img}" alt="${doc.title}" data-lightbox style="cursor: zoom-in; background: #fff;" />
                    <div class="b2-album-card-txt"><strong>${doc.title}</strong><br/>${doc.caption}</div>
                  </div>`
                    )
                    .join('')
                : `
                  <div class="b2-album-card">
                    <img src="assets/images/foriver_main.jpg" alt="FORIVER" data-lightbox />
                    <div class="b2-album-card-txt"><strong>FORIVER (INGRAD / APEX)</strong><br/>40–60 тыс. м², Брик Амараж, модуль с затиркой. Доказывает мощность и стабильность цвета.</div>
                  </div>
                  <div class="b2-album-card">
                    <img src="assets/images/champine_main.jpg" alt="CHAMPINE" data-lightbox />
                    <div class="b2-album-card-txt"><strong>CHAMPINE (APEX)</strong><br/>Брик Шампань, цельные развёрнутые и острые углы в зоне первых этажей.</div>
                  </div>
                  <div class="b2-album-card">
                    <img src="assets/images/forst_main.jpg" alt="FØRST" data-lightbox />
                    <div class="b2-album-card-txt"><strong>FØRST (FORMA / WALL)</strong><br/>Брик Форэ, 5-рядный модуль 1Р5 на колоннах — максимум скорости без подрезки.</div>
                  </div>
                  <div class="b2-album-card">
                    <img src="assets/images/bm_protect.jpg" alt="БМ Протект и контроль цвета" data-lightbox style="object-fit: contain; background: #2E2E2E;" />
                    <div class="b2-album-card-txt"><strong>Контроль цвета и высолов</strong><br/>Немецкие пигменты, 2 подписанных эталонных планшета из промзаливки + БМ Жуантюр + БМ Протект (F200).</div>
                  </div>`
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderReport(c) {
    const res = computeResult(c);
    const fio = window.BMApp.getState().userName || 'Не указано';
    const shList = Object.values(c.stakeholders);
    const avgLoyalty = Math.round(shList.reduce((acc, p) => acc + (loyalty[p.id] || 0), 0) / shList.length);

    return `
      <div class="b2-report">
        <div class="b2-report-hero">
          <div>
            <div class="bm-kicker" style="color: var(--bm-ash);">Аттестация · ${c.meta.title} · ${fio}</div>
            <h1 class="bm-serif" style="font-size: var(--text-2xl); margin: 0.35rem 0;">
              ${
                res.passed
                  ? 'Норматив выполнен — сделка продвинута!'
                  : res.vetoedBy.length > 0
                  ? 'Сделка заблокирована (вето по лояльности ЛПР)'
                  : 'Норматив 75% не достигнут — требуется доработка'
              }
            </h1>
            <p style="color: var(--bm-concrete); font-size: 0.92rem; max-width: 620px;">
              ${
                res.vetoedBy.length > 0
                  ? `Участник(и) потеряли доверие (< ${c.loyaltyVeto || 35}%): <strong>${res.vetoedBy.map((p) => `${p.name} (${loyalty[p.id]}%)`).join(', ')}</strong>. Даже при хороших ответах на других этапах сделка замораживается.`
                  : res.passed
                  ? 'Вы грамотно выявили скрытые риски, защитили решение БМ через «Вы-подход» и зафиксировали целевые договорённости.'
                  : 'Часть скрытой информации осталась нераскрытой или нарушены шаги отработки возражений. Изучите разбор ниже.'
              }
            </p>
          </div>
          <div style="text-align: right;">
            <div class="b2-score-big">${res.pct}%</div>
            <div style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--bm-ash);">
              ${res.totalPts} из ${res.maxPts} баллов · Норматив: 75%
            </div>
          </div>
        </div>

        <div class="b2-report-grid">
          <div class="b2-report-box">
            <div class="bm-kicker" style="margin-bottom: 0.75rem;">Оценка по чек-листу «БМ Продажи» (0 / 1 / 2)</div>
            ${c.criteria
              .map((cr) => {
                const s = criteriaScores[cr.id] || 0;
                return `
                <div class="b2-check-row">
                  <span style="font-size: 0.88rem;">${cr.label}</span>
                  <span class="b2-check-score s${s}">${s} / 2</span>
                </div>`;
              })
              .join('')}

            <div style="margin-top: 1.5rem;">
              <div class="bm-kicker" style="margin-bottom: 0.65rem;">Разбор зон роста</div>
              ${
                mistakesLog.length === 0
                  ? `<div style="background: var(--bm-ok-bg); padding: 0.9rem 1rem; font-size: 0.88rem; color: var(--bm-teal-dark);">
                      <strong>Безупречное прохождение!</strong> Все этапы и возражения отработаны строго по технологии «БМ Продажи».
                    </div>`
                  : mistakesLog
                      .map(
                        (m) => `
                    <div style="background: var(--bm-warn-bg); border-left: 3px solid var(--bm-warn); padding: 0.75rem 0.95rem; margin-bottom: 0.6rem; font-size: 0.84rem;">
                      <strong>${m.title}:</strong> ${m.detail}
                    </div>`
                      )
                      .join('')
              }
            </div>
          </div>

          <div class="b2-report-box" style="display: flex; flex-direction: column; gap: 1.25rem;">
            <div>
              <div class="bm-kicker" style="margin-bottom: 0.45rem;">Заполнение карточки ПФ</div>
              <div style="font-family: var(--font-display); font-size: 2.2rem; color: var(--bm-teal);">
                ${unlockedCrm.length} из ${c.crmFields.length} полей
              </div>
              <p style="font-size: 0.83rem; color: var(--bm-ash-dark);">
                Режим: <strong>${mode === 'exam' ? 'Экзамен' : 'Обучение'}</strong> · Дата: ${new Date().toLocaleDateString('ru-RU')}
              </p>
            </div>

            <div>
              <div class="bm-kicker" style="margin-bottom: 0.5rem;">Итоговая лояльность (${avgLoyalty}%)</div>
              <ul class="bm-list" style="font-size: 0.86rem;">
                ${shList.map((p) => `<li>${p.name} (${p.role}): <strong>${loyalty[p.id]}%</strong></li>`).join('')}
              </ul>
            </div>

            <div style="margin-top: auto; display: flex; flex-direction: column; gap: 0.55rem;">
              ${
                c.nextCaseId
                  ? `<button class="bm-btn bm-btn--primary" id="b2-next-case-btn" data-next-case="${c.nextCaseId}">Перейти к Этапу 2: ГК «Страна.Девелопмент» →</button>`
                  : ''
              }
              <button class="bm-btn ${c.nextCaseId ? '' : 'bm-btn--primary'}" id="b2-copy-btn">📋 Скопировать отчёт (Telegram / ПФ)</button>
              <button class="bm-btn bm-btn--dark" id="b2-print-btn">🖨 Скачать PDF / Печать</button>
              <button class="bm-btn" id="b2-retry-btn">Пройти кейс заново</button>
              <button class="bm-btn" id="b2-go-b1">К другим кейсам / В Блок 1</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindEvents(container) {
    container.querySelectorAll('[data-b2-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.b2Mode;
        if (mode !== 'exam') stopTimer();
        render();
        if (screen === 'dialogue' && mode === 'exam') startTimer();
      });
    });

    container.querySelectorAll('[data-select-case]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCaseId = btn.dataset.selectCase;
        reset(false);
      });
    });

    const fioInput = container.querySelector('#b2-fio');
    if (fioInput) {
      fioInput.addEventListener('input', () => window.BMApp.setUserName(fioInput.value));
    }

    const timerChk = container.querySelector('#b2-timer-chk');
    if (timerChk) {
      timerChk.addEventListener('change', () => { timerEnabled = timerChk.checked; });
    }

    const startBtn = container.querySelector('#b2-start-btn');
    if (startBtn) startBtn.addEventListener('click', () => startDialogue(false));

    const reconBtn = container.querySelector('#b2-recon-btn');
    if (reconBtn) reconBtn.addEventListener('click', startRecon);

    const reconEnter = container.querySelector('#b2-recon-enter');
    if (reconEnter) reconEnter.addEventListener('click', () => startDialogue(true));

    const reconBack = container.querySelector('#b2-recon-back');
    if (reconBack) reconBack.addEventListener('click', () => reset(false));

    container.querySelectorAll('[data-recon-slide]').forEach((btn) => {
      btn.addEventListener('click', () => {
        reconSlideIdx = Number(btn.dataset.reconSlide);
        activeReconPinId = null;
        render();
      });
    });

    container.querySelectorAll('[data-recon-pin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.reconPin;
        activeReconPinId = pid;
        const c = getCase();
        const pin = (c.meta.recon || []).flatMap((s) => s.pins || []).find((p) => p.id === pid);
        if (pin && (!pin.options || !pin.options.length) && !foundReconPins.includes(pid)) {
          foundReconPins.push(pid);
        }
        render();
      });
    });

    container.querySelectorAll('[data-recon-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.pinId;
        const oid = btn.dataset.reconOpt;
        const c = getCase();
        const pin = (c.meta.recon || []).flatMap((s) => s.pins || []).find((p) => p.id === pid);
        if (!pin || !pin.options) return;
        const opt = pin.options.find((o) => o.id === oid);
        if (!opt) return;
        reconAnswers[pid] = { optId: oid, ok: opt.ok, explain: opt.explain };
        if (opt.ok && !foundReconPins.includes(pid)) foundReconPins.push(pid);
        render();
      });
    });

    container.querySelectorAll('[data-diag-sh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        diagSelections[btn.dataset.diagSh] = btn.dataset.diagOpt;
        render();
      });
    });
    const diagSubmit = container.querySelector('#b2-diag-submit');
    if (diagSubmit) diagSubmit.addEventListener('click', submitDiagnosis);

    container.querySelectorAll('[data-pitch-block]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pitchSelections[btn.dataset.pitchBlock] = btn.dataset.pitchOpt;
        render();
      });
    });
    const pitchSubmit = container.querySelector('#b2-pitch-submit');
    if (pitchSubmit) pitchSubmit.addEventListener('click', submitPitchBuilder);

    const nextCaseBtn = container.querySelector('#b2-next-case-btn');
    if (nextCaseBtn) {
      nextCaseBtn.addEventListener('click', () => {
        activeCaseId = nextCaseBtn.dataset.nextCase;
        reset(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    container.querySelectorAll('[data-album-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        albumTab = btn.dataset.albumTab;
        render();
      });
    });

    const restartBtn = container.querySelector('#b2-restart');
    if (restartBtn) restartBtn.addEventListener('click', () => reset(false));

    const retryBtn = container.querySelector('#b2-retry-btn');
    if (retryBtn) retryBtn.addEventListener('click', startDialogue);

    const backB1 = container.querySelector('#b2-back-b1');
    if (backB1) backB1.addEventListener('click', () => window.BMApp.navigate('block1'));

    const goB1 = container.querySelector('#b2-go-b1');
    if (goB1) goB1.addEventListener('click', () => reset(false));

    const drawerBtn = container.querySelector('#b2-drawer-btn');
    if (drawerBtn) drawerBtn.addEventListener('click', () => { drawerOpen = !drawerOpen; render(); });

    const drawerClose = container.querySelector('#b2-drawer-close');
    if (drawerClose) drawerClose.addEventListener('click', () => { drawerOpen = false; render(); });

    const backdrop = container.querySelector('#b2-backdrop');
    if (backdrop) backdrop.addEventListener('click', () => { drawerOpen = false; render(); });

    const albumBtn = container.querySelector('#b2-album-btn');
    if (albumBtn) albumBtn.addEventListener('click', () => { albumOpen = true; render(); });

    const albumClose = container.querySelector('#b2-album-close');
    if (albumClose) albumClose.addEventListener('click', () => { albumOpen = false; render(); });

    const albumModal = container.querySelector('#b2-album-modal');
    if (albumModal) albumModal.addEventListener('click', (e) => { if (e.target === albumModal) { albumOpen = false; render(); } });

    const copyBtn = container.querySelector('#b2-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const c = getCase();
        const txt = buildReportText(c, computeResult(c));
        navigator.clipboard.writeText(txt).then(() => {
          copyBtn.textContent = '✓ Отчёт скопирован!';
          setTimeout(() => { copyBtn.textContent = '📋 Скопировать отчёт (Telegram / ПФ)'; }, 2200);
        }).catch(() => {
          alert(txt);
        });
      });
    }

    const printBtn = container.querySelector('#b2-print-btn');
    if (printBtn) printBtn.addEventListener('click', () => window.print());

    container.querySelectorAll('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => selectChoice(btn.dataset.choice));
    });
  }

  return { render, reset, pickByIndex, closeOverlays };
})();
