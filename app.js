(() => {
  'use strict';

  const STORAGE_KEY = 'libreta_meseta_v1';

  const DEFAULT_MUSCLES = [
    { id: 'espalda', name: 'Espalda', min: 12, max: 16, priority: true, split: 'A' },
    { id: 'biceps', name: 'Bíceps', min: 10, max: 14, priority: true, split: 'B' },
    { id: 'pecho', name: 'Pecho', min: 8, max: 12, priority: false, split: 'A' },
    { id: 'deltoide_lat', name: 'Deltoide lateral', min: 8, max: 12, priority: false, split: 'A' },
    { id: 'deltoide_post', name: 'Deltoide posterior', min: 3, max: 6, priority: false, split: 'A' },
    { id: 'deltoide_ant', name: 'Deltoide anterior', min: 0, max: 4, priority: false, split: 'A' },
    { id: 'triceps', name: 'Tríceps', min: 6, max: 8, priority: false, split: 'B' },
    { id: 'cuadriceps', name: 'Cuádriceps', min: 8, max: 10, priority: false, split: 'B' },
    { id: 'isquios', name: 'Isquios / Glúteo', min: 6, max: 8, priority: false, split: 'B' },
    { id: 'gemelo', name: 'Gemelo', min: 4, max: 6, priority: false, split: 'B' },
  ];

  const SPLIT_META = {
    A: { label: 'Día A', subtitle: 'Pecho · Espalda · Hombro' },
    B: { label: 'Día B', subtitle: 'Bíceps · Tríceps · Pierna' },
    C: { label: 'Extra', subtitle: 'Sesión libre' },
  };

  const TEMPLATES = {
    A: [
      { name: 'Jalón al pecho', muscle: 'espalda', sets: 3, weight: '', reps: '8-10', rir: '1', superset: false, notes: 'Prioridad · control en excéntrica' },
      { name: 'Remo con apoyo de pecho', muscle: 'espalda', sets: 3, weight: '', reps: '8-10', rir: '1', superset: false, notes: 'Prioridad · pausa breve arriba' },
      { name: 'Pull-over en polea', muscle: 'espalda', sets: 2, weight: '', reps: '10-12', rir: '1', superset: false, notes: 'Estiramiento dorsal completo' },
      { name: 'Press inclinado mancuernas', muscle: 'pecho', sets: 3, weight: '', reps: '6-10', rir: '1', superset: false, notes: '' },
      { name: 'Press plano barra/máquina', muscle: 'pecho', sets: 2, weight: '', reps: '8-10', rir: '1', superset: false, notes: '' },
      { name: 'Elevaciones laterales polea', muscle: 'deltoide_lat', sets: 4, weight: '', reps: '10-12', rir: '1', superset: false, notes: '' },
      { name: 'Pájaros / Face pull', muscle: 'deltoide_post', sets: 2, weight: '', reps: '12', rir: '1', superset: false, notes: '' },
    ],
    B: [
      { name: 'Curl en banco inclinado', muscle: 'biceps', sets: 3, weight: '', reps: '8-12', rir: '1', superset: true, notes: 'Biserie · empezar por bíceps' },
      { name: 'Extensión tríceps polea', muscle: 'triceps', sets: 3, weight: '', reps: '8-12', rir: '1', superset: true, notes: 'Biserie · 20-30 s descanso' },
      { name: 'Curl barra/predicador supino', muscle: 'biceps', sets: 2, weight: '', reps: '8-10', rir: '1', superset: false, notes: 'Prioridad' },
      { name: 'Prensa o Sentadilla', muscle: 'cuadriceps', sets: 3, weight: '', reps: '8-10', rir: '2', superset: false, notes: '2-3 min de descanso' },
      { name: 'Extensiones de cuádriceps', muscle: 'cuadriceps', sets: 2, weight: '', reps: '10-12', rir: '1', superset: false, notes: '' },
      { name: 'Peso muerto rumano o Curl femoral', muscle: 'isquios', sets: 3, weight: '', reps: '8-10', rir: '1', superset: false, notes: '' },
      { name: 'Elevación de gemelos', muscle: 'gemelo', sets: 3, weight: '', reps: '10-12', rir: '1', superset: false, notes: 'Pausa abajo en estiramiento' },
    ],
    C: [],
  };

  const RIR_OPTIONS = ['0', '1', '2', '3', 'F'];
  const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const WEEKDAY_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  // ---------------------------------------------------------------------------
  // State & Persistence
  // ---------------------------------------------------------------------------
  function defaultState() {
    const targets = {};
    for (const m of DEFAULT_MUSCLES) {
      targets[m.id] = { min: m.min, max: m.max };
    }
    return {
      version: 1,
      theme: 'dark',
      targets,
      sessions: [], // { id, date: 'YYYY-MM-DD', split: 'A'|'B'|'C', notes, exercises: [], updatedAt }
      drafts: {},   // key `${date}_${split}` -> { date, split, notes, exercises: [] }
    };
  }

  function loadState() {
    const base = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;

      base.theme = parsed.theme === 'light' ? 'light' : 'dark';

      if (parsed.targets && typeof parsed.targets === 'object') {
        for (const m of DEFAULT_MUSCLES) {
          const t = parsed.targets[m.id];
          if (t && typeof t === 'object') {
            const min = clampInt(t.min, 0, 40, m.min);
            const max = clampInt(t.max, min, 50, Math.max(min, m.max));
            base.targets[m.id] = { min, max };
          }
        }
      }

      if (Array.isArray(parsed.sessions)) {
        base.sessions = parsed.sessions.filter(isValidSession).map(normalizeSession);
      }

      if (parsed.drafts && typeof parsed.drafts === 'object') {
        for (const [k, v] of Object.entries(parsed.drafts)) {
          if (v && typeof v === 'object' && Array.isArray(v.exercises)) {
            base.drafts[k] = {
              date: typeof v.date === 'string' ? v.date : getTodayLocalISO(),
              split: ['A', 'B', 'C'].includes(v.split) ? v.split : 'A',
              notes: typeof v.notes === 'string' ? v.notes : '',
              exercises: v.exercises.map(normalizeExercise),
            };
          }
        }
      }
      return base;
    } catch {
      return base;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('No se pudo guardar en el dispositivo');
    }
  }

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function clampInt(val, min, max, fallback = min) {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function getTodayLocalISO() {
    const d = new Date();
    return toLocalISO(d);
  }

  function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseLocalISO(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      return new Date();
    }
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(date, days) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
    return next;
  }

  function getMondayOfWeek(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dow = d.getDay(); // 0=Sun, 1=Mon...
    const diff = dow === 0 ? -6 : 1 - dow;
    return addDays(d, diff);
  }

  function formatShortDate(iso) {
    const d = parseLocalISO(iso);
    return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
  }

  function formatLongDate(iso) {
    const d = parseLocalISO(iso);
    const wd = WEEKDAY_LONG[d.getDay()];
    return `${wd.charAt(0).toUpperCase() + wd.slice(1)} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
  }

  function formatWeekRange(monday) {
    const sunday = addDays(monday, 6);
    const mDay = monday.getDate();
    const sDay = sunday.getDate();
    const mMonth = MONTH_SHORT[monday.getMonth()];
    const sMonth = MONTH_SHORT[sunday.getMonth()];
    if (monday.getMonth() === sunday.getMonth()) {
      return `${mDay} – ${sDay} ${sMonth} ${sunday.getFullYear()}`;
    }
    if (monday.getFullYear() === sunday.getFullYear()) {
      return `${mDay} ${mMonth} – ${sDay} ${sMonth} ${sunday.getFullYear()}`;
    }
    return `${mDay} ${mMonth} ${monday.getFullYear()} – ${sDay} ${sMonth} ${sunday.getFullYear()}`;
  }

  function getMuscleById(id) {
    return DEFAULT_MUSCLES.find((m) => m.id === id) || DEFAULT_MUSCLES[0];
  }

  function getMuscleTarget(id) {
    const def = getMuscleById(id);
    return state.targets[id] || { min: def.min, max: def.max };
  }

  function isValidSession(s) {
    return Boolean(
      s &&
      typeof s === 'object' &&
      typeof s.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(s.date) &&
      ['A', 'B', 'C'].includes(s.split) &&
      Array.isArray(s.exercises)
    );
  }

  function normalizeExercise(ex) {
    const validMuscle = DEFAULT_MUSCLES.some((m) => m.id === ex?.muscle)
      ? ex.muscle
      : 'espalda';
    const validRir = RIR_OPTIONS.includes(String(ex?.rir ?? '1'))
      ? String(ex.rir)
      : '1';
    return {
      id: typeof ex?.id === 'string' && ex.id ? ex.id : uid('ex'),
      name: typeof ex?.name === 'string' ? ex.name.trim() : 'Ejercicio',
      muscle: validMuscle,
      sets: clampInt(ex?.sets, 0, 20, 3),
      weight: ex?.weight === '' || ex?.weight === null || ex?.weight === undefined ? '' : String(ex.weight),
      reps: typeof ex?.reps === 'string' ? ex.reps.trim() : '8-12',
      rir: validRir,
      superset: Boolean(ex?.superset),
      notes: typeof ex?.notes === 'string' ? ex.notes.trim() : '',
    };
  }

  function normalizeSession(s) {
    return {
      id: typeof s.id === 'string' && s.id ? s.id : uid('ses'),
      date: s.date,
      split: s.split,
      notes: typeof s.notes === 'string' ? s.notes : '',
      exercises: s.exercises.map(normalizeExercise),
      updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
    };
  }

  function cloneTemplate(split) {
    const list = TEMPLATES[split] || [];
    return list.map((ex) => normalizeExercise({ ...ex, id: uid('ex') }));
  }

  function countSessionSets(exercises) {
    return (exercises || []).reduce((acc, ex) => acc + clampInt(ex.sets, 0, 20, 0), 0);
  }

  function sessionKey(date, split) {
    return `${date}_${split}`;
  }

  // ---------------------------------------------------------------------------
  // Runtime State
  // ---------------------------------------------------------------------------
  let state = loadState();
  let currentTab = 'hoy';
  let currentDate = getTodayLocalISO();
  let currentSplit = 'A';
  let currentExercises = [];
  let currentSessionNotes = '';
  let currentSessionId = null; // null if not yet saved
  let editingExerciseId = null;

  let selectedWeekMonday = getMondayOfWeek(parseLocalISO(currentDate));
  let historyFilter = 'all';

  // Timer state
  let timerDuration = 90;
  let timerRemaining = 90;
  let timerRunning = false;
  let timerIntervalId = null;
  let timerEndAt = null;
  let toastTimeoutId = null;
  let audioCtx = null;

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const els = {
    headerTodayLabel: $('#header-today-label'),
    headerWeekBadge: $('#header-week-badge'),
    themeToggle: $('#theme-toggle'),
    tabBtns: $$('[data-tab]'),
    views: $$('.view'),
    // Hoy
    splitBtns: $$('[data-split]'),
    sessionDate: $('#session-date'),
    lastSessionHint: $('#last-session-hint'),
    timerBar: $('.timer-bar'),
    timerDisplay: $('#timer-display'),
    timerPresets: $$('[data-timer]'),
    timerToggle: $('#timer-toggle'),
    timerReset: $('#timer-reset'),
    exerciseList: $('#exercise-list'),
    btnAddExercise: $('#btn-add-exercise'),
    sessionNotes: $('#session-notes'),
    sessionTotalSets: $('#session-total-sets'),
    btnNewBlank: $('#btn-new-blank'),
    btnSaveSession: $('#btn-save-session'),
    // Dialog
    dialog: $('#add-exercise-dialog'),
    exerciseForm: $('#exercise-form'),
    dialogTitle: $('#dialog-title'),
    exName: $('#ex-name'),
    exMuscle: $('#ex-muscle'),
    exSets: $('#ex-sets'),
    exWeight: $('#ex-weight'),
    exReps: $('#ex-reps'),
    exRir: $('#ex-rir'),
    exSuperset: $('#ex-superset'),
    exNotes: $('#ex-notes'),
    btnCancelExercise: $('#btn-cancel-exercise'),
    btnSaveExercise: $('#btn-save-exercise'),
    // Semana
    btnPrevWeek: $('#btn-prev-week'),
    weekRangeLabel: $('#week-range-label'),
    btnNextWeek: $('#btn-next-week'),
    kpiTotalSets: $('#kpi-total-sets'),
    kpiSessions: $('#kpi-sessions'),
    kpiPrioritySets: $('#kpi-priority-sets'),
    weekDaysStrip: $('#week-days-strip'),
    weeklyMuscles: $('#weekly-muscles'),
    // Historial
    historyFilters: $$('[data-history-filter]'),
    historyList: $('#history-list'),
    // Ajustes
    targetsEditor: $('#targets-editor'),
    plateTarget: $('#plate-target'),
    plateBar: $('#plate-bar'),
    plateResult: $('#plate-result'),
    rmWeight: $('#rm-weight'),
    rmReps: $('#rm-reps'),
    rmResult: $('#rm-result'),
    btnExportJson: $('#btn-export-json'),
    btnImportJson: $('#btn-import-json'),
    inputImportJson: $('#input-import-json'),
    btnExportCsv: $('#btn-export-csv'),
    btnSeedDemo: $('#btn-seed-demo'),
    btnClearAll: $('#btn-clear-all'),
    // Toast
    toast: $('#toast'),
  };

  // ---------------------------------------------------------------------------
  // Toast & Theme
  // ---------------------------------------------------------------------------
  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    if (toastTimeoutId) clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2600);
  }

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    if (els.themeToggle) {
      els.themeToggle.setAttribute('aria-pressed', String(isDark));
      els.themeToggle.setAttribute('title', isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
      els.themeToggle.innerHTML = isDark
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2m-14.07 7.07 1.41-1.41m11.32-11.32 1.41-1.41"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
    saveState();
  }

  // ---------------------------------------------------------------------------
  // Header & Navigation
  // ---------------------------------------------------------------------------
  function renderHeader() {
    if (els.headerTodayLabel) {
      els.headerTodayLabel.textContent = formatLongDate(getTodayLocalISO());
    }
    if (els.headerWeekBadge) {
      const todayMonday = getMondayOfWeek(parseLocalISO(getTodayLocalISO()));
      const stats = computeWeekStats(todayMonday);
      els.headerWeekBadge.textContent = `${stats.totalSets} series · sem`;
    }
  }

  function switchTab(tab) {
    if (!['hoy', 'semana', 'historial', 'ajustes'].includes(tab)) return;
    currentTab = tab;

    for (const btn of els.tabBtns) {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    for (const view of els.views) {
      const active = view.id === `view-${tab}`;
      view.classList.toggle('is-active', active);
    }

    if (tab === 'semana') renderWeekView();
    if (tab === 'historial') renderHistoryView();
    if (tab === 'ajustes') {
      renderTargetsEditor();
      renderPlateCalculator();
      renderRmEstimator();
    }
  }

  // ---------------------------------------------------------------------------
  // Session Loading & Saving (Hoy)
  // ---------------------------------------------------------------------------
  function loadSessionForContext(date, split) {
    currentDate = date;
    currentSplit = split;

    if (els.sessionDate && els.sessionDate.value !== date) {
      els.sessionDate.value = date;
    }

    for (const btn of els.splitBtns) {
      const active = btn.dataset.split === split;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    const existing = state.sessions.find((s) => s.date === date && s.split === split);
    const draft = state.drafts[sessionKey(date, split)];

    if (existing) {
      currentSessionId = existing.id;
      currentSessionNotes = existing.notes || '';
      currentExercises = existing.exercises.map((ex) => normalizeExercise({ ...ex }));
    } else if (draft) {
      currentSessionId = null;
      currentSessionNotes = draft.notes || '';
      currentExercises = draft.exercises.map((ex) => normalizeExercise({ ...ex }));
    } else {
      currentSessionId = null;
      currentSessionNotes = '';
      currentExercises = cloneTemplate(split);
    }

    if (els.sessionNotes) {
      els.sessionNotes.value = currentSessionNotes;
    }

    renderLastSessionHint();
    renderExercises();
    updateSessionTotalSets();
  }

  function persistCurrentEdits() {
    if (currentSessionId) {
      const idx = state.sessions.findIndex((s) => s.id === currentSessionId);
      if (idx !== -1) {
        state.sessions[idx] = {
          ...state.sessions[idx],
          date: currentDate,
          split: currentSplit,
          notes: currentSessionNotes,
          exercises: currentExercises.map((ex) => normalizeExercise({ ...ex })),
          updatedAt: new Date().toISOString(),
        };
        delete state.drafts[sessionKey(currentDate, currentSplit)];
        saveState();
        renderHeader();
        return;
      }
    }

    state.drafts[sessionKey(currentDate, currentSplit)] = {
      date: currentDate,
      split: currentSplit,
      notes: currentSessionNotes,
      exercises: currentExercises.map((ex) => normalizeExercise({ ...ex })),
    };
    saveState();
  }

  function saveCurrentSession() {
    const activeExercises = currentExercises.map((ex) => normalizeExercise({ ...ex }));
    const total = countSessionSets(activeExercises);

    if (activeExercises.length === 0) {
      showToast('Añade al menos un ejercicio antes de guardar');
      return;
    }

    const existingIdx = state.sessions.findIndex(
      (s) => s.date === currentDate && s.split === currentSplit
    );

    const record = {
      id: existingIdx !== -1 ? state.sessions[existingIdx].id : uid('ses'),
      date: currentDate,
      split: currentSplit,
      notes: (els.sessionNotes ? els.sessionNotes.value : currentSessionNotes).trim(),
      exercises: activeExercises,
      updatedAt: new Date().toISOString(),
    };

    if (existingIdx !== -1) {
      state.sessions[existingIdx] = record;
    } else {
      state.sessions.push(record);
    }

    currentSessionId = record.id;
    currentSessionNotes = record.notes;
    delete state.drafts[sessionKey(currentDate, currentSplit)];
    saveState();

    renderHeader();
    renderLastSessionHint();
    renderWeekView();
    renderHistoryView();
    showToast(`Sesión guardada · ${total} series directas`);
  }

  function clearCurrentSession() {
    const hasContent = currentExercises.length > 0 || currentSessionNotes.trim() !== '';
    if (hasContent && !confirm('¿Limpiar los ejercicios de esta sesión en pantalla?')) {
      return;
    }
    currentExercises = [];
    currentSessionNotes = '';
    if (els.sessionNotes) els.sessionNotes.value = '';
    persistCurrentEdits();
    renderExercises();
    updateSessionTotalSets();
    showToast('Sesión limpiada');
  }

  function updateSessionTotalSets() {
    if (!els.sessionTotalSets) return;
    els.sessionTotalSets.textContent = String(countSessionSets(currentExercises));
  }

  function renderLastSessionHint() {
    if (!els.lastSessionHint) return;
    const previous = state.sessions
      .filter((s) => s.split === currentSplit && s.date < currentDate)
      .sort((a, b) => b.date.localeCompare(a.date))[0];

    if (!previous) {
      const meta = SPLIT_META[currentSplit] || SPLIT_META.A;
      els.lastSessionHint.innerHTML = `Sin sesión previa de <strong>${escapeHtml(meta.label)}</strong>. ${
        currentSplit === 'C'
          ? 'Añade ejercicios libres para este día.'
          : 'Plantilla base cargada según La Meseta.'
      }`;
      return;
    }

    const total = countSessionSets(previous.exercises);
    const top = previous.exercises
      .filter((ex) => ex.sets > 0)
      .slice(0, 3)
      .map((ex) => `${escapeHtml(ex.name)} (${ex.sets}s)`)
      .join(' · ');

    els.lastSessionHint.innerHTML = `Última <strong>${escapeHtml(SPLIT_META[previous.split].label)}</strong> (${escapeHtml(formatShortDate(previous.date))}): <strong>${total} series</strong>${top ? ` — ${top}` : ''}`;
  }

  // ---------------------------------------------------------------------------
  // Exercise List Rendering
  // ---------------------------------------------------------------------------
  function renderExercises() {
    if (!els.exerciseList) return;

    if (currentExercises.length === 0) {
      els.exerciseList.innerHTML = `
        <div class="empty-state">
          <p>No hay ejercicios todavía en esta sesión.</p>
          <p class="muted">Pulsa <strong>«+ Añadir ejercicio»</strong> para empezar.</p>
        </div>
      `;
      return;
    }

    els.exerciseList.innerHTML = currentExercises
      .map((ex) => {
        const muscle = getMuscleById(ex.muscle);
        const classes = ['exercise-card'];
        if (muscle.priority) classes.push('is-priority');
        if (ex.superset) classes.push('is-superset');

        const rirOptionsHtml = RIR_OPTIONS.map(
          (r) => `<option value="${r}" ${ex.rir === r ? 'selected' : ''}>${r === 'F' ? 'Fallo' : `RIR ${r}`}</option>`
        ).join('');

        return `
          <article class="${classes.join(' ')}" data-ex-id="${escapeHtml(ex.id)}">
            <div class="exercise-card-top">
              <div class="exercise-info">
                <h3 class="exercise-name">${escapeHtml(ex.name)}</h3>
                <div class="exercise-badges">
                  <span class="muscle-badge">${muscle.priority ? '⭐ ' : ''}${escapeHtml(muscle.name)}</span>
                  ${ex.superset ? '<span class="superset-badge">Biserie</span>' : ''}
                </div>
              </div>
              <div class="exercise-actions">
                <button type="button" class="btn-icon" data-action="edit" aria-label="Editar ${escapeHtml(ex.name)}" title="Editar">✎</button>
                <button type="button" class="btn-icon btn-icon-danger" data-action="delete" aria-label="Borrar ${escapeHtml(ex.name)}" title="Borrar">✕</button>
              </div>
            </div>

            <div class="exercise-card-controls">
              <div class="sets-stepper" aria-label="Series directas">
                <button type="button" class="stepper-btn" data-action="dec-sets" aria-label="Restar serie">−</button>
                <span class="sets-value mono" data-role="sets-value">${ex.sets}</span>
                <button type="button" class="stepper-btn" data-action="inc-sets" aria-label="Sumar serie">+</button>
              </div>

              <div class="exercise-fields">
                <label class="inline-field">
                  <span>kg</span>
                  <input type="number" step="0.5" min="0" inputmode="decimal" data-field="weight" value="${escapeHtml(ex.weight)}" placeholder="—">
                </label>
                <label class="inline-field">
                  <span>reps</span>
                  <input type="text" data-field="reps" value="${escapeHtml(ex.reps)}" placeholder="8-12">
                </label>
                <label class="inline-field">
                  <span>RIR</span>
                  <select data-field="rir">${rirOptionsHtml}</select>
                </label>
              </div>
            </div>

            ${ex.notes ? `<p class="exercise-notes">${escapeHtml(ex.notes)}</p>` : ''}
          </article>
        `;
      })
      .join('');
  }

  // ---------------------------------------------------------------------------
  // Exercise Dialog (Add / Edit)
  // ---------------------------------------------------------------------------
  function populateMuscleSelect() {
    if (!els.exMuscle) return;
    els.exMuscle.innerHTML = DEFAULT_MUSCLES.map(
      (m) => `<option value="${m.id}">${m.priority ? '⭐ ' : ''}${escapeHtml(m.name)}</option>`
    ).join('');
  }

  function openExerciseDialog(exercise = null) {
    if (!els.dialog) return;
    populateMuscleSelect();

    if (exercise) {
      editingExerciseId = exercise.id;
      if (els.dialogTitle) els.dialogTitle.textContent = 'Editar ejercicio';
      if (els.exName) els.exName.value = exercise.name;
      if (els.exMuscle) els.exMuscle.value = exercise.muscle;
      if (els.exSets) els.exSets.value = String(exercise.sets);
      if (els.exWeight) els.exWeight.value = exercise.weight;
      if (els.exReps) els.exReps.value = exercise.reps;
      if (els.exRir) els.exRir.value = exercise.rir;
      if (els.exSuperset) els.exSuperset.checked = Boolean(exercise.superset);
      if (els.exNotes) els.exNotes.value = exercise.notes || '';
    } else {
      editingExerciseId = null;
      if (els.dialogTitle) els.dialogTitle.textContent = 'Añadir ejercicio';
      if (els.exName) els.exName.value = '';
      if (els.exMuscle) els.exMuscle.value = currentSplit === 'B' ? 'biceps' : 'espalda';
      if (els.exSets) els.exSets.value = '3';
      if (els.exWeight) els.exWeight.value = '';
      if (els.exReps) els.exReps.value = '8-12';
      if (els.exRir) els.exRir.value = '1';
      if (els.exSuperset) els.exSuperset.checked = false;
      if (els.exNotes) els.exNotes.value = '';
    }

    if (typeof els.dialog.showModal === 'function') {
      if (!els.dialog.open) els.dialog.showModal();
    } else {
      els.dialog.setAttribute('open', '');
    }

    setTimeout(() => els.exName?.focus(), 40);
  }

  function closeExerciseDialog() {
    if (!els.dialog) return;
    if (typeof els.dialog.close === 'function') {
      if (els.dialog.open) els.dialog.close();
    } else {
      els.dialog.removeAttribute('open');
    }
    editingExerciseId = null;
  }

  function handleSaveExercise(e) {
    if (e) e.preventDefault();
    const name = els.exName ? els.exName.value.trim() : '';
    if (!name) {
      showToast('Escribe el nombre del ejercicio');
      els.exName?.focus();
      return;
    }

    const payload = normalizeExercise({
      id: editingExerciseId || uid('ex'),
      name,
      muscle: els.exMuscle ? els.exMuscle.value : 'espalda',
      sets: els.exSets ? els.exSets.value : 3,
      weight: els.exWeight ? els.exWeight.value.trim() : '',
      reps: els.exReps ? els.exReps.value.trim() : '8-12',
      rir: els.exRir ? els.exRir.value : '1',
      superset: els.exSuperset ? els.exSuperset.checked : false,
      notes: els.exNotes ? els.exNotes.value.trim() : '',
    });

    if (editingExerciseId) {
      const idx = currentExercises.findIndex((item) => item.id === editingExerciseId);
      if (idx !== -1) {
        currentExercises[idx] = payload;
      }
      showToast('Ejercicio actualizado');
    } else {
      currentExercises.push(payload);
      showToast('Ejercicio añadido');
    }

    closeExerciseDialog();
    persistCurrentEdits();
    renderExercises();
    updateSessionTotalSets();
  }

  // ---------------------------------------------------------------------------
  // Rest Timer (Web Audio API gentle beep)
  // ---------------------------------------------------------------------------
  function formatTime(sec) {
    const safe = Math.max(0, Math.floor(sec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderTimer() {
    const isDone = !timerRunning && timerRemaining === 0;
    if (els.timerDisplay) {
      els.timerDisplay.textContent = formatTime(timerRemaining);
      els.timerDisplay.classList.toggle('is-running', timerRunning);
      els.timerDisplay.classList.toggle('is-done', isDone);
    }
    if (els.timerBar) {
      els.timerBar.classList.toggle('is-running', timerRunning);
      els.timerBar.classList.toggle('is-done', isDone);
    }
    if (els.timerToggle) {
      els.timerToggle.textContent = timerRunning ? 'Pausar' : 'Iniciar';
    }
    for (const btn of els.timerPresets) {
      const val = parseInt(btn.dataset.timer, 10);
      btn.classList.toggle('is-active', val === timerDuration);
    }
  }

  function playGentleBeep() {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }

      const now = audioCtx.currentTime;
      const playTone = (freq, start, duration) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
      };

      playTone(660, now, 0.16);
      playTone(880, now + 0.22, 0.24);
    } catch {
      // Audio blocked or unsupported
    }
  }

  function stopTimer() {
    timerRunning = false;
    timerEndAt = null;
    if (timerIntervalId) {
      clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
    renderTimer();
  }

  function startTimer() {
    if (timerRemaining <= 0) {
      timerRemaining = timerDuration;
    }
    timerRunning = true;
    timerEndAt = Date.now() + timerRemaining * 1000;
    if (timerIntervalId) clearInterval(timerIntervalId);

    timerIntervalId = setInterval(() => {
      const left = Math.ceil((timerEndAt - Date.now()) / 1000);
      if (left <= 0) {
        timerRemaining = 0;
        stopTimer();
        playGentleBeep();
        if (navigator.vibrate) {
          try {
            navigator.vibrate([120, 80, 120]);
          } catch {
            // ignore
          }
        }
        showToast('Descanso terminado · ¡a por la siguiente serie!');
        return;
      }
      timerRemaining = left;
      renderTimer();
    }, 200);

    renderTimer();
  }

  function toggleTimer() {
    if (timerRunning) {
      stopTimer();
    } else {
      startTimer();
    }
  }

  function setTimerPreset(seconds) {
    const val = clampInt(seconds, 5, 600, 90);
    timerDuration = val;
    timerRemaining = val;
    stopTimer();
    renderTimer();
  }

  function resetTimer() {
    timerRemaining = timerDuration;
    stopTimer();
    renderTimer();
  }

  // ---------------------------------------------------------------------------
  // Weekly Calculation & View (Semana)
  // ---------------------------------------------------------------------------
  function computeWeekStats(monday) {
    const startISO = toLocalISO(monday);
    const endISO = toLocalISO(addDays(monday, 6));

    const weekSessions = state.sessions.filter(
      (s) => s.date >= startISO && s.date <= endISO
    );

    const byMuscle = {};
    for (const m of DEFAULT_MUSCLES) byMuscle[m.id] = 0;

    let totalSets = 0;
    let prioritySets = 0;
    const daysWithSession = {};

    for (const s of weekSessions) {
      daysWithSession[s.date] = (daysWithSession[s.date] || 0) + countSessionSets(s.exercises);
      for (const ex of s.exercises) {
        const sets = clampInt(ex.sets, 0, 20, 0);
        // Rule: 1.0 direct set, 0.0 indirect
        if (byMuscle[ex.muscle] !== undefined) {
          byMuscle[ex.muscle] += sets;
        }
        totalSets += sets;
        const m = getMuscleById(ex.muscle);
        if (m.priority) prioritySets += sets;
      }
    }

    return {
      startISO,
      endISO,
      sessions: weekSessions,
      sessionCount: weekSessions.length,
      totalSets,
      prioritySets,
      byMuscle,
      daysWithSession,
    };
  }

  function renderWeekView() {
    if (els.weekRangeLabel) {
      els.weekRangeLabel.textContent = formatWeekRange(selectedWeekMonday);
    }

    const stats = computeWeekStats(selectedWeekMonday);

    if (els.kpiTotalSets) els.kpiTotalSets.textContent = String(stats.totalSets);
    if (els.kpiSessions) els.kpiSessions.textContent = String(stats.sessionCount);
    if (els.kpiPrioritySets) els.kpiPrioritySets.textContent = String(stats.prioritySets);

    if (els.weekDaysStrip) {
      const todayISO = getTodayLocalISO();
      els.weekDaysStrip.innerHTML = DAY_LETTERS.map((letter, idx) => {
        const d = addDays(selectedWeekMonday, idx);
        const iso = toLocalISO(d);
        const sets = stats.daysWithSession[iso] || 0;
        const classes = ['day-dot'];
        if (sets > 0) classes.push('has-session');
        if (iso === todayISO) classes.push('is-today');
        return `
          <div class="${classes.join(' ')}" title="${escapeHtml(formatShortDate(iso))}: ${sets} series">
            <span class="day-letter">${letter}</span>
            <span class="day-num mono">${d.getDate()}</span>
          </div>
        `;
      }).join('');
    }

    if (els.weeklyMuscles) {
      els.weeklyMuscles.innerHTML = DEFAULT_MUSCLES.map((m) => {
        const actual = stats.byMuscle[m.id] || 0;
        const target = getMuscleTarget(m.id);
        let statusClass = 'is-ok';
        let statusLabel = 'En rango';

        if (actual < target.min) {
          statusClass = 'is-low';
          statusLabel = 'Bajo';
        } else if (actual > target.max) {
          statusClass = 'is-high';
          statusLabel = 'Alto';
        }

        const scaleMax = Math.max(target.max, actual, 1);
        const pct = Math.min(100, Math.round((actual / scaleMax) * 100));

        return `
          <article class="muscle-card ${m.priority ? 'is-priority' : ''}">
            <div class="muscle-card-head">
              <div class="muscle-title">
                ${m.priority ? '<span class="priority-star" aria-label="Prioridad">⭐</span>' : ''}
                <span>${escapeHtml(m.name)}</span>
              </div>
              <div class="muscle-meta">
                <span class="muscle-count mono">${actual} / ${target.min}–${target.max}</span>
                <span class="status-pill ${statusClass}">${statusLabel}</span>
              </div>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="${actual}" aria-valuemin="0" aria-valuemax="${scaleMax}">
              <div class="progress-fill ${statusClass}" style="width: ${pct}%"></div>
            </div>
          </article>
        `;
      }).join('');
    }
  }

  // ---------------------------------------------------------------------------
  // History View (Historial)
  // ---------------------------------------------------------------------------
  function renderHistoryView() {
    for (const btn of els.historyFilters) {
      const active = btn.dataset.historyFilter === historyFilter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    if (!els.historyList) return;

    const filtered = state.sessions
      .filter((s) => historyFilter === 'all' || s.split === historyFilter)
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });

    if (filtered.length === 0) {
      els.historyList.innerHTML = `
        <div class="empty-state">
          <p>No hay sesiones guardadas${historyFilter !== 'all' ? ` del ${escapeHtml(SPLIT_META[historyFilter]?.label || historyFilter)}` : ''}.</p>
          <p class="muted">Guarda una sesión en «Hoy» o carga la semana de ejemplo en «Ajustes».</p>
        </div>
      `;
      return;
    }

    els.historyList.innerHTML = filtered
      .map((s) => {
        const total = countSessionSets(s.exercises);
        const meta = SPLIT_META[s.split] || SPLIT_META.A;
        const preview = s.exercises
          .filter((ex) => ex.sets > 0)
          .slice(0, 4)
          .map((ex) => `${escapeHtml(ex.name)} <span class="mono">${ex.sets}s</span>`)
          .join(' · ');
        const extraCount = Math.max(0, s.exercises.filter((ex) => ex.sets > 0).length - 4);

        return `
          <article class="history-card" data-session-id="${escapeHtml(s.id)}" data-split-type="${escapeHtml(s.split)}">
            <div class="history-card-head">
              <div>
                <h3 class="history-date">${escapeHtml(formatLongDate(s.date))}</h3>
                <span class="history-split">${escapeHtml(meta.label)} · ${escapeHtml(meta.subtitle)}</span>
              </div>
              <div class="history-total mono">${total} series</div>
            </div>
            ${preview ? `<p class="history-exercises">${preview}${extraCount > 0 ? ` +${extraCount}` : ''}</p>` : ''}
            ${s.notes ? `<p class="history-notes">«${escapeHtml(s.notes)}»</p>` : ''}
            <div class="history-actions">
              <button type="button" class="btn btn-ghost btn-sm" data-history-action="load">Cargar / Editar</button>
              <button type="button" class="btn btn-danger btn-sm" data-history-action="delete">Eliminar</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // ---------------------------------------------------------------------------
  // Settings / Targets Editor (Ajustes)
  // ---------------------------------------------------------------------------
  function renderTargetsEditor() {
    if (!els.targetsEditor) return;
    els.targetsEditor.innerHTML = DEFAULT_MUSCLES.map((m) => {
      const target = getMuscleTarget(m.id);
      return `
        <div class="target-row" data-muscle-id="${m.id}">
          <div class="target-label">
            ${m.priority ? '<span class="priority-star">⭐</span>' : ''}
            <span>${escapeHtml(m.name)}</span>
          </div>
          <div class="target-inputs">
            <label>
              <span class="sr-only">Mínimo ${escapeHtml(m.name)}</span>
              <input type="number" min="0" max="40" data-target="min" value="${target.min}">
            </label>
            <span class="target-sep">–</span>
            <label>
              <span class="sr-only">Máximo ${escapeHtml(m.name)}</span>
              <input type="number" min="0" max="50" data-target="max" value="${target.max}">
            </label>
          </div>
        </div>
      `;
    }).join('');
  }

  // ---------------------------------------------------------------------------
  // Iron Tools: Plate Calculator & 1RM Estimator (Ajustes)
  // ---------------------------------------------------------------------------
  const PLATE_SPECS = [
    { weight: 25, cls: 'p-25', label: '25' },
    { weight: 20, cls: 'p-20', label: '20' },
    { weight: 15, cls: 'p-15', label: '15' },
    { weight: 10, cls: 'p-10', label: '10' },
    { weight: 5, cls: 'p-5', label: '5' },
    { weight: 2.5, cls: 'p-25d', label: '2.5' },
    { weight: 1.25, cls: 'p-125', label: '1.25' },
  ];

  function roundHalf(val) {
    return Math.round(val * 2) / 2;
  }

  function fmtKg(val) {
    return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '');
  }

  function renderPlateCalculator() {
    if (!els.plateResult) return;
    const targetRaw = els.plateTarget ? parseFloat(els.plateTarget.value) : 80;
    const barRaw = els.plateBar ? parseFloat(els.plateBar.value) : 20;
    const bar = Number.isFinite(barRaw) && barRaw > 0 ? barRaw : 20;

    if (!Number.isFinite(targetRaw) || targetRaw <= 0) {
      els.plateResult.innerHTML = '<span class="muted">Introduce un peso objetivo válido.</span>';
      return;
    }

    if (targetRaw < bar) {
      els.plateResult.innerHTML = `<span class="muted">El objetivo (${fmtKg(targetRaw)} kg) es menor que la barra (${fmtKg(bar)} kg).</span>`;
      return;
    }

    const perSide = (targetRaw - bar) / 2;
    if (perSide < 0.001) {
      els.plateResult.innerHTML = `<div class="plate-visual"><span class="muted">Solo la barra (${fmtKg(bar)} kg), sin discos.</span></div>`;
      return;
    }

    let remaining = Math.round(perSide * 1000); // milligrams-like integer math
    const chips = [];
    for (const p of PLATE_SPECS) {
      const pInt = Math.round(p.weight * 1000);
      while (remaining >= pInt) {
        chips.push(p);
        remaining -= pInt;
      }
    }

    const leftoverKg = remaining / 1000;
    const chipsHtml = chips
      .map((p) => `<span class="plate-chip ${p.cls}" title="${p.label} kg">${p.label}</span>`)
      .join('');

    const remainderNote = leftoverKg > 0.01
      ? `<p class="muted plate-remainder">Sobra ${fmtKg(roundHalf(leftoverKg))} kg/lado sin ajustar (total exacto: ${fmtKg(bar + (perSide - leftoverKg) * 2)} kg).</p>`
      : '';

    els.plateResult.innerHTML = `
      <div class="plate-summary">
        <span class="muted">Por lado:</span>
        <strong class="mono">${fmtKg(perSide)} kg</strong>
      </div>
      <div class="plate-visual" aria-label="Discos por lado">${chipsHtml || '<span class="muted">Sin discos exactos (mínimo 1.25 kg/lado).</span>'}</div>
      ${remainderNote}
    `;
  }

  function renderRmEstimator() {
    if (!els.rmResult) return;
    const w = els.rmWeight ? parseFloat(els.rmWeight.value) : 80;
    const reps = els.rmReps ? parseInt(els.rmReps.value, 10) : 8;

    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(reps) || reps < 1) {
      els.rmResult.innerHTML = '<span class="muted">Introduce carga y repeticiones válidas.</span>';
      return;
    }

    const clampedReps = Math.min(30, Math.max(1, reps));
    const raw1RM = clampedReps === 1 ? w : w * (1 + clampedReps / 30);
    const est = roundHalf(raw1RM);
    const p90 = roundHalf(est * 0.9);
    const p80 = roundHalf(est * 0.8);
    const p70 = roundHalf(est * 0.7);

    els.rmResult.innerHTML = `
      <div class="rm-readout">
        <div class="rm-main">
          <span class="rm-label">1RM estimado (Epley)</span>
          <strong class="rm-value mono">${fmtKg(est)} kg</strong>
        </div>
        <div class="rm-percents mono">
          <span>90%: <strong>${fmtKg(p90)} kg</strong></span>
          <span>80%: <strong>${fmtKg(p80)} kg</strong></span>
          <span>70%: <strong>${fmtKg(p70)} kg</strong></span>
        </div>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // Backup: Export JSON / Import JSON / Export CSV / Seed Demo / Clear All
  // ---------------------------------------------------------------------------
  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJSON() {
    const filename = `libreta-meseta-${getTodayLocalISO()}.json`;
    downloadFile(filename, JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
    showToast('Respaldo JSON exportado');
  }

  function handleImportJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sessions)) {
          showToast('Archivo JSON no válido');
          return;
        }
        const next = defaultState();
        next.theme = parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : state.theme;
        if (parsed.targets && typeof parsed.targets === 'object') {
          for (const m of DEFAULT_MUSCLES) {
            const t = parsed.targets[m.id];
            if (t && typeof t === 'object') {
              const min = clampInt(t.min, 0, 40, m.min);
              const max = clampInt(t.max, min, 50, Math.max(min, m.max));
              next.targets[m.id] = { min, max };
            }
          }
        }
        next.sessions = parsed.sessions.filter(isValidSession).map(normalizeSession);
        state = next;
        saveState();
        applyTheme(state.theme);
        loadSessionForContext(currentDate, currentSplit);
        renderHeader();
        renderWeekView();
        renderHistoryView();
        renderTargetsEditor();
        showToast(`Importadas ${state.sessions.length} sesiones`);
      } catch {
        showToast('Error al leer el archivo JSON');
      } finally {
        if (els.inputImportJson) els.inputImportJson.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function csvCell(val) {
    const str = String(val ?? '');
    if (/[;"\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportCSV() {
    const rows = [
      ['Fecha', 'Día', 'Ejercicio', 'Músculo', 'Series directas', 'Peso (kg)', 'Reps', 'RIR', 'Biserie', 'Notas ejercicio', 'Notas sesión'],
    ];

    const sorted = [...state.sessions].sort((a, b) => a.date.localeCompare(b.date));
    for (const s of sorted) {
      for (const ex of s.exercises) {
        const muscle = getMuscleById(ex.muscle);
        rows.push([
          s.date,
          SPLIT_META[s.split]?.label || s.split,
          ex.name,
          muscle.name,
          ex.sets,
          ex.weight,
          ex.reps,
          ex.rir,
          ex.superset ? 'Sí' : 'No',
          ex.notes || '',
          s.notes || '',
        ]);
      }
    }

    const csvBody = rows.map((r) => r.map(csvCell).join(';')).join('\r\n');
    const filename = `libreta-meseta-${getTodayLocalISO()}.csv`;
    downloadFile(filename, `\uFEFF${csvBody}`, 'text/csv;charset=utf-8');
    showToast('CSV exportado (listo para Excel)');
  }

  function seedDemoWeek() {
    const mon = getMondayOfWeek(parseLocalISO(getTodayLocalISO()));
    const tue = addDays(mon, 1);
    const thu = addDays(mon, 3);
    const fri = addDays(mon, 4);

    const demoSessions = [
      {
        date: toLocalISO(mon),
        split: 'A',
        notes: 'Buenas sensaciones en jalón y remo.',
        exercises: cloneTemplate('A').map((ex) => {
          const weights = {
            'Jalón al pecho': '65',
            'Remo con apoyo de pecho': '55',
            'Pull-over en polea': '27.5',
            'Press inclinado mancuernas': '28',
            'Press plano barra/máquina': '70',
            'Elevaciones laterales polea': '10',
            'Pájaros / Face pull': '15',
          };
          return { ...ex, weight: weights[ex.name] || '' };
        }),
      },
      {
        date: toLocalISO(tue),
        split: 'B',
        notes: 'Biserie bíceps + tríceps muy fluida.',
        exercises: cloneTemplate('B').map((ex) => {
          const weights = {
            'Curl en banco inclinado': '14',
            'Extensión tríceps polea': '27.5',
            'Curl barra/predicador supino': '30',
            'Prensa o Sentadilla': '140',
            'Extensiones de cuádriceps': '60',
            'Peso muerto rumano o Curl femoral': '75',
            'Elevación de gemelos': '80',
          };
          return { ...ex, weight: weights[ex.name] || '' };
        }),
      },
      {
        date: toLocalISO(thu),
        split: 'A',
        notes: 'Sesión de ejemplo · leve subida en laterales.',
        exercises: cloneTemplate('A').map((ex) => {
          const weights = {
            'Jalón al pecho': '67.5',
            'Remo con apoyo de pecho': '57.5',
            'Pull-over en polea': '27.5',
            'Press inclinado mancuernas': '28',
            'Press plano barra/máquina': '72.5',
            'Elevaciones laterales polea': '10',
            'Pájaros / Face pull': '17.5',
          };
          return { ...ex, weight: weights[ex.name] || '' };
        }),
      },
      {
        date: toLocalISO(fri),
        split: 'B',
        notes: 'Sesión de ejemplo · pierna controlada en RIR 1-2.',
        exercises: cloneTemplate('B').map((ex) => {
          const weights = {
            'Curl en banco inclinado': '14',
            'Extensión tríceps polea': '30',
            'Curl barra/predicador supino': '30',
            'Prensa o Sentadilla': '145',
            'Extensiones de cuádriceps': '62.5',
            'Peso muerto rumano o Curl femoral': '77.5',
            'Elevación de gemelos': '82.5',
          };
          return { ...ex, weight: weights[ex.name] || '' };
        }),
      },
    ];

    for (const demo of demoSessions) {
      const idx = state.sessions.findIndex(
        (s) => s.date === demo.date && s.split === demo.split
      );
      const record = normalizeSession({
        id: idx !== -1 ? state.sessions[idx].id : uid('ses'),
        ...demo,
        updatedAt: new Date().toISOString(),
      });
      if (idx !== -1) {
        state.sessions[idx] = record;
      } else {
        state.sessions.push(record);
      }
      delete state.drafts[sessionKey(demo.date, demo.split)];
    }

    selectedWeekMonday = mon;
    saveState();
    renderHeader();
    loadSessionForContext(currentDate, currentSplit);
    renderWeekView();
    renderHistoryView();
    showToast('Semana de ejemplo cargada');
    switchTab('semana');
  }

  function clearAllData() {
    if (!confirm('¿Seguro que quieres borrar todas las sesiones y restaurar los objetivos por defecto? Esta acción no se puede deshacer.')) {
      return;
    }
    const theme = state.theme;
    state = defaultState();
    state.theme = theme;
    saveState();
    selectedWeekMonday = getMondayOfWeek(parseLocalISO(currentDate));
    loadSessionForContext(currentDate, currentSplit);
    renderHeader();
    renderWeekView();
    renderHistoryView();
    renderTargetsEditor();
    showToast('Todos los datos han sido borrados');
  }

  // ---------------------------------------------------------------------------
  // Event Binding
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // Theme toggle
    els.themeToggle?.addEventListener('click', toggleTheme);

    // Tab navigation
    for (const btn of els.tabBtns) {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    }

    // Split switcher
    for (const btn of els.splitBtns) {
      btn.addEventListener('click', () => {
        const nextSplit = btn.dataset.split;
        if (!nextSplit || nextSplit === currentSplit) return;
        loadSessionForContext(currentDate, nextSplit);
      });
    }

    // Date change
    els.sessionDate?.addEventListener('change', (e) => {
      const val = e.target.value;
      if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return;
      loadSessionForContext(val, currentSplit);
    });

    // Session notes
    els.sessionNotes?.addEventListener('input', (e) => {
      currentSessionNotes = e.target.value;
      persistCurrentEdits();
    });

    // Exercise list delegation
    els.exerciseList?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const card = btn.closest('[data-ex-id]');
      if (!card) return;
      const exId = card.dataset.exId;
      const ex = currentExercises.find((item) => item.id === exId);
      if (!ex) return;

      const action = btn.dataset.action;
      if (action === 'inc-sets') {
        ex.sets = Math.min(20, ex.sets + 1);
        const valEl = card.querySelector('[data-role="sets-value"]');
        if (valEl) valEl.textContent = String(ex.sets);
        updateSessionTotalSets();
        persistCurrentEdits();
      } else if (action === 'dec-sets') {
        ex.sets = Math.max(0, ex.sets - 1);
        const valEl = card.querySelector('[data-role="sets-value"]');
        if (valEl) valEl.textContent = String(ex.sets);
        updateSessionTotalSets();
        persistCurrentEdits();
      } else if (action === 'edit') {
        openExerciseDialog(ex);
      } else if (action === 'delete') {
        currentExercises = currentExercises.filter((item) => item.id !== exId);
        persistCurrentEdits();
        renderExercises();
        updateSessionTotalSets();
        showToast('Ejercicio eliminado');
      }
    });

    els.exerciseList?.addEventListener('change', (e) => {
      const input = e.target.closest('[data-field]');
      if (!input) return;
      const card = input.closest('[data-ex-id]');
      if (!card) return;
      const ex = currentExercises.find((item) => item.id === card.dataset.exId);
      if (!ex) return;

      const field = input.dataset.field;
      if (field === 'weight') ex.weight = input.value.trim();
      if (field === 'reps') ex.reps = input.value.trim();
      if (field === 'rir') ex.rir = RIR_OPTIONS.includes(input.value) ? input.value : '1';
      persistCurrentEdits();
    });

    // Add / Save / Clear session buttons
    els.btnAddExercise?.addEventListener('click', () => openExerciseDialog(null));
    els.btnSaveSession?.addEventListener('click', saveCurrentSession);
    els.btnNewBlank?.addEventListener('click', clearCurrentSession);

    // Dialog buttons
    els.exerciseForm?.addEventListener('submit', handleSaveExercise);
    els.btnCancelExercise?.addEventListener('click', closeExerciseDialog);
    els.btnSaveExercise?.addEventListener('click', handleSaveExercise);
    els.dialog?.addEventListener('click', (e) => {
      if (e.target === els.dialog) closeExerciseDialog();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.dialog?.hasAttribute('open')) {
        closeExerciseDialog();
      }
    });

    // Timer
    for (const btn of els.timerPresets) {
      btn.addEventListener('click', () => setTimerPreset(btn.dataset.timer));
    }
    els.timerToggle?.addEventListener('click', toggleTimer);
    els.timerReset?.addEventListener('click', resetTimer);

    // Week navigation
    els.btnPrevWeek?.addEventListener('click', () => {
      selectedWeekMonday = addDays(selectedWeekMonday, -7);
      renderWeekView();
    });
    els.btnNextWeek?.addEventListener('click', () => {
      selectedWeekMonday = addDays(selectedWeekMonday, 7);
      renderWeekView();
    });

    // History filters & actions
    for (const btn of els.historyFilters) {
      btn.addEventListener('click', () => {
        historyFilter = btn.dataset.historyFilter || 'all';
        renderHistoryView();
      });
    }

    els.historyList?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-history-action]');
      if (!btn) return;
      const card = btn.closest('[data-session-id]');
      if (!card) return;
      const sid = card.dataset.sessionId;
      const session = state.sessions.find((s) => s.id === sid);
      if (!session) return;

      const action = btn.dataset.historyAction;
      if (action === 'load') {
        loadSessionForContext(session.date, session.split);
        switchTab('hoy');
        showToast(`Sesión del ${formatShortDate(session.date)} cargada`);
      } else if (action === 'delete') {
        if (!confirm(`¿Eliminar la sesión del ${formatShortDate(session.date)} (${SPLIT_META[session.split]?.label || session.split})?`)) {
          return;
        }
        state.sessions = state.sessions.filter((s) => s.id !== sid);
        if (currentSessionId === sid) {
          currentSessionId = null;
        }
        saveState();
        renderHeader();
        renderHistoryView();
        renderWeekView();
        renderLastSessionHint();
        showToast('Sesión eliminada');
      }
    });

    // Targets editor
    els.targetsEditor?.addEventListener('change', (e) => {
      const input = e.target.closest('[data-target]');
      if (!input) return;
      const row = input.closest('[data-muscle-id]');
      if (!row) return;
      const muscleId = row.dataset.muscleId;
      const current = getMuscleTarget(muscleId);

      const minInput = row.querySelector('[data-target="min"]');
      const maxInput = row.querySelector('[data-target="max"]');

      let min = clampInt(minInput?.value, 0, 40, current.min);
      let max = clampInt(maxInput?.value, 0, 50, current.max);
      if (max < min) max = min;

      state.targets[muscleId] = { min, max };
      if (minInput) minInput.value = String(min);
      if (maxInput) maxInput.value = String(max);
      saveState();
      renderWeekView();
      showToast(`Objetivo de ${getMuscleById(muscleId).name} actualizado`);
    });

    // Iron Tools (Calculadoras)
    els.plateTarget?.addEventListener('input', renderPlateCalculator);
    els.plateBar?.addEventListener('change', renderPlateCalculator);
    els.rmWeight?.addEventListener('input', renderRmEstimator);
    els.rmReps?.addEventListener('input', renderRmEstimator);

    // Backup & Demo buttons
    els.btnExportJson?.addEventListener('click', exportJSON);
    if (els.btnImportJson && els.btnImportJson.tagName !== 'LABEL') {
      els.btnImportJson.addEventListener('click', () => els.inputImportJson?.click());
    }
    els.inputImportJson?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      handleImportJSON(file);
    });
    els.btnExportCsv?.addEventListener('click', exportCSV);
    els.btnSeedDemo?.addEventListener('click', seedDemoWeek);
    els.btnClearAll?.addEventListener('click', clearAllData);
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------
  function init() {
    applyTheme(state.theme);
    populateMuscleSelect();
    renderHeader();
    renderTimer();
    loadSessionForContext(currentDate, currentSplit);
    renderWeekView();
    renderHistoryView();
    renderTargetsEditor();
    renderPlateCalculator();
    renderRmEstimator();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
