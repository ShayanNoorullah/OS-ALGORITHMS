(() => {
  const $ = s => document.querySelector(s);
  const COLORS = ['#5b8cff', '#22c3a6', '#f5a524', '#ef5da8', '#9b7bff', '#34b4eb', '#f97362', '#8bc34a', '#e0b84c', '#4fd1c5'];
  const PRESETS = {
    'Textbook example (A–E)': { last: 20, p: [['A', 0, 3], ['B', 2, 6], ['C', 4, 4], ['D', 6, 5], ['E', 8, 2]] },
    'Short jobs arrive late': { last: 24, p: [['A', 0, 10], ['B', 1, 2], ['C', 3, 1], ['D', 4, 3], ['E', 6, 2]] },
    'All arrive together': { last: 18, p: [['A', 0, 6], ['B', 0, 2], ['C', 0, 5], ['D', 0, 1], ['E', 0, 4]] },
    'Aging priorities': { last: 20, aging: true, p: [['A', 0, 1], ['B', 1, 2], ['C', 2, 3]] }
  };
  const sel = $('#preset');
  sel.innerHTML = '<option value="">Load an example…</option>' + Object.keys(PRESETS).map(k => `<option>${k}</option>`).join('');
  let procs = PRESETS['Textbook example (A–E)'].p.map(x => x.slice());

  const pol = $('#policies');
  Object.entries(Sched.ALGOS).forEach(([id, a]) => {
    const d = document.createElement('div'); d.className = 'pol';
    d.innerHTML = `<label><input type="checkbox" data-id="${id}" ${id <= 5 ? 'checked' : ''}><b>${a.name}</b><small>${a.full}</small></label>` +
      (a.q ? `<span class="muted small">q</span><input type="number" min="1" max="20" value="${id == 2 ? 2 : 1}" data-q="${id}" aria-label="Quantum for ${a.name}">` : '');
    pol.appendChild(d);
  });

  function renderProcs() {
    $('#procs').innerHTML = procs.map((p, i) => `<tr>
      <td><input value="${p[0]}" maxlength="2" data-i="${i}" data-k="0" aria-label="Name"></td>
      <td><input type="number" min="0" value="${p[1]}" data-i="${i}" data-k="1" aria-label="Arrival"></td>
      <td><input type="number" min="1" value="${p[2]}" data-i="${i}" data-k="2" aria-label="Service or priority"></td>
      <td><button class="x" data-del="${i}" aria-label="Remove ${p[0]}">✕</button></td></tr>`).join('');
  }
  $('#procs').addEventListener('input', e => { const t = e.target; if (t.dataset.i == null) return; procs[t.dataset.i][t.dataset.k] = t.dataset.k == 0 ? t.value.trim() : +t.value; });
  $('#procs').addEventListener('click', e => { const d = e.target.dataset.del; if (d != null && procs.length > 1) { procs.splice(+d, 1); renderProcs(); } });
  $('#add').onclick = () => { if (procs.length >= 10) return; const last = procs[procs.length - 1]; const n = String.fromCharCode(65 + procs.length); procs.push([n, last ? last[1] + 1 : 0, 3]); renderProcs(); };
  sel.onchange = () => {
    const P = PRESETS[sel.value]; if (!P) return;
    procs = P.p.map(x => x.slice()); $('#last').value = P.last;
    pol.querySelectorAll('input[type=checkbox]').forEach(c => c.checked = P.aging ? c.dataset.id == 8 : c.dataset.id <= 5);
    renderProcs(); run(); sel.value = '';
  };
  pol.addEventListener('change', () => { const ag = pol.querySelector('[data-id="8"]').checked; $('#thService').textContent = ag ? 'Service / priority' : 'Service'; });

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function validate(last) {
    if (!(last >= 1 && last <= 200)) return 'Choose a simulation length between 1 and 200.';
    const names = new Set();
    for (let i = 0; i < procs.length; i++) {
      const [n, a, s] = procs[i];
      if (!n) return `Process ${i + 1} needs a name.`;
      if (names.has(n)) return `Two processes are named ${n}.`; names.add(n);
      if (!(Number.isInteger(a) && a >= 0)) return `${n}: arrival must be a whole number of 0 or more.`;
      if (!(Number.isInteger(s) && s >= 1)) return `${n}: service time must be at least 1.`;
      if (i && a < procs[i - 1][1]) return `Arrival times must be in order (${n} arrives before ${procs[i - 1][0]}).`;
    }
    const total = procs.reduce((x, p) => x + p[2], 0) + procs[0][1];
    return null;
  }

  function run() {
    const last = +$('#last').value, err = validate(last);
    $('#err').textContent = err || ''; if (err) return;
    const chosen = [...pol.querySelectorAll('input[type=checkbox]:checked')].map(c => +c.dataset.id);
    if (!chosen.length) { $('#err').textContent = 'Pick at least one policy.'; return; }
    const P = procs.map(([n, a, s]) => ({ n, a, s }));
    const results = chosen.map(id => {
      const A = Sched.ALGOS[id], q = A.q ? Math.max(1, +pol.querySelector(`[data-q="${id}"]`).value || 1) : 1;
      return { id, A, q, s: A.run(P, last, q) };
    });
    let html = '';
    const unfinished = r => r.s.fin.some((f, i) => !(f > 0));
    const nonAging = results.filter(r => !r.A.prio && !unfinished(r));
    if (nonAging.length > 1) {
      const rows = nonAging.map(r => ({ r, st: Sched.stats(P, r.s) }));
      const max = Math.max(...rows.map(x => x.st.meanTat)), best = Math.min(...rows.map(x => x.st.meanTat));
      html += `<section class="card result compare"><h3>Average turnaround time</h3><p class="muted small">Lower is better. Turnaround is finish time minus arrival time.</p><table>
        ${rows.map(({ r, st }) => `<tr><td>${label(r)}</td><td><div class="bar" style="width:${(st.meanTat / max * 100).toFixed(1)}%"></div></td>
        <td class="${st.meanTat === best ? 'best' : ''}">${st.meanTat.toFixed(2)}</td><td class="muted">norm ${st.meanNorm.toFixed(2)}</td></tr>`).join('')}</table></section>`;
    }
    for (const r of results) {
      html += `<section class="card result"><h3>${label(r)}</h3><p class="muted small">${r.A.full}${r.A.q ? `, quantum ${r.q}` : ''}</p><div class="gantt"><table>
        <thead><tr><th></th>${Array.from({ length: last }, (_, t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>
        ${P.map((p, i) => `<tr style="--c:${COLORS[i % COLORS.length]}"><th>${esc(p.n)}</th>${Array.from({ length: last }, (_, t) => { const c = r.s.tl[t][i]; return `<td class="${c === '*' ? 'r' : c === '.' ? 'w' : ''}" title="t=${t}: ${c === '*' ? 'running' : c === '.' ? 'waiting' : '—'}"></td>`; }).join('')}</tr>`).join('')}
        </tbody></table></div>`;
      if (r.A.prio) html += `<p class="muted small">Aging runs processes forever by priority, so it has no finish times. The third number of each process is its starting priority.</p>`;
      else if (unfinished(r)) html += `<p class="err small">Some processes don't finish before time ${last}. Increase the simulation length to see their statistics.</p>`;
      else {
        const st = Sched.stats(P, r.s);
        html += `<table class="stats"><thead><tr><th>Process</th><th>Arrival</th><th>Service</th><th>Finish</th><th>Turnaround</th><th>Normalized</th></tr></thead><tbody>
          ${st.rows.map(x => `<tr><td>${esc(x.name)}</td><td>${x.a}</td><td>${x.s}</td><td>${x.fin}</td><td>${x.tat}</td><td>${x.norm.toFixed(2)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Mean</td><td></td><td></td><td></td><td>${st.meanTat.toFixed(2)}</td><td>${st.meanNorm.toFixed(2)}</td></tr></tfoot></table>`;
      }
      html += '</section>';
    }
    $('#out').innerHTML = html;
  }
  const label = r => r.A.name + (r.A.q && !r.A.prio ? `-${r.q}` : '');
  $('#run').onclick = run;
  renderProcs(); run();
})();
