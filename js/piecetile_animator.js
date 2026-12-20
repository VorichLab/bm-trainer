/* ==========================================================================
   ШТУЧНАЯ ПЛИТКА БМ — 3D WebGL (Three.js PBR) v2.0
   - Режим «Разрез пирога (слайд 29)» (по умолчанию) vs «Полная стена»
   - Переключатель 4 коллекций БМ (Амараж, Шампань, Форэ, Силёнс)
   - Плавающие 3D-подписи всех 6 слоёв с кнопкой Вкл/Выкл
   - Кнопки зума (+ / -) и Fullscreen (⛶)
   ========================================================================== */

window.BMPieceTileAnimator = (function () {
  const FORMATS = {
    '250x65': { label: '250×65 мм', brickW: 1.0, rowH: 0.34, rows: 5, note: 'Классический формат кирпича — универсален для жилых и коммерческих фасадов.' },
    '290x50': { label: '290×50 мм (Заречная)', brickW: 1.18, rowH: 0.28, rows: 6, note: 'Индивидуальный удлинённый мод-формат, разработанный БМ с APEX под простенки без подрезки.' },
    '540x65': { label: '540×65 мм (Ригель)', brickW: 1.85, rowH: 0.34, rows: 5, note: 'Вытянутый ригельный формат для современной выразительной горизонтальной архитектуры.' },
  };

  const FASTENERS = {
    quick: { label: 'Быстросъемная планка', desc: 'Кляммерная планка с усами-фиксаторами: быстрый круглогодичный монтаж без затирки и локальная замена любой плитки.' },
    omega: { label: 'Омега-планка', desc: 'Классический стальной/алюминиевый профиль для жёсткой фиксации торцевых пазов плитки.' },
    tooth: { label: 'Зубчатая планка', desc: 'Перфорированная несущая планка с зубцами — точная фиксация шага без смещения.' },
  };

  const STEPS = [
    { id: 0, label: 'Взрыв-схема', desc: 'Все 6 слоёв фасадного пирога НФС разнесены в 3D. Вращайте сцену пальцем или мышью!' },
    { id: 1, label: '1. Кронштейны и минвата', desc: 'На несущую стену крепятся L-кронштейны и минераловатный утеплитель с тарельчатыми дюбелями.' },
    { id: 2, label: '2. Вертикальные профили', desc: 'Устанавливаются вертикальные несущие направляющие (стальные или алюминиевые).' },
    { id: 3, label: '3. Крепёжные планки', desc: 'Монтируются горизонтальные планки с шагом под выбранный формат плитки.' },
    { id: 4, label: '4. Навеска нижних рядов', desc: 'Штучная бетонная плитка с торцевыми пазами навешивается на планки без мокрых процессов.' },
    { id: 5, label: '5. Полный пирог / Замена', desc: 'В режиме «Разрез пирога» даже на 100% одновременно видны все 6 слоёв, как на слайде 29!' },
  ];

  let formatId = '250x65';
  let fastenerId = 'quick';
  let collectionId = 'amarage';
  let cutaway = true;
  let showPins = true;
  let currentStep = 0;
  let targetStep = 0;
  let isPlaying = false;

  let studio = null;
  let loopId = null;
  let lastTs = 0;
  let layers = {};
  let demoTileMesh = null;
  let pinElements = [];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }

  function buildScene(host) {
    cleanup();
    const fmt = FORMATS[formatId];
    const palette = window.BM3D.getClinkerPalette(collectionId);
    const metalSteel = window.BM3D.getMetalMaterial('steel');
    const metalTeal = window.BM3D.getMetalMaterial('teal');
    const woolMat = window.BM3D.getWoolMaterial();
    const whitePlastic = new THREE.MeshStandardMaterial({ color: 0xf0f0ee, roughness: 0.5, metalness: 0.05 });
    const grooveMat = new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.9 });

    const wallW = 4.4;
    const wallH = fmt.rows * fmt.rowH + 0.35;

    studio = window.BM3D.createStudio(host, {
      height: host.clientHeight || 410,
      theta: -0.58,
      phi: 1.32,
      radius: 8.8,
      floorY: -wallH / 2 - 0.55,
    });

    const root = new THREE.Group();
    studio.scene.add(root);

    // Layer 0: Bearing brick wall
    const wallGrp = new THREE.Group();
    const bRows = 6;
    const bH = wallH / bRows;
    for (let r = 0; r < bRows; r++) {
      const y = wallH / 2 - (r + 0.5) * bH;
      const offset = r % 2 === 1 ? 0.45 : 0;
      for (let x = -wallW / 2 - offset; x < wallW / 2; x += 0.92) {
        const x0 = Math.max(-wallW / 2, x);
        const x1 = Math.min(wallW / 2, x + 0.88);
        if (x1 - x0 < 0.15) continue;
        const bm = new THREE.Mesh(
          window.BM3D.createBeveledBrickGeometry(x1 - x0, bH - 0.03, 0.46),
          r % 2 === 0 ? palette.terra : palette.russet
        );
        bm.position.set((x0 + x1) / 2, y, -0.75);
        bm.castShadow = true;
        bm.receiveShadow = true;
        wallGrp.add(bm);
      }
    }
    root.add(wallGrp);

    // Layer 1: Insulation (stepped cutaway on left when cutaway === true)
    const insGrp = new THREE.Group();
    if (cutaway) {
      // Bottom-right stepped wool so top-left bearing wall & L-bracket remain visible!
      const wMain = new THREE.Mesh(new THREE.BoxGeometry(wallW - 1.15, wallH - 0.1, 0.36), woolMat);
      wMain.position.set(0.53, 0, -0.32);
      wMain.castShadow = true; wMain.receiveShadow = true;
      insGrp.add(wMain);

      const wBotLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, wallH * 0.52, 0.36), woolMat);
      wBotLeft.position.set(-wallW / 2 + 0.58, -wallH * 0.22, -0.32);
      wBotLeft.castShadow = true; wBotLeft.receiveShadow = true;
      insGrp.add(wBotLeft);
    } else {
      const wool = new THREE.Mesh(new THREE.BoxGeometry(wallW - 0.08, wallH - 0.1, 0.36), woolMat);
      wool.position.set(0, 0, -0.32);
      wool.castShadow = true; wool.receiveShadow = true;
      insGrp.add(wool);
    }

    // Dish-head anchors
    [[-1.45, -0.45], [0.1, 0.25], [1.45, -0.45]].forEach(([ax, ay]) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), whitePlastic);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(ax, ay, -0.13);
      cap.castShadow = true;
      insGrp.add(cap);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12), metalSteel);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(ax, ay, -0.12);
      insGrp.add(pin);
    });

    const vertXs = [-1.45, 0.0, 1.45];
    vertXs.forEach((bx) => {
      [-wallH * 0.3, wallH * 0.3].forEach((by) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.62), metalSteel);
        arm.position.set(bx, by, -0.22);
        arm.castShadow = true;
        insGrp.add(arm);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.04), metalSteel);
        pad.position.set(bx, by, -0.5);
        insGrp.add(pad);
      });
    });
    root.add(insGrp);

    // Layer 2: Vertical T-profiles
    const vertGrp = new THREE.Group();
    vertXs.forEach((vx) => {
      const flange = new THREE.Mesh(new THREE.BoxGeometry(0.16, wallH + 0.06, 0.04), metalSteel);
      flange.position.set(vx, 0, 0.12);
      flange.castShadow = true; flange.receiveShadow = true;
      vertGrp.add(flange);

      const web = new THREE.Mesh(new THREE.BoxGeometry(0.04, wallH + 0.06, 0.14), metalSteel);
      web.position.set(vx, 0, 0.05);
      web.castShadow = true;
      vertGrp.add(web);
    });
    root.add(vertGrp);

    // Layer 3: Horizontal Mounting Rails (stepped cutaway on upper rows)
    const railGrp = new THREE.Group();
    const railMat = fastenerId === 'quick' ? metalTeal : metalSteel;
    const topY = (fmt.rows * fmt.rowH) / 2;

    for (let r = 0; r <= fmt.rows; r++) {
      const ry = topY - r * fmt.rowH;
      const startX = cutaway ? (r < 2 ? -0.35 : r < 4 ? -1.15 : -wallW / 2 + 0.06) : -wallW / 2 + 0.06;
      const endX = wallW / 2 - 0.06;
      const len = endX - startX;
      if (len < 0.3) continue;

      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.065, 0.05), railMat);
      bar.position.set((startX + endX) / 2, ry, 0.18);
      bar.castShadow = true; bar.receiveShadow = true;
      railGrp.add(bar);

      if (fastenerId === 'quick') {
        for (let cx = startX + 0.3; cx < endX - 0.2; cx += 0.65) {
          const clip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.07), metalTeal);
          clip.position.set(cx, ry, 0.21);
          railGrp.add(clip);
        }
      } else if (fastenerId === 'tooth') {
        for (let tx = startX + 0.2; tx < endX - 0.2; tx += 0.28) {
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.065), metalSteel);
          tooth.position.set(tx, ry + 0.035, 0.21);
          railGrp.add(tooth);
        }
      }
    }
    root.add(railGrp);

    // Layer 4 & 5: Beveled Clinker Piece Tiles (with stepped cutaway + rear mounting groove)
    const tilesLow = new THREE.Group();
    const tilesHigh = new THREE.Group();
    const toneKeys = ['taupe', 'umber', 'terra', 'dark', 'warm'];
    demoTileMesh = null;

    for (let r = 0; r < fmt.rows; r++) {
      const y = topY - (r + 0.5) * fmt.rowH;
      const stagger = r % 2 === 1 ? fmt.brickW * 0.48 : 0;
      const targetGrp = r >= Math.floor(fmt.rows / 2) ? tilesLow : tilesHigh;
      // Stepped cutaway boundary mimics Slide 29 diagonal reveal!
      const minCutX = cutaway ? (r === 0 ? 0.65 : r === 1 ? 0.1 : r === 2 ? -0.55 : r === 3 ? -1.15 : -wallW / 2 + 0.06) : -wallW / 2 + 0.06;
      let col = 0;

      for (let x = -wallW / 2 + 0.06 - stagger; x < wallW / 2 - 0.06; x += fmt.brickW) {
        const x0 = Math.max(-wallW / 2 + 0.06, x + 0.02);
        const x1 = Math.min(wallW / 2 - 0.06, x + fmt.brickW - 0.02);
        const bw = x1 - x0;
        if (bw < 0.22 || (x0 + x1) / 2 < minCutX) { col++; continue; }

        const tMat = palette[toneKeys[(r * 3 + col) % toneKeys.length]];
        const tileGroup = new THREE.Group();
        const mesh = new THREE.Mesh(window.BM3D.createBeveledBrickGeometry(bw, fmt.rowH - 0.036, 0.14), tMat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        tileGroup.add(mesh);

        // Rear horizontal mounting groove strips
        [-0.08, 0.08].forEach((gy) => {
          const groove = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.04, 0.025, 0.035), grooveMat);
          groove.position.set(0, gy, -0.072);
          tileGroup.add(groove);
        });

        tileGroup.position.set((x0 + x1) / 2, y, 0.29);
        targetGrp.add(tileGroup);

        if (r === Math.min(2, fmt.rows - 2) && col === Math.max(2, Math.floor(col))) {
          if (!demoTileMesh && x0 > 0.2) demoTileMesh = tileGroup;
        }
        col++;
      }
    }
    root.add(tilesLow);
    root.add(tilesHigh);

    layers = { wallGrp, insGrp, vertGrp, railGrp, tilesLow, tilesHigh };

    // 3D Layer Pins
    const pinsLayer = document.getElementById('pt-pins-layer');
    if (pinsLayer) pinsLayer.innerHTML = '';
    pinElements = [];
    const pinDefs = [
      { label: 'Стена + кронштейн', layer: wallGrp, pos: new THREE.Vector3(-1.55, 0.65, -0.5) },
      { label: 'Минвата + дюбель', layer: insGrp, pos: new THREE.Vector3(-1.45, -0.3, -0.1) },
      { label: 'Вертикальный профиль', layer: vertGrp, pos: new THREE.Vector3(0.0, 0.95, 0.15) },
      { label: FASTENERS[fastenerId].label, layer: railGrp, pos: new THREE.Vector3(0.65, 0.45, 0.22) },
      { label: `Плитка ${fmt.label}`, layer: tilesLow, pos: new THREE.Vector3(1.15, -0.45, 0.36) },
    ];
    if (pinsLayer) {
      pinDefs.forEach((pd) => {
        const dom = document.createElement('div');
        dom.className = 'mf-pin';
        dom.textContent = pd.label;
        pinsLayer.appendChild(dom);
        pinElements.push({ dom, layer: pd.layer, pos: pd.pos });
      });
    }

    lastTs = performance.now();
    function animate(now) {
      loopId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const maxStep = STEPS.length - 1;
      if (isPlaying) {
        currentStep = Math.min(maxStep, currentStep + dt * 0.85);
        targetStep = currentStep;
        if (currentStep >= maxStep) isPlaying = false;
        syncControlsUI();
      } else if (Math.abs(targetStep - currentStep) > 0.001) {
        currentStep += (targetStep - currentStep) * Math.min(1, dt * 8.5);
        if (Math.abs(targetStep - currentStep) <= 0.002) currentStep = targetStep;
        syncControlsUI();
      }

      applyPose(currentStep, now);
      studio.updateCamera();
      studio.renderer.render(studio.scene, studio.camera);
      updatePins();
    }
    loopId = requestAnimationFrame(animate);
  }

  function applyPose(stepVal, now) {
    if (!layers.insGrp) return;
    const t1 = easeOutCubic(stepVal);
    const t2 = easeOutCubic(stepVal - 1);
    const t3 = easeOutCubic(stepVal - 2);
    const t4 = easeOutCubic(stepVal - 3);
    const t5 = easeOutCubic(stepVal - 4);

    layers.insGrp.position.z = (1 - t1) * 0.75;
    layers.vertGrp.position.z = (1 - t2) * 1.45;
    layers.railGrp.position.z = (1 - t3) * 2.15;
    layers.tilesLow.position.z = (1 - t4) * 2.75;
    layers.tilesHigh.position.z = (1 - t5) * 3.25;

    if (demoTileMesh) {
      if (fastenerId === 'quick' && stepVal > 4.75) {
        const pulse = (Math.sin(now * 0.0032) + 1) * 0.5;
        demoTileMesh.position.z = 0.29 + pulse * 0.42;
      } else {
        demoTileMesh.position.z = 0.29;
      }
    }
  }

  function updatePins() {
    if (!studio) return;
    pinElements.forEach((p) => {
      if (!showPins) { p.dom.classList.add('is-hidden'); return; }
      const world = p.pos.clone().add(p.layer.position);
      const proj = studio.projectTo2D(world);
      if (proj.visible) {
        p.dom.classList.remove('is-hidden');
        p.dom.style.left = `${proj.x.toFixed(1)}px`;
        p.dom.style.top = `${Math.max(54, proj.y).toFixed(1)}px`;
      } else {
        p.dom.classList.add('is-hidden');
      }
    });
  }

  function syncControlsUI() {
    const maxStep = STEPS.length - 1;
    const displayStep = isPlaying ? currentStep : targetStep;
    const idx = Math.min(maxStep, Math.round(displayStep));

    const descEl = document.getElementById('pt-step-desc');
    if (descEl) descEl.innerHTML = `<strong>${STEPS[idx].label}:</strong> ${STEPS[idx].desc}`;

    const slider = document.getElementById('pt-scrubber');
    if (slider) slider.value = String(Math.round((currentStep / maxStep) * 100));

    const playBtn = document.getElementById('pt-play-btn');
    if (playBtn) {
      playBtn.textContent = isPlaying ? '❚❚ Пауза' : currentStep >= maxStep - 0.05 ? '↻ Повторить монтаж' : '▶ Запустить 3D-анимацию';
    }

    document.querySelectorAll('[data-pt-step]').forEach((btn) => {
      const s = Number(btn.dataset.ptStep);
      btn.classList.toggle('is-active', s === idx);
      btn.classList.toggle('is-done', s < idx);
    });
  }

  function togglePlay() {
    const maxStep = STEPS.length - 1;
    if (isPlaying) isPlaying = false;
    else {
      if (currentStep >= maxStep - 0.05) { currentStep = 0; targetStep = 0; }
      isPlaying = true;
    }
    syncControlsUI();
  }

  function cleanup() {
    isPlaying = false;
    if (loopId) { cancelAnimationFrame(loopId); loopId = null; }
    if (studio) { studio.dispose(); studio = null; }
  }

  function renderHTML() {
    const maxStep = STEPS.length - 1;
    const fmt = FORMATS[formatId];
    const fst = FASTENERS[fastenerId];
    const cols = Object.values(window.BM3D ? window.BM3D.COLLECTIONS : {});

    return `
      <div class="b1-assembly-wrap" style="margin-bottom: 1.5rem;">
        <div class="b1-assembly-controls">
          <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
            ${Object.entries(FORMATS)
              .map(([id, f]) => `<button class="bm-btn bm-btn--sm ${id === formatId ? 'bm-btn--primary' : 'bm-btn--light'}" data-pt-fmt="${id}">${f.label}</button>`)
              .join('')}
          </div>
          <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
            <button class="bm-btn bm-btn--primary bm-btn--sm" id="pt-play-btn">▶ Запустить 3D-анимацию</button>
            <button class="bm-btn bm-btn--light bm-btn--sm" id="pt-explode-btn">↔ Взрыв</button>
            <button class="bm-btn bm-btn--light bm-btn--sm" id="pt-cutaway-btn">${cutaway ? 'Разрез пирога' : 'Полная стена'}</button>
            <button class="bm-btn bm-btn--light bm-btn--sm" id="pt-pins-btn">Подписи: ${showPins ? 'Вкл' : 'Выкл'}</button>
          </div>
        </div>

        <div class="mf-coll-bar">
          <span style="font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--bm-ash);">Коллекция:</span>
          ${cols
            .map(
              (col) => `
            <button class="mf-coll-btn ${col.id === collectionId ? 'is-active' : ''}" data-pt-coll="${col.id}">
              <span class="mf-swatch" style="background: ${col.swatch};"></span>${col.label}
            </button>`
            )
            .join('')}
        </div>

        <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.85rem;">
          <span style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--bm-ash);">Крепление:</span>
          ${Object.entries(FASTENERS)
            .map(([id, f]) => `<button class="mf-step-pill ${id === fastenerId ? 'is-active' : ''}" data-pt-fst="${id}">${f.label}</button>`)
            .join('')}
        </div>

        <div class="mf-steps-bar">
          ${STEPS.map((s) => `<button class="mf-step-pill ${s.id === Math.round(currentStep) ? 'is-active' : ''}" data-pt-step="${s.id}">${s.label}</button>`).join('')}
        </div>

        <div class="b1-assembly-stage mf-viewport-wrap" id="pt-wrap" style="padding: 0; display: block; background: #E3E3E1;">
          <div style="position: relative;">
            <div id="pt-webgl-host" style="width: 100%; height: 410px;"></div>
            <div id="pt-pins-layer" class="mf-pins-layer"></div>
            <div class="mf-cam-bar">
              <span class="mf-cam-hint">Вращайте 3D · Пинч/колесо — зум</span>
              <div style="display: flex; gap: 0.25rem; flex-wrap: wrap;">
                <button class="mf-cam-btn" data-pt-cam="iso">Разрез 3/4</button>
                <button class="mf-cam-btn" data-pt-cam="side">Профиль</button>
                <button class="mf-cam-btn" data-pt-cam="front">Фронт</button>
                <button class="mf-cam-btn" id="pt-zoom-in" title="Приблизить">+</button>
                <button class="mf-cam-btn" id="pt-zoom-out" title="Отдалить">−</button>
                <button class="mf-cam-btn" id="pt-fullscreen" title="Полный экран">⛶</button>
              </div>
            </div>
          </div>
          <div class="mf-scrubber-row" style="padding: 0.75rem 1.25rem;">
            <span class="mf-scrub-lbl">Взрыв-схема пирога</span>
            <input type="range" id="pt-scrubber" min="0" max="100" value="${Math.round((currentStep / maxStep) * 100)}" aria-label="Ползунок 3D-монтажа плитки" />
            <span class="mf-scrub-lbl">Готовый фасад</span>
          </div>
        </div>

        <div id="pt-step-desc" class="mf-step-desc">
          <strong>${STEPS[Math.round(currentStep)].label}:</strong> ${STEPS[Math.round(currentStep)].desc}
        </div>

        <div class="b1-assembly-info">
          <div>
            <div class="bm-kicker" style="color: var(--bm-ash);">${fst.label}</div>
            <p style="margin: 0.4rem 0 0.7rem; color: var(--bm-offwhite); font-size: 0.88rem;">${fst.desc}</p>
            <div style="font-size: 0.84rem; color: var(--bm-concrete);"><strong>Выбранный формат:</strong> ${fmt.note}</div>
          </div>
          <div style="background: rgba(255,255,255,0.06); padding: 1rem; border-left: 3px solid var(--bm-teal-light); font-size: 0.84rem; color: var(--bm-concrete);">
            <strong>Комбо-фасад БМ (кейс «Страна Заречная»):</strong><br/>
            Выпускаем <em>одну коллекцию</em> в штучной плитке для верхних этажей и в модуле МАНУФОРМ с затиркой для 1-х этажей!
          </div>
        </div>
      </div>
    `;
  }

  function bind(container, rerenderCallback) {
    const host = container.querySelector('#pt-webgl-host');
    if (host && window.THREE && window.BM3D) buildScene(host);

    container.querySelectorAll('[data-pt-fmt]').forEach((btn) => {
      btn.addEventListener('click', () => { formatId = btn.dataset.ptFmt; rerenderCallback(); });
    });

    container.querySelectorAll('[data-pt-coll]').forEach((btn) => {
      btn.addEventListener('click', () => { collectionId = btn.dataset.ptColl; rerenderCallback(); });
    });

    container.querySelectorAll('[data-pt-fst]').forEach((btn) => {
      btn.addEventListener('click', () => { fastenerId = btn.dataset.ptFst; rerenderCallback(); });
    });

    const playBtn = container.querySelector('#pt-play-btn');
    if (playBtn) playBtn.addEventListener('click', togglePlay);

    const explodeBtn = container.querySelector('#pt-explode-btn');
    if (explodeBtn) explodeBtn.addEventListener('click', () => { isPlaying = false; targetStep = 0; syncControlsUI(); });

    const cutBtn = container.querySelector('#pt-cutaway-btn');
    if (cutBtn) cutBtn.addEventListener('click', () => { cutaway = !cutaway; rerenderCallback(); });

    const pinsBtn = container.querySelector('#pt-pins-btn');
    if (pinsBtn) {
      pinsBtn.addEventListener('click', () => {
        showPins = !showPins;
        pinsBtn.textContent = `Подписи: ${showPins ? 'Вкл' : 'Выкл'}`;
      });
    }

    container.querySelectorAll('[data-pt-step]').forEach((btn) => {
      btn.addEventListener('click', () => { isPlaying = false; targetStep = Number(btn.dataset.ptStep); syncControlsUI(); });
    });

    container.querySelectorAll('[data-pt-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!studio) return;
        const p = btn.dataset.ptCam;
        if (p === 'iso') studio.setPreset(-0.58, 1.32, 8.8);
        if (p === 'side') studio.setPreset(-1.28, 1.48, 8.2);
        if (p === 'front') studio.setPreset(0.0, 1.54, 7.6);
      });
    });

    const zIn = container.querySelector('#pt-zoom-in');
    if (zIn) zIn.addEventListener('click', () => studio && studio.zoomBy(-1.2));
    const zOut = container.querySelector('#pt-zoom-out');
    if (zOut) zOut.addEventListener('click', () => studio && studio.zoomBy(1.2));
    const fsBtn = container.querySelector('#pt-fullscreen');
    if (fsBtn) fsBtn.addEventListener('click', () => studio && studio.toggleFullscreen(container.querySelector('#pt-wrap')));

    const slider = container.querySelector('#pt-scrubber');
    if (slider) {
      slider.addEventListener('input', () => {
        isPlaying = false;
        const maxStep = STEPS.length - 1;
        currentStep = (Number(slider.value) / 100) * maxStep;
        targetStep = currentStep;
        syncControlsUI();
      });
    }
  }

  return { renderHTML, bind, togglePlay, stopAnim: cleanup };
})();
