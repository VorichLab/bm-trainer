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

    const RF_MAP_PATH = 'M433.8,122.0 L434.9,125.2 L446.2,122.3 L456.3,126.6 L456.2,130.3 L443.3,140.5 L452.4,142.2 L455.1,140.3 L457.5,144.7 L463.6,140.5 L474.1,139.4 L475.7,142.6 L489.5,140.0 L488.0,134.5 L500.0,131.9 L506.3,133.8 L509.5,137.8 L508.8,141.5 L515.1,145.8 L521.4,146.7 L521.3,137.7 L527.9,138.7 L532.3,134.2 L539.5,133.4 L540.7,130.3 L546.3,128.6 L540.6,123.4 L542.9,118.3 L571.4,106.1 L576.5,108.1 L587.5,107.4 L603.6,93.3 L608.1,93.8 L611.8,98.4 L616.7,97.0 L633.3,77.7 L643.1,77.5 L644.0,72.2 L638.1,71.2 L636.3,67.7 L649.3,53.5 L658.5,46.9 L686.9,35.2 L691.4,38.0 L694.6,36.7 L688.7,34.6 L694.7,25.6 L705.4,22.0 L707.1,27.3 L704.9,33.7 L712.5,37.7 L713.4,40.0 L711.3,43.5 L702.2,48.5 L698.4,47.5 L693.7,55.0 L689.9,55.3 L687.6,52.9 L686.8,58.1 L691.3,58.7 L693.2,62.7 L693.5,69.4 L689.9,73.5 L706.6,74.4 L711.4,78.3 L705.2,84.1 L702.0,102.2 L702.9,120.4 L705.1,124.3 L695.9,125.5 L693.2,139.5 L689.2,138.8 L689.0,144.8 L683.7,148.5 L689.2,164.3 L691.9,166.8 L697.4,164.2 L706.6,174.1 L703.4,177.8 L707.3,184.9 L711.7,186.2 L708.3,196.2 L714.3,205.2 L709.8,212.5 L714.9,220.7 L714.5,232.8 L682.2,206.5 L675.8,195.1 L675.4,188.1 L672.8,184.7 L677.2,178.0 L675.8,140.0 L669.1,128.6 L665.9,133.0 L669.3,140.2 L667.9,155.5 L657.5,149.9 L650.9,160.1 L651.7,179.2 L658.4,181.1 L646.1,195.1 L642.3,189.6 L635.5,192.9 L633.3,200.0 L620.2,206.9 L608.1,217.6 L594.9,269.8 L603.0,267.1 L608.0,271.2 L613.7,270.6 L614.6,264.8 L620.1,262.5 L632.1,267.6 L636.2,274.5 L637.0,284.8 L647.0,309.3 L646.4,332.5 L639.0,366.8 L633.2,375.5 L629.3,377.4 L623.6,374.9 L617.9,384.7 L618.1,388.0 L614.8,382.4 L617.9,380.9 L614.5,370.3 L609.8,363.5 L613.7,358.3 L621.6,356.7 L619.5,323.1 L608.1,335.4 L599.5,339.0 L593.9,331.8 L584.8,328.2 L574.0,329.0 L555.2,305.4 L549.5,303.6 L540.8,303.5 L527.7,309.3 L524.5,315.0 L528.0,316.3 L529.4,321.3 L524.5,336.0 L525.6,340.0 L518.8,347.7 L511.1,345.8 L504.3,348.0 L497.0,345.1 L489.6,353.2 L476.9,359.0 L463.7,359.1 L453.5,350.8 L447.5,350.0 L434.7,353.7 L426.2,350.1 L424.9,343.1 L406.5,335.8 L400.4,345.4 L402.6,351.0 L396.7,357.4 L382.4,354.0 L378.8,349.3 L372.7,348.7 L367.9,345.3 L346.3,355.4 L337.4,356.5 L335.2,350.3 L327.5,350.2 L317.6,335.0 L308.9,335.6 L302.4,328.4 L298.2,332.4 L292.3,306.1 L287.7,297.2 L290.4,295.0 L274.8,299.3 L269.6,298.1 L271.7,293.4 L266.2,288.0 L260.1,288.2 L262.0,278.6 L253.9,273.2 L248.0,274.9 L231.1,273.6 L211.5,267.5 L207.8,269.1 L208.3,276.7 L202.4,276.3 L202.1,279.1 L195.2,280.5 L200.3,290.6 L196.9,293.8 L189.9,289.6 L187.1,291.2 L183.0,283.3 L175.0,278.8 L167.7,278.9 L157.0,259.6 L149.5,254.7 L133.9,255.9 L129.1,260.9 L127.7,252.9 L110.6,264.1 L110.7,272.3 L114.5,274.9 L113.8,282.4 L110.4,285.8 L112.0,289.0 L106.3,291.7 L100.5,289.2 L89.4,292.8 L88.6,303.5 L84.2,308.1 L83.4,321.4 L75.4,323.1 L69.8,307.4 L70.7,303.1 L67.0,297.6 L62.9,296.0 L59.2,284.5 L48.5,272.0 L45.1,244.7 L49.5,247.0 L58.8,245.2 L58.9,240.0 L68.2,243.8 L69.5,242.2 L64.4,239.3 L67.5,236.5 L71.6,236.9 L76.4,240.5 L81.9,234.2 L88.9,230.2 L82.2,219.6 L82.7,213.9 L78.5,211.7 L75.7,204.1 L78.7,198.6 L75.9,194.9 L80.1,192.4 L81.6,186.1 L72.6,179.2 L77.8,171.2 L84.8,175.3 L84.4,168.6 L88.3,158.5 L94.0,154.5 L92.4,149.1 L89.8,147.7 L91.1,145.7 L89.6,140.0 L96.1,132.2 L96.3,128.9 L100.0,128.9 L105.9,122.4 L113.0,120.4 L120.3,121.5 L120.7,114.9 L142.5,115.2 L147.1,113.5 L147.6,104.6 L153.2,102.3 L155.9,95.2 L163.4,92.6 L168.1,82.8 L175.3,81.5 L176.0,73.4 L180.9,70.2 L194.6,75.9 L194.9,83.7 L200.4,92.5 L203.5,114.2 L199.8,118.6 L193.5,118.9 L187.1,116.0 L179.4,98.5 L176.6,97.0 L176.4,106.2 L167.2,115.4 L169.7,125.2 L173.2,122.6 L174.1,118.2 L178.3,117.7 L181.7,128.7 L185.8,129.6 L188.1,123.0 L200.9,123.2 L204.2,130.8 L209.8,127.8 L210.6,121.8 L215.3,119.1 L216.6,113.3 L223.0,122.2 L221.8,127.3 L217.3,125.0 L214.3,128.7 L214.9,133.0 L220.9,135.3 L225.0,131.6 L248.9,134.8 L251.0,136.7 L245.1,138.9 L248.6,142.2 L252.4,141.3 L258.6,144.8 L265.2,144.6 L266.5,151.1 L272.9,148.3 L271.8,142.3 L274.8,140.8 L283.2,148.0 L295.3,166.8 L299.4,163.8 L298.1,156.6 L294.4,154.1 L297.0,151.0 L298.8,142.1 L307.5,138.1 L312.2,132.5 L315.1,132.0 L322.7,137.0 L321.9,141.3 L316.7,146.1 L317.0,154.9 L312.5,165.2 L314.7,171.4 L299.8,184.9 L303.7,187.7 L311.2,184.7 L318.0,178.2 L317.4,173.0 L320.8,168.3 L317.1,166.4 L317.7,161.7 L323.1,155.0 L320.9,147.3 L328.4,144.3 L329.4,138.9 L331.0,139.2 L331.4,143.8 L327.8,150.6 L331.0,153.1 L331.2,147.2 L337.5,145.9 L344.5,147.4 L349.5,153.3 L348.1,146.3 L349.8,138.4 L370.4,140.5 L368.4,136.3 L372.8,132.3 L391.1,130.0 L392.3,128.2 L402.8,129.8 L409.7,126.4 L415.3,126.5 L418.9,120.8 L425.7,117.9 L430.9,119.6 L427.0,121.5 Z M649.7,39.9 L647.2,39.0 L646.8,32.9 L652.9,27.3 L653.5,32.2 Z M654.5,279.9 L668.4,290.9 L659.2,292.9 L663.0,306.5 L673.2,311.6 L676.5,317.4 L669.4,315.0 L669.6,323.4 L654.8,300.4 L646.2,282.6 L638.7,276.3 L632.7,265.0 L634.9,258.7 L630.8,256.1 L632.2,253.7 Z M58.7,126.8 L50.4,112.4 L54.6,111.3 L61.1,115.8 L62.9,124.2 Z M550.6,110.7 L539.3,115.9 L543.7,109.2 Z M562.0,86.4 L560.7,90.9 L549.8,94.2 L549.1,91.9 Z M545.6,93.7 L546.3,99.4 L532.3,109.3 L524.6,108.0 L524.0,103.0 L526.9,100.0 Z M268.8,129.3 L257.3,121.7 L258.5,118.3 L254.4,112.9 L256.5,109.2 L260.3,109.8 L262.6,106.3 L271.6,104.6 L269.6,102.2 L279.5,101.0 L280.5,97.8 L299.4,99.3 L320.4,104.3 L321.3,107.5 L318.6,108.6 L297.4,106.0 L285.4,107.2 L269.3,114.4 L266.4,120.2 Z M427.6,114.0 L411.4,116.8 L418.8,108.3 L428.3,111.5 Z M288.4,62.1 L278.9,58.6 L277.4,55.8 L279.6,55.5 L275.0,51.5 L283.0,56.6 L282.6,58.1 L287.1,58.8 Z M412.8,111.0 L398.8,109.6 L389.0,101.5 L402.2,97.9 L413.5,105.9 Z';
    const RF_GRAT_PATH = 'M16.3,136.1 L36.3,165.4 L58.5,193.1 L82.7,219.0 L108.8,243.0 L136.6,265.0 L166.0,284.8 L196.8,302.3 L228.9,317.5 L262.0,330.1 L296.0,340.3 L330.7,347.8 L365.8,352.7 L401.2,354.9 L436.6,354.5 L472.0,351.4 L507.0,345.6 L541.4,337.2 L575.1,326.2 L607.9,312.7 L639.6,296.7 L670.0,278.4 L698.9,257.9 L726.1,235.2 L751.6,210.6 L775.2,184.0 L796.6,155.8 L815.9,126.1 L832.9,94.9 M95.1,86.5 L111.1,109.9 L128.9,132.1 L148.3,152.9 L169.2,172.1 L191.5,189.7 L215.1,205.6 L239.8,219.7 L265.5,231.8 L292.0,242.0 L319.3,250.1 L347.0,256.1 L375.2,260.0 L403.5,261.8 L431.9,261.5 L460.3,259.0 L488.3,254.3 L515.9,247.6 L542.9,238.8 L569.2,228.0 L594.6,215.2 L618.9,200.5 L642.1,184.1 L663.9,165.9 L684.4,146.1 L703.2,124.9 L720.4,102.3 L735.9,78.4 L749.5,53.5 M168.9,40.0 L181.2,58.0 L194.9,75.0 L209.8,91.0 L225.8,105.7 L242.9,119.2 L261.0,131.4 L280.0,142.2 L299.7,151.5 L320.1,159.3 L341.0,165.6 L362.3,170.2 L384.0,173.2 L405.7,174.6 L427.5,174.3 L449.3,172.4 L470.8,168.8 L492.0,163.7 L512.8,156.9 L532.9,148.6 L552.4,138.8 L571.1,127.5 L588.9,114.9 L605.7,100.9 L621.4,85.8 L635.8,69.4 L649.1,52.1 L660.9,33.8 L671.4,14.6 M39.5,282.0 L65.3,254.6 L91.2,227.2 L116.9,199.9 L142.5,172.8 L167.5,146.3 L191.9,120.5 L215.0,96.0 L236.3,73.4 L255.0,53.6 M150.1,362.6 L168.2,329.7 L186.4,296.7 L204.6,263.8 L222.5,231.3 L240.2,199.3 L257.3,168.3 L273.6,138.8 L288.6,111.6 L301.8,87.7 M277.2,413.2 L286.6,376.8 L296.0,340.3 L305.4,303.9 L314.7,267.9 L323.8,232.5 L332.6,198.2 L341.0,165.6 L348.8,135.5 L355.6,109.1 M413.0,430.4 L413.0,392.8 L413.0,355.1 L413.0,317.5 L413.0,280.3 L413.0,243.8 L413.0,208.4 L413.0,174.7 L413.0,143.6 L413.0,116.4 M548.8,413.2 L539.4,376.8 L530.0,340.3 L520.6,303.9 L511.3,267.9 L502.2,232.5 L493.4,198.2 L485.0,165.6 L477.2,135.5 L470.4,109.1 M676.0,362.6 L657.8,329.7 L639.6,296.7 L621.4,263.8 L603.5,231.3 L585.8,199.3 L568.7,168.3 L552.4,138.8 L537.4,111.6 L524.2,87.7 M786.5,282.0 L760.7,254.6 L734.8,227.2 L709.1,199.9 L683.5,172.8 L658.5,146.3 L634.2,120.5 L611.0,96.0 L589.7,73.4 L571.0,53.6';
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

          <svg viewBox="0 0 760 410" class="kb-rf-svg" role="img" aria-label="Карта регионов присутствия Борисовских Мануфактур в России">
            <defs>
              <clipPath id="kbMapClip"><rect width="760" height="410" rx="14" /></clipPath>
              <linearGradient id="kbMapBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#FAF8F4" />
                <stop offset="100%" stop-color="#EFECE4" />
              </linearGradient>
              <linearGradient id="kbLandGrad" x1="0" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stop-color="#E8E4DA" />
                <stop offset="100%" stop-color="#DAD5C7" />
              </linearGradient>
              <filter id="kbLandShadow" x="-5%" y="-5%" width="110%" height="114%">
                <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#2C2B29" flood-opacity="0.12" />
              </filter>
            </defs>
            <g clip-path="url(#kbMapClip)">
              <rect width="760" height="410" fill="url(#kbMapBg)" />
              <path d="${RF_GRAT_PATH}" fill="none" stroke="rgba(47,92,88,0.09)" stroke-width="0.9" />
              <path d="${RF_MAP_PATH}" fill="url(#kbLandGrad)" stroke="#2F5C58" stroke-opacity="0.46" stroke-width="1.25" stroke-linejoin="round" filter="url(#kbLandShadow)" />
              <!-- Connection arcs from Moscow production hub -->
              ${data.territories.filter((t) => t.id !== 'msk').map((t) => {
                const msk = data.territories[0];
                const isAct = activeTerritory === t.id;
                const dist = Math.hypot(t.x - msk.x, t.y - msk.y);
                const lift = Math.min(72, Math.max(22, dist * 0.16));
                const midX = (msk.x + t.x) / 2;
                const midY = (msk.y + t.y) / 2 - lift;
                return `<path d="M ${msk.x} ${msk.y} Q ${midX} ${midY} ${t.x} ${t.y}" fill="none" stroke="${isAct ? '#2F5C58' : 'rgba(47,92,88,0.34)'}" stroke-width="${isAct ? 2.1 : 1.4}" stroke-dasharray="${isAct ? '5 4' : '4 4'}"/>`;
              }).join('')}

              ${data.territories.map((t) => {
                const isAct = activeTerritory === t.id;
                const lx = t.lx != null ? t.lx : 0;
                const ly = t.ly != null ? t.ly : -22;
                const anchor = t.anchor || 'middle';
                const label = t.mapLabel || t.name;
                return `
                  <g class="kb-pin ${isAct ? 'is-active' : ''}" data-terr="${t.id}" transform="translate(${t.x}, ${t.y})" style="cursor:pointer;">
                    <circle class="kb-pin-halo" r="${isAct ? 21 : 15}" fill="${isAct ? 'rgba(47,92,88,0.22)' : 'rgba(47,92,88,0.12)'}" />
                    <circle class="kb-pin-core" r="${isAct ? 12 : 9.5}" fill="${isAct ? '#2F5C58' : '#2C2B29'}" stroke="#FFFFFF" stroke-width="2.2" />
                    <text y="3.8" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-weight="700">${counts[t.id]}</text>
                    <text class="kb-pin-label" x="${lx}" y="${ly}" text-anchor="${anchor}" fill="#2C2B29" font-size="12.5" font-weight="700">${label}</text>
                  </g>`;
              }).join('')}
              <text x="20" y="392" font-size="10" font-weight="600" letter-spacing="0.12em" fill="rgba(44,43,41,0.45)">ГЕОГРАФИЯ ОБЪЕКТОВ БМ · РФ</text>
            </g>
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
