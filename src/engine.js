// FoldEngine core — flat-fold simulator with 3D rigid facets.
// Each facet: CP polygon (paper coordinates) + rigid transform (R 3x3, t 3).
(function (root) {
  const EPS = 1e-7;
  let DZ = 0.0045; // layer spacing (setDZ for print builds)
  const ORIGINS = new Map();

  // ---------- small vector helpers ----------
  const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mulMV = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
  const mulMM = (A, B) => {
    const C = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
    return C;
  };
  const transp = (R) => [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
  const I3 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function rotAxis(u, th) { // Rodrigues
    const [x, y, z] = u, c = Math.cos(th), s = Math.sin(th), C = 1 - c;
    return [c + x * x * C, x * y * C - z * s, x * z * C + y * s,
      y * x * C + z * s, c + y * y * C, y * z * C - x * s,
      z * x * C - y * s, z * y * C + x * s, c + z * z * C];
  }
  const area2 = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const centroid2 = (P) => {
    let A = 0, cx = 0, cy = 0;
    for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; const c = p[0] * q[1] - q[0] * p[1]; A += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; }
    if (Math.abs(A) < 1e-14) { let x = 0, y = 0; P.forEach(p => { x += p[0]; y += p[1]; }); return [x / P.length, y / P.length]; }
    return [cx / (3 * A), cy / (3 * A)];
  };
  function pointInPoly(pt, P, tol) {
    tol = tol || 1e-9; // convex polygons, any orientation
    let sgn = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const c = cross2(sub2(b, a), sub2(pt, a)) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
      if (Math.abs(c) <= tol) continue;
      const s = c > 0 ? 1 : -1;
      if (sgn === 0) sgn = s; else if (s !== sgn) return false;
    }
    return true;
  }

  // ---------- facets ----------
  let NEXT = 1;
  function makeFacet(cp, R, t) { return { id: NEXT++, cp: cp.map(p => p.slice()), R: R.slice(), t: t.slice(), pR: R.slice(), pt: t.slice(), hint: null, lift: 0 }; }
  function clone(f) { return { tags: f.tags ? f.tags.slice() : [], id: f.id, cp: f.cp.map(p => p.slice()), R: f.R.slice(), t: f.t.slice(), pR: f.R.slice(), pt: f.t.slice(), hint: null, lift: 0, parent: f.id }; }
  const W = (f, uv) => { const v = mulMV(f.R, [uv[0], uv[1], 0]); return [v[0] + f.t[0], v[1] + f.t[1], v[2] + f.t[2]]; };
  const worldPoly = (f) => f.cp.map(p => W(f, p));
  const toCP = (f, x, y) => { const dx = x - f.t[0], dy = y - f.t[1]; const R = f.R; return [R[0] * dx + R[3] * dy, R[1] * dx + R[4] * dy]; };
  const zOf = (f) => f.t[2];
  const isFlat = (f) => Math.abs(Math.abs(f.R[8]) - 1) < 1e-6;

  function splitPoly(P, p0, d) { // split by line p0 + s d
    const sd = P.map(p => cross2(d, sub2(p, p0)));
    const L = [], Rr = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], da = sd[i], db = sd[(i + 1) % P.length];
      if (da >= -EPS) L.push(a);
      if (da <= EPS) Rr.push(a);
      if ((da > EPS && db < -EPS) || (da < -EPS && db > EPS)) {
        const s = da / (da - db);
        const q = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
        L.push(q); Rr.push(q);
      }
    }
    return [L, Rr];
  }
  const dedupe = (P) => { const o = []; P.forEach(p => { const l = o[o.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 1e-9) o.push(p); }); if (o.length > 1 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) < 1e-9) o.pop(); return o; };

  // split facet f by a world line (flat facets only); returns [f] or [a,b]
  function splitFacetWorld(f, p, d) {
    const c0 = toCP(f, p[0], p[1]), c1 = toCP(f, p[0] + d[0], p[1] + d[1]);
    const cd = sub2(c1, c0);
    let has = 0;
    f.cp.forEach(q => { const s = cross2(cd, sub2(q, c0)); if (s > 1e-6) has |= 1; else if (s < -1e-6) has |= 2; });
    if (has !== 3) return [f];
    const [A, B] = splitPoly(f.cp, c0, cd).map(dedupe);
    if (A.length < 3 || B.length < 3 || Math.abs(area2(A)) < 1e-9 || Math.abs(area2(B)) < 1e-9) return [f];
    const fa = Object.assign(clone(f), { id: NEXT++, cp: A }); ORIGINS.set(fa.id, f.id);
    const fb = Object.assign(clone(f), { id: NEXT++, cp: B }); ORIGINS.set(fb.id, f.id);
    fa.pR = f.pR.slice(); fa.pt = f.pt.slice(); fb.pR = f.pR.slice(); fb.pt = f.pt.slice();
    return [fa, fb];
  }
  function splitFacetCP(f, c0, cd) {
    let has = 0;
    f.cp.forEach(q => { const s = cross2(cd, sub2(q, c0)); if (s > 1e-6) has |= 1; else if (s < -1e-6) has |= 2; });
    if (has !== 3) return [f];
    const [A, B] = splitPoly(f.cp, c0, cd).map(dedupe);
    if (A.length < 3 || B.length < 3 || Math.abs(area2(A)) < 1e-9 || Math.abs(area2(B)) < 1e-9) return [f];
    const fa = Object.assign(clone(f), { id: NEXT++, cp: A }); fa.pR = f.pR.slice(); fa.pt = f.pt.slice(); ORIGINS.set(fa.id, f.id);
    const fb = Object.assign(clone(f), { id: NEXT++, cp: B }); fb.pR = f.pR.slice(); fb.pt = f.pt.slice(); ORIGINS.set(fb.id, f.id);
    return [fa, fb];
  }

  // CP adjacency: share a collinear overlapping edge segment
  function sharesEdge(f, g) {
    const A = f.cp, B = g.cp;
    for (let i = 0; i < A.length; i++) {
      const a0 = A[i], a1 = A[(i + 1) % A.length];
      const d = sub2(a1, a0), L = Math.hypot(d[0], d[1]); if (L < 1e-9) continue;
      for (let j = 0; j < B.length; j++) {
        const b0 = B[j], b1 = B[(j + 1) % B.length];
        if (Math.abs(cross2(d, sub2(b0, a0))) / L > 1e-6 || Math.abs(cross2(d, sub2(b1, a0))) / L > 1e-6) continue;
        const s0 = ((b0[0] - a0[0]) * d[0] + (b0[1] - a0[1]) * d[1]) / L, s1 = ((b1[0] - a0[0]) * d[0] + (b1[1] - a0[1]) * d[1]) / L;
        const lo = Math.max(0, Math.min(s0, s1)), hi = Math.min(L, Math.max(s0, s1));
        if (hi - lo > 1e-6) return true;
      }
    }
    return false;
  }

  function sharedEdge(f, g) { // returns CP segment [p,q] of overlap
    const A = f.cp, B = g.cp;
    for (let i = 0; i < A.length; i++) {
      const a0 = A[i], a1 = A[(i + 1) % A.length];
      const d = sub2(a1, a0), L = Math.hypot(d[0], d[1]); if (L < 1e-9) continue;
      for (let j = 0; j < B.length; j++) {
        const b0 = B[j], b1 = B[(j + 1) % B.length];
        if (Math.abs(cross2(d, sub2(b0, a0))) / L > 1e-6 || Math.abs(cross2(d, sub2(b1, a0))) / L > 1e-6) continue;
        const s0 = ((b0[0] - a0[0]) * d[0] + (b0[1] - a0[1]) * d[1]) / L, s1 = ((b1[0] - a0[0]) * d[0] + (b1[1] - a0[1]) * d[1]) / L;
        const lo = Math.max(0, Math.min(s0, s1)), hi = Math.min(L, Math.max(s0, s1));
        if (hi - lo > 1e-6) return [[a0[0] + d[0] * lo / L, a0[1] + d[1] * lo / L], [a0[0] + d[0] * hi / L, a0[1] + d[1] * hi / L]];
      }
    }
    return null;
  }
  // ---------- state & ops ----------
  function initState(paper) {
    NEXT = 1;
    const hw = paper && paper.hw || 1, hh = paper && paper.hh || 1;
    return { facets: [makeFacet([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], I3(), [0, 0, 0])] };
  }
  // scissors: remove every layer on the side of the line containing o.side
  function opCut(state, o) {
    startOp(state);
    const A = resolvePt(state, o.line[0]), B = resolvePt(state, o.line[1]);
    const p = [A[0], A[1]], d = norm3([B[0] - A[0], B[1] - A[1], 0]).slice(0, 2);
    const S = resolvePt(state, o.side);
    const s = cross2(d, sub2([S[0], S[1]], p)) > 0 ? 1 : -1;
    const out = [];
    state.facets.forEach(f => splitFacetWorld(f, p, d).forEach(x => out.push(x)));
    const keep = out.filter(f => { const c = centroid2(worldPoly(f).map(q => [q[0], q[1]])); return cross2(d, sub2(c, p)) * s <= 1e-9; });
    if (keep.length === out.length) throw new Error('nothing moves: cut');
    if (!keep.length) throw new Error('nothing left');
    state.facets = keep;
    state.meta = { p: p.slice(), d: d.slice(), mode: 'cut', side: s };
  }
  function cpWorld(state, uv) {
    for (const f of state.facets) if (pointInPoly(uv, f.cp, 1e-7)) return W(f, uv);
    // fallback: nearest vertex
    let best = null, bd = 1e9;
    state.facets.forEach(f => f.cp.forEach(p => { const d = Math.hypot(p[0] - uv[0], p[1] - uv[1]); if (d < bd) { bd = d; best = W(f, p); } }));
    return best;
  }
  function resolvePt(state, P) {
    if (Array.isArray(P)) return [P[0], P[1], 0];
    if (P.cp) return cpWorld(state, P.cp);
    if (P.mid) { const a = resolvePt(state, P.mid[0]), b = resolvePt(state, P.mid[1]); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }
    if (P.lerp) { const a = resolvePt(state, P.lerp[0]), b = resolvePt(state, P.lerp[1]), s = P.lerp[2]; return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; }
    if (P.refl) { // reflect point across line
      const p = resolvePt(state, P.refl[0]), a = resolvePt(state, P.refl[1]), b = resolvePt(state, P.refl[2]);
      const d = norm3([b[0] - a[0], b[1] - a[1], 0]); const v = [p[0] - a[0], p[1] - a[1]]; const k = v[0] * d[0] + v[1] * d[1];
      return [a[0] + 2 * k * d[0] - v[0], a[1] + 2 * k * d[1] - v[1], p[2]];
    }
    throw new Error('bad point');
  }
  function clipConvex(P, Q) { // Sutherland-Hodgman, both CCW
    let out = P;
    for (let i = 0; i < Q.length && out.length; i++) {
      const a = Q[i], b = Q[(i + 1) % Q.length], inp = out; out = [];
      const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      for (let j = 0; j < inp.length; j++) {
        const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
        if (sp >= 0) out.push(p);
        if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
      }
    }
    return out;
  }
  function renormZ(state) {
    if (!state.facets.every(isFlat)) return;
    const F = state.facets.map(f => { let P = worldPoly(f).map(q => [q[0], q[1]]); if (area2(P) < 0) P = P.reverse();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; P.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      return { f, P, z: f.t[2], bb: [x0, x1, y0, y1], lv: 0 }; });
    F.sort((a, b) => a.z - b.z);
    for (let i = 0; i < F.length; i++) {
      const A = F[i]; let lv = 0;
      for (let j = 0; j < i; j++) {
        const B = F[j];
        if (B.lv + 1 <= lv) continue;
        if (B.z > A.z - 1e-9 && B.z < A.z + 1e-9) continue; // same level: never stacked
        if (A.bb[0] > B.bb[1] - 1e-7 || B.bb[0] > A.bb[1] - 1e-7 || A.bb[2] > B.bb[3] - 1e-7 || B.bb[2] > A.bb[3] - 1e-7) continue;
        const C = clipConvex(A.P, B.P);
        if (C.length >= 3 && Math.abs(area2(C)) > 1e-6) lv = B.lv + 1;
      }
      // facets sharing the same original z keep the same level as their peers (computed independently is fine)
      A.lv = lv;
    }
    F.forEach(x => { x.f.t[2] = x.lv * DZ; });
  }
  function startOp(state) { // snapshot previous transforms
    state.facets = state.facets.map(f => { const g = clone(f); g.id = f.id; g.parent = f.parent; return g; });
  }

  // reflect facet across horizontal world axis (p,d) at height zA
  function reflectFacet(f, p, d, zA) {
    const u = norm3([d[0], d[1], 0]);
    const M = rotAxis(u, Math.PI);
    const a = [p[0], p[1], zA];
    f.R = mulMM(M, f.R);
    const v = mulMV(M, [f.t[0] - a[0], f.t[1] - a[1], f.t[2] - a[2]]);
    f.t = [v[0] + a[0], v[1] + a[1], v[2] + a[2]];
    // snap
    f.R = f.R.map(x => Math.abs(x) < 1e-12 ? 0 : x);
  }

  function selectMoving(state, p, d, s, sel) {
    const side = (f) => { const c = centroid2(worldPoly(f).map(q => [q[0], q[1]])); return cross2(d, sub2(c, p)) * s > 1e-9; };
    const cand = state.facets.filter(side);
    if (!sel || sel === 'all') return cand;
    if (typeof sel === 'function') return cand.filter(f => { const c = centroid2(f.cp); return sel(c, f, W(f, c)); });
    if (sel.pick) {
      const pt = resolvePt(state, sel.pick);
      const hits = cand.filter(f => pointInPoly([pt[0], pt[1]], worldPoly(f).map(q => [q[0], q[1]]), 1e-7));
      if (!hits.length) throw new Error('pick missed');
      hits.sort((a, b) => zOf(b) - zOf(a));
      const start = sel.from === 'bottom' ? hits[hits.length - 1] : hits[sel.index || 0];
      const inC = new Set([start]); const q = [start];
      const pool = sel.within ? cand.filter(f => sel.within(centroid2(f.cp), f) || f === start) : cand;
      const lines = [[p, d]].concat((sel.noCross || []).map(([a, b]) => { const A = resolvePt(state, a), B = resolvePt(state, b); const dd = norm3([B[0] - A[0], B[1] - A[1], 0]); return [[A[0], A[1]], [dd[0], dd[1]]]; }));
      const onLine = (f, g) => { // is the shared edge on a blocking line?
        const se = sharedEdge(f, g); if (!se) return false;
        return lines.some(([lp, ld]) => se.every(uv => { const w = W(f, uv); return Math.abs(cross2(ld, sub2([w[0], w[1]], lp))) < 1e-6; }));
      };
      while (q.length) { const f = q.pop(); pool.forEach(g => { if (!inC.has(g) && sharesEdge(f, g) && !onLine(f, g)) { inC.add(g); q.push(g); } }); }
      if (sel.union) cand.forEach(f => { const c = centroid2(f.cp); if (sel.union(c, f, W(f, c))) inC.add(f); });
      return [...inC];
    }
    throw new Error('bad selection');
  }

  function underSet(state, moving, u) {
    if (typeof u === 'function') return state.facets.filter(g => !moving.has(g) && u(centroid2(g.cp), g));
    const out = [];
    u.pts.forEach(pt => {
      const hits = state.facets.filter(g => !moving.has(g) && pointInPoly(pt, worldPoly(g).map(q => [q[0], q[1]]), 1e-7));
      hits.sort((a, b) => zOf(b) - zOf(a)); if (hits[0]) out.push(hits[0]);
    });
    if (!out.length) throw new Error('under: nothing');
    return out;
  }
  // generic fold: opts {line:[A,B], side:P, sel, mode, under}
  function opFold(state, o) {
    startOp(state);
    const A = resolvePt(state, o.line[0]), B = resolvePt(state, o.line[1]);
    const p = [A[0], A[1]], d = norm3([B[0] - A[0], B[1] - A[1], 0]).slice(0, 2);
    const S = resolvePt(state, o.side);
    const s = cross2(d, sub2([S[0], S[1]], p)) > 0 ? 1 : -1;
    // split all crossed facets
    const orig = state.facets;
    let pieces = [];
    const originOf = new Map();
    orig.forEach(f => { const r = splitFacetWorld(f, p, d); r.forEach(x => originOf.set(x, f)); pieces.push(...r); });
    state.facets = pieces;
    const moving = new Set(selectMoving(state, p, d, s, o.sel));
    if (!moving.size) throw new Error('nothing moves: ' + (o.dbg || ''));
    // un-split facets whose pieces don't move
    const byOrig = new Map();
    pieces.forEach(x => { const f = originOf.get(x); if (!byOrig.has(f)) byOrig.set(f, []); byOrig.get(f).push(x); });
    const out = [];
    byOrig.forEach((arr, f) => { if (arr.length > 1 && !arr.some(x => moving.has(x))) out.push(f); else out.push(...arr); });
    state.facets = out;
    const mv = out.filter(x => moving.has(x));
    const zs = state.facets.map(zOf), zTop = Math.max(...zs), zBot = Math.min(...zs);
    const mz = mv.map(zOf), mMax = Math.max(...mz), mMin = Math.min(...mz), mid = (mMax + mMin) / 2, rng = Math.max(mMax - mMin, 1e-9);
    const mode = o.mode || 'valley';
    state.meta = { p: p.slice(), d: d.slice(), mode, side: s };
    const axisUp = [d[0] * s, d[1] * s, 0]; // positive rotation about this lifts moving side
    mv.forEach(f => {
      const z = zOf(f); let zn, sw = 1;
      if (mode === 'valley') zn = zTop + DZ + (mMax - z);
      else if (mode === 'mountain') { zn = zBot - DZ - (z - mMin); sw = -1; }
      else if (mode === 'tuck') { // go just under the facets selected by o.under
        const U = underSet(state, moving, o.under);
        const zr = Math.min(...U.map(zOf));
        zn = zr - 0.1 * DZ - 0.8 * DZ * (z - mMin) / rng;
      } else if (mode === 'tuckOver') { // just above facets o.over (lands inside a pocket)
        const U = state.facets.filter(g => !moving.has(g) && o.over(centroid2(g.cp), g));
        const zr = Math.max(...U.map(zOf));
        zn = zr + 0.1 * DZ + 0.8 * DZ * (mMax - z) / rng;
      } else if (mode === 'reverse') { zn = mid - (z - mid) * 0.5; sw = z >= mid ? -1 : 1; }
      else if (mode === 'outside') { zn = z >= mid ? mMin - DZ - (z - mid) : mMax + DZ + (mid - z); sw = z >= mid ? 1 : -1; }
      reflectFacet(f, p, d, (z + zn) / 2);
      f.hint = [axisUp[0] * sw, axisUp[1] * sw, 0];
      if (o.tag) f.tags = (f.tags || []).concat([o.tag]);
    });
    renormZ(state);
  }
  function opUnfold(state, prevFacets) {
    // revert to transforms before last op (keeping splits)
    const nf = state.facets.map(f => { const g = clone(f); g.id = f.id; g.parent = f.parent; g.R = f.pR.slice(); g.t = f.pt.slice(); g.pR = f.R.slice(); g.pt = f.t.slice(); g.hint = f.hint ? f.hint.map(x => -x) : null; return g; });
    state.facets = nf;
  }
  function opTurn(state, o) {
    startOp(state);
    const ax = (o && o.axis) || 'y';
    let xmin = 1e9, xmax = -1e9, ymin = 1e9, ymax = -1e9;
    state.facets.forEach(f => worldPoly(f).forEach(q => { xmin = Math.min(xmin, q[0]); xmax = Math.max(xmax, q[0]); ymin = Math.min(ymin, q[1]); ymax = Math.max(ymax, q[1]); }));
    const c = [o && o.cx != null ? o.cx : 0, o && o.cy != null ? o.cy : 0, 0];
    const u = ax === 'y' ? [0, 1, 0] : [1, 0, 0];
    const M = rotAxis(u, Math.PI);
    state.facets.forEach(f => { f.R = mulMM(M, f.R).map(x => Math.abs(x) < 1e-12 ? 0 : x); const v = mulMV(M, [f.t[0] - c[0], f.t[1] - c[1], f.t[2]]); f.t = [v[0] + c[0], v[1] + c[1], v[2]]; f.hint = u; });
    renormZ(state);
  }
  function opRotate(state, o) {
    startOp(state);
    const c = o.center ? resolvePt(state, o.center) : [0, 0, 0];
    const M = rotAxis([0, 0, 1], o.deg * Math.PI / 180);
    state.facets.forEach(f => { f.R = mulMM(M, f.R).map(x => Math.abs(x) < 1e-12 ? 0 : x); const v = mulMV(M, [f.t[0] - c[0], f.t[1] - c[1], f.t[2]]); f.t = [v[0] + c[0], v[1] + c[1], v[2]]; f.hint = [0, 0, Math.sign(o.deg) || 1]; });
  }
  function opShift(state, o) { // translate whole model (for recentring)
    startOp(state);
    state.facets.forEach(f => { f.t = [f.t[0] + o.dx, f.t[1] + o.dy, f.t[2]]; });
  }
  // 3D hinge rotation (non-flat). axis through A,B (resolved in 3D), selection fn(cpCentroid)
  function opPose(state, o) {
    startOp(state);
    const A = resolvePt3(state, o.line[0]), B = resolvePt3(state, o.line[1]);
    const u = norm3([B[0] - A[0], B[1] - A[1], B[2] - A[2]]);
    const M = rotAxis(u, o.deg * Math.PI / 180);
    state.facets.forEach(f => {
      const cc = centroid2(f.cp);
      if (!o.sel(cc, f, W(f, cc))) return;
      f.R = mulMM(M, f.R);
      const v = mulMV(M, [f.t[0] - A[0], f.t[1] - A[1], f.t[2] - A[2]]);
      f.t = [v[0] + A[0], v[1] + A[1], v[2] + A[2]];
      f.hint = o.deg >= 0 ? u : u.map(x => -x);
    });
  }
  function resolvePt3(state, P) {
    if (Array.isArray(P)) return [P[0], P[1], P[2] || 0];
    if (P.cp) { // pick facet containing (prefer one that `near` facet)
      for (const f of state.facets) if (pointInPoly(P.cp, f.cp, 1e-7)) return W(f, P.cp);
    }
    return resolvePt(state, P);
  }
  // split facets along CP lines (crease marks, no motion)
  function opCrease(state, o) {
    startOp(state);
    o.lines.forEach(([u1, v1, u2, v2]) => {
      const c0 = [u1, v1], cd = [u2 - u1, v2 - v1];
      const out = []; state.facets.forEach(f => out.push(...splitFacetCP(f, c0, cd))); state.facets = out;
    });
  }
  // collapse from crease pattern: lines [[u1,v1,u2,v2,folded?]], root {cp, map:[[cp,world]x3]}, rank fn
  function opCollapse(state, o) {
    startOp(state);
    o.lines.forEach(([u1, v1, u2, v2]) => {
      const c0 = [u1, v1], cd = [u2 - u1, v2 - v1];
      const out = []; state.facets.forEach(f => out.push(...splitFacetCP(f, c0, cd))); state.facets = out;
    });
    const folded = o.lines.filter(l => l[4]);
    const onFolded = (f, g) => { // shared edge lies on a folded line?
      const A = f.cp;
      for (let i = 0; i < A.length; i++) {
        const a0 = A[i], a1 = A[(i + 1) % A.length];
        if (!g.cp.some(q => Math.hypot(q[0] - a0[0], q[1] - a0[1]) < 1e-7) || !g.cp.some(q => Math.hypot(q[0] - a1[0], q[1] - a1[1]) < 1e-7)) {
          // allow partial overlap via sharesEdge on this edge
        }
        for (const l of folded) {
          const d = [l[2] - l[0], l[3] - l[1]], L = Math.hypot(d[0], d[1]);
          if (Math.abs(cross2(d, sub2(a0, [l[0], l[1]]))) / L < 1e-6 && Math.abs(cross2(d, sub2(a1, [l[0], l[1]]))) / L < 1e-6 && edgeShared(a0, a1, g)) return l;
        }
      }
      return null;
    };
    const edgeShared = (a0, a1, g) => {
      const d = sub2(a1, a0), L = Math.hypot(d[0], d[1]);
      for (let j = 0; j < g.cp.length; j++) {
        const b0 = g.cp[j], b1 = g.cp[(j + 1) % g.cp.length];
        if (Math.abs(cross2(d, sub2(b0, a0))) / L > 1e-6 || Math.abs(cross2(d, sub2(b1, a0))) / L > 1e-6) continue;
        const s0 = ((b0[0] - a0[0]) * d[0] + (b0[1] - a0[1]) * d[1]) / L, s1 = ((b1[0] - a0[0]) * d[0] + (b1[1] - a0[1]) * d[1]) / L;
        if (Math.min(L, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1)) > 1e-6) return true;
      }
      return false;
    };
    // root 2D affine from 3 point pairs
    const [[c0, w0], [c1, w1], [c2, w2]] = o.root;
    const e1 = sub2(c1, c0), e2 = sub2(c2, c0), f1 = sub2(w1, w0), f2 = sub2(w2, w0);
    const det = cross2(e1, e2);
    // M * e = f  -> M = F E^-1
    const Ei = [e2[1] / det, -e2[0] / det, -e1[1] / det, e1[0] / det];
    const a = f1[0] * Ei[0] + f2[0] * Ei[2], b = f1[0] * Ei[1] + f2[0] * Ei[3], c = f1[1] * Ei[0] + f2[1] * Ei[2], dd = f1[1] * Ei[1] + f2[1] * Ei[3];
    const tx = w0[0] - (a * c0[0] + b * c0[1]), ty = w0[1] - (c * c0[0] + dd * c0[1]);
    const M2 = new Map();
    const rootF = state.facets.find(f => pointInPoly(o.rootPt, f.cp));
    M2.set(rootF, [a, b, c, dd, tx, ty]);
    const q = [rootF];
    while (q.length) {
      const f = q.shift(); const m = M2.get(f);
      state.facets.forEach(g => {
        if (M2.has(g) || !sharesEdge(f, g)) return;
        const l = onFolded(f, g);
        if (!l) { M2.set(g, m.slice()); q.push(g); return; }
        // reflection across CP line l: x' = Ref x + k
        const d = norm3([l[2] - l[0], l[3] - l[1], 0]);
        const r = [2 * d[0] * d[0] - 1, 2 * d[0] * d[1], 2 * d[0] * d[1], 2 * d[1] * d[1] - 1];
        const p0 = [l[0], l[1]];
        const k = [p0[0] - (r[0] * p0[0] + r[1] * p0[1]), p0[1] - (r[2] * p0[0] + r[3] * p0[1])];
        // m ∘ (r,k)
        const na = m[0] * r[0] + m[1] * r[2], nb = m[0] * r[1] + m[1] * r[3], nc = m[2] * r[0] + m[3] * r[2], nd = m[2] * r[1] + m[3] * r[3];
        const ntx = m[0] * k[0] + m[1] * k[1] + m[4], nty = m[2] * k[0] + m[3] * k[1] + m[5];
        M2.set(g, [na, nb, nc, nd, ntx, nty]); q.push(g);
      });
    }
    state.facets.forEach(f => {
      const m = M2.get(f); if (!m) throw new Error('collapse: unreached facet');
      const s = Math.sign(m[0] * m[3] - m[1] * m[2]);
      f.R = [m[0], m[1], 0, m[2], m[3], 0, 0, 0, s];
      f.t = [m[4], m[5], o.rank(centroid2(f.cp), f) * DZ];
      f.hint = null;
    });
    renormZ(state);
  }

  // ---------- run a model: keyframes ----------
  // returns {frames:[facets...], steps:[{from,to}]}
  function build(model) {
    const st = initState(model.paper);
    const frames = [snap(st.facets)];
    const metas = [null];
    const steps = [];
    model.steps.forEach((step, si) => {
      const from = frames.length - 1;
      const ops = step.ops || [];
      // group ops into phases: op.with=true (or step.merge) joins previous phase
      const groups = [];
      ops.forEach((o, i) => { if (i > 0 && (step.merge || o.with)) groups[groups.length - 1].push(o); else groups.push([o]); });
      groups.forEach((g, gi) => {
        const tmp = [frames[frames.length - 1]]; let gmeta = null;
        g.forEach((o, oi) => {
          try { applyOp(st, o); } catch (e) { e.message = `${model.id} step ${si + 1} group ${gi + 1} op ${oi + 1}: ` + e.message; throw e; }
          tmp.push(snap(st.facets));
          if (st.meta && !gmeta) gmeta = st.meta;
        });
        metas.push(gmeta);
        if (tmp.length === 2) { frames.push(tmp[1]); return; }
        const fin = tmp[tmp.length - 1].map(f => Object.assign({}, f));
        const byId = tmp.map(fr => new Map(fr.map(f => [f.id, f])));
        fin.forEach(f => {
          let k = tmp.length - 1, cur = f, h = f.hint;
          while (k > 0) { const par = cur.src; k--; cur = byId[k].get(par); if (!cur) throw new Error('lineage'); if (!h && k > 0) h = cur.hint; }
          f.pR = cur.R.slice(); f.pt = cur.t.slice();
          f.hint = step.hint || h || null; f.lift = 1;
        });
        frames.push(fin);
      });
      steps.push({ from, to: frames.length - 1 });
    });
    return { frames, steps, metas };
  }
  function snap(facets) {
    return facets.map(f => ({ id: f.id, src: f._src != null ? f._src : f.id, cp: f.cp, R: f.R.slice(), t: f.t.slice(), pR: f.pR.slice(), pt: f.pt.slice(), hint: f.hint, lift: f.lift || 0 }));
  }
  function applyOp(st, o) {
    st.meta = null;
    const before = new Set(st.facets.map(f => f.id));
    const t = o.type;
    if (t === 'fold') opFold(st, o);
    else if (t === 'unfold') opUnfold(st);
    else if (t === 'turn') opTurn(st, o);
    else if (t === 'rotate') opRotate(st, o);
    else if (t === 'shift') opShift(st, o);
    else if (t === 'pose') opPose(st, o);
    else if (t === 'crease') opCrease(st, o);
    else if (t === 'collapse') opCollapse(st, o);
    else if (t === 'cut') opCut(st, o);
    else throw new Error('unknown op ' + t);
    st.facets.forEach(f => {
      let x = f.id, g = 0;
      while (!before.has(x) && ORIGINS.has(x) && g++ < 200) x = ORIGINS.get(x);
      f._src = before.has(x) ? x : f.id;
    });
  }

  // ---------- interpolation (screw motion) ----------
  function interp(f, t) {
    if (t <= 0) return { R: f.pR, t: f.pt };
    if (t >= 1) return { R: f.R, t: f.t };
    const R0 = f.pR, t0 = f.pt, R1 = f.R, t1 = f.t;
    const Rd = mulMM(R1, transp(R0));
    const Rt0 = mulMV(Rd, t0);
    const td = [t1[0] - Rt0[0], t1[1] - Rt0[1], t1[2] - Rt0[2]];
    const tr = Rd[0] + Rd[4] + Rd[8];
    let th = Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2)));
    let lift = 0;
    if (th < 1e-6) {
      return { R: R0, t: [t0[0] + td[0] * 0 + (t1[0] - t0[0]) * t, t0[1] + (t1[1] - t0[1]) * t, t0[2] + (t1[2] - t0[2]) * t + (f.lift ? 0.06 * Math.sin(Math.PI * t) * Math.min(1, Math.hypot(t1[0] - t0[0], t1[1] - t0[1])) : 0)] };
    }
    let u;
    if (th < Math.PI - 1e-4) {
      u = norm3([Rd[7] - Rd[5], Rd[2] - Rd[6], Rd[3] - Rd[1]]);
    } else {
      const B = [(Rd[0] + 1) / 2, (Rd[4] + 1) / 2, (Rd[8] + 1) / 2];
      let k = B[0] > B[1] ? (B[0] > B[2] ? 0 : 2) : (B[1] > B[2] ? 1 : 2);
      const col = [(Rd[k] + (k === 0 ? 1 : 0)) / 2, (Rd[3 + k] + (k === 1 ? 1 : 0)) / 2, (Rd[6 + k] + (k === 2 ? 1 : 0)) / 2];
      u = norm3(col);
      th = Math.PI;
    }
    const s = dot3(td, u);
    const w = [td[0] - s * u[0], td[1] - s * u[1], td[2] - s * u[2]];
    const ct = 1 / Math.tan(th / 2);
    const uw = cross3(u, w);
    const a = [0.5 * (w[0] + ct * uw[0]), 0.5 * (w[1] + ct * uw[1]), 0.5 * (w[2] + ct * uw[2])];
    if (th >= Math.PI - 1e-4) {
      if (f.hint && dot3(f.hint, u) < 0) u = u.map(x => -x);
      else if (!f.hint) {
        const c = W({ R: R0, t: t0 }, centroid2(f.cp));
        const v = cross3(u, [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
        if (v[2] < 0) u = u.map(x => -x);
      }
    }
    // recompute s with possibly flipped u (s along axis, sign follows u)
    const s2 = dot3(td, u);
    if (Math.abs(u[2]) > 0.9 && f.lift) lift = 0.05 * Math.sin(Math.PI * t) * (th / Math.PI);
    const M = rotAxis(u, th * t);
    const v = mulMV(M, [t0[0] - a[0], t0[1] - a[1], t0[2] - a[2]]);
    return { R: mulMM(M, R0), t: [v[0] + a[0] + s2 * t * u[0], v[1] + a[1] + s2 * t * u[1], v[2] + a[2] + s2 * t * u[2] + lift] };
  }

  // ---------- crease pattern (for printing) ----------
  function creasePattern(res) {
    const rec = []; // {a,b,type,k}
    const key = (a, b) => [a, b];
    for (let k = 1; k < res.frames.length; k++) {
      const fr = res.frames[k];
      const bb = fr.map(f => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; f.cp.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); return [x0, x1, y0, y1]; });
      for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) {
        const A = bb[i], B = bb[j];
        if (A[0] > B[1] + 1e-7 || B[0] > A[1] + 1e-7 || A[2] > B[3] + 1e-7 || B[2] > A[3] + 1e-7) continue;
        const f = fr[i], g = fr[j], se = sharedEdge(f, g); if (!se) continue;
        const nf = [f.R[2], f.R[5], f.R[8]], ng = [g.R[2], g.R[5], g.R[8]];
        if (dot3(nf, ng) > Math.cos(8 * Math.PI / 180)) continue; // not folded here
        const m = W(f, [(se[0][0] + se[1][0]) / 2, (se[0][1] + se[1][1]) / 2]);
        const cg = W(g, centroid2(g.cp));
        const side = dot3([cg[0] - m[0], cg[1] - m[1], cg[2] - m[2]], nf);
        rec.push({ a: se[0], b: se[1], type: side > 0 ? 'V' : 'M', k });
      }
    }
    const fin = res.frames[res.frames.length - 1];
    const segs = [];
    for (let i = 0; i < fin.length; i++) for (let j = i + 1; j < fin.length; j++) {
      const se = sharedEdge(fin[i], fin[j]); if (!se) continue;
      const d = sub2(se[1], se[0]), L = Math.hypot(d[0], d[1]);
      let best = null;
      rec.forEach(r => {
        if (Math.abs(cross2(d, sub2(r.a, se[0]))) / L > 1e-6 || Math.abs(cross2(d, sub2(r.b, se[0]))) / L > 1e-6) return;
        const s0 = ((r.a[0] - se[0][0]) * d[0] + (r.a[1] - se[0][1]) * d[1]) / L, s1 = ((r.b[0] - se[0][0]) * d[0] + (r.b[1] - se[0][1]) * d[1]) / L;
        if (Math.min(L, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1)) < 1e-6) return;
        if (!best || r.k > best.k) best = r;
      });
      segs.push({ a: se[0], b: se[1], type: best ? best.type : 'F', fi: i, gi: j });
    }
    return { facets: fin.map(f => f.cp), segs };
  }

  const api = { creasePattern, sharedEdge, setDZ: (v) => { DZ = v; }, getDZ: () => DZ, DZ, build, interp, worldPoly, W, centroid2, area2, pointInPoly, initState, applyOp, snap, cpWorld, resolvePt };
  if (typeof module !== 'undefined') module.exports = api; else root.FoldEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
