/* ==========================================================================
   МАНУФОРМ 1Р3 / 1Р5 / 1Р5 Колонна FØRST — 3D WebGL (Three.js PBR) v2.0
   - Переключатель 4 коллекций БМ (Амараж, Шампань, Форэ, Силёнс)
   - Плавающие 3D-выноски (HTML-пины) с вкл/выкл
   - Пунктирные 3D-оси стыковки шип-паз
   - Кнопки зума (+ / -) и Fullscreen (⛶)
   ========================================================================== */

window.BMManuformAnimator = (function () {
  const UNIT_X = 0.54;
  const ROW_H = 0.34;
  const BRICK_D = 0.16;
  const GAP_X = 0.045;
  const GAP_Y = 0.045;

  const CONFIGS = {
    '1r3': {
      id: '1r3',
      rows: 3,
      totalU: 10,
      centerX: 2.6,
      radius: 10.6,
      steps: [
        { id: 0, label: 'Взрыв-схема', desc: 'Все 4 элемента 1Р3 разнесены в 3D: Пану Тур, Траверси, Пану и Верру. Покрутите модель пальцем или мышью!' },
        { id: 1, label: '1. Подсистема', desc: 'Монтируются вертикальные профили и горизонтальные направляющие (омега-планка или перфоборт).' },
        { id: 2, label: '2. Пану Тур', desc: 'Устанавливается цельный 3-рядный угловой модуль Пану Тур с формованным пазом.' },
        { id: 3, label: '3. Траверси', desc: 'Соединитель Траверси входит левым выступом среднего ряда точно в паз Пану Тур («шип-паз»).'},
        { id: 4, label: '4. Пану', desc: 'Основная 3-рядная панель Пану стыкуется с правым выступом Траверси.' },
        { id: 5, label: '5. Верру', desc: 'Доборная вставка Верру замыкает паз панели Пану у проёма или торца.' },
        { id: 6, label: '6. БМ Жуантюр', desc: 'Заполнение швов затиркой БМ Жуантюр — стыки исчезают, кладка становится монолитной!' },
      ],
      elements: [
        {
          id: 'panutur',
          name: 'Пану Тур (1Р3)',
          pinLabel: 'Пану Тур',
          role: 'Угловая 3-рядная панель',
          stepIn: 2,
          explode: [-1.5, 0.0, 0.95],
          pinLocal: [0.6, 0.55, 0.15],
          desc: 'Цельноформованный 3-рядный угловой модуль (90°, 45°, острые углы «бабочка»). Исключает подрезку на углах.',
          bricks: [
            { t: 'main', u0: 0, u1: 1, r: 0, tone: 'terra' },
            { t: 'main', u0: 1, u1: 3, r: 0, tone: 'russet' },
            { t: 'main', u0: 0, u1: 2, r: 1, tone: 'umber' },
            { t: 'main', u0: 0, u1: 1, r: 2, tone: 'terra' },
            { t: 'main', u0: 1, u1: 3, r: 2, tone: 'warm' },
            { t: 'corner', v0: 0, v1: 1.5, r: 0, tone: 'terra' },
            { t: 'corner', v0: 0, v1: 1.0, r: 1, tone: 'umber' },
            { t: 'corner', v0: 0, v1: 1.5, r: 2, tone: 'terra' },
          ],
        },
        {
          id: 'traversi',
          name: 'Траверси (1Р3)',
          pinLabel: 'Траверси',
          role: 'Соединительный модуль',
          stepIn: 3,
          explode: [-0.25, 0.95, 1.35],
          pinLocal: [2.15, 0.55, 0.15],
          desc: 'Крестообразный 3-рядный соединитель: связывает Пану Тур и Пану в жёсткий замок без вертикального шва.',
          bricks: [
            { t: 'main', u0: 3, u1: 5, r: 0, tone: 'warm' },
            { t: 'main', u0: 2, u1: 4, r: 1, tone: 'terra' },
            { t: 'main', u0: 4, u1: 6, r: 1, tone: 'russet' },
            { t: 'main', u0: 3, u1: 5, r: 2, tone: 'terra' },
          ],
        },
        {
          id: 'panu',
          name: 'Пану (1Р3)',
          pinLabel: 'Пану',
          role: 'Рядовая 3-рядная панель',
          stepIn: 4,
          explode: [1.05, -0.55, 1.35],
          pinLocal: [3.8, 0.55, 0.15],
          desc: 'Базовый 3-рядный рядовой модуль с двумя боковыми пазами в среднем ряду.',
          bricks: [
            { t: 'main', u0: 5, u1: 7, r: 0, tone: 'terra' },
            { t: 'main', u0: 7, u1: 9, r: 0, tone: 'warm' },
            { t: 'main', u0: 6, u1: 8, r: 1, tone: 'umber' },
            { t: 'main', u0: 5, u1: 7, r: 2, tone: 'russet' },
            { t: 'main', u0: 7, u1: 9, r: 2, tone: 'terra' },
          ],
        },
        {
          id: 'verru',
          name: 'Верру (1Р3)',
          pinLabel: 'Верру',
          role: 'Доборная вставка',
          stepIn: 5,
          explode: [2.15, 0.0, 0.85],
          pinLocal: [4.85, 0.25, 0.15],
          desc: 'Доборный элемент-вставка, точно замыкающий средний ряд панели Пану у проёмов и откосов.',
          bricks: [{ t: 'main', u0: 8, u1: 10, r: 1, tone: 'warm' }],
        },
      ],
    },

    '1r5': {
      id: '1r5',
      rows: 5,
      totalU: 12.5,
      centerX: 3.25,
      radius: 11.4,
      steps: [
        { id: 0, label: 'Взрыв-схема', desc: 'Пятирядный модуль 1Р5 состоит из 2 типов элементов (Пану Тур и Пану) с прямой стыковкой.' },
        { id: 1, label: '1. Подсистема', desc: 'Укрупнённый шаг направляющих НФС — максимальная экономия металла (ЖК FØRST).' },
        { id: 2, label: '2. Пану Тур 1Р5', desc: 'Цельный 5-рядный угловой модуль без подрезки на высоте 5 рядов.' },
        { id: 3, label: '3. Пану 1Р5 (№1)', desc: 'Прямая стыковка первой 5-рядной панели Пану с Пану Тур.' },
        { id: 4, label: '4. Пану 1Р5 (№2)', desc: 'Следующая панель Пану наращивает плоскость с идеальной перевязкой.' },
        { id: 5, label: '5. БМ Жуантюр', desc: 'Заполнение швов затиркой БМ Жуантюр превращает панели в монолитную кладку.' },
      ],
      elements: [
        {
          id: 'panutur5',
          name: 'Пану Тур (1Р5)',
          pinLabel: 'Пану Тур 1Р5',
          role: 'Угловая 5-рядная панель',
          stepIn: 2,
          explode: [-1.5, 0.0, 1.0],
          pinLocal: [1.0, 0.9, 0.15],
          desc: 'Цельный 5-рядный угловой модуль. Формирует угол сразу на высоту 5 рядов кирпича.',
          bricks: [
            { t: 'main', u0: 0, u1: 2, r: 0, tone: 'terra' },
            { t: 'main', u0: 2, u1: 4, r: 0, tone: 'russet' },
            { t: 'main', u0: 0, u1: 1.5, r: 1, tone: 'warm' },
            { t: 'main', u0: 1.5, u1: 3.5, r: 1, tone: 'terra' },
            { t: 'main', u0: 0, u1: 2, r: 2, tone: 'ochre' },
            { t: 'main', u0: 2, u1: 4, r: 2, tone: 'warm' },
            { t: 'main', u0: 0, u1: 2.5, r: 3, tone: 'umber' },
            { t: 'main', u0: 2.5, u1: 4.5, r: 3, tone: 'ochre' },
            { t: 'main', u0: 0, u1: 2, r: 4, tone: 'russet' },
            { t: 'main', u0: 2, u1: 4, r: 4, tone: 'umber' },
            { t: 'corner', v0: 0, v1: 1.3, r: 0, tone: 'terra' },
            { t: 'corner', v0: 0, v1: 1.6, r: 1, tone: 'warm' },
            { t: 'corner', v0: 0, v1: 1.2, r: 2, tone: 'ochre' },
            { t: 'corner', v0: 0, v1: 1.5, r: 3, tone: 'umber' },
            { t: 'corner', v0: 0, v1: 1.3, r: 4, tone: 'russet' },
          ],
        },
        {
          id: 'panu5_1',
          name: 'Пану (1Р5 · Секция 1)',
          pinLabel: 'Пану №1',
          role: 'Рядовая 5-рядная панель',
          stepIn: 3,
          explode: [0.1, 0.9, 1.45],
          pinLocal: [3.3, 0.9, 0.15],
          desc: 'Пятирядная панель с зубчатыми торцами — стыкуется напрямую без Траверси и Верру.',
          bricks: [
            { t: 'main', u0: 4, u1: 6.2, r: 0, tone: 'terra' },
            { t: 'main', u0: 6.2, u1: 8.5, r: 0, tone: 'russet' },
            { t: 'main', u0: 3.5, u1: 5.8, r: 1, tone: 'umber' },
            { t: 'main', u0: 5.8, u1: 8.0, r: 1, tone: 'terra' },
            { t: 'main', u0: 4, u1: 6.5, r: 2, tone: 'ochre' },
            { t: 'main', u0: 6.5, u1: 8.5, r: 2, tone: 'warm' },
            { t: 'main', u0: 4.5, u1: 6.8, r: 3, tone: 'russet' },
            { t: 'main', u0: 6.8, u1: 9.0, r: 3, tone: 'terra' },
            { t: 'main', u0: 4, u1: 6.2, r: 4, tone: 'warm' },
            { t: 'main', u0: 6.2, u1: 8.5, r: 4, tone: 'umber' },
          ],
        },
        {
          id: 'panu5_2',
          name: 'Пану (1Р5 · Секция 2)',
          pinLabel: 'Пану №2',
          role: 'Продолжение кладки (5 рядов)',
          stepIn: 4,
          explode: [1.65, -0.5, 1.45],
          pinLocal: [5.6, 0.9, 0.15],
          desc: 'Повторяющаяся 5-рядная панель Пану — максимальная скорость облицовки фасада.',
          bricks: [
            { t: 'main', u0: 8.5, u1: 10.5, r: 0, tone: 'warm' },
            { t: 'main', u0: 10.5, u1: 12.5, r: 0, tone: 'terra' },
            { t: 'main', u0: 8.0, u1: 10.0, r: 1, tone: 'russet' },
            { t: 'main', u0: 10.0, u1: 12.0, r: 1, tone: 'ochre' },
            { t: 'main', u0: 8.5, u1: 10.5, r: 2, tone: 'umber' },
            { t: 'main', u0: 10.5, u1: 12.5, r: 2, tone: 'terra' },
            { t: 'main', u0: 9.0, u1: 11.0, r: 3, tone: 'terra' },
            { t: 'main', u0: 11.0, u1: 13.0, r: 3, tone: 'warm' },
            { t: 'main', u0: 8.5, u1: 10.5, r: 4, tone: 'russet' },
            { t: 'main', u0: 10.5, u1: 12.5, r: 4, tone: 'ochre' },
          ],
        },
      ],
    },

    '1r5_col': {
      id: '1r5_col',
      rows: 5,
      totalU: 6.5,
      centerX: 1.75,
      radius: 7.4,
      steps: [
        { id: 0, label: 'Взрыв-схема', desc: 'Реальный узел колонны ЖК FØRST (слайд 9, правая пара): узкий 5-рядный угол + боковое крыло.' },
        { id: 1, label: '1. Подсистема', desc: 'Угловой силовой профиль НФС для навески крупного 5-рядного модуля колонны.' },
        { id: 2, label: '2. Пану Тур (Угол)', desc: 'Компактный цельный угловой блок колонны — никаких запилов под 45° на стройке!' },
        { id: 3, label: '3. Пану (Боковой охват)', desc: 'Примыкающая панель замыкает грань колонны за один подъём.' },
        { id: 4, label: '4. БМ Жуантюр', desc: 'После затирки колонна выглядит как массивная монолитная кирпичная опора.' },
      ],
      elements: [
        {
          id: 'col_corner',
          name: 'Пану Тур · Колонна (FØRST)',
          pinLabel: 'Угол колонны',
          role: 'Узкий 5-рядный угол',
          stepIn: 2,
          explode: [-0.95, 0.25, 0.85],
          pinLocal: [0.55, 0.9, 0.15],
          desc: 'Специальный угловой 5-рядный модуль для узких колонн и пилонов ЖК FØRST (FORMA / WALL). Полностью исключает подрезку по месту.',
          bricks: [
            { t: 'main', u0: 0, u1: 2.0, r: 0, tone: 'terra' },
            { t: 'main', u0: 0, u1: 1.5, r: 1, tone: 'umber' },
            { t: 'main', u0: 0, u1: 2.2, r: 2, tone: 'russet' },
            { t: 'main', u0: 0, u1: 1.6, r: 3, tone: 'warm' },
            { t: 'main', u0: 0, u1: 2.0, r: 4, tone: 'ochre' },
            { t: 'corner', v0: 0, v1: 1.6, r: 0, tone: 'terra' },
            { t: 'corner', v0: 0, v1: 2.0, r: 1, tone: 'umber' },
            { t: 'corner', v0: 0, v1: 1.4, r: 2, tone: 'russet' },
            { t: 'corner', v0: 0, v1: 1.9, r: 3, tone: 'warm' },
            { t: 'corner', v0: 0, v1: 1.6, r: 4, tone: 'ochre' },
          ],
        },
        {
          id: 'col_wing',
          name: 'Пану · Грань колонны',
          pinLabel: 'Пану (грань)',
          role: 'Замыкающая 5-рядная секция',
          stepIn: 3,
          explode: [1.15, -0.25, 0.95],
          pinLocal: [2.4, 0.9, 0.15],
          desc: 'Замыкает боковую грань колонны с сохранением ритмичной перевязки кирпича на всех 5 рядах.',
          bricks: [
            { t: 'main', u0: 2.0, u1: 4.5, r: 0, tone: 'warm' },
            { t: 'main', u0: 4.5, u1: 6.2, r: 0, tone: 'terra' },
            { t: 'main', u0: 1.5, u1: 4.0, r: 1, tone: 'russet' },
            { t: 'main', u0: 4.0, u1: 6.2, r: 1, tone: 'umber' },
            { t: 'main', u0: 2.2, u1: 4.6, r: 2, tone: 'ochre' },
            { t: 'main', u0: 4.6, u1: 6.2, r: 2, tone: 'terra' },
            { t: 'main', u0: 1.6, u1: 4.2, r: 3, tone: 'terra' },
            { t: 'main', u0: 4.2, u1: 6.2, r: 3, tone: 'warm' },
            { t: 'main', u0: 2.0, u1: 4.4, r: 4, tone: 'umber' },
            { t: 'main', u0: 4.4, u1: 6.2, r: 4, tone: 'russet' },
          ],
        },
      ],
    },
  };

  let mode = '1r3';
  let collectionId = 'amarage';
  let fastener = 'omega';
  let showPins = true;
  let currentStep = 0;
  let targetStep = 0;
  let selectedElId = 'panu';
  let isPlaying = false;

  let studio = null;
  let loopId = null;
  let lastTs = 0;
  let elemGroups = {};
  let subGroup = null;
  let guideLines = null;
  let groutMat = null;
  let groutMeshes = [];
  let pinElements = [];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }

  function buildScene(host) {
    cleanup();
    const cfg = CONFIGS[mode];
    const palette = window.BM3D.getClinkerPalette(collectionId);
    const metalSteel = window.BM3D.getMetalMaterial('steel');
    const metalTeal = window.BM3D.getMetalMaterial('teal');
    const backMat = window.BM3D.getBackingMaterial();
    groutMat = window.BM3D.getGroutMaterial().clone();

    studio = window.BM3D.createStudio(host, {
      height: host.clientHeight || 410,
      theta: mode === '1r5_col' ? -0.68 : -0.44,
      phi: 1.34,
      radius: cfg.radius,
      floorY: -(cfg.rows * ROW_H) / 2 - 0.85,
    });

    const root = new THREE.Group();
    studio.scene.add(root);

    const totalH = cfg.rows * ROW_H;
    const xOffset = -cfg.centerX;
    const yTop = totalH / 2;

    // 1. Substructure
    subGroup = new THREE.Group();
    const wallW = cfg.totalU * UNIT_X + 0.4;
    const railMat = fastener === 'omega' ? metalSteel : metalTeal;
    const railRows = cfg.rows === 3 ? [0.45, 2.55] : [0.45, 2.5, 4.55];
    const vertXs = cfg.id === '1r5_col' ? [0.7, 2.4] : cfg.rows === 3 ? [0.8, 2.5, 4.4] : [0.9, 3.1, 5.4];

    vertXs.forEach((vx) => {
      const prof = new THREE.Mesh(new THREE.BoxGeometry(0.11, totalH + 0.36, 0.08), metalSteel);
      prof.position.set(xOffset + vx, 0, -BRICK_D - 0.14);
      prof.castShadow = true;
      prof.receiveShadow = true;
      subGroup.add(prof);

      [-totalH * 0.32, totalH * 0.32].forEach((by) => {
        const brk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.32), metalSteel);
        brk.position.set(xOffset + vx, by, -BRICK_D - 0.32);
        brk.castShadow = true;
        subGroup.add(brk);
      });
    });

    railRows.forEach((rr) => {
      const ry = yTop - rr * ROW_H;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(wallW, 0.095, 0.065), railMat);
      rail.position.set(xOffset + wallW / 2 - 0.16, ry, -BRICK_D - 0.06);
      rail.castShadow = true;
      rail.receiveShadow = true;
      subGroup.add(rail);

      const flangeTop = new THREE.Mesh(new THREE.BoxGeometry(wallW, 0.025, 0.09), railMat);
      flangeTop.position.set(xOffset + wallW / 2 - 0.16, ry + 0.055, -BRICK_D - 0.04);
      subGroup.add(flangeTop);

      if (fastener === 'perfobort') {
        for (let px = 0; px < wallW - 0.2; px += 0.32) {
          const notch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.075), backMat);
          notch.position.set(xOffset + px, ry, -BRICK_D - 0.055);
          subGroup.add(notch);
        }
      }
    });
    root.add(subGroup);

    // 2. Dashed 3D assembly guide axes
    const guidePoints = [];
    cfg.elements.forEach((el) => {
      const anchor = new THREE.Vector3(xOffset + el.pinLocal[0], yTop - el.pinLocal[1], 0);
      const from = anchor.clone().add(new THREE.Vector3(el.explode[0], el.explode[1], el.explode[2]));
      guidePoints.push(from, anchor);
    });
    const guideGeo = new THREE.BufferGeometry().setFromPoints(guidePoints);
    const guideMat = new THREE.LineDashedMaterial({ color: 0x305451, dashSize: 0.14, gapSize: 0.09, transparent: true, opacity: 0.75 });
    guideLines = new THREE.LineSegments(guideGeo, guideMat);
    guideLines.computeLineDistances();
    root.add(guideLines);

    // 3. Elements
    elemGroups = {};
    groutMeshes = [];
    const pinsLayer = document.getElementById('mf-pins-layer');
    if (pinsLayer) pinsLayer.innerHTML = '';
    pinElements = [];

    cfg.elements.forEach((el) => {
      const grp = new THREE.Group();
      grp.userData.elId = el.id;

      el.bricks.forEach((b) => {
        const mat = palette[b.tone] || palette.terra;
        const y = yTop - (b.r + 0.5) * ROW_H;

        if (b.t === 'main') {
          const bw = (b.u1 - b.u0) * UNIT_X - GAP_X;
          const bh = ROW_H - GAP_Y;
          const bx = xOffset + ((b.u0 + b.u1) / 2) * UNIT_X;

          const mesh = new THREE.Mesh(window.BM3D.createBeveledBrickGeometry(bw, bh, BRICK_D), mat);
          mesh.position.set(bx, y, 0);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData.elId = el.id;
          grp.add(mesh);

          const back = new THREE.Mesh(
            new THREE.BoxGeometry((b.u1 - b.u0) * UNIT_X - 0.008, ROW_H - 0.01, 0.045),
            backMat
          );
          back.position.set(bx, y, -BRICK_D * 0.5 - 0.018);
          back.castShadow = true;
          back.receiveShadow = true;
          back.userData.elId = el.id;
          grp.add(back);

          const gMesh = new THREE.Mesh(
            new THREE.BoxGeometry((b.u1 - b.u0) * UNIT_X + 0.004, ROW_H + 0.004, BRICK_D * 0.62),
            groutMat
          );
          gMesh.position.set(bx, y, -0.02);
          grp.add(gMesh);
          groutMeshes.push(gMesh);
        } else if (b.t === 'corner') {
          const bd = (b.v1 - b.v0) * UNIT_X - GAP_X * 0.5;
          const bh = ROW_H - GAP_Y;
          const bz = -((b.v0 + b.v1) / 2) * UNIT_X + BRICK_D * 0.5;

          const mesh = new THREE.Mesh(window.BM3D.createBeveledBrickGeometry(BRICK_D, bh, bd), mat);
          mesh.position.set(xOffset + BRICK_D * 0.5 - 0.01, y, bz);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData.elId = el.id;
          grp.add(mesh);

          const gMesh = new THREE.Mesh(
            new THREE.BoxGeometry(BRICK_D * 0.62, ROW_H + 0.004, (b.v1 - b.v0) * UNIT_X),
            groutMat
          );
          gMesh.position.set(xOffset + BRICK_D * 0.5 + 0.01, y, bz);
          grp.add(gMesh);
          groutMeshes.push(gMesh);
        }
      });

      root.add(grp);
      elemGroups[el.id] = { grp, def: el };

      if (pinsLayer) {
        const pin = document.createElement('div');
        pin.className = 'mf-pin';
        pin.textContent = el.pinLabel;
        pinsLayer.appendChild(pin);
        pinElements.push({
          dom: pin,
          elId: el.id,
          anchorLocal: new THREE.Vector3(xOffset + el.pinLocal[0], yTop - el.pinLocal[1], el.pinLocal[2]),
        });
      }
    });

    studio.setOnClick((raycaster) => {
      const allMeshes = [];
      Object.values(elemGroups).forEach(({ grp }) => {
        grp.traverse((obj) => { if (obj.isMesh && obj.userData.elId) allMeshes.push(obj); });
      });
      const hits = raycaster.intersectObjects(allMeshes, false);
      if (hits.length > 0) {
        selectedElId = hits[0].object.userData.elId;
        updateInfoCard();
      }
    });

    lastTs = performance.now();
    function animate(now) {
      loopId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const maxStep = cfg.steps.length - 1;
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

      applyPose(cfg, currentStep);
      studio.updateCamera();
      studio.renderer.render(studio.scene, studio.camera);
      updatePins();
    }
    loopId = requestAnimationFrame(animate);
  }

  function applyPose(cfg, stepVal) {
    const maxStep = cfg.steps.length - 1;
    if (subGroup) {
      const subT = easeOutCubic(stepVal);
      subGroup.position.z = -(1 - subT) * 1.4;
      subGroup.visible = subT > 0.03;
    }
    if (guideLines) {
      guideLines.visible = stepVal < maxStep - 1.25;
      guideLines.material.opacity = Math.max(0, 0.75 * (1 - stepVal / Math.max(1, maxStep - 1.2)));
    }
    Object.values(elemGroups).forEach(({ grp, def }) => {
      const t = easeOutCubic(stepVal - (def.stepIn - 1));
      const inv = 1 - t;
      grp.position.set(def.explode[0] * inv, def.explode[1] * inv, def.explode[2] * inv);
      if (def.id === selectedElId && inv > 0.1) grp.position.y += 0.06;
    });

    const gT = easeOutCubic(stepVal - (maxStep - 1));
    if (groutMat) {
      groutMat.opacity = gT * 0.96;
      groutMeshes.forEach((m) => { m.visible = gT > 0.02; });
    }
  }

  function updatePins() {
    if (!studio) return;
    pinElements.forEach((p) => {
      if (!showPins) { p.dom.classList.add('is-hidden'); return; }
      const entry = elemGroups[p.elId];
      if (!entry) return;
      const worldPos = p.anchorLocal.clone().add(entry.grp.position);
      const proj = studio.projectTo2D(worldPos);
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
    const cfg = CONFIGS[mode];
    const maxStep = cfg.steps.length - 1;
    const displayStep = isPlaying ? currentStep : targetStep;
    const idx = Math.min(maxStep, Math.round(displayStep));

    const descEl = document.getElementById('mf-step-desc');
    if (descEl) descEl.innerHTML = `<strong>${cfg.steps[idx].label}:</strong> ${cfg.steps[idx].desc}`;

    const slider = document.getElementById('mf-scrubber');
    if (slider) slider.value = String(Math.round((currentStep / maxStep) * 100));

    const playBtn = document.getElementById('mf-play-btn');
    if (playBtn) {
      playBtn.textContent = isPlaying ? '❚❚ Пауза' : currentStep >= maxStep - 0.05 ? '↻ Повторить сборку' : '▶ Запустить 3D-анимацию';
    }

    document.querySelectorAll('[data-mf-step]').forEach((btn) => {
      const s = Number(btn.dataset.mfStep);
      btn.classList.toggle('is-active', s === idx);
      btn.classList.toggle('is-done', s < idx);
    });
  }

  function updateInfoCard() {
    const cfg = CONFIGS[mode];
    const el = cfg.elements.find((e) => e.id === selectedElId) || cfg.elements[0];
    const box = document.getElementById('mf-selected-card');
    if (box && el) {
      box.innerHTML = `
        <div class="bm-kicker" style="color: var(--bm-ash);">Элемент в фокусе: ${el.name}</div>
        <div style="font-size: 0.82rem; color: var(--bm-teal-light); text-transform: uppercase; letter-spacing: 0.08em; margin-top: 2px;">${el.role}</div>
        <p style="margin: 0.55rem 0 0; color: var(--bm-offwhite); font-size: 0.9rem; line-height: 1.5;">${el.desc}</p>
      `;
    }
    document.querySelectorAll('[data-mf-pick]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.mfPick === selectedElId);
    });
  }

  function togglePlay() {
    const maxStep = CONFIGS[mode].steps.length - 1;
    if (isPlaying) {
      isPlaying = false;
    } else {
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
    const cfg = CONFIGS[mode];
    const maxStep = cfg.steps.length - 1;
    const el = cfg.elements.find((e) => e.id === selectedElId) || cfg.elements[0];
    selectedElId = el.id;
    const cols = Object.values(window.BM3D ? window.BM3D.COLLECTIONS : {});

    return `
      <div class="b1-assembly-wrap">
        <div class="b1-assembly-controls">
          <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
            <button class="bm-btn bm-btn--sm ${mode === '1r3' ? 'bm-btn--primary' : 'bm-btn--light'}" data-mf-mode="1r3">1Р3 (3-рядный)</button>
            <button class="bm-btn bm-btn--sm ${mode === '1r5' ? 'bm-btn--primary' : 'bm-btn--light'}" data-mf-mode="1r5">1Р5 (5-рядный)</button>
            <button class="bm-btn bm-btn--sm ${mode === '1r5_col' ? 'bm-btn--primary' : 'bm-btn--light'}" data-mf-mode="1r5_col">1Р5 Колонна (FØRST)</button>
          </div>
          <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
            <button class="bm-btn bm-btn--primary bm-btn--sm" id="mf-play-btn">▶ Запустить 3D-анимацию</button>
            <button class="bm-btn bm-btn--light bm-btn--sm" id="mf-explode-btn">↔ Взрыв</button>
            <button class="bm-btn bm-btn--light bm-btn--sm" id="mf-fastener-btn">
              ${fastener === 'omega' ? 'Омега-планка' : 'Перфоборт'}
            </button>
            <button class="bm-btn bm-btn--light bm-btn--sm" id="mf-pins-btn">
              Подписи: ${showPins ? 'Вкл' : 'Выкл'}
            </button>
          </div>
        </div>

        <div class="mf-coll-bar">
          <span style="font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--bm-ash);">Коллекция в 3D:</span>
          ${cols
            .map(
              (col) => `
            <button class="mf-coll-btn ${col.id === collectionId ? 'is-active' : ''}" data-mf-coll="${col.id}">
              <span class="mf-swatch" style="background: ${col.swatch};"></span>${col.label}
            </button>`
            )
            .join('')}
        </div>

        <div class="mf-steps-bar">
          ${cfg.steps
            .map((s) => `<button class="mf-step-pill ${s.id === Math.round(currentStep) ? 'is-active' : ''}" data-mf-step="${s.id}">${s.label}</button>`)
            .join('')}
        </div>

        <div class="b1-assembly-stage mf-viewport-wrap" id="mf-wrap" style="padding: 0; display: block; background: #E3E3E1;">
          <div style="position: relative;">
            <div id="mf-webgl-host" style="width: 100%; height: 410px;"></div>
            <div id="mf-pins-layer" class="mf-pins-layer"></div>
            <div class="mf-cam-bar">
              <span class="mf-cam-hint">Вращайте 3D · Пинч/колесо — зум</span>
              <div style="display: flex; gap: 0.25rem; flex-wrap: wrap;">
                <button class="mf-cam-btn" data-mf-cam="iso">Изометрия</button>
                <button class="mf-cam-btn" data-mf-cam="front">Фронт</button>
                <button class="mf-cam-btn" data-mf-cam="corner">Угол 90°</button>
                <button class="mf-cam-btn" data-mf-cam="back">Тыльная</button>
                <button class="mf-cam-btn" id="mf-zoom-in" title="Приблизить">+</button>
                <button class="mf-cam-btn" id="mf-zoom-out" title="Отдалить">−</button>
                <button class="mf-cam-btn" id="mf-fullscreen" title="Полный экран">⛶</button>
              </div>
            </div>
          </div>
          <div class="mf-scrubber-row" style="padding: 0.75rem 1.25rem;">
            <span class="mf-scrub-lbl">Взрыв-схема</span>
            <input type="range" id="mf-scrubber" min="0" max="100" value="${Math.round((currentStep / maxStep) * 100)}" aria-label="Ползунок 3D-сборки модуля" />
            <span class="mf-scrub-lbl">Готовая кладка</span>
          </div>
        </div>

        <div id="mf-step-desc" class="mf-step-desc">
          <strong>${cfg.steps[Math.round(currentStep)].label}:</strong> ${cfg.steps[Math.round(currentStep)].desc}
        </div>

        <div class="b1-assembly-info">
          <div>
            <div style="display: flex; gap: 0.35rem; flex-wrap: wrap; margin-bottom: 0.75rem;">
              ${cfg.elements
                .map((item) => `<button class="mf-step-pill ${item.id === selectedElId ? 'is-active' : ''}" data-mf-pick="${item.id}">${item.pinLabel}</button>`)
                .join('')}
            </div>
            <div id="mf-selected-card">
              <div class="bm-kicker" style="color: var(--bm-ash);">Элемент в фокусе: ${el.name}</div>
              <div style="font-size: 0.82rem; color: var(--bm-teal-light); text-transform: uppercase; letter-spacing: 0.08em; margin-top: 2px;">${el.role}</div>
              <p style="margin: 0.55rem 0 0; color: var(--bm-offwhite); font-size: 0.9rem; line-height: 1.5;">${el.desc}</p>
            </div>
          </div>
          <div style="border-left: 1px solid rgba(255,255,255,0.16); padding-left: 1.25rem;">
            <ul class="bm-list bm-list--light" style="font-size: 0.84rem; color: var(--bm-concrete);">
              <li><strong>Нажмите «Тыльная»</strong>, чтобы показать крепёж (омега-планка / перфоборт).</li>
              <li><strong>Переключайте коллекции БМ</strong> прямо на 3D-модели во время встречи с клиентом!</li>
              <li><strong>Горячая клавиша Space</strong> запускает/ставит на паузу анимацию сборки.</li>
            </ul>
          </div>
        </div>
      </div>
    `;
  }

  function bind(container, rerenderCallback) {
    const host = container.querySelector('#mf-webgl-host');
    if (host && window.THREE && window.BM3D) buildScene(host);

    container.querySelectorAll('[data-mf-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mfMode;
        currentStep = 0; targetStep = 0;
        selectedElId = mode === '1r3' ? 'panu' : mode === '1r5' ? 'panutur5' : 'col_corner';
        rerenderCallback();
      });
    });

    container.querySelectorAll('[data-mf-coll]').forEach((btn) => {
      btn.addEventListener('click', () => {
        collectionId = btn.dataset.mfColl;
        rerenderCallback();
      });
    });

    const playBtn = container.querySelector('#mf-play-btn');
    if (playBtn) playBtn.addEventListener('click', togglePlay);

    const explodeBtn = container.querySelector('#mf-explode-btn');
    if (explodeBtn) explodeBtn.addEventListener('click', () => { isPlaying = false; targetStep = 0; syncControlsUI(); });

    const fastBtn = container.querySelector('#mf-fastener-btn');
    if (fastBtn) {
      fastBtn.addEventListener('click', () => {
        fastener = fastener === 'omega' ? 'perfobort' : 'omega';
        if (currentStep < 1) { currentStep = 1; targetStep = 1; }
        rerenderCallback();
      });
    }

    const pinsBtn = container.querySelector('#mf-pins-btn');
    if (pinsBtn) {
      pinsBtn.addEventListener('click', () => {
        showPins = !showPins;
        pinsBtn.textContent = `Подписи: ${showPins ? 'Вкл' : 'Выкл'}`;
      });
    }

    container.querySelectorAll('[data-mf-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        isPlaying = false;
        targetStep = Number(btn.dataset.mfStep);
        syncControlsUI();
      });
    });

    container.querySelectorAll('[data-mf-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedElId = btn.dataset.mfPick;
        updateInfoCard();
      });
    });

    container.querySelectorAll('[data-mf-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!studio) return;
        const r = CONFIGS[mode].radius;
        const p = btn.dataset.mfCam;
        if (p === 'iso') studio.setPreset(mode === '1r5_col' ? -0.68 : -0.44, 1.34, r);
        if (p === 'front') studio.setPreset(0.0, 1.54, r * 0.9);
        if (p === 'corner') studio.setPreset(-0.92, 1.38, r * 0.72);
        if (p === 'back') studio.setPreset(-2.65, 1.38, r * 0.92);
      });
    });

    const zIn = container.querySelector('#mf-zoom-in');
    if (zIn) zIn.addEventListener('click', () => studio && studio.zoomBy(-1.2));
    const zOut = container.querySelector('#mf-zoom-out');
    if (zOut) zOut.addEventListener('click', () => studio && studio.zoomBy(1.2));
    const fsBtn = container.querySelector('#mf-fullscreen');
    if (fsBtn) fsBtn.addEventListener('click', () => studio && studio.toggleFullscreen(container.querySelector('#mf-wrap')));

    const slider = container.querySelector('#mf-scrubber');
    if (slider) {
      slider.addEventListener('input', () => {
        isPlaying = false;
        const maxStep = CONFIGS[mode].steps.length - 1;
        currentStep = (Number(slider.value) / 100) * maxStep;
        targetStep = currentStep;
        syncControlsUI();
      });
    }
  }

  return { renderHTML, bind, togglePlay, stopAnim: cleanup };
})();
