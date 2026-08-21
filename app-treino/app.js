(function () {
  'use strict';

  /* ============================ Storage ============================ */

  const DB_KEYS = {
    exercises: 'mt_exercises',
    routines: 'mt_routines',
    sessions: 'mt_sessions',
    measurements: 'mt_measurements',
    seeded: 'mt_seeded'
  };

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function loadList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error('Erro ao carregar', key, e);
      return [];
    }
  }

  const state = {
    exercises: loadList(DB_KEYS.exercises),
    routines: loadList(DB_KEYS.routines),
    sessions: loadList(DB_KEYS.sessions),
    measurements: loadList(DB_KEYS.measurements),
    tab: 'dashboard'
  };

  function persist(section) {
    localStorage.setItem(DB_KEYS[section], JSON.stringify(state[section]));
  }

  const MUSCLE_GROUPS = ['Peito', 'Costas', 'Pernas', 'Ombro', 'Bíceps', 'Tríceps', 'Abdômen', 'Glúteos', 'Panturrilha', 'Cardio', 'Outro'];

  const DEFAULT_EXERCISES = [
    { name: 'Supino Reto', group: 'Peito' },
    { name: 'Supino Inclinado', group: 'Peito' },
    { name: 'Crucifixo', group: 'Peito' },
    { name: 'Puxada Frontal', group: 'Costas' },
    { name: 'Remada Curvada', group: 'Costas' },
    { name: 'Levantamento Terra', group: 'Costas' },
    { name: 'Agachamento Livre', group: 'Pernas' },
    { name: 'Leg Press', group: 'Pernas' },
    { name: 'Cadeira Extensora', group: 'Pernas' },
    { name: 'Cadeira Flexora', group: 'Pernas' },
    { name: 'Desenvolvimento com Halteres', group: 'Ombro' },
    { name: 'Elevação Lateral', group: 'Ombro' },
    { name: 'Rosca Direta', group: 'Bíceps' },
    { name: 'Rosca Alternada', group: 'Bíceps' },
    { name: 'Tríceps Corda', group: 'Tríceps' },
    { name: 'Tríceps Testa', group: 'Tríceps' },
    { name: 'Abdominal Supra', group: 'Abdômen' },
    { name: 'Elevação de Pernas', group: 'Abdômen' },
    { name: 'Panturrilha em Pé', group: 'Panturrilha' },
    { name: 'Esteira / Cardio', group: 'Cardio' }
  ];

  const MEASURE_FIELDS = [
    { key: 'peso', label: 'Peso Corporal', unit: 'kg' },
    { key: 'peito', label: 'Peito', unit: 'cm' },
    { key: 'cintura', label: 'Cintura', unit: 'cm' },
    { key: 'quadril', label: 'Quadril', unit: 'cm' },
    { key: 'braco', label: 'Braço', unit: 'cm' },
    { key: 'coxa', label: 'Coxa', unit: 'cm' },
    { key: 'panturrilha', label: 'Panturrilha', unit: 'cm' }
  ];

  function seedIfNeeded() {
    if (localStorage.getItem(DB_KEYS.seeded)) return;
    if (state.exercises.length === 0) {
      state.exercises = DEFAULT_EXERCISES.map((e) => ({ id: uid(), name: e.name, group: e.group, notes: '' }));
      persist('exercises');
    }
    localStorage.setItem(DB_KEYS.seeded, '1');
  }

  /* ============================ Helpers ============================ */

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayISO() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }

  function formatDateBR(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  function formatDateShort(iso) {
    if (!iso) return '';
    const [, m, d] = iso.split('-');
    return `${d}/${m}`;
  }

  function num(v) {
    const n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? 0 : n;
  }

  function getExerciseById(id) {
    return state.exercises.find((e) => e.id === id);
  }

  function getRoutineById(id) {
    return state.routines.find((r) => r.id === id);
  }

  let toastTimer = null;
  function toast(message, type) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.className = 'toast show' + (type ? ' ' + type : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.className = 'toast';
    }, 2400);
  }

  /* ============================ SVG Line Chart ============================ */

  function buildLineChart(points, opts) {
    opts = opts || {};
    const unit = opts.unit || '';
    if (!points || points.length === 0) {
      return '<div class="chart-empty">Sem dados suficientes para exibir o gráfico ainda.</div>';
    }
    if (points.length === 1) {
      return `<div class="chart-empty">Apenas 1 registro (${escapeHtml(points[0].label)}: ${points[0].value}${unit}). Adicione mais registros para ver a evolução.</div>`;
    }

    const values = points.map((p) => p.value);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);
    if (minV === maxV) {
      minV -= 1;
      maxV += 1;
    }
    const padRange = (maxV - minV) * 0.12;
    minV -= padRange;
    maxV += padRange;

    const height = 220;
    const padTop = 24;
    const padBottom = 34;
    const padLeft = 44;
    const padRight = 16;
    const stepX = 56;
    const width = Math.max(320, padLeft + padRight + stepX * (points.length - 1));
    const innerH = height - padTop - padBottom;

    function xAt(i) {
      return padLeft + i * stepX;
    }
    function yAt(v) {
      return padTop + innerH - ((v - minV) / (maxV - minV)) * innerH;
    }

    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(p.value).toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${xAt(points.length - 1).toFixed(1)},${(padTop + innerH).toFixed(1)} L${xAt(0).toFixed(1)},${(padTop + innerH).toFixed(1)} Z`;

    const gridLines = [];
    const gridCount = 4;
    for (let i = 0; i <= gridCount; i++) {
      const v = minV + ((maxV - minV) * i) / gridCount;
      const y = yAt(v);
      gridLines.push(`<line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="#2a2f3a" stroke-width="1" />`);
      gridLines.push(`<text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#9aa1ad">${v.toFixed(1)}</text>`);
    }

    const dots = points
      .map((p, i) => {
        const isLast = i === points.length - 1;
        return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p.value).toFixed(1)}" r="${isLast ? 5 : 3.5}" fill="${isLast ? '#ff5a3c' : '#ff5a3c'}" opacity="${isLast ? 1 : 0.85}"><title>${escapeHtml(p.label)}: ${p.value}${unit}</title></circle>`;
      })
      .join('');

    const labelEvery = points.length > 8 ? Math.ceil(points.length / 8) : 1;
    const xLabels = points
      .map((p, i) => {
        if (i % labelEvery !== 0 && i !== points.length - 1) return '';
        return `<text x="${xAt(i).toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="10" fill="#9aa1ad">${escapeHtml(p.label)}</text>`;
      })
      .join('');

    return `<div class="chart-wrap"><svg class="chart-svg" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      ${gridLines.join('')}
      <path d="${areaPath}" fill="#ff5a3c" opacity="0.08" />
      <path d="${linePath}" fill="none" stroke="#ff5a3c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      ${dots}
      ${xLabels}
    </svg></div>`;
  }

  /* ============================ Router ============================ */

  const RENDERERS = {
    dashboard: renderDashboard,
    registrar: renderRegistrar,
    exercicios: renderExercicios,
    treinos: renderTreinos,
    progressao: renderProgressao,
    medidas: renderMedidas
  };

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    RENDERERS[tab]();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  document.getElementById('tabbar').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    switchTab(btn.dataset.tab);
  });

  /* ============================ Dashboard ============================ */

  function renderDashboard() {
    const app = document.getElementById('app-content');
    const totalExercicios = state.exercises.length;
    const totalTreinos = state.sessions.length;

    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const treinosSemana = state.sessions.filter((s) => new Date(s.date + 'T00:00:00') >= oneWeekAgo).length;

    const sortedMeasurements = [...state.measurements].sort((a, b) => (a.date < b.date ? 1 : -1));
    const lastMeasurement = sortedMeasurements[0];
    const prevMeasurement = sortedMeasurements[1];
    let pesoTrend = '';
    if (lastMeasurement && lastMeasurement.peso != null && lastMeasurement.peso !== '') {
      if (prevMeasurement && prevMeasurement.peso != null && prevMeasurement.peso !== '') {
        const diff = num(lastMeasurement.peso) - num(prevMeasurement.peso);
        const sign = diff > 0 ? '+' : '';
        pesoTrend = ` (${sign}${diff.toFixed(1)}kg)`;
      }
    }

    const sortedSessions = [...state.sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
    const recent = sortedSessions.slice(0, 5);

    app.innerHTML = `
      <div class="section-title">Olá! 👋</div>
      <div class="section-sub">Aqui está o resumo da sua evolução</div>

      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-value">${totalTreinos}</div>
          <div class="stat-label">Treinos registrados</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${treinosSemana}</div>
          <div class="stat-label">Treinos nos últimos 7 dias</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${lastMeasurement && lastMeasurement.peso ? num(lastMeasurement.peso).toFixed(1) + 'kg' : '—'}</div>
          <div class="stat-label">Peso atual${pesoTrend}</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${totalExercicios}</div>
          <div class="stat-label">Exercícios cadastrados</div>
        </div>
      </div>

      <div class="btn-row">
        <button class="btn btn-primary" id="dash-btn-registrar">➕ Registrar treino</button>
        <button class="btn btn-ghost" id="dash-btn-medida">📏 Nova medida</button>
      </div>

      <div class="card" style="margin-top:18px;">
        <h3>🕓 Últimos treinos</h3>
        ${
          recent.length === 0
            ? '<div class="empty-state"><div class="big">🏋️</div>Nenhum treino registrado ainda.<br>Toque em "Registrar treino" para começar.</div>'
            : recent
                .map((s) => {
                  const routine = s.routineId ? getRoutineById(s.routineId) : null;
                  const numExercicios = s.entries.length;
                  return `<div class="list-item">
                    <div class="list-item-main">
                      <div class="list-item-title">${escapeHtml(routine ? routine.name : 'Treino livre')}</div>
                      <div class="list-item-sub">${formatDateBR(s.date)} · ${numExercicios} exercício${numExercicios === 1 ? '' : 's'}</div>
                    </div>
                  </div>`;
                })
                .join('')
        }
      </div>
    `;

    document.getElementById('dash-btn-registrar').addEventListener('click', () => switchTab('registrar'));
    document.getElementById('dash-btn-medida').addEventListener('click', () => switchTab('medidas'));
  }

  /* ============================ Exercícios ============================ */

  let exerciseEditingId = null;

  function renderExercicios() {
    const app = document.getElementById('app-content');
    const grouped = {};
    state.exercises.forEach((ex) => {
      if (!grouped[ex.group]) grouped[ex.group] = [];
      grouped[ex.group].push(ex);
    });

    const editing = exerciseEditingId ? getExerciseById(exerciseEditingId) : null;

    app.innerHTML = `
      <div class="section-title">Exercícios</div>
      <div class="section-sub">Cadastre os exercícios da sua biblioteca</div>

      <div class="card">
        <h3>${editing ? '✏️ Editar exercício' : '➕ Novo exercício'}</h3>
        <form id="form-exercicio">
          <div class="form-group">
            <label for="ex-nome">Nome do exercício</label>
            <input type="text" id="ex-nome" placeholder="Ex: Supino Reto" value="${editing ? escapeHtml(editing.name) : ''}" required>
          </div>
          <div class="form-group">
            <label for="ex-grupo">Grupo muscular</label>
            <select id="ex-grupo">
              ${MUSCLE_GROUPS.map((g) => `<option value="${g}" ${editing && editing.group === g ? 'selected' : ''}>${g}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="ex-notas">Notas (opcional)</label>
            <textarea id="ex-notas" placeholder="Execução, ajustes de aparelho, etc.">${editing ? escapeHtml(editing.notes || '') : ''}</textarea>
          </div>
          <div class="btn-row">
            <button type="submit" class="btn btn-primary">${editing ? 'Salvar alterações' : 'Adicionar exercício'}</button>
            ${editing ? '<button type="button" class="btn btn-ghost" id="ex-cancel">Cancelar</button>' : ''}
          </div>
        </form>
      </div>

      ${
        state.exercises.length === 0
          ? '<div class="empty-state"><div class="big">📋</div>Nenhum exercício cadastrado.</div>'
          : Object.keys(grouped)
              .sort()
              .map(
                (group) => `
            <div class="card">
              <h3>${group} <span class="tag">${grouped[group].length}</span></h3>
              ${grouped[group]
                .map(
                  (ex) => `
                <div class="list-item">
                  <div class="list-item-main">
                    <div class="list-item-title">${escapeHtml(ex.name)}</div>
                    ${ex.notes ? `<div class="list-item-sub">${escapeHtml(ex.notes)}</div>` : ''}
                  </div>
                  <div class="list-item-actions">
                    <button class="btn btn-ghost btn-sm" data-edit="${ex.id}">Editar</button>
                    <button class="btn btn-danger btn-sm" data-delete="${ex.id}">Excluir</button>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          `
              )
              .join('')
      }
    `;

    document.getElementById('form-exercicio').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('ex-nome').value.trim();
      const group = document.getElementById('ex-grupo').value;
      const notes = document.getElementById('ex-notas').value.trim();
      if (!name) return;

      if (editing) {
        editing.name = name;
        editing.group = group;
        editing.notes = notes;
        toast('Exercício atualizado!', 'success');
      } else {
        state.exercises.push({ id: uid(), name, group, notes });
        toast('Exercício adicionado!', 'success');
      }
      persist('exercises');
      exerciseEditingId = null;
      renderExercicios();
    });

    const cancelBtn = document.getElementById('ex-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', () => { exerciseEditingId = null; renderExercicios(); });

    app.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        exerciseEditingId = btn.dataset.edit;
        renderExercicios();
        document.getElementById('ex-nome').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    app.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!confirm('Excluir este exercício? Ele será removido da lista, mas o histórico de treinos já registrados é mantido.')) return;
        state.exercises = state.exercises.filter((e) => e.id !== btn.dataset.delete);
        persist('exercises');
        if (exerciseEditingId === btn.dataset.delete) exerciseEditingId = null;
        toast('Exercício excluído.');
        renderExercicios();
      });
    });
  }

  /* ============================ Treinos (Fichas) ============================ */

  let routineEditingId = null;
  let routineFormExercises = [];

  function renderTreinos() {
    const app = document.getElementById('app-content');
    const editing = routineEditingId ? getRoutineById(routineEditingId) : null;

    app.innerHTML = `
      <div class="section-title">Fichas de Treino</div>
      <div class="section-sub">Monte suas fichas (ex: Treino A, B, C) para agilizar o registro</div>

      <div class="card">
        <h3>${editing ? '✏️ Editar ficha' : '➕ Nova ficha'}</h3>
        <form id="form-treino">
          <div class="form-group">
            <label for="tr-nome">Nome da ficha</label>
            <input type="text" id="tr-nome" placeholder="Ex: Treino A - Peito/Tríceps" value="${editing ? escapeHtml(editing.name) : ''}" required>
          </div>

          <div class="form-group">
            <label>Adicionar exercício à ficha</label>
            <div class="form-row">
              <select id="tr-select-exercicio" class="select-plain" style="flex:2;">
                ${state.exercises.map((ex) => `<option value="${ex.id}">${escapeHtml(ex.name)}</option>`).join('') || '<option disabled>Cadastre exercícios primeiro</option>'}
              </select>
              <button type="button" id="tr-add-exercicio" class="btn btn-ghost" style="flex:1;">+ Adicionar</button>
            </div>
          </div>

          <div id="tr-exercicios-list"></div>

          <div class="btn-row">
            <button type="submit" class="btn btn-primary">${editing ? 'Salvar alterações' : 'Criar ficha'}</button>
            <button type="button" class="btn btn-ghost" id="tr-cancel">${editing ? 'Cancelar' : 'Limpar'}</button>
          </div>
        </form>
      </div>

      ${
        state.routines.length === 0
          ? '<div class="empty-state"><div class="big">📝</div>Nenhuma ficha cadastrada ainda.</div>'
          : state.routines
              .map(
                (r) => `
          <div class="card">
            <h3>${escapeHtml(r.name)}</h3>
            <div class="list-item-sub" style="margin-bottom:10px;">${r.exercises.length} exercício${r.exercises.length === 1 ? '' : 's'}</div>
            ${r.exercises
              .map((item) => {
                const ex = getExerciseById(item.exerciseId);
                return `<span class="tag" style="margin:0 6px 6px 0;">${ex ? escapeHtml(ex.name) : '(removido)'} · ${item.sets}x${item.reps}</span>`;
              })
              .join('')}
            <div class="btn-row">
              <button class="btn btn-ghost btn-sm" data-edit-routine="${r.id}">Editar</button>
              <button class="btn btn-danger btn-sm" data-delete-routine="${r.id}">Excluir</button>
            </div>
          </div>
        `
              )
              .join('')
      }
    `;

    renderRoutineExercisesList();

    document.getElementById('tr-add-exercicio').addEventListener('click', () => {
      const sel = document.getElementById('tr-select-exercicio');
      if (!sel.value) return;
      if (routineFormExercises.some((it) => it.exerciseId === sel.value)) {
        toast('Esse exercício já está na ficha.');
        return;
      }
      routineFormExercises.push({ exerciseId: sel.value, sets: 3, reps: 10 });
      renderRoutineExercisesList();
    });

    document.getElementById('form-treino').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('tr-nome').value.trim();
      if (!name) return;
      if (routineFormExercises.length === 0) {
        toast('Adicione ao menos um exercício à ficha.', 'danger');
        return;
      }
      const payload = routineFormExercises.map((it) => ({ ...it }));
      if (editing) {
        editing.name = name;
        editing.exercises = payload;
        toast('Ficha atualizada!', 'success');
      } else {
        state.routines.push({ id: uid(), name, exercises: payload });
        toast('Ficha criada!', 'success');
      }
      persist('routines');
      routineEditingId = null;
      routineFormExercises = [];
      renderTreinos();
    });

    document.getElementById('tr-cancel').addEventListener('click', () => {
      routineEditingId = null;
      routineFormExercises = [];
      renderTreinos();
    });

    app.querySelectorAll('[data-edit-routine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        routineEditingId = btn.dataset.editRoutine;
        const r = getRoutineById(routineEditingId);
        routineFormExercises = r ? r.exercises.map((it) => ({ ...it })) : [];
        renderTreinos();
        document.getElementById('tr-nome').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    app.querySelectorAll('[data-delete-routine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!confirm('Excluir esta ficha de treino?')) return;
        state.routines = state.routines.filter((r) => r.id !== btn.dataset.deleteRoutine);
        persist('routines');
        if (routineEditingId === btn.dataset.deleteRoutine) {
          routineEditingId = null;
          routineFormExercises = [];
        }
        toast('Ficha excluída.');
        renderTreinos();
      });
    });
  }

  function renderRoutineExercisesList() {
    const container = document.getElementById('tr-exercicios-list');
    if (!container) return;
    if (routineFormExercises.length === 0) {
      container.innerHTML = '<p class="field-hint" style="margin-bottom:12px;">Nenhum exercício adicionado à ficha ainda.</p>';
      return;
    }
    container.innerHTML = routineFormExercises
      .map((item, idx) => {
        const ex = getExerciseById(item.exerciseId);
        return `
        <div class="exercise-block">
          <div class="exercise-block-head">
            <span class="name">${ex ? escapeHtml(ex.name) : '(removido)'}</span>
            <button type="button" class="remove-set" data-remove-routine-ex="${idx}">✕</button>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Séries</label>
              <input type="number" min="1" value="${item.sets}" data-routine-ex-sets="${idx}">
            </div>
            <div class="form-group">
              <label>Repetições</label>
              <input type="number" min="1" value="${item.reps}" data-routine-ex-reps="${idx}">
            </div>
          </div>
        </div>`;
      })
      .join('');

    container.querySelectorAll('[data-remove-routine-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        routineFormExercises.splice(Number(btn.dataset.removeRoutineEx), 1);
        renderRoutineExercisesList();
      });
    });
    container.querySelectorAll('[data-routine-ex-sets]').forEach((input) => {
      input.addEventListener('input', () => {
        routineFormExercises[Number(input.dataset.routineExSets)].sets = Number(input.value) || 1;
      });
    });
    container.querySelectorAll('[data-routine-ex-reps]').forEach((input) => {
      input.addEventListener('input', () => {
        routineFormExercises[Number(input.dataset.routineExReps)].reps = Number(input.value) || 1;
      });
    });
  }

  /* ============================ Registrar Treino ============================ */

  let logForm = { date: todayISO(), routineId: '', entries: [] };

  function getExerciseHistory(exerciseId) {
    const rows = [];
    [...state.sessions]
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .forEach((s) => {
        s.entries
          .filter((e) => e.exerciseId === exerciseId && e.sets.length)
          .forEach((e) => {
            let maxWeight = -Infinity;
            let maxReps = 0;
            let volume = 0;
            e.sets.forEach((st) => {
              const w = num(st.weight);
              const r = num(st.reps);
              volume += w * r;
              if (w > maxWeight) {
                maxWeight = w;
                maxReps = r;
              }
            });
            rows.push({ date: s.date, maxWeight, maxReps, volume, sets: e.sets });
          });
      });
    return rows;
  }

  function getLastSetsForExercise(exerciseId, beforeDate) {
    const history = getExerciseHistory(exerciseId).filter((h) => h.date <= beforeDate || !beforeDate);
    return history.length ? history[history.length - 1] : null;
  }

  function buildEntryFromRoutineItem(item) {
    return {
      exerciseId: item.exerciseId,
      targetSets: item.sets,
      targetReps: item.reps,
      sets: Array.from({ length: item.sets }, () => ({ weight: '', reps: '' }))
    };
  }

  function renderRegistrar() {
    const app = document.getElementById('app-content');

    app.innerHTML = `
      <div class="section-title">Registrar Treino</div>
      <div class="section-sub">Anote as cargas e repetições de hoje</div>

      <div class="card">
        <div class="form-row">
          <div class="form-group">
            <label for="log-date">Data</label>
            <input type="date" id="log-date" value="${logForm.date}">
          </div>
          <div class="form-group">
            <label for="log-routine">Ficha</label>
            <select id="log-routine">
              <option value="">Treino livre (sem ficha)</option>
              ${state.routines.map((r) => `<option value="${r.id}" ${logForm.routineId === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label>Adicionar exercício avulso</label>
          <div class="form-row">
            <select id="log-select-exercicio" class="select-plain" style="flex:2;">
              ${state.exercises.map((ex) => `<option value="${ex.id}">${escapeHtml(ex.name)}</option>`).join('') || '<option disabled>Cadastre exercícios primeiro</option>'}
            </select>
            <button type="button" id="log-add-exercicio" class="btn btn-ghost" style="flex:1;">+ Adicionar</button>
          </div>
        </div>
      </div>

      <div id="log-exercises"></div>

      <button class="btn btn-primary btn-block" id="log-save">💾 Salvar treino</button>

      <div class="card" style="margin-top:24px;">
        <h3>📅 Histórico recente</h3>
        ${renderSessionHistoryList()}
      </div>
    `;

    renderLogExercises();

    document.getElementById('log-date').addEventListener('change', (e) => {
      logForm.date = e.target.value || todayISO();
    });

    document.getElementById('log-routine').addEventListener('change', (e) => {
      logForm.routineId = e.target.value;
      if (logForm.routineId) {
        const routine = getRoutineById(logForm.routineId);
        logForm.entries = routine ? routine.exercises.map(buildEntryFromRoutineItem) : [];
      } else {
        logForm.entries = [];
      }
      renderLogExercises();
    });

    document.getElementById('log-add-exercicio').addEventListener('click', () => {
      const sel = document.getElementById('log-select-exercicio');
      if (!sel.value) return;
      if (logForm.entries.some((e) => e.exerciseId === sel.value)) {
        toast('Esse exercício já está na lista.');
        return;
      }
      logForm.entries.push({ exerciseId: sel.value, targetSets: null, targetReps: null, sets: [{ weight: '', reps: '' }] });
      renderLogExercises();
    });

    document.getElementById('log-save').addEventListener('click', saveSession);

    attachHistoryHandlers();
  }

  function renderLogExercises() {
    const container = document.getElementById('log-exercises');
    if (!container) return;
    if (logForm.entries.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="big">🏋️</div>Selecione uma ficha ou adicione exercícios avulsos para começar.</div>';
      return;
    }

    container.innerHTML = logForm.entries
      .map((entry, ei) => {
        const ex = getExerciseById(entry.exerciseId);
        const last = getLastSetsForExercise(entry.exerciseId, logForm.date);
        const hint = last ? `Última vez (${formatDateBR(last.date)}): ${last.maxWeight}kg x ${last.maxReps}` : 'Primeira vez registrando este exercício';
        return `
        <div class="exercise-block">
          <div class="exercise-block-head">
            <div>
              <div class="name">${ex ? escapeHtml(ex.name) : '(removido)'}</div>
              <div class="field-hint">${hint}${entry.targetSets ? ` · Meta: ${entry.targetSets}x${entry.targetReps}` : ''}</div>
            </div>
            <button type="button" class="remove-set" data-remove-log-ex="${ei}" title="Remover exercício">🗑</button>
          </div>
          ${entry.sets
            .map(
              (st, si) => `
            <div class="set-row">
              <div class="set-num">${si + 1}ª</div>
              <input type="number" step="0.5" min="0" placeholder="Carga (kg)" value="${st.weight}" data-log-weight="${ei}:${si}">
              <input type="number" min="0" placeholder="Repetições" value="${st.reps}" data-log-reps="${ei}:${si}">
              <button type="button" class="remove-set" data-remove-log-set="${ei}:${si}" title="Remover série">✕</button>
            </div>
          `
            )
            .join('')}
          <button type="button" class="btn btn-ghost btn-sm" data-add-log-set="${ei}">+ Adicionar série</button>
        </div>`;
      })
      .join('');

    container.querySelectorAll('[data-log-weight]').forEach((input) => {
      input.addEventListener('input', () => {
        const [ei, si] = input.dataset.logWeight.split(':').map(Number);
        logForm.entries[ei].sets[si].weight = input.value;
      });
    });
    container.querySelectorAll('[data-log-reps]').forEach((input) => {
      input.addEventListener('input', () => {
        const [ei, si] = input.dataset.logReps.split(':').map(Number);
        logForm.entries[ei].sets[si].reps = input.value;
      });
    });
    container.querySelectorAll('[data-add-log-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ei = Number(btn.dataset.addLogSet);
        logForm.entries[ei].sets.push({ weight: '', reps: '' });
        renderLogExercises();
      });
    });
    container.querySelectorAll('[data-remove-log-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [ei, si] = btn.dataset.removeLogSet.split(':').map(Number);
        logForm.entries[ei].sets.splice(si, 1);
        if (logForm.entries[ei].sets.length === 0) logForm.entries[ei].sets.push({ weight: '', reps: '' });
        renderLogExercises();
      });
    });
    container.querySelectorAll('[data-remove-log-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        logForm.entries.splice(Number(btn.dataset.removeLogEx), 1);
        renderLogExercises();
      });
    });
  }

  function saveSession() {
    if (logForm.entries.length === 0) {
      toast('Adicione ao menos um exercício.', 'danger');
      return;
    }
    const entries = logForm.entries
      .map((entry) => ({
        exerciseId: entry.exerciseId,
        sets: entry.sets.filter((s) => String(s.weight).trim() !== '' || String(s.reps).trim() !== '').map((s) => ({ weight: num(s.weight), reps: num(s.reps) }))
      }))
      .filter((entry) => entry.sets.length > 0);

    if (entries.length === 0) {
      toast('Preencha ao menos uma série com carga ou repetições.', 'danger');
      return;
    }

    state.sessions.push({ id: uid(), date: logForm.date, routineId: logForm.routineId || null, entries });
    persist('sessions');
    toast('Treino salvo com sucesso! 💪', 'success');

    logForm = { date: todayISO(), routineId: '', entries: [] };
    renderRegistrar();
  }

  function renderSessionHistoryList() {
    const sorted = [...state.sessions].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 15);
    if (sorted.length === 0) {
      return '<div class="empty-state"><div class="big">📭</div>Nenhum treino registrado ainda.</div>';
    }
    return sorted
      .map((s) => {
        const routine = s.routineId ? getRoutineById(s.routineId) : null;
        return `<div class="list-item">
        <div class="list-item-main">
          <div class="list-item-title">${escapeHtml(routine ? routine.name : 'Treino livre')}</div>
          <div class="list-item-sub">${formatDateBR(s.date)} · ${s.entries.length} exercício${s.entries.length === 1 ? '' : 's'}</div>
        </div>
        <div class="list-item-actions">
          <button class="btn btn-danger btn-sm" data-delete-session="${s.id}">Excluir</button>
        </div>
      </div>`;
      })
      .join('');
  }

  function attachHistoryHandlers() {
    document.querySelectorAll('[data-delete-session]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!confirm('Excluir este registro de treino?')) return;
        state.sessions = state.sessions.filter((s) => s.id !== btn.dataset.deleteSession);
        persist('sessions');
        toast('Treino excluído.');
        renderRegistrar();
      });
    });
  }

  /* ============================ Progressão de Carga ============================ */

  let progressExerciseId = '';

  function renderProgressao() {
    const app = document.getElementById('app-content');

    const exercisesWithHistory = state.exercises.filter((ex) => getExerciseHistory(ex.id).length > 0);

    if (!progressExerciseId && exercisesWithHistory.length > 0) {
      progressExerciseId = exercisesWithHistory[0].id;
    }

    const history = progressExerciseId ? getExerciseHistory(progressExerciseId) : [];
    const chartPoints = history.map((h) => ({ label: formatDateShort(h.date), value: h.maxWeight }));

    let bestRow = null;
    history.forEach((h) => {
      if (!bestRow || h.maxWeight > bestRow.maxWeight) bestRow = h;
    });

    app.innerHTML = `
      <div class="section-title">Progressão de Carga</div>
      <div class="section-sub">Acompanhe a evolução das suas cargas por exercício</div>

      ${
        exercisesWithHistory.length === 0
          ? '<div class="empty-state"><div class="big">📈</div>Registre alguns treinos para ver sua evolução de carga aqui.</div>'
          : `
        <div class="card">
          <div class="form-group">
            <label for="prog-select">Exercício</label>
            <select id="prog-select">
              ${exercisesWithHistory.map((ex) => `<option value="${ex.id}" ${ex.id === progressExerciseId ? 'selected' : ''}>${escapeHtml(ex.name)}</option>`).join('')}
            </select>
          </div>
        </div>

        ${
          bestRow
            ? `<div class="stats-grid">
                <div class="stat-box">
                  <div class="stat-value">${bestRow.maxWeight}kg</div>
                  <div class="stat-label">Recorde pessoal (${bestRow.maxReps} reps)</div>
                </div>
                <div class="stat-box">
                  <div class="stat-value">${history[history.length - 1].maxWeight}kg</div>
                  <div class="stat-label">Última carga (${formatDateBR(history[history.length - 1].date)})</div>
                </div>
              </div>`
            : ''
        }

        <div class="card">
          <h3>📊 Carga máxima por sessão (kg)</h3>
          ${buildLineChart(chartPoints, { unit: 'kg' })}
        </div>

        <div class="card">
          <h3>🗂 Histórico detalhado</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Data</th><th>Carga máx.</th><th>Reps</th><th>Volume</th></tr></thead>
              <tbody>
                ${[...history]
                  .reverse()
                  .map(
                    (h) => `<tr>
                      <td>${formatDateBR(h.date)}</td>
                      <td>${h.maxWeight}kg ${h.maxWeight === bestRow.maxWeight ? '<span class="pr-badge">🏆 PR</span>' : ''}</td>
                      <td>${h.maxReps}</td>
                      <td>${h.volume.toFixed(0)}kg</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `
      }
    `;

    const sel = document.getElementById('prog-select');
    if (sel) {
      sel.addEventListener('change', () => {
        progressExerciseId = sel.value;
        renderProgressao();
      });
    }
  }

  /* ============================ Medidas Corporais ============================ */

  let measurementEditingId = null;
  let progressMeasureKey = 'peso';

  function renderMedidas() {
    const app = document.getElementById('app-content');
    const editing = measurementEditingId ? state.measurements.find((m) => m.id === measurementEditingId) : null;
    const sorted = [...state.measurements].sort((a, b) => (a.date < b.date ? 1 : -1));

    const seriesForKey = [...state.measurements]
      .filter((m) => m[progressMeasureKey] !== '' && m[progressMeasureKey] != null)
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((m) => ({ label: formatDateShort(m.date), value: num(m[progressMeasureKey]) }));

    const fieldMeta = MEASURE_FIELDS.find((f) => f.key === progressMeasureKey);

    app.innerHTML = `
      <div class="section-title">Medidas Corporais</div>
      <div class="section-sub">Acompanhe peso e medidas ao longo do tempo</div>

      <div class="card">
        <h3>${editing ? '✏️ Editar registro' : '➕ Nova medida'}</h3>
        <form id="form-medida">
          <div class="form-group">
            <label for="med-date">Data</label>
            <input type="date" id="med-date" value="${editing ? editing.date : todayISO()}" required>
          </div>
          <div class="form-row">
            ${MEASURE_FIELDS.slice(0, 2)
              .map((f) => `<div class="form-group"><label for="med-${f.key}">${f.label} (${f.unit})</label><input type="number" step="0.1" min="0" id="med-${f.key}" value="${editing && editing[f.key] != null ? editing[f.key] : ''}"></div>`)
              .join('')}
          </div>
          <div class="form-row">
            ${MEASURE_FIELDS.slice(2, 4)
              .map((f) => `<div class="form-group"><label for="med-${f.key}">${f.label} (${f.unit})</label><input type="number" step="0.1" min="0" id="med-${f.key}" value="${editing && editing[f.key] != null ? editing[f.key] : ''}"></div>`)
              .join('')}
          </div>
          <div class="form-row">
            ${MEASURE_FIELDS.slice(4, 7)
              .map((f) => `<div class="form-group"><label for="med-${f.key}">${f.label} (${f.unit})</label><input type="number" step="0.1" min="0" id="med-${f.key}" value="${editing && editing[f.key] != null ? editing[f.key] : ''}"></div>`)
              .join('')}
          </div>
          <div class="form-group">
            <label for="med-notas">Notas (opcional)</label>
            <textarea id="med-notas" placeholder="Observações">${editing ? escapeHtml(editing.notes || '') : ''}</textarea>
          </div>
          <div class="btn-row">
            <button type="submit" class="btn btn-primary">${editing ? 'Salvar alterações' : 'Adicionar medida'}</button>
            ${editing ? '<button type="button" class="btn btn-ghost" id="med-cancel">Cancelar</button>' : ''}
          </div>
        </form>
      </div>

      ${
        state.measurements.length > 0
          ? `
        <div class="card">
          <h3>📈 Evolução</h3>
          <div class="form-group">
            <label for="prog-measure-select">Métrica</label>
            <select id="prog-measure-select">
              ${MEASURE_FIELDS.map((f) => `<option value="${f.key}" ${f.key === progressMeasureKey ? 'selected' : ''}>${f.label}</option>`).join('')}
            </select>
          </div>
          ${buildLineChart(seriesForKey, { unit: fieldMeta ? fieldMeta.unit : '' })}
        </div>

        <div class="card">
          <h3>🗂 Histórico</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Data</th>${MEASURE_FIELDS.map((f) => `<th>${f.label}</th>`).join('')}<th></th></tr></thead>
              <tbody>
                ${sorted
                  .map(
                    (m) => `<tr>
                      <td>${formatDateBR(m.date)}</td>
                      ${MEASURE_FIELDS.map((f) => `<td>${m[f.key] != null && m[f.key] !== '' ? m[f.key] + f.unit : '—'}</td>`).join('')}
                      <td>
                        <button class="btn btn-ghost btn-sm" data-edit-medida="${m.id}">✏️</button>
                        <button class="btn btn-danger btn-sm" data-delete-medida="${m.id}">🗑</button>
                      </td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `
          : '<div class="empty-state"><div class="big">📏</div>Nenhuma medida registrada ainda.</div>'
      }
    `;

    document.getElementById('form-medida').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = document.getElementById('med-date').value || todayISO();
      const payload = { date, notes: document.getElementById('med-notas').value.trim() };
      MEASURE_FIELDS.forEach((f) => {
        const v = document.getElementById(`med-${f.key}`).value;
        payload[f.key] = v === '' ? '' : num(v);
      });

      if (editing) {
        Object.assign(editing, payload);
        toast('Medida atualizada!', 'success');
      } else {
        state.measurements.push({ id: uid(), ...payload });
        toast('Medida registrada!', 'success');
      }
      persist('measurements');
      measurementEditingId = null;
      renderMedidas();
    });

    const cancelBtn = document.getElementById('med-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', () => { measurementEditingId = null; renderMedidas(); });

    const measureSel = document.getElementById('prog-measure-select');
    if (measureSel) {
      measureSel.addEventListener('change', () => {
        progressMeasureKey = measureSel.value;
        renderMedidas();
      });
    }

    app.querySelectorAll('[data-edit-medida]').forEach((btn) => {
      btn.addEventListener('click', () => {
        measurementEditingId = btn.dataset.editMedida;
        renderMedidas();
        document.getElementById('med-date').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    app.querySelectorAll('[data-delete-medida]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!confirm('Excluir este registro de medida?')) return;
        state.measurements = state.measurements.filter((m) => m.id !== btn.dataset.deleteMedida);
        persist('measurements');
        if (measurementEditingId === btn.dataset.deleteMedida) measurementEditingId = null;
        toast('Medida excluída.');
        renderMedidas();
      });
    });
  }

  /* ============================ Backup / Restore ============================ */

  const backupModal = document.getElementById('backup-modal');
  document.getElementById('btn-backup').addEventListener('click', () => backupModal.classList.add('open'));
  document.getElementById('backup-close').addEventListener('click', () => backupModal.classList.remove('open'));
  backupModal.addEventListener('click', (e) => {
    if (e.target === backupModal) backupModal.classList.remove('open');
  });

  document.getElementById('btn-export').addEventListener('click', () => {
    const data = {
      exercises: state.exercises,
      routines: state.routines,
      sessions: state.sessions,
      measurements: state.measurements,
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meutreino-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('Backup exportado!', 'success');
  });

  document.getElementById('import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!confirm('Importar este backup vai substituir todos os dados atuais. Continuar?')) return;
        state.exercises = Array.isArray(data.exercises) ? data.exercises : [];
        state.routines = Array.isArray(data.routines) ? data.routines : [];
        state.sessions = Array.isArray(data.sessions) ? data.sessions : [];
        state.measurements = Array.isArray(data.measurements) ? data.measurements : [];
        persist('exercises');
        persist('routines');
        persist('sessions');
        persist('measurements');
        localStorage.setItem(DB_KEYS.seeded, '1');
        toast('Backup importado com sucesso!', 'success');
        backupModal.classList.remove('open');
        switchTab('dashboard');
      } catch (err) {
        toast('Arquivo inválido.', 'danger');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    if (!confirm('Isso vai apagar TODOS os seus dados (exercícios, fichas, treinos e medidas). Essa ação não pode ser desfeita. Confirmar?')) return;
    Object.values(DB_KEYS).forEach((k) => localStorage.removeItem(k));
    state.exercises = [];
    state.routines = [];
    state.sessions = [];
    state.measurements = [];
    seedIfNeeded();
    toast('Todos os dados foram apagados.');
    backupModal.classList.remove('open');
    switchTab('dashboard');
  });

  /* ============================ Init ============================ */

  seedIfNeeded();
  switchTab('dashboard');
})();
