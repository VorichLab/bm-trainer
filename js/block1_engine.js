/* ==========================================================================
   БЛОК 1: Интерактивный движок обучения v3.0 («Колода слайдов»)
   - 1 экран = 1 мысль или 1 карточка упражнения (без лонгридов)
   - Сворачиваемая подсказка «Акцент для роли ЛПР»
   - Листание суб-слайдов, стрелки ← / → и свайп на мобильных
   ========================================================================== */

window.BMBlock1 = (function () {
  let activeMod = 0;
  let activeSubSlide = 0;
  let activeRole = 'base';
  let roleTipOpen = false;
  let activeTl = 0;
  let activeTech = 0;
  let activeRefFilter = 'all';
  let activeRefId = 'foriver';
  let activePieceIdx = 0;
  let activeDecorId = 'angles';
  let activeM8Tab = 'memo'; // 'memo' | 'teo' | 'abc' | 'speech' | 'quiz'
  let teoArea = 28000;
  let teoComplexity = 'high';
  let activeAbcIdx = 0;
  let activeSpeechIdx = 0;
  let activeQuizIdx = 0;
  let abcAnswers = {};
  let speechAnswers = {};
  let quizAnswers = {};

  function getSubSlides(modId) {
    if (modId === 'company') return ['Компетенции БМ', 'История 2004–2026'];
    if (modId === 'piecetile') return ['3D-монтаж плитки', 'Реализованные объекты'];
    if (modId === 'chemistry') return ['БМ Жуантюр', 'БМ Протект', 'Протокол цвета'];
    return [];
  }

  function render() {
    const container = document.getElementById('view-block1');
    if (!container) return;

    const data = window.BM_BLOCK1_DATA;
    const mod = data.modules[activeMod];
    const subSlides = getSubSlides(mod.id);
    if (activeSubSlide >= Math.max(1, subSlides.length)) activeSubSlide = 0;

    const completed = window.BMApp.getState().b1Completed || [];
    window.BMApp.markB1ModuleDone(activeMod);

    const roleNote = mod.roleNotes[activeRole] || mod.roleNotes.base;
    const roleLabel = data.roles.find((r) => r.id === activeRole)?.label || 'Базовый обзор';
    const isLastMod = activeMod === data.modules.length - 1;
    const isLastSub = subSlides.length <= 1 || activeSubSlide === subSlides.length - 1;

    container.innerHTML = `
      <div class="b1-shell">
        <aside class="b1-sidebar">
          <div class="b1-sidebar-head">
            <div class="bm-kicker" style="color: var(--bm-ash);">Блок 01 · Продукт</div>
            <div class="b1-sidebar-title">Авторские фасады</div>
          </div>
          <ul class="b1-mod-list">
            ${data.modules
              .map(
                (m, i) => `
              <li>
                <button class="b1-mod-item ${i === activeMod ? 'is-active' : ''} ${completed.includes(i) ? 'is-done' : ''}" data-mod="${i}">
                  <span class="b1-mod-num">${m.num}</span>
                  <span class="b1-mod-label">${m.short}</span>
                </button>
              </li>`
              )
              .join('')}
          </ul>
        </aside>

        <div class="b1-main">
          <!-- Compact Role Switcher + Collapsible Role Tip Trigger -->
          <div class="b1-role-bar">
            <div class="b1-role-pills">
              <span class="b1-role-label">Роль:</span>
              ${data.roles
                .map(
                  (r) => `
                <button class="b1-role-btn ${r.id === activeRole ? 'is-active' : ''}" data-role="${r.id}">${r.label}</button>`
                )
                .join('')}
            </div>
            <button class="b1-tip-toggle ${roleTipOpen ? 'is-open' : ''}" id="b1-tip-toggle" type="button">
              💡 ${roleTipOpen ? 'Скрыть подсказку' : `Подсказка: ${roleLabel}`}
            </button>
          </div>

          <div class="b1-stage" id="b1-stage-inner">
            <div class="b1-slide-header">
              <div>
                <div class="bm-kicker">Модуль ${mod.num} из 08${subSlides.length > 1 ? ` · Слайд ${activeSubSlide + 1} из ${subSlides.length}` : ''}</div>
                <h1 class="b1-slide-title">${mod.title}</h1>
                <div class="b1-slide-sub">${mod.subtitle}</div>
              </div>
              ${
                subSlides.length > 1
                  ? `<div class="b1-sub-pills">
                      ${subSlides
                        .map(
                          (lbl, si) => `<button class="b1-sub-pill ${si === activeSubSlide ? 'is-active' : ''}" data-sub="${si}">${lbl}</button>`
                        )
                        .join('')}
                    </div>`
                  : `<div class="b1-mod-big-num">${mod.num}</div>`
              }
            </div>

            ${
              roleTipOpen
                ? `
              <div class="b1-role-callout">
                <div>
                  <div class="b1-role-callout-tag">Что сказать · «${roleLabel}»</div>
                  <p>${roleNote.say}</p>
                </div>
                <div>
                  <div class="b1-role-callout-tag">Ключевой вопрос / правило</div>
                  <p>${roleNote.ask}</p>
                </div>
              </div>`
                : ''
            }

            <!-- Slide Card Content -->
            ${renderModuleBody(mod.id)}
          </div>

          <footer class="b1-footer">
            <button class="bm-btn bm-btn--sm" id="b1-prev" ${activeMod === 0 && activeSubSlide === 0 ? 'disabled' : ''}>← Назад</button>
            <div class="b1-footer-center">
              ${
                subSlides.length > 1
                  ? `<div class="bm-deck-dots">
                      ${subSlides
                        .map(
                          (_, si) => `<button class="bm-deck-dot ${si === activeSubSlide ? 'is-active' : si < activeSubSlide ? 'is-done' : ''}" data-sub="${si}" aria-label="Слайд ${si + 1}"></button>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <span class="b1-footer-meta">Модуль ${activeMod + 1} / ${data.modules.length}${subSlides.length > 1 ? ` · ${subSlides[activeSubSlide]}` : ''}</span>
            </div>
            ${
              isLastMod && isLastSub
                ? `<button class="bm-btn bm-btn--primary bm-btn--sm" id="b1-go-b2">К Блоку 2: Кейс-диалог →</button>`
                : `<button class="bm-btn bm-btn--dark bm-btn--sm" id="b1-next">${!isLastSub ? 'Следующий слайд →' : 'Следующий модуль →'}</button>`
            }
          </footer>
        </div>
      </div>
    `;

    bindEvents(container);
  }

  function renderDeckCardPager(prefix, idx, total, doneMap, correctFn) {
    return `
      <div class="b1-card-pager">
        <button class="bm-btn bm-btn--sm" id="${prefix}-prev" ${idx === 0 ? 'disabled' : ''}>← Назад</button>
        <div class="b1-card-pager-mid">
          <div class="bm-deck-dots">
            ${Array.from({ length: total })
              .map((_, i) => {
                const isDone = doneMap[i] !== undefined;
                const cls = i === idx ? 'is-active' : isDone ? 'is-done' : '';
                return `<button class="bm-deck-dot ${cls}" data-${prefix}-dot="${i}" aria-label="Карточка ${i + 1}"></button>`;
              })
              .join('')}
          </div>
          <span class="b1-pager-count">Карточка ${idx + 1} из ${total}${correctFn ? ` · ${correctFn()}` : ''}</span>
        </div>
        <button class="bm-btn bm-btn--dark bm-btn--sm" id="${prefix}-next" ${idx >= total - 1 ? 'disabled' : ''}>Далее →</button>
      </div>
    `;
  }

  function renderModuleBody(id) {
    const d = window.BM_BLOCK1_DATA;

    if (id === 'company') {
      if (activeSubSlide === 0) {
        return `
          <div class="b1-split">
            <div class="b1-split-left">
              <div class="bm-kicker" style="margin-bottom: 0.9rem;">4 ключевые компетенции БМ</div>
              <ul class="bm-list" style="gap: 0.9rem;">
                <li><strong>Основана художником и скульптором</strong> — ручная лепка и живая эстетика камня без повторяющегося паттерна.</li>
                <li><strong>Уникальные фактуры</strong> с натуральной правдоподобностью кирпичной кладки.</li>
                <li><strong>Модульные панели МАНУФОРМ</strong>, ускоряющие монтаж и снижающие металлоёмкость НФС.</li>
                <li><strong>Собственная инженерная команда</strong> — расчёт углов и интеграция со всеми системами НФС.</li>
              </ul>
            </div>
            <div class="b1-split-right">
              <img src="assets/images/company_manufactory.jpg" alt="Мануфактура Борисовские Мануфактуры" class="full-bleed" />
            </div>
          </div>
        `;
      }
      const tl = d.timeline[activeTl];
      return `
        <div class="b1-tl-stage">
          <div class="b1-timeline">
            ${d.timeline
              .map(
                (item, idx) => `
              <button class="b1-tl-card ${idx === activeTl ? 'is-active' : ''}" data-tl="${idx}">
                <div class="b1-tl-year">${item.year}</div>
                <p><strong>${item.title}</strong></p>
              </button>`
              )
              .join('')}
          </div>
          <div class="b1-tl-detail">
            <div class="bm-kicker" style="margin-bottom: 0.45rem;">Веха ${tl.year}</div>
            <h3 class="bm-serif" style="font-size: 1.9rem; margin-bottom: 0.65rem;">${tl.title}</h3>
            <p style="font-size: 1rem; line-height: 1.65; color: var(--bm-graphite-soft); max-width: 720px;">${tl.text}</p>
          </div>
        </div>
      `;
    }

    if (id === 'tech') {
      const spec = d.techSpecs[activeTech];
      return `
        <div class="b1-split">
          <div class="b1-split-left" style="padding: 1.25rem;">
            <div class="bm-kicker" style="margin-bottom: 0.75rem;">Выберите показатель для аргумента</div>
            <div class="b1-table-scroll">
              <table class="b1-tech-table">
                <thead>
                  <tr><th>Характеристика</th><th>Значение</th></tr>
                </thead>
                <tbody>
                  ${d.techSpecs
                    .map(
                      (s, idx) => `
                    <tr class="${idx === activeTech ? 'is-active' : ''}" data-tech="${idx}">
                      <td>${s.param}</td>
                      <td><strong>${s.val}</strong></td>
                    </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
          <div class="b1-split-right">
            <div class="b1-tech-explain">
              <div class="bm-kicker" style="color: var(--bm-ash);">Причина → Следствие для клиента</div>
              <div class="bm-serif" style="font-size: 2.5rem; color: var(--bm-white);">${spec.val}</div>
              <p style="font-weight: 600; color: var(--bm-concrete);">${spec.param}</p>
              <div style="border-top: 1px solid rgba(255,255,255,0.16); padding-top: 1rem;">
                <div style="font-size: 0.72rem; letter-spacing: 0.06em; color: var(--bm-ash); margin-bottom: 4px;">Когда озвучивать</div>
                <p style="font-size: 0.9rem; margin-bottom: 0.9rem;">${spec.when}</p>
                <div style="font-size: 0.72rem; letter-spacing: 0.06em; color: var(--bm-ash); margin-bottom: 4px;">Выгода для заказчика</div>
                <p style="font-size: 0.92rem; color: var(--bm-white);">${spec.impact}</p>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (id === 'manuform') {
      return window.BMManuformAnimator ? window.BMManuformAnimator.renderHTML() : '';
    }

    if (id === 'references') {
      const filtered = activeRefFilter === 'all' ? d.references : d.references.filter((r) => r.tag === activeRefFilter);
      let refIdx = filtered.findIndex((r) => r.id === activeRefId);
      if (refIdx < 0) refIdx = 0;
      const current = filtered[refIdx];
      return `
        <div class="b1-filter-row">
          ${[
            ['all', 'Все объекты'],
            ['volume', 'Крупные объёмы'],
            ['angles', 'Сложные углы'],
            ['status', 'Премиум и декор'],
          ]
            .map(
              ([fid, flabel]) =>
                `<button class="bm-btn bm-btn--sm ${activeRefFilter === fid ? 'bm-btn--primary' : ''}" data-ref-filter="${fid}">${flabel}</button>`
            )
            .join('')}
        </div>

        <div class="b1-ref-card">
          <div class="b1-ref-info">
            <div class="b1-inline-pager">
              <span class="bm-kicker">Объект ${refIdx + 1} из ${filtered.length}</span>
              <div style="display: flex; gap: 0.4rem;">
                <button class="bm-btn bm-btn--sm" id="b1-ref-prev" ${filtered.length <= 1 ? 'disabled' : ''}>←</button>
                <button class="bm-btn bm-btn--sm" id="b1-ref-next" ${filtered.length <= 1 ? 'disabled' : ''}>→</button>
              </div>
            </div>
            <div>
              <div class="bm-serif" style="font-size: 2rem; color: var(--bm-graphite); margin-bottom: 0.9rem;">${current.collection}</div>
              <div class="b1-ref-meta-grid">
                <div><div class="b1-ref-meta-label">Объект</div><div class="b1-ref-meta-val">${current.name}</div></div>
                <div><div class="b1-ref-meta-label">Вид облицовки</div><div class="b1-ref-meta-val">${current.type}</div></div>
                <div><div class="b1-ref-meta-label">Архитектура</div><div class="b1-ref-meta-val">${current.arch}</div></div>
                <div><div class="b1-ref-meta-label">Девелопер / Сдача</div><div class="b1-ref-meta-val">${current.dev} · ${current.year}</div></div>
              </div>
            </div>
            <div class="b1-story-box">
              <strong>На переговорах (${current.volume}):</strong> ${current.story}
            </div>
            <div class="b1-ref-thumbs">
              <div class="b1-ref-thumb"><img loading="lazy" src="${current.texImg}" alt="Фактура ${current.collection}" /></div>
              <div class="b1-ref-thumb"><img loading="lazy" src="${current.detailImg}" alt="Деталь фасада ${current.name}" /></div>
            </div>
          </div>
          <div class="b1-ref-main-photo">
            <img loading="lazy" src="${current.mainImg}" alt="${current.name}" style="cursor: zoom-in;" />
          </div>
        </div>
      `;
    }

    if (id === 'piecetile') {
      if (activeSubSlide === 0) {
        return window.BMPieceTileAnimator ? window.BMPieceTileAnimator.renderHTML() : '';
      }
      const po = d.pieceObjects[activePieceIdx];
      return `
        <div class="b1-obj-tabs">
          ${d.pieceObjects
            .map(
              (o, i) => `<button class="b1-obj-tab ${i === activePieceIdx ? 'is-active' : ''}" data-piece="${i}">${o.name}</button>`
            )
            .join('')}
        </div>
        <div class="b1-split">
          <div class="b1-split-left">
            <div class="bm-kicker" style="margin-bottom: 0.35rem;">Объект ${activePieceIdx + 1} из ${d.pieceObjects.length}</div>
            <div class="bm-serif" style="font-size: 1.95rem; margin-bottom: 0.35rem;">${po.name}</div>
            <div class="b1-inline-meta">${po.dev}</div>
            <p style="margin: 1rem 0; font-size: 0.94rem; line-height: 1.6;">${po.desc}</p>
            <div style="font-size: 0.84rem; color: var(--bm-ash-dark);"><strong>Коллекции:</strong> ${po.coll}</div>
          </div>
          <div class="b1-split-right" style="min-height: 300px;">
            <img src="${po.img}" alt="${po.name}" class="full-bleed" />
          </div>
        </div>
      `;
    }

    if (id === 'decor') {
      let decIdx = d.decors.findIndex((x) => x.id === activeDecorId);
      if (decIdx < 0) decIdx = 0;
      const dec = d.decors[decIdx];
      return `
        <div class="b1-obj-tabs">
          ${d.decors
            .map(
              (x) => `<button class="b1-obj-tab ${x.id === dec.id ? 'is-active' : ''}" data-decor="${x.id}">${x.name}</button>`
            )
            .join('')}
        </div>
        <div class="b1-decor-view b1-decor-view--card">
          <div class="b1-decor-copy">
            <div class="b1-inline-pager">
              <span class="bm-kicker">Решение ${decIdx + 1} из ${d.decors.length}</span>
              <div style="display: flex; gap: 0.4rem;">
                <button class="bm-btn bm-btn--sm" id="b1-dec-prev">←</button>
                <button class="bm-btn bm-btn--sm" id="b1-dec-next">→</button>
              </div>
            </div>
            <h3 class="bm-serif" style="font-size: 1.65rem;">${dec.title}</h3>
            <p style="font-size: 0.93rem; color: var(--bm-graphite-soft);">${dec.text}</p>
            <ul class="bm-list" style="font-size: 0.88rem; margin-top: 0.35rem;">
              ${dec.bullets.map((b) => `<li>${b}</li>`).join('')}
            </ul>
          </div>
          <div class="b1-decor-img">
            <img src="${dec.img}" alt="${dec.name}" />
          </div>
        </div>
      `;
    }

    if (id === 'chemistry') {
      if (activeSubSlide === 0) {
        return `
          <div class="b1-split">
            <div class="b1-split-left">
              <div class="bm-serif" style="font-size: 2rem; margin-bottom: 0.7rem;">БМ ЖУАНТЮР</div>
              <p style="margin-bottom: 1rem; font-size: 0.94rem;">Модифицированные цветные затирки для слабо впитывающего бетонного клинкера.</p>
              <ul class="bm-list" style="margin-bottom: 1.25rem; font-size: 0.9rem;">
                <li>Для швов шириной до 30 мм</li>
                <li>Индивидуальный подбор цветовой палитры</li>
                <li><strong>Стойкая к высолам</strong>, стабильный состав</li>
              </ul>
              <div class="b1-story-box">
                <strong>Регламент:</strong> ГОСТ Р 58271-2018, дистиллированная вода, температура <strong>&gt; +10°C</strong>, защита от солнца и дождя.
              </div>
            </div>
            <div class="b1-split-right" style="padding: 1.5rem; align-items: center;">
              <img src="assets/images/bm_juantur.jpg" alt="БМ Жуантюр" style="max-height: 310px; object-fit: contain; border-radius: var(--radius);" />
            </div>
          </div>`;
      }
      if (activeSubSlide === 1) {
        return `
          <div class="b1-split">
            <div class="b1-split-left">
              <div class="bm-serif" style="font-size: 2rem; margin-bottom: 0.7rem;">БМ ПРОТЕКТ</div>
              <p style="margin-bottom: 1rem; font-size: 0.94rem;">Кремнийорганическое защитное покрытие под климат всех регионов РФ.</p>
              <ul class="bm-list" style="font-size: 0.92rem; gap: 0.8rem;">
                <li>Защищает от атмосферных воздействий и увеличивает безремонтный ресурс фасада.</li>
                <li>Высокая эластичность — исключает образование трещин в защитной плёнке.</li>
                <li><strong>Не требует обновления в процессе эксплуатации.</strong></li>
              </ul>
            </div>
            <div class="b1-split-right" style="padding: 1.5rem; align-items: center;">
              <img src="assets/images/bm_protect.jpg" alt="БМ Протект" style="max-height: 310px; object-fit: contain; border-radius: var(--radius);" />
            </div>
          </div>`;
      }
      return `
        <div class="b1-split">
          <div class="b1-split-left">
            <div class="bm-serif" style="font-size: 1.9rem; margin-bottom: 0.85rem;">Протокол цвета без разнотона</div>
            <ul class="bm-list" style="font-size: 0.9rem; gap: 0.75rem;">
              <li><strong>Немецкие пигменты</strong> от одного проверенного поставщика.</li>
              <li><strong>Многоступенчатый контроль</strong> от распалубки до упаковки.</li>
              <li><strong>Два эталонных планшета</strong> из промзаливки (один у заказчика, один на заводе) — сверка плитка к плитке.</li>
              <li><strong>Природный меланж</strong> делает кладку живой и естественной.</li>
            </ul>
          </div>
          <div class="b1-split-right" style="padding: 2rem;">
            <div class="bm-kicker" style="color: var(--bm-ash); margin-bottom: 0.65rem;">Готовый ответ на возражение ГАП</div>
            <p style="font-size: 0.96rem; line-height: 1.65; color: var(--bm-offwhite);">
              «Мы не обещаем "пластиковую" одинаковость по RAL. Мы фиксируем цвет на двух подписанных эталонных планшетах из промзаливки и сверяем каждую партию при упаковке».
            </p>
          </div>
        </div>`;
    }

    if (id === 'sales_method') {
      const quizDoneCount = Object.keys(quizAnswers).length;
      const quizCorrect = d.quiz.reduce((acc, q, idx) => acc + (quizAnswers[idx] === q.correct ? 1 : 0), 0);

      const baseCostM = (teoArea * 2150) / 1e6;
      const cornerFactor = teoComplexity === 'low' ? 0.14 : teoComplexity === 'mid' ? 0.32 : 0.58;
      const hiddenRiskM = baseCostM * cornerFactor;
      const totalWithCornersM = baseCostM + hiddenRiskM;
      const nfsSavingsM = (teoArea * 290) / 1e6;
      const timeSavePct = teoComplexity === 'low' ? 18 : teoComplexity === 'mid' ? 28 : 35;

      const tabsHtml = `
        <div class="b1-obj-tabs">
          <button class="b1-obj-tab ${activeM8Tab === 'memo' ? 'is-active' : ''}" data-m8-tab="memo">Памятка</button>
          <button class="b1-obj-tab ${activeM8Tab === 'teo' ? 'is-active' : ''}" data-m8-tab="teo">ТЭО (50→80 млн)</button>
          <button class="b1-obj-tab ${activeM8Tab === 'abc' ? 'is-active' : ''}" data-m8-tab="abc">АВС-лиды (${Object.keys(abcAnswers).length}/${d.abcCases.length})</button>
          <button class="b1-obj-tab ${activeM8Tab === 'speech' ? 'is-active' : ''}" data-m8-tab="speech">Чистая речь (${Object.keys(speechAnswers).length}/${d.speechCleaners.length})</button>
          <button class="b1-obj-tab ${activeM8Tab === 'quiz' ? 'is-active' : ''}" data-m8-tab="quiz">Мини-квиз (${quizDoneCount}/${d.quiz.length})</button>
        </div>
      `;

      if (activeM8Tab === 'memo') {
        return `
          ${tabsHtml}
          <div class="b1-method-grid">
            <div class="b1-soft-card">
              <div class="bm-kicker" style="margin-bottom: 0.65rem;">Алгоритм «Вы-подхода»</div>
              <ol class="b1-clean-ol">
                <li><strong>Цитата потребности:</strong> «Вы говорили, что важно…»</li>
                <li><strong>Свойство решения:</strong> «У БМ реализовано…»</li>
                <li><strong>Прямая выгода:</strong> «Для вас это означает…»</li>
                <li><strong>Проверка:</strong> «Закрывает ключевой риск?»</li>
              </ol>
            </div>
            <div class="b1-soft-card b1-soft-card--dark">
              <div class="bm-kicker" style="color: var(--bm-ash); margin-bottom: 0.65rem;">5 шагов работы с возражением</div>
              <ol class="b1-clean-ol" style="color: var(--bm-concrete);">
                <li><strong>Выслушать</strong> не перебивая.</li>
                <li><strong>Присоединиться</strong> без «Да, но…».</li>
                <li><strong>Уточнить</strong> контекст одним вопросом.</li>
                <li><strong>Обработать</strong> фактами и выгодой.</li>
                <li><strong>Закрыть</strong> договорённостью о шаге.</li>
              </ol>
            </div>
          </div>
        `;
      }

      if (activeM8Tab === 'teo') {
        return `
          ${tabsHtml}
          <div class="b1-teo-card">
            <div class="bm-kicker" style="margin-bottom: 0.35rem;">Интерактивное ТЭО (слайд 106)</div>
            <h3 class="bm-serif" style="font-size: 1.55rem; margin-bottom: 1.1rem;">Почему нельзя сравнивать «голую цену за м²»</h3>
            <div class="b1-teo-grid">
              <div style="display: flex; flex-direction: column; gap: 1.1rem;">
                <div>
                  <label style="font-size: 0.88rem; font-weight: 600; display: flex; justify-content: space-between; margin-bottom: 0.45rem;">
                    <span>Площадь плоскости фасада</span>
                    <strong style="color: var(--bm-teal);">${teoArea.toLocaleString('ru-RU')} м²</strong>
                  </label>
                  <input type="range" id="teo-area" min="5000" max="50000" step="1000" value="${teoArea}" style="width: 100%; accent-color: var(--bm-teal);" />
                </div>
                <div>
                  <div style="font-size: 0.88rem; font-weight: 600; margin-bottom: 0.45rem;">Сложность простенков и углов</div>
                  <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                    ${[
                      ['low', 'Низкая'],
                      ['mid', 'Средняя'],
                      ['high', 'Высокая («Заречная»)'],
                    ]
                      .map(([cid, clbl]) => `<button class="bm-btn bm-btn--sm ${teoComplexity === cid ? 'bm-btn--primary' : ''}" data-teo-comp="${cid}">${clbl}</button>`)
                      .join('')}
                  </div>
                </div>
                <div class="b1-story-box">
                  Без расчёта углов заранее смета после контрактации вырастает на <strong>+${hiddenRiskM.toFixed(1)} млн ₽</strong>.
                </div>
              </div>
              <div class="b1-teo-kpis">
                <div class="b1-kpi-box">
                  <div class="b1-kpi-lbl">Только плоскость</div>
                  <div class="b1-kpi-val">${baseCostM.toFixed(1)} млн ₽</div>
                </div>
                <div class="b1-kpi-box is-warn">
                  <div class="b1-kpi-lbl">Риск углов</div>
                  <div class="b1-kpi-val">+${hiddenRiskM.toFixed(1)} млн ₽</div>
                </div>
                <div class="b1-kpi-box is-warn">
                  <div class="b1-kpi-lbl">Итог с углами</div>
                  <div class="b1-kpi-val">${totalWithCornersM.toFixed(1)} млн ₽</div>
                </div>
                <div class="b1-kpi-box">
                  <div class="b1-kpi-lbl">Экономия НФС / темп</div>
                  <div class="b1-kpi-val">~${nfsSavingsM.toFixed(1)} млн · −${timeSavePct}%</div>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      if (activeM8Tab === 'abc') {
        const ac = d.abcCases[activeAbcIdx];
        const chosen = abcAnswers[activeAbcIdx];
        const done = chosen !== undefined;
        return `
          ${tabsHtml}
          <div class="b1-single-card">
            ${renderDeckCardPager('abc', activeAbcIdx, d.abcCases.length, abcAnswers)}
            <div class="bm-kicker" style="margin-top: 1rem;">${ac.title}</div>
            <p class="b1-single-q">${ac.desc}</p>
            <div class="b1-quiz-options">
              ${ac.options
                .map((opt, oi) => {
                  let cls = '';
                  if (done) cls = oi === ac.correct ? 'is-correct' : oi === chosen ? 'is-wrong' : '';
                  return `<button class="b1-quiz-opt ${cls}" data-abc-q="${activeAbcIdx}" data-abc-o="${oi}" ${done ? 'disabled' : ''}>${opt}</button>`;
                })
                .join('')}
            </div>
            ${done ? `<div class="b1-single-explain">${ac.explain}</div>` : ''}
          </div>
        `;
      }

      if (activeM8Tab === 'speech') {
        const sp = d.speechCleaners[activeSpeechIdx];
        const chosen = speechAnswers[activeSpeechIdx];
        const done = chosen !== undefined;
        return `
          ${tabsHtml}
          <div class="b1-single-card">
            ${renderDeckCardPager('sp', activeSpeechIdx, d.speechCleaners.length, speechAnswers)}
            <div class="b1-speech-bad-lbl">Нежелательная фраза</div>
            <p class="b1-single-q">${sp.bad}</p>
            <div class="b1-quiz-options">
              ${sp.opts
                .map((opt, oi) => {
                  let cls = '';
                  if (done) cls = oi === sp.correct ? 'is-correct' : oi === chosen ? 'is-wrong' : '';
                  return `<button class="b1-quiz-opt ${cls}" data-sp-q="${activeSpeechIdx}" data-sp-o="${oi}" ${done ? 'disabled' : ''}>${opt}</button>`;
                })
                .join('')}
            </div>
            ${done ? `<div class="b1-single-explain">${sp.rule}</div>` : ''}
          </div>
        `;
      }

      // activeM8Tab === 'quiz'
      const item = d.quiz[activeQuizIdx];
      const chosen = quizAnswers[activeQuizIdx];
      const isAnswered = chosen !== undefined;
      return `
        ${tabsHtml}
        <div class="b1-single-card">
          ${renderDeckCardPager('qz', activeQuizIdx, d.quiz.length, quizAnswers, () => `верно: ${quizCorrect}`)}
          <div class="bm-kicker" style="margin-top: 1rem;">Вопрос ${activeQuizIdx + 1} из ${d.quiz.length}</div>
          <p class="b1-single-q">${item.q}</p>
          <div class="b1-quiz-options">
            ${item.opts
              .map((opt, oIdx) => {
                let cls = '';
                if (isAnswered) {
                  if (oIdx === item.correct) cls = 'is-correct';
                  else if (oIdx === chosen) cls = 'is-wrong';
                }
                return `<button class="b1-quiz-opt ${cls}" data-quiz-q="${activeQuizIdx}" data-quiz-o="${oIdx}" ${isAnswered ? 'disabled' : ''}>${opt}</button>`;
              })
              .join('')}
          </div>
          ${isAnswered ? `<div class="b1-single-explain"><strong>Пояснение:</strong> ${item.explain}</div>` : ''}
        </div>
      `;
    }

    return '';
  }

  function stepDeck(delta) {
    const data = window.BM_BLOCK1_DATA;
    const mod = data.modules[activeMod];
    const subSlides = getSubSlides(mod.id);
    if (delta > 0) {
      if (subSlides.length > 1 && activeSubSlide < subSlides.length - 1) {
        activeSubSlide++;
        render();
        return;
      }
      if (activeMod < data.modules.length - 1) {
        activeMod++;
        activeSubSlide = 0;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (delta < 0) {
      if (subSlides.length > 1 && activeSubSlide > 0) {
        activeSubSlide--;
        render();
        return;
      }
      if (activeMod > 0) {
        activeMod--;
        const prevSubs = getSubSlides(data.modules[activeMod].id);
        activeSubSlide = prevSubs.length > 1 ? prevSubs.length - 1 : 0;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  function bindEvents(container) {
    container.querySelectorAll('[data-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMod = Number(btn.dataset.mod);
        activeSubSlide = 0;
        render();
      });
    });

    container.querySelectorAll('[data-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSubSlide = Number(btn.dataset.sub);
        render();
      });
    });

    container.querySelectorAll('[data-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeRole = btn.dataset.role;
        render();
      });
    });

    const tipBtn = container.querySelector('#b1-tip-toggle');
    if (tipBtn) {
      tipBtn.addEventListener('click', () => {
        roleTipOpen = !roleTipOpen;
        render();
      });
    }

    container.querySelectorAll('[data-tl]').forEach((el) => {
      el.addEventListener('click', () => {
        activeTl = Number(el.dataset.tl);
        render();
      });
    });

    container.querySelectorAll('[data-tech]').forEach((el) => {
      el.addEventListener('click', () => {
        activeTech = Number(el.dataset.tech);
        render();
      });
    });

    // 3D animators mount/unmount safely per active sub-slide
    const modId = window.BM_BLOCK1_DATA.modules[activeMod].id;
    if (window.BMManuformAnimator && modId === 'manuform') {
      window.BMManuformAnimator.bind(container, render);
    } else if (window.BMManuformAnimator) {
      window.BMManuformAnimator.stopAnim();
    }

    if (window.BMPieceTileAnimator && modId === 'piecetile' && activeSubSlide === 0) {
      window.BMPieceTileAnimator.bind(container, render);
    } else if (window.BMPieceTileAnimator) {
      window.BMPieceTileAnimator.stopAnim();
    }

    // References filter & arrows
    container.querySelectorAll('[data-ref-filter]').forEach((el) => {
      el.addEventListener('click', () => {
        activeRefFilter = el.dataset.refFilter;
        const d = window.BM_BLOCK1_DATA;
        const list = activeRefFilter === 'all' ? d.references : d.references.filter((r) => r.tag === activeRefFilter);
        if (list.length) activeRefId = list[0].id;
        render();
      });
    });

    const refPrev = container.querySelector('#b1-ref-prev');
    const refNext = container.querySelector('#b1-ref-next');
    if (refPrev || refNext) {
      const d = window.BM_BLOCK1_DATA;
      const list = activeRefFilter === 'all' ? d.references : d.references.filter((r) => r.tag === activeRefFilter);
      const curIdx = Math.max(0, list.findIndex((r) => r.id === activeRefId));
      if (refPrev) refPrev.addEventListener('click', () => { activeRefId = list[(curIdx - 1 + list.length) % list.length].id; render(); });
      if (refNext) refNext.addEventListener('click', () => { activeRefId = list[(curIdx + 1) % list.length].id; render(); });
    }

    container.querySelectorAll('[data-piece]').forEach((el) => {
      el.addEventListener('click', () => {
        activePieceIdx = Number(el.dataset.piece);
        render();
      });
    });

    container.querySelectorAll('[data-decor]').forEach((el) => {
      el.addEventListener('click', () => {
        activeDecorId = el.dataset.decor;
        render();
      });
    });

    const decPrev = container.querySelector('#b1-dec-prev');
    const decNext = container.querySelector('#b1-dec-next');
    if (decPrev || decNext) {
      const list = window.BM_BLOCK1_DATA.decors;
      const curIdx = Math.max(0, list.findIndex((x) => x.id === activeDecorId));
      if (decPrev) decPrev.addEventListener('click', () => { activeDecorId = list[(curIdx - 1 + list.length) % list.length].id; render(); });
      if (decNext) decNext.addEventListener('click', () => { activeDecorId = list[(curIdx + 1) % list.length].id; render(); });
    }

    container.querySelectorAll('[data-m8-tab]').forEach((el) => {
      el.addEventListener('click', () => { activeM8Tab = el.dataset.m8Tab; render(); });
    });

    const teoAreaEl = container.querySelector('#teo-area');
    if (teoAreaEl) {
      teoAreaEl.addEventListener('input', () => { teoArea = Number(teoAreaEl.value); render(); });
    }

    container.querySelectorAll('[data-teo-comp]').forEach((el) => {
      el.addEventListener('click', () => { teoComplexity = el.dataset.teoComp; render(); });
    });

    // Single-card pagers inside Module 08
    const bindPager = (prefix, getIdx, setIdx, total) => {
      const p = container.querySelector(`#${prefix}-prev`);
      const n = container.querySelector(`#${prefix}-next`);
      if (p) p.addEventListener('click', () => { if (getIdx() > 0) { setIdx(getIdx() - 1); render(); } });
      if (n) n.addEventListener('click', () => { if (getIdx() < total - 1) { setIdx(getIdx() + 1); render(); } });
      container.querySelectorAll(`[data-${prefix}-dot]`).forEach((dot) => {
        dot.addEventListener('click', () => {
          setIdx(Number(dot.getAttribute(`data-${prefix}-dot`)));
          render();
        });
      });
    };

    const d = window.BM_BLOCK1_DATA;
    bindPager('abc', () => activeAbcIdx, (v) => { activeAbcIdx = v; }, d.abcCases.length);
    bindPager('sp', () => activeSpeechIdx, (v) => { activeSpeechIdx = v; }, d.speechCleaners.length);
    bindPager('qz', () => activeQuizIdx, (v) => { activeQuizIdx = v; }, d.quiz.length);

    container.querySelectorAll('[data-abc-q]').forEach((el) => {
      el.addEventListener('click', () => { abcAnswers[Number(el.dataset.abcQ)] = Number(el.dataset.abcO); render(); });
    });

    container.querySelectorAll('[data-sp-q]').forEach((el) => {
      el.addEventListener('click', () => { speechAnswers[Number(el.dataset.spQ)] = Number(el.dataset.spO); render(); });
    });

    container.querySelectorAll('[data-quiz-q]').forEach((el) => {
      el.addEventListener('click', () => {
        const q = Number(el.dataset.quizQ);
        const o = Number(el.dataset.quizO);
        quizAnswers[q] = o;
        if (Object.keys(quizAnswers).length === d.quiz.length) {
          const score = d.quiz.reduce((acc, item, idx) => acc + (quizAnswers[idx] === item.correct ? 1 : 0), 0);
          window.BMApp.setB1QuizScore(score);
        }
        render();
      });
    });

    const prev = container.querySelector('#b1-prev');
    if (prev) prev.addEventListener('click', () => stepDeck(-1));

    const next = container.querySelector('#b1-next');
    if (next) next.addEventListener('click', () => stepDeck(1));

    const goB2 = container.querySelector('#b1-go-b2');
    if (goB2) goB2.addEventListener('click', () => window.BMApp.navigate('block2'));

    // Touch swipe for mobile deck navigation (ignore 3D canvas & range inputs)
    const stage = container.querySelector('#b1-stage-inner');
    if (stage) {
      let sx = 0;
      let sy = 0;
      let skip = false;
      stage.addEventListener('touchstart', (e) => {
        skip = !!e.target.closest('canvas, input, .bm3d-canvas, .bm3d-wrap');
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (skip) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          stepDeck(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
    }
  }

  function stepModule(delta) {
    stepDeck(delta);
  }

  function toggleActive3D() {
    const modId = window.BM_BLOCK1_DATA.modules[activeMod].id;
    if (modId === 'manuform' && window.BMManuformAnimator && window.BMManuformAnimator.togglePlay) {
      window.BMManuformAnimator.togglePlay();
      return true;
    }
    if (modId === 'piecetile' && activeSubSlide === 0 && window.BMPieceTileAnimator && window.BMPieceTileAnimator.togglePlay) {
      window.BMPieceTileAnimator.togglePlay();
      return true;
    }
    return false;
  }

  return { render, stepModule, toggleActive3D };
})();
