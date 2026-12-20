/* ==========================================================================
   БЛОК 4: Движок «База знаний БМ»
   - Глобальный мгновенный поиск по коллекциям, объектам, терминам и FAQ
   - 4 вкладки: Коллекции (8), Интерактивная карта объектов (24),
     Номенклатура и декодер артикулов (+ мини-квиз), FAQ / Завод / Вес / PDF
   ========================================================================== */

window.BMKB = (function () {
  let isDrawerOpen = false;
  let closeTimer = null;
  let activeTab = 'collections'; // 'collections' | 'solutions' | 'map' | 'nomenclature' | 'faq'
  let searchQuery = '';

  // Tab 1: Collections
  let collTag = 'all';
  let activeCollId = 'amarage';

  // Tab 2: Architectural Solutions
  let solCat = 'all';
  let activeSolId = 'manuform_system';

  // Tab 2: Map & Objects
  let activeTerritory = 'all';
  let activeObjId = 'foriver';

  // Tab 3: Nomenclature
  let nomSubTab = 'decoder'; // 'decoder' | 'terms' | 'quiz'
  let decBase = 'П202';
  let decType = 'УЦО';
  let decMod = '';
  let specQuizIdx = 0;
  let specQuizAns = {};

  // Tab 4: FAQ, Plant, Weight, Docs
  let faqSubTab = 'list'; // 'list' | 'plant' | 'weight' | 'docs'
  let faqCat = 'all';
  let openFaqIdx = 0;
  let weightArea = 12000;
  let weightMode = 'module'; // 'module' | 'piece'

  function d() {
    return window.BM_KB_DATA;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function setFabExpanded(val) {
    const fab = document.getElementById('bm-kb-fab');
    if (fab) fab.setAttribute('aria-expanded', val ? 'true' : 'false');
  }

  function open(tab) {
    if (tab) activeTab = tab;
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    const drawer = document.getElementById('bm-kb-drawer');
    const backdrop = document.getElementById('bm-kb-backdrop');
    if (!drawer || !backdrop) return;
    isDrawerOpen = true;
    drawer.classList.remove('hidden');
    backdrop.classList.remove('hidden');
    document.body.classList.add('kb-drawer-open');
    setFabExpanded(true);
    render();
    requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      backdrop.classList.add('is-open');
    });
  }

  function close() {
    const drawer = document.getElementById('bm-kb-drawer');
    const backdrop = document.getElementById('bm-kb-backdrop');
    isDrawerOpen = false;
    document.body.classList.remove('kb-drawer-open');
    setFabExpanded(false);
    if (drawer) drawer.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
    closeTimer = setTimeout(() => {
      if (!isDrawerOpen) {
        if (drawer) drawer.classList.add('hidden');
        if (backdrop) backdrop.classList.add('hidden');
      }
    }, 260);
  }

  function toggle() {
    if (isDrawerOpen) close();
    else open();
  }

  function isOpen() {
    return isDrawerOpen;
  }

  function render() {
    const container = document.getElementById('bm-kb-drawer');
    if (!container || !d()) return;

    const data = d();
    container.innerHTML = `
      <div class="kb-wrap">
        <header class="kb-hero">
          <div class="kb-hero-inner">
            <div style="min-width: 0;">
              <div class="bm-kicker" style="color: rgba(243,241,236,0.72);">Быстрый доступ · bor-man.ru</div>
              <h2 class="bm-serif kb-hero-title">Справочник БМ</h2>
            </div>
            <button id="kb-drawer-close" class="kb-close-btn" type="button" aria-label="Закрыть справочник">×</button>
          </div>

          <div class="kb-search-box" style="max-width: 100%; margin-bottom: 0.85rem;">
            <input id="kb-search-input" type="search" value="${escapeHtml(searchQuery)}" placeholder="Поиск: FORIVER, УЦО, клаустра, 625, вес…" aria-label="Поиск по справочнику" />
            ${searchQuery ? `<button id="kb-search-clear" class="kb-search-clear" aria-label="Очистить поиск">×</button>` : ''}
          </div>

          <div class="kb-tabs" role="tablist">
            <button class="kb-tab ${activeTab === 'collections' ? 'is-active' : ''}" data-kb-tab="collections">Коллекции (${data.collections.length})</button>
            <button class="kb-tab ${activeTab === 'solutions' ? 'is-active' : ''}" data-kb-tab="solutions">Решения (${data.archSolutions.length})</button>
            <button class="kb-tab ${activeTab === 'map' ? 'is-active' : ''}" data-kb-tab="map">Карта (${data.objects.length})</button>
            <button class="kb-tab ${activeTab === 'nomenclature' ? 'is-active' : ''}" data-kb-tab="nomenclature">Номенклатура</button>
            <button class="kb-tab ${activeTab === 'faq' ? 'is-active' : ''}" data-kb-tab="faq">FAQ и вес</button>
          </div>
        </header>

        <div class="kb-content">
          ${searchQuery.trim().length >= 2 ? renderSearchResults(searchQuery.trim()) : ''}
          ${renderActiveTab()}
        </div>
      </div>
    `;

    bindEvents(container);
  }

  // ==================== GLOBAL SEARCH ====================
  function renderSearchResults(rawQ) {
    const q = rawQ.toLowerCase();
    const data = d();

    const hits = [];
    data.collections.forEach((c) => {
      if (`${c.name} ${c.art} ${c.format} ${c.fr} ${c.story}`.toLowerCase().includes(q)) {
        hits.push({ kind: 'Коллекция', title: `${c.name} (${c.art})`, sub: c.format, action: 'coll', id: c.id });
      }
    });
    (data.archSolutions || []).forEach((s) => {
      if (`${s.title} ${s.subtitle} ${s.catLabel} ${s.codes.join(' ')} ${s.desc} ${s.bullets.join(' ')} ${s.argument}`.toLowerCase().includes(q)) {
        hits.push({ kind: 'Решение', title: s.title, sub: s.catLabel, action: 'sol', id: s.id });
      }
    });
    data.objects.forEach((o) => {
      if (`${o.name} ${o.city} ${o.collectionLabel} ${o.art} ${o.arch} ${o.dev} ${o.nfs}`.toLowerCase().includes(q)) {
        hits.push({ kind: 'Объект', title: `${o.name} · ${o.city}`, sub: `${o.collectionLabel} · ${o.arch}`, action: 'obj', id: o.id });
      }
    });
    data.nomenclature.commercialTerms.forEach((t) => {
      if (`${t.term} ${t.code} ${t.role} ${t.desc}`.toLowerCase().includes(q)) {
        hits.push({ kind: 'Термин', title: `${t.term} (${t.code})`, sub: t.role, action: 'term', id: t.term });
      }
    });
    data.faq.forEach((f, idx) => {
      if (`${f.q} ${f.a}`.toLowerCase().includes(q)) {
        hits.push({ kind: 'FAQ', title: f.q, sub: f.a.slice(0, 88) + '…', action: 'faq', id: String(idx) });
      }
    });

    if (hits.length === 0) {
      return `<div class="kb-search-panel"><p class="kb-muted">По запросу «${escapeHtml(rawQ)}» ничего не найдено. Попробуйте: <em>FORIVER, Пану Тур, 625, УЦО, F200</em>.</p></div>`;
    }

    return `
      <div class="kb-search-panel">
        <div class="bm-kicker" style="margin-bottom: 0.65rem;">Найдено: ${hits.length}</div>
        <div class="kb-search-grid">
          ${hits.slice(0, 9).map((h) => `
            <button class="kb-hit-card" data-kb-hit="${h.action}" data-kb-id="${escapeHtml(h.id)}">
              <span class="kb-hit-kind">${h.kind}</span>
              <strong>${escapeHtml(h.title)}</strong>
              <span>${escapeHtml(h.sub)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  function renderActiveTab() {
    if (activeTab === 'collections') return renderCollectionsTab();
    if (activeTab === 'solutions') return renderSolutionsTab();
    if (activeTab === 'map') return renderMapTab();
    if (activeTab === 'nomenclature') return renderNomenclatureTab();
    return renderFaqTab();
  }

  // ==================== TAB 2: ARCHITECTURAL SOLUTIONS ====================
  function renderSolutionsTab() {
    const data = d();
    const allSolutions = data.archSolutions || [];
    const list = solCat === 'all' ? allSolutions : allSolutions.filter((s) => s.category === solCat);
    const cur = list.find((s) => s.id === activeSolId) || list[0] || allSolutions[0];
    if (!cur) return '';
    const linkedObjs = data.objects.filter((o) => (cur.objects || []).includes(o.id));

    return `
      <div class="kb-filter-row">
        ${[
          ['all', `Все (${allSolutions.length})`],
          ['system', 'Системы и модули'],
          ['geometry', 'Углы и радиусы'],
          ['masonry', 'Кладки и рельеф'],
          ['architecture', 'Архитектурные узлы'],
        ].map(([id, lbl]) => `<button class="kb-pill ${solCat === id ? 'is-active' : ''}" data-sol-cat="${id}">${lbl}</button>`).join('')}
      </div>

      <div class="kb-focus-card">
        <div class="kb-focus-copy">
          <div class="kb-badge-row">
            <span class="kb-tag-dark">${cur.catLabel}</span>
            ${cur.codes.map((code, i) => `<span class="${i === 0 ? 'kb-tag-teal' : 'kb-tag-soft'}">${escapeHtml(code)}</span>`).join('')}
          </div>
          <h2 class="bm-serif kb-focus-title">${escapeHtml(cur.title)}</h2>
          <div class="kb-focus-fr">${escapeHtml(cur.subtitle)}</div>
          <p class="kb-focus-story">${escapeHtml(cur.desc)}</p>
          <ul class="kb-sol-bullets">
            ${cur.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
          </ul>
          <div class="kb-sol-arg">
            <span class="kb-sol-arg-lbl">Аргумент для архитектора / РП</span>
            <div>${escapeHtml(cur.argument)}</div>
          </div>
          ${
            linkedObjs.length > 0
              ? `<div class="kb-linked-row">
                  <span class="kb-muted-lbl">Реализовано на объектах (${linkedObjs.length}):</span>
                  ${linkedObjs.map((o) => `<button class="kb-link-chip" data-jump-obj="${o.id}">${escapeHtml(o.name)} · ${escapeHtml(o.city)} →</button>`).join('')}
                </div>`
              : ''
          }
        </div>
        <div class="kb-focus-media">
          <img src="${cur.img}" alt="${escapeHtml(cur.title)}" data-lightbox="1" style="cursor: zoom-in;" />
        </div>
      </div>

      <div class="kb-coll-grid">
        ${list.map((s) => `
          <button class="kb-coll-card ${s.id === cur.id ? 'is-active' : ''}" data-sol-id="${s.id}">
            <div class="kb-coll-thumb"><img loading="lazy" src="${s.img}" alt="${escapeHtml(s.title)}" /></div>
            <div class="kb-coll-meta">
              <div class="kb-coll-art">${escapeHtml(s.catLabel)}</div>
              <div class="kb-coll-name">${escapeHtml(s.title)}</div>
              <div class="kb-coll-tag">${(s.objects || []).length} объ. · ${escapeHtml(s.codes[0] || '')}</div>
            </div>
          </button>
        `).join('')}
      </div>
    `;
  }

  // ==================== TAB 1: COLLECTIONS ====================
  function renderCollectionsTab() {
    const data = d();
    const list = collTag === 'all' ? data.collections : data.collections.filter((c) => c.tag === collTag);
    const cur = list.find((c) => c.id === activeCollId) || list[0] || data.collections[0];
    const linkedObjs = data.objects.filter((o) => cur.objects.includes(o.id) || o.collectionId === cur.id);

    return `
      <div class="kb-filter-row">
        ${[
          ['all', `Все (${data.collections.length})`],
          ['smooth', 'Гладкая'],
          ['relief', 'Рельефная'],
          ['narrow', 'Узкий формат'],
          ['riegel', 'Ригель'],
          ['bavarian', 'Баварская'],
          ['historic', 'Исторический'],
        ].map(([id, lbl]) => `<button class="kb-pill ${collTag === id ? 'is-active' : ''}" data-coll-tag="${id}">${lbl}</button>`).join('')}
      </div>

      <div class="kb-focus-card">
        <div class="kb-focus-copy">
          <div class="kb-badge-row">
            <span class="kb-tag-dark">Арт. ${cur.art}</span>
            <span class="kb-tag-teal">${cur.format}</span>
            <span class="kb-tag-soft">${cur.system}</span>
          </div>
          <h2 class="bm-serif kb-focus-title">${cur.name}</h2>
          <div class="kb-focus-fr">${cur.fr}</div>
          <p class="kb-focus-story">${cur.story}</p>
          ${
            linkedObjs.length > 0
              ? `<div class="kb-linked-row">
                  <span class="kb-muted-lbl">Реализовано на объектах:</span>
                  ${linkedObjs.map((o) => `<button class="kb-link-chip" data-jump-obj="${o.id}">${o.name} →</button>`).join('')}
                </div>`
              : `<div class="kb-linked-row"><span class="kb-muted-lbl">Готова к закладке в новый проект от 625 м²</span></div>`
          }
        </div>
        <div class="kb-focus-media">
          <img src="${cur.img}" alt="${escapeHtml(cur.name)}" data-lightbox="1" style="cursor: zoom-in;" />
        </div>
      </div>

      <div class="kb-coll-grid">
        ${list.map((c) => `
          <button class="kb-coll-card ${c.id === cur.id ? 'is-active' : ''}" data-coll-id="${c.id}">
            <div class="kb-coll-thumb"><img loading="lazy" src="${c.img}" alt="${escapeHtml(c.name)}" /></div>
            <div class="kb-coll-meta">
              <div class="kb-coll-art">${c.art} · ${c.format}</div>
              <div class="kb-coll-name">${c.name}</div>
              <div class="kb-coll-tag">${c.tagLabel}</div>
            </div>
          </button>
        `).join('')}
      </div>

      <div class="kb-strip-card">
        <div>
          <div class="bm-kicker" style="margin-bottom: 0.45rem;">Форматы штучной плитки</div>
          <div class="kb-chip-wrap">${data.pieceFormats.map((f) => `<span class="kb-info-chip">${f}</span>`).join('')}</div>
        </div>
        <div>
          <div class="bm-kicker" style="margin-bottom: 0.45rem;">Фактуры БМ</div>
          <div class="kb-chip-wrap">${data.textures.map((t) => `<span class="kb-info-chip">${t}</span>`).join('')}</div>
        </div>
      </div>
    `;
  }

  // ==================== TAB 2: INTERACTIVE TERRITORY MAP ====================
  function renderMapTab() {
    const data = d();
    const list = activeTerritory === 'all' ? data.objects : data.objects.filter((o) => o.territory === activeTerritory);
    let idx = list.findIndex((o) => o.id === activeObjId);
    if (idx < 0) idx = 0;
    const obj = list[idx];
    const terr = data.territories.find((t) => t.id === activeTerritory);

    const counts = {};
    data.territories.forEach((t) => { counts[t.id] = data.objects.filter((o) => o.territory === t.id).length; });
    const objSolutions = (data.archSolutions || []).filter((s) => (s.objects || []).includes(obj.id));

    return `
      <div class="kb-map-layout">
        <div class="kb-map-card">
          <div class="kb-map-head">
            <div>
              <div class="bm-kicker">Карта присутствия БМ</div>
              <h2 class="bm-serif" style="font-size: 1.45rem; margin-top: 0.2rem;">Выберите территорию</h2>
            </div>
            <button class="kb-pill ${activeTerritory === 'all' ? 'is-active' : ''}" data-terr="all">Все (${data.objects.length})</button>
          </div>

          <svg viewBox="0 0 640 310" class="kb-rf-svg" role="img" aria-label="Схематичная карта регионов присутствия Борисовских Мануфактур">
            <defs>
              <pattern id="kbGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(44,43,41,0.06)" stroke-width="1"/>
              </pattern>
            </defs>
            <rect width="640" height="310" rx="12" fill="url(#kbGrid)" />
            <!-- Stylized clean Russia landmass silhouette -->
            <path d="M88,124 L132,88 L195,72 L278,66 L360,54 L468,58 L560,78 L602,118 L592,162 L548,195 L515,232 L462,248 L392,242 L336,262 L274,256 L225,244 L170,228 L128,196 L96,162 Z"
                  fill="#E8E4DB" stroke="rgba(47,92,88,0.28)" stroke-width="2" />
            <!-- Connection arcs from Moscow production hub -->
            ${data.territories.filter((t) => t.id !== 'msk').map((t) => {
              const msk = data.territories[0];
              const midX = (msk.x + t.x) / 2;
              const midY = Math.min(msk.y, t.y) - 24;
              return `<path d="M ${msk.x} ${msk.y} Q ${midX} ${midY} ${t.x} ${t.y}" fill="none" stroke="rgba(47,92,88,0.36)" stroke-width="1.5" stroke-dasharray="4 4"/>`;
            }).join('')}

            ${data.territories.map((t) => {
              const isAct = activeTerritory === t.id;
              return `
                <g class="kb-pin ${isAct ? 'is-active' : ''}" data-terr="${t.id}" transform="translate(${t.x}, ${t.y})" style="cursor:pointer;">
                  <circle r="${isAct ? 22 : 16}" fill="${isAct ? 'rgba(47,92,88,0.22)' : 'rgba(47,92,88,0.12)'}" />
                  <circle r="${isAct ? 12 : 9}" fill="${isAct ? '#2F5C58' : '#2C2B29'}" stroke="#FFFFFF" stroke-width="2.5" />
                  <text y="4" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="700">${counts[t.id]}</text>
                  <text y="${t.id === 'spb' ? -22 : 28}" text-anchor="middle" fill="#2C2B29" font-size="11" font-weight="700">${t.name}</text>
                </g>`;
            }).join('')}
          </svg>

          <div class="kb-terr-pills">
            ${data.territories.map((t) => `
              <button class="kb-pill ${activeTerritory === t.id ? 'is-active' : ''}" data-terr="${t.id}">${t.name} (${counts[t.id]})</button>
            `).join('')}
          </div>
          ${terr ? `<p class="kb-muted" style="margin-top: 0.65rem;">${terr.note}</p>` : ''}
        </div>

        <div class="kb-obj-card">
          <div class="kb-obj-pager">
            <span class="bm-kicker">${idx + 1} / ${list.length} · ${obj.city}</span>
            <div style="display:flex; gap:0.4rem;">
              <button class="bm-btn bm-btn--sm" id="kb-obj-prev" ${list.length <= 1 ? 'disabled' : ''}>←</button>
              <button class="bm-btn bm-btn--sm" id="kb-obj-next" ${list.length <= 1 ? 'disabled' : ''}>→</button>
            </div>
          </div>

          <div class="kb-obj-media">
            ${
              obj.img
                ? `<img src="${obj.img}" alt="${escapeHtml(obj.name)}" data-lightbox="1" style="cursor: zoom-in;" />`
                : `<div class="kb-obj-placeholder">
                    <span class="bm-serif">${escapeHtml(obj.name)}</span>
                    <span>${escapeHtml(obj.city)} · ${escapeHtml(obj.year)}</span>
                  </div>`
            }
          </div>

          <div class="kb-obj-body">
            <h3 class="bm-serif" style="font-size: 1.75rem;">${escapeHtml(obj.name)}</h3>
            <div class="kb-obj-meta">
              <div><small>Коллекция</small><strong>${escapeHtml(obj.collectionLabel)} (${escapeHtml(obj.art)})</strong></div>
              <div><small>Архитектура</small><strong>${escapeHtml(obj.arch)}</strong></div>
              <div><small>Девелопер</small><strong>${escapeHtml(obj.dev)} · ${escapeHtml(obj.year)}</strong></div>
              <div><small>Система НФС</small><strong>${escapeHtml(obj.nfs)}</strong></div>
            </div>
            <p class="kb-focus-story" style="font-size: 0.9rem;">${escapeHtml(obj.story)}</p>
            ${
              objSolutions.length > 0
                ? `<div class="kb-linked-row" style="margin-bottom: 0.85rem;">
                    <span class="kb-muted-lbl">Архитектурные решения:</span>
                    ${objSolutions.map((s) => `<button class="kb-link-chip" data-jump-sol="${s.id}">${escapeHtml(s.title)} →</button>`).join('')}
                  </div>`
                : ''
            }
            <button class="bm-btn bm-btn--sm" data-jump-coll="${obj.collectionId}">Открыть коллекцию →</button>
          </div>
        </div>
      </div>

      <div class="kb-obj-chips">
        ${list.map((o) => `
          <button class="kb-pill ${o.id === obj.id ? 'is-active' : ''}" data-obj-id="${o.id}">${escapeHtml(o.name)}</button>
        `).join('')}
      </div>
    `;
  }

  // ==================== TAB 3: NOMENCLATURE & DECODER ====================
  function renderNomenclatureTab() {
    const nom = d().nomenclature;
    const subTabs = `
      <div class="kb-subtabs">
        <button class="kb-pill ${nomSubTab === 'decoder' ? 'is-active' : ''}" data-nom-sub="decoder">Декодер артикулов</button>
        <button class="kb-pill ${nomSubTab === 'terms' ? 'is-active' : ''}" data-nom-sub="terms">7 терминов БМ</button>
        <button class="kb-pill ${nomSubTab === 'quiz' ? 'is-active' : ''}" data-nom-sub="quiz">Мини-квиз (${Object.keys(specQuizAns).length}/${nom.specQuiz.length})</button>
      </div>
    `;

    if (nomSubTab === 'decoder') {
      const base = nom.decoder.bases.find((b) => b.code === decBase) || nom.decoder.bases[0];
      const elem = nom.decoder.elementTypes.find((e) => e.code === decType) || nom.decoder.elementTypes[0];
      const mod = nom.decoder.modifiers.find((m) => m.code === decMod) || nom.decoder.modifiers[0];
      const fullCode = [base.code, elem.code, mod.code].filter(Boolean).join('-');

      return `
        ${subTabs}
        <div class="kb-decoder-card">
          <div class="kb-decoder-result">
            <div class="bm-kicker" style="color: rgba(243,241,236,0.7);">Собранный артикул спецификации</div>
            <div class="kb-code-big">${fullCode}</div>
            <div class="kb-code-explain">
              <span><strong>${base.code}:</strong> ${base.label}</span>
              <span><strong>Элемент:</strong> ${elem.meaning}</span>
              <span><strong>Исполнение:</strong> ${mod.meaning}</span>
            </div>
          </div>

          <div class="kb-decoder-controls">
            <div>
              <div class="bm-kicker" style="margin-bottom: 0.45rem;">1. Серия коллекции</div>
              <div class="kb-chip-wrap">
                ${nom.decoder.bases.map((b) => `<button class="kb-pill ${decBase === b.code ? 'is-active' : ''}" data-dec-base="${b.code}">${b.code}</button>`).join('')}
              </div>
            </div>
            <div>
              <div class="bm-kicker" style="margin-bottom: 0.45rem;">2. Тип элемента</div>
              <div class="kb-chip-wrap">
                ${nom.decoder.elementTypes.map((e) => `<button class="kb-pill ${decType === e.code ? 'is-active' : ''}" data-dec-type="${e.code}">${e.label}</button>`).join('')}
              </div>
            </div>
            <div>
              <div class="bm-kicker" style="margin-bottom: 0.45rem;">3. Модификатор формата</div>
              <div class="kb-chip-wrap">
                ${nom.decoder.modifiers.map((m) => `<button class="kb-pill ${decMod === m.code ? 'is-active' : ''}" data-dec-mod="${m.code}">${m.label}</button>`).join('')}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (nomSubTab === 'terms') {
      return `
        ${subTabs}
        <div class="kb-terms-grid">
          ${nom.commercialTerms.map((t) => `
            <article class="kb-term-card">
              <div class="kb-badge-row" style="margin-bottom: 0.45rem;">
                <span class="kb-tag-teal">${t.code}</span>
              </div>
              <h3 class="bm-serif" style="font-size: 1.4rem;">${t.term}</h3>
              <div class="kb-term-role">${t.role}</div>
              <p>${t.desc}</p>
            </article>
          `).join('')}
        </div>
      `;
    }

    // Mini-quiz (1 card per screen)
    const q = nom.specQuiz[specQuizIdx];
    const chosen = specQuizAns[specQuizIdx];
    const done = chosen !== undefined;
    const correctCount = nom.specQuiz.reduce((acc, item, i) => acc + (specQuizAns[i] === item.correct ? 1 : 0), 0);

    return `
      ${subTabs}
      <div class="b1-single-card" style="margin-top: 0;">
        <div class="b1-card-pager">
          <button class="bm-btn bm-btn--sm" id="kb-qz-prev" ${specQuizIdx === 0 ? 'disabled' : ''}>← Назад</button>
          <div class="b1-card-pager-mid">
            <div class="bm-deck-dots">
              ${nom.specQuiz.map((_, i) => `<button class="bm-deck-dot ${i === specQuizIdx ? 'is-active' : specQuizAns[i] !== undefined ? 'is-done' : ''}" data-kb-qz-dot="${i}" aria-label="Вопрос ${i + 1}"></button>`).join('')}
            </div>
            <span class="b1-pager-count">Вопрос ${specQuizIdx + 1} из ${nom.specQuiz.length} · верно: ${correctCount}</span>
          </div>
          <button class="bm-btn bm-btn--dark bm-btn--sm" id="kb-qz-next" ${specQuizIdx >= nom.specQuiz.length - 1 ? 'disabled' : ''}>Далее →</button>
        </div>
        <p class="b1-single-q" style="margin-top: 1rem;">${q.q}</p>
        <div class="b1-quiz-options">
          ${q.opts.map((opt, oi) => {
            let cls = '';
            if (done) cls = oi === q.correct ? 'is-correct' : oi === chosen ? 'is-wrong' : '';
            return `<button class="b1-quiz-opt ${cls}" data-kb-qz-opt="${oi}" ${done ? 'disabled' : ''}>${opt}</button>`;
          }).join('')}
        </div>
        ${done ? `<div class="b1-single-explain">${q.explain}</div>` : ''}
      </div>
    `;
  }

  // ==================== TAB 4: FAQ, PLANT, WEIGHT & DOCS ====================
  function renderFaqTab() {
    const data = d();
    const subTabs = `
      <div class="kb-subtabs">
        <button class="kb-pill ${faqSubTab === 'list' ? 'is-active' : ''}" data-faq-sub="list">21 вопрос FAQ</button>
        <button class="kb-pill ${faqSubTab === 'plant' ? 'is-active' : ''}" data-faq-sub="plant">Завод и сырьё</button>
        <button class="kb-pill ${faqSubTab === 'weight' ? 'is-active' : ''}" data-faq-sub="weight">Калькулятор веса</button>
        <button class="kb-pill ${faqSubTab === 'docs' ? 'is-active' : ''}" data-faq-sub="docs">Документы БМ</button>
      </div>
    `;

    if (faqSubTab === 'list') {
      const items = faqCat === 'all' ? data.faq.map((f, i) => ({ ...f, idx: i })) : data.faq.map((f, i) => ({ ...f, idx: i })).filter((f) => f.cat === faqCat);
      return `
        ${subTabs}
        <div class="kb-filter-row">
          ${[
            ['all', 'Все (21)'],
            ['price', 'Цена и МОQ'],
            ['tech', 'Монтаж и вес'],
            ['color', 'Цвет и уход'],
            ['logistics', 'Сроки и склад'],
          ].map(([id, lbl]) => `<button class="kb-pill ${faqCat === id ? 'is-active' : ''}" data-faq-cat="${id}">${lbl}</button>`).join('')}
        </div>
        <div class="kb-faq-list">
          ${items.map((item) => {
            const isOpen = openFaqIdx === item.idx;
            return `
              <div class="kb-faq-item ${isOpen ? 'is-open' : ''}">
                <button class="kb-faq-q" data-faq-open="${item.idx}">
                  <span>${escapeHtml(item.q)}</span>
                  <span class="kb-faq-plus">${isOpen ? '−' : '+'}</span>
                </button>
                ${isOpen ? `<div class="kb-faq-a">${escapeHtml(item.a)}</div>` : ''}
              </div>`;
          }).join('')}
        </div>
      `;
    }

    if (faqSubTab === 'plant') {
      return `
        ${subTabs}
        <div class="kb-terms-grid">
          ${data.productionFacts.map((f) => `
            <article class="kb-fact-card">
              <div class="kb-fact-val">${f.val}</div>
              <h3>${f.title}</h3>
              <p>${f.desc}</p>
            </article>
          `).join('')}
        </div>
      `;
    }

    if (faqSubTab === 'weight') {
      // Density 2050 kg/m3, thickness ~28mm -> ~57.4 kg/m2 (approx). Official examples: NF tile 0.9 kg (~52/m2 -> 46.8 kg/m2), panel 5.02 kg.
      const kgPerM2 = weightMode === 'module' ? 56.5 : 46.8;
      const totalKg = weightArea * kgPerM2;
      const totalTons = totalKg / 1000;
      const palletsMin = Math.ceil(totalKg / 1350);
      const palletsMax = Math.ceil(totalKg / 900);

      return `
        ${subTabs}
        <div class="kb-weight-card">
          <div class="kb-weight-controls">
            <h2 class="bm-serif" style="font-size: 1.6rem;">Расчёт нагрузки и логистики</h2>
            <p class="kb-muted">Ориентир для ГИПа и отдела снабжения по данным bor-man.ru (плотность 2050 кг/м³).</p>

            <div>
              <label class="kb-range-lbl">
                <span>Площадь облицовки</span>
                <strong>${weightArea.toLocaleString('ru-RU')} м²</strong>
              </label>
              <input type="range" id="kb-weight-area" min="500" max="50000" step="500" value="${weightArea}" style="width:100%; accent-color: var(--bm-teal);" />
            </div>

            <div class="kb-chip-wrap">
              <button class="kb-pill ${weightMode === 'module' ? 'is-active' : ''}" data-weight-mode="module">Модуль МАНУФОРМ (5,02 кг/панель)</button>
              <button class="kb-pill ${weightMode === 'piece' ? 'is-active' : ''}" data-weight-mode="piece">Штучная плитка NF (0,9 кг/шт)</button>
            </div>

            <div class="b1-story-box">
              <strong>Памятка стройплощадке:</strong> брать материал одновременно из <strong>3–4 пачек</strong>. Буфер отгрузки — до <strong>3 мес</strong>, корректировка до <strong>10%</strong> до отгрузки со склада.
            </div>
          </div>

          <div class="kb-weight-kpis">
            <div class="kb-kpi"><span>Нагрузка на НФС</span><strong>~${kgPerM2.toFixed(1)} кг/м²</strong></div>
            <div class="kb-kpi"><span>Общая масса</span><strong>${totalTons.toFixed(1)} т</strong></div>
            <div class="kb-kpi is-dark"><span>Паллет (900–1350 кг)</span><strong>${palletsMin}–${palletsMax} шт</strong></div>
            <div class="kb-kpi is-dark"><span>Стойкость / Класс</span><strong>F200 · W6 · НГ</strong></div>
          </div>
        </div>
      `;
    }

    return `
      ${subTabs}
      <div class="kb-docs-grid">
        ${data.officialDocs.map((doc) => `
          <a class="kb-doc-card" href="${doc.url}" target="_blank" rel="noopener">
            <span class="kb-tag-teal">${doc.type}</span>
            <h3>${doc.title}</h3>
            <p>${doc.desc}</p>
            <span class="kb-doc-link">Открыть документ ↗</span>
          </a>
        `).join('')}
      </div>
      <div class="kb-contacts-bar">
        <span><strong>Завод / офис:</strong> МО, г.о. Истра, дер. Алексеевка, п/б «Мансуровское карьероуправление»</span>
        <span><strong>Тел.:</strong> 8-800-550-8475 · <strong>Email:</strong> info@bor-man.ru · <strong>TG:</strong> @manuform</span>
      </div>
    `;
  }

  // ==================== EVENT BINDING ====================
  function bindEvents(container) {
    const closeBtn = container.querySelector('#kb-drawer-close');
    if (closeBtn) closeBtn.addEventListener('click', close);

    const searchInput = container.querySelector('#kb-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        const pos = searchInput.selectionStart;
        searchQuery = searchInput.value;
        render();
        const nextEl = document.getElementById('kb-search-input');
        if (nextEl) {
          nextEl.focus();
          try { nextEl.setSelectionRange(pos, pos); } catch {}
        }
      });
    }
    const clearBtn = container.querySelector('#kb-search-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => { searchQuery = ''; render(); });

    container.querySelectorAll('[data-kb-hit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.kbHit;
        const id = btn.dataset.kbId;
        searchQuery = '';
        if (kind === 'coll') { activeTab = 'collections'; collTag = 'all'; activeCollId = id; }
        else if (kind === 'sol') { activeTab = 'solutions'; solCat = 'all'; activeSolId = id; }
        else if (kind === 'obj') { activeTab = 'map'; activeTerritory = 'all'; activeObjId = id; }
        else if (kind === 'term') { activeTab = 'nomenclature'; nomSubTab = 'terms'; }
        else if (kind === 'faq') { activeTab = 'faq'; faqSubTab = 'list'; faqCat = 'all'; openFaqIdx = Number(id); }
        render();
      });
    });

    container.querySelectorAll('[data-kb-tab]').forEach((btn) => {
      btn.addEventListener('click', () => { activeTab = btn.dataset.kbTab; render(); });
    });

    // Collections
    container.querySelectorAll('[data-coll-tag]').forEach((btn) => {
      btn.addEventListener('click', () => { collTag = btn.dataset.collTag; render(); });
    });
    container.querySelectorAll('[data-coll-id]').forEach((btn) => {
      btn.addEventListener('click', () => { activeCollId = btn.dataset.collId; render(); });
    });

    // Architectural Solutions
    container.querySelectorAll('[data-sol-cat]').forEach((btn) => {
      btn.addEventListener('click', () => { solCat = btn.dataset.solCat; render(); });
    });
    container.querySelectorAll('[data-sol-id]').forEach((btn) => {
      btn.addEventListener('click', () => { activeSolId = btn.dataset.solId; render(); });
    });
    container.querySelectorAll('[data-jump-obj]').forEach((btn) => {
      btn.addEventListener('click', () => { activeTab = 'map'; activeTerritory = 'all'; activeObjId = btn.dataset.jumpObj; render(); });
    });
    container.querySelectorAll('[data-jump-sol]').forEach((btn) => {
      btn.addEventListener('click', () => { activeTab = 'solutions'; solCat = 'all'; activeSolId = btn.dataset.jumpSol; render(); });
    });
    container.querySelectorAll('[data-jump-coll]').forEach((btn) => {
      btn.addEventListener('click', () => { activeTab = 'collections'; collTag = 'all'; activeCollId = btn.dataset.jumpColl; render(); });
    });

    // Map & Objects
    container.querySelectorAll('[data-terr]').forEach((el) => {
      el.addEventListener('click', () => {
        activeTerritory = el.dataset.terr;
        const list = activeTerritory === 'all' ? d().objects : d().objects.filter((o) => o.territory === activeTerritory);
        if (list.length) activeObjId = list[0].id;
        render();
      });
    });
    container.querySelectorAll('[data-obj-id]').forEach((el) => {
      el.addEventListener('click', () => { activeObjId = el.dataset.objId; render(); });
    });
    const oPrev = container.querySelector('#kb-obj-prev');
    const oNext = container.querySelector('#kb-obj-next');
    if (oPrev || oNext) {
      const list = activeTerritory === 'all' ? d().objects : d().objects.filter((o) => o.territory === activeTerritory);
      const curIdx = Math.max(0, list.findIndex((o) => o.id === activeObjId));
      if (oPrev) oPrev.addEventListener('click', () => { activeObjId = list[(curIdx - 1 + list.length) % list.length].id; render(); });
      if (oNext) oNext.addEventListener('click', () => { activeObjId = list[(curIdx + 1) % list.length].id; render(); });
    }

    // Nomenclature
    container.querySelectorAll('[data-nom-sub]').forEach((el) => {
      el.addEventListener('click', () => { nomSubTab = el.dataset.nomSub; render(); });
    });
    container.querySelectorAll('[data-dec-base]').forEach((el) => {
      el.addEventListener('click', () => { decBase = el.dataset.decBase; render(); });
    });
    container.querySelectorAll('[data-dec-type]').forEach((el) => {
      el.addEventListener('click', () => { decType = el.dataset.decType; render(); });
    });
    container.querySelectorAll('[data-dec-mod]').forEach((el) => {
      el.addEventListener('click', () => { decMod = el.dataset.decMod; render(); });
    });
    const qPrev = container.querySelector('#kb-qz-prev');
    const qNext = container.querySelector('#kb-qz-next');
    if (qPrev) qPrev.addEventListener('click', () => { if (specQuizIdx > 0) { specQuizIdx--; render(); } });
    if (qNext) qNext.addEventListener('click', () => { if (specQuizIdx < d().nomenclature.specQuiz.length - 1) { specQuizIdx++; render(); } });
    container.querySelectorAll('[data-kb-qz-dot]').forEach((el) => {
      el.addEventListener('click', () => { specQuizIdx = Number(el.dataset.kbQzDot); render(); });
    });
    container.querySelectorAll('[data-kb-qz-opt]').forEach((el) => {
      el.addEventListener('click', () => { specQuizAns[specQuizIdx] = Number(el.dataset.kbQzOpt); render(); });
    });

    // FAQ, Plant, Weight, Docs
    container.querySelectorAll('[data-faq-sub]').forEach((el) => {
      el.addEventListener('click', () => { faqSubTab = el.dataset.faqSub; render(); });
    });
    container.querySelectorAll('[data-faq-cat]').forEach((el) => {
      el.addEventListener('click', () => { faqCat = el.dataset.faqCat; openFaqIdx = -1; render(); });
    });
    container.querySelectorAll('[data-faq-open]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.faqOpen);
        openFaqIdx = openFaqIdx === idx ? -1 : idx;
        render();
      });
    });
    const wRange = container.querySelector('#kb-weight-area');
    if (wRange) wRange.addEventListener('input', () => { weightArea = Number(wRange.value); render(); });
    container.querySelectorAll('[data-weight-mode]').forEach((el) => {
      el.addEventListener('click', () => { weightMode = el.dataset.weightMode; render(); });
    });
  }

  return { render, open, close, toggle, isOpen };
})();
