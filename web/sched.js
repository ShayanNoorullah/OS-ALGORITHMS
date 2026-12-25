// Port of the repo's main.cpp scheduling policies. Each returns {timeline[t][p], finish[], name}.
(function (g) {
  function make(procs, last) {
    const n = procs.length;
    return { n, last, tl: Array.from({ length: last }, () => Array(n).fill(' ')), fin: Array(n).fill(0) };
  }
  function fillWait(s, procs) {
    for (let i = 0; i < s.n; i++) for (let k = procs[i].a; k < s.fin[i]; k++) if (k < s.last && s.tl[k][i] !== '*') s.tl[k][i] = '.';
  }
  // min-heap on [key, idx] pairs, matching std::priority_queue<pair,greater>
  class PQ { constructor() { this.h = []; } get size() { return this.h.length; }
    push(x) { const h = this.h; h.push(x); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (cmp(h[p], h[i]) <= 0) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
    top() { return this.h[0]; }
    pop() { const h = this.h, t = h[0], e = h.pop(); if (h.length) { h[0] = e; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < h.length && cmp(h[l], h[m]) < 0) m = l; if (r < h.length && cmp(h[r], h[m]) < 0) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; } }
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
  const set = (s, t, p, c) => { if (t < s.last) s.tl[t][p] = c; };

  function fcfs(P, last) {
    const s = make(P, last); let time = P[0].a;
    P.forEach((p, i) => { s.fin[i] = time + p.s; for (let j = time; j < s.fin[i]; j++) set(s, j, i, '*'); for (let j = p.a; j < time; j++) set(s, j, i, '.'); time += p.s; });
    return s;
  }
  function rr(P, last, Q) {
    const s = make(P, last), q = []; let j = 0;
    if (P[0].a === 0) { q.push([0, P[0].s]); j++; }
    let cq = Q;
    const arrive = t => { while (j < s.n && P[j].a === t) { q.push([j, P[j].s]); j++; } };
    for (let t = 0; t < last; t++) {
      if (q.length) {
        const f = q[0]; f[1]--; const pi = f[0], rem = f[1]; cq--; set(s, t, pi, '*'); arrive(t + 1);
        if (cq === 0 && rem === 0) { s.fin[pi] = t + 1; cq = Q; q.shift(); }
        else if (cq === 0) { q.shift(); q.push([pi, rem]); cq = Q; }
        else if (rem === 0) { s.fin[pi] = t + 1; q.shift(); cq = Q; }
      }
      arrive(t + 1);
    }
    fillWait(s, P); return s;
  }
  function spn(P, last) {
    const s = make(P, last), pq = new PQ(); let j = 0;
    for (let i = 0; i < last; i++) {
      while (j < s.n && P[j].a <= i) { pq.push([P[j].s, j]); j++; }
      if (pq.size) {
        const [, pi] = pq.pop(); const p = P[pi];
        for (let t = p.a; t < i; t++) set(s, t, pi, '.');
        for (let t = i; t < i + p.s; t++) set(s, t, pi, '*');
        s.fin[pi] = i + p.s; i = i + p.s - 1;
      }
    }
    return s;
  }
  function srt(P, last) {
    const s = make(P, last), pq = new PQ(); let j = 0;
    for (let i = 0; i < last; i++) {
      while (j < s.n && P[j].a === i) { pq.push([P[j].s, j]); j++; }
      if (pq.size) { const [rem, pi] = pq.pop(); set(s, i, pi, '*'); if (rem === 1) s.fin[pi] = i + 1; else pq.push([rem - 1, pi]); }
    }
    fillWait(s, P); return s;
  }
  function hrrn(P, last) {
    const s = make(P, last); let pres = [], j = 0;
    for (let t = 0; t < last; t++) {
      while (j < s.n && P[j].a <= t) { pres.push({ i: j, rr: 1, done: 0 }); j++; }
      pres.forEach(x => { x.rr = ((t - P[x.i].a) + P[x.i].s) / P[x.i].s; });
      pres = pres.map((x, k) => [x, k]).sort((a, b) => b[0].rr - a[0].rr || a[1] - b[1]).map(x => x[0]); // stable like typical std::sort on small n
      if (pres.length) {
        const x = pres[0], pi = x.i;
        while (t < last && x.done !== P[pi].s) { set(s, t, pi, '*'); t++; x.done++; }
        t--; pres.shift(); s.fin[pi] = t + 1;
      }
    }
    fillWait(s, P); return s;
  }
  function fb1(P, last) {
    const s = make(P, last), pq = new PQ(), rem = {}; let j = 0;
    if (P[0].a === 0) { pq.push([0, 0]); rem[0] = P[0].s; j++; }
    const arrive = t => { while (j < s.n && P[j].a === t) { pq.push([0, j]); rem[j] = P[j].s; j++; } };
    for (let t = 0; t < last; t++) {
      if (pq.size) {
        const [lv, pi] = pq.pop(); arrive(t + 1); rem[pi]--; set(s, t, pi, '*');
        if (rem[pi] === 0) s.fin[pi] = t + 1; else pq.push([pq.size >= 1 ? lv + 1 : lv, pi]);
      }
      arrive(t + 1);
    }
    fillWait(s, P); return s;
  }
  function fb2i(P, last) {
    const s = make(P, last), pq = new PQ(), rem = {}; let j = 0;
    if (P[0].a === 0) { pq.push([0, 0]); rem[0] = P[0].s; j++; }
    const arrive = t => { while (j < s.n && P[j].a <= t) { pq.push([0, j]); rem[j] = P[j].s; j++; } };
    for (let t = 0; t < last; t++) {
      if (pq.size) {
        const [lv, pi] = pq.pop(); arrive(t + 1);
        let cq = Math.pow(2, lv), tmp = t;
        while (cq && rem[pi]) { cq--; rem[pi]--; set(s, tmp++, pi, '*'); }
        if (rem[pi] === 0) s.fin[pi] = tmp; else pq.push([pq.size >= 1 ? lv + 1 : lv, pi]);
        t = tmp - 1;
      }
      arrive(t + 1);
    }
    fillWait(s, P); return s;
  }
  function aging(P, last, Q) {
    const s = make(P, last); let v = [], j = 0, cur = -1;
    for (let t = 0; t < last; t++) {
      while (j < s.n && P[j].a <= t) { v.push([P[j].s, j, 0]); j++; }
      v.forEach(x => { if (x[1] === cur) { x[2] = 0; x[0] = P[cur].s; } else { x[0]++; x[2]++; } });
      v.sort((a, b) => a[0] === b[0] ? b[2] - a[2] : b[0] - a[0]);
      cur = v[0][1]; let cq = Q;
      while (cq-- && t < last) { set(s, t, cur, '*'); t++; }
      t--;
    }
    // Aging never finishes a process: every arrived process waits until the end of the timeline.
    s.fin = s.fin.map(() => last); fillWait(s, P); s.fin = s.fin.map(() => NaN); return s;
  }
  const ALGOS = {
    1: { name: 'FCFS', full: 'First Come First Serve', run: fcfs },
    2: { name: 'RR', full: 'Round Robin', run: rr, q: true },
    3: { name: 'SPN', full: 'Shortest Process Next', run: spn },
    4: { name: 'SRT', full: 'Shortest Remaining Time', run: srt },
    5: { name: 'HRRN', full: 'Highest Response Ratio Next', run: hrrn },
    6: { name: 'FB-1', full: 'Feedback, q = 1', run: fb1 },
    7: { name: 'FB-2i', full: 'Feedback, q = 2ⁱ', run: fb2i },
    8: { name: 'Aging', full: 'Aging (priorities)', run: aging, q: true, prio: true }
  };
  function stats(P, s) {
    const rows = P.map((p, i) => { const tat = s.fin[i] - p.a; return { name: p.n, a: p.a, s: p.s, fin: s.fin[i], tat, norm: tat / p.s }; });
    const mean = k => rows.reduce((x, r) => x + r[k], 0) / rows.length;
    return { rows, meanTat: mean('tat'), meanNorm: mean('norm') };
  }
  function parse(text) {
    const L = text.trim().split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    const op = L[0], pol = L[1].split(',').map(x => { const [id, q] = x.split('-'); return { id: +id, q: q ? +q : 1 }; });
    const last = +L[2], n = +L[3], P = L.slice(4, 4 + n).map(l => { const [nm, a, s] = l.split(','); return { n: nm, a: +a, s: +s }; });
    return { op, pol, last, P };
  }
  // Text output identical to the C++ program, used for testing against /testcases.
  function render(text) {
    const { op, pol, last, P } = parse(text); let out = '';
    const f2 = x => (x >= 10 ? '' : ' ') + x.toFixed(2), d3 = x => String(x).padStart(3);
    for (const { id, q } of pol) {
      const A = ALGOS[id], s = A.run(P, last, q);
      if (op === 'trace') {
        out += { 1: 'FCFS  ', 2: `RR-${q}  `, 3: 'SPN   ', 4: 'SRT   ', 5: 'HRRN  ', 6: 'FB-1  ', 7: 'FB-2i ', 8: 'Aging ' }[id];
        for (let i = 0; i <= last; i++) out += (i % 10) + ' ';
        out += '\n' + '-'.repeat(48) + '\n';
        P.forEach((p, i) => { out += p.n + '     |'; for (let t = 0; t < last; t++) out += s.tl[t][i] + '|'; out += ' \n'; });
        out += '-'.repeat(48) + '\n';
      } else {
        const st = stats(P, s);
        out += (id === 2 ? `RR-${q}` : ['', 'FCFS', 'RR-', 'SPN', 'SRT', 'HRRN', 'FB-1', 'FB-2i', 'AGING'][id]) + '\n';
        out += 'Process    ' + P.map(p => `|  ${p.n}  `).join('') + '|\n';
        out += 'Arrival    ' + P.map(p => `|${d3(p.a)}  `).join('') + '|\n';
        out += 'Service    |' + P.map(p => `${d3(p.s)}  |`).join('') + ' Mean|\n';
        out += 'Finish     ' + st.rows.map(r => `|${d3(r.fin)}  `).join('') + '|-----|\n';
        out += 'Turnaround |' + st.rows.map(r => `${d3(r.tat)}  |`).join('') + f2(st.meanTat) + '|\n';
        out += 'NormTurn   |' + st.rows.map(r => f2(r.norm) + '|').join('') + f2(st.meanNorm) + '|\n';
      }
      out += '\n';
    }
    return out;
  }
  g.Sched = { ALGOS, stats, parse, render };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Sched;
