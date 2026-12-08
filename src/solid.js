// FoldEngine — solid (already folded) 3D-print mesh: every facet becomes a thin slab, all fused together
(function (root) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // facets: [{pts:[[x,y,z]...] (convex, world), n:[nx,ny,nz]}] ; opts {size(mm), t(mm)}
  function slabs(facets, opts) {
    // scale to requested size (longest bounding-box side)
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    facets.forEach(f => f.pts.forEach(p => { for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } }));
    const ext = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1, sc = opts.size / ext;
    const t = opts.t, grow = t * 0.55;
    const out = [];
    facets.forEach(f => {
      let P = f.pts.map(p => mul(sub(p, mn), sc));
      const n = norm(f.n);
      // polygon area in its plane; make it CCW around n
      const c = P.reduce((a, p) => add(a, mul(p, 1 / P.length)), [0, 0, 0]);
      let ar = 0; for (let i = 0; i < P.length; i++) ar += dot(cross(sub(P[i], c), sub(P[(i + 1) % P.length], c)), n);
      if (Math.abs(ar) < 1e-4) return;
      if (ar < 0) P = P.slice().reverse();
      // grow every edge outward (so neighbours overlap at folds)
      const L = P.length, lines = [];
      for (let i = 0; i < L; i++) { const a = P[i], b = P[(i + 1) % L], d = norm(sub(b, a)), o = norm(cross(d, n)); lines.push({ p: add(a, mul(o, grow)), d }); }
      const G = [];
      for (let i = 0; i < L; i++) {
        const A = lines[(i - 1 + L) % L], B = lines[i];
        // intersect A.p + s A.d with B.p + u B.d in plane
        const w = sub(B.p, A.p), dd = cross(A.d, B.d), den = dot(dd, n);
        if (Math.abs(den) < 1e-9) { G.push(B.p); continue; }
        const s = dot(cross(w, B.d), n) / den; const q = add(A.p, mul(A.d, s));
        // limit mitre spikes on very sharp corners
        if (Math.hypot(...sub(q, P[i])) > grow * 4) G.push(add(P[i], mul(norm(sub(q, P[i])), grow * 4))); else G.push(q);
      }
      const top = G.map(p => add(p, mul(n, t / 2))), bot = G.map(p => sub(p, mul(n, t / 2)));
      out.push({ top, bot, n });
    });
    return out;
  }
  // closed triangle mesh of one slab (shared vertices): verts [top0..topN-1, bot0..botN-1]
  function slabMesh(s) {
    const N = s.top.length, verts = s.top.concat(s.bot), tris = [];
    for (let i = 1; i < N - 1; i++) { tris.push([0, i, i + 1]); tris.push([N, N + i + 1, N + i]); }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; tris.push([i, N + i, N + j]); tris.push([i, N + j, j]); }
    return { verts, tris };
  }
  // choose resting orientation: largest supported flat area facing down; returns rotation matrix (3x3 rows)
  function bestDown(facets) {
    const cands = [];
    facets.forEach(f => { const n = norm(f.n); [n, mul(n, -1)].forEach(d => { if (!cands.some(c => dot(c, d) > 0.999)) cands.push(d); }); });
    [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]].forEach(d => { if (!cands.some(c => dot(c, d) > 0.999)) cands.push(d); });
    let best = null;
    cands.slice(0, 400).forEach(d => {
      let mn = 1e9; facets.forEach(f => f.pts.forEach(p => { mn = Math.min(mn, dot(p, d) * -1); }));
      // area of facets lying on the support plane (dot(p,-d) == mn) with normal parallel to d
      let area = 0;
      facets.forEach(f => {
        const n = norm(f.n); if (Math.abs(dot(n, d)) < 0.995) return;
        if (!f.pts.every(p => Math.abs(-dot(p, d) - mn) < 0.02)) return;
        let a = [0, 0, 0]; for (let i = 1; i < f.pts.length - 1; i++) a = add(a, cross(sub(f.pts[i], f.pts[0]), sub(f.pts[i + 1], f.pts[0])));
        area += Math.hypot(...a) / 2;
      });
      if (!best || area > best.area + 1e-6) best = { d, area };
    });
    // rotation taking best.d to (0,0,-1)
    const a = norm(best.d), b = [0, 0, -1], v = cross(a, b), c = dot(a, b);
    if (Math.hypot(...v) < 1e-9) return c > 0 ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [[1, 0, 0], [0, -1, 0], [0, 0, -1]];
    const k = 1 / (1 + c), [x, y, z] = v;
    return [[1 - k * (y * y + z * z), k * x * y - z, k * x * z + y], [k * x * y + z, 1 - k * (x * x + z * z), k * y * z - x], [k * x * z - y, k * y * z + x, 1 - k * (x * x + y * y)]];
  }
  const rot = (R, p) => [dot(R[0], p), dot(R[1], p), dot(R[2], p)];
  function orient(facets) {
    const R = bestDown(facets);
    return facets.map(f => ({ pts: f.pts.map(p => rot(R, p)), n: rot(R, f.n) }));
  }
  // after building: overhang estimate (downward faces above the bed)
  function overhang(slabsArr, zmin) {
    let tot = 0, over = 0;
    slabsArr.forEach(s => { const n = s.n; [s.top, s.bot].forEach((P, k) => { const nn = k ? mul(n, -1) : n; let a = [0, 0, 0]; for (let i = 1; i < P.length - 1; i++) a = add(a, cross(sub(P[i], P[0]), sub(P[i + 1], P[0]))); const A = Math.hypot(...a) / 2; tot += A;
      if (nn[2] < -0.6 && P.some(p => p[2] > zmin + 0.6)) over += A; }); });
    return tot ? over / tot : 0;
  }
  function stlBinary(tris) { // tris: [[a,b,c]...] of [x,y,z]
    const buf = new ArrayBuffer(84 + tris.length * 50), dv = new DataView(buf);
    const h = 'FoldEngine folded model'; for (let i = 0; i < h.length; i++) dv.setUint8(i, h.charCodeAt(i));
    dv.setUint32(80, tris.length, true);
    tris.forEach((T, k) => { const o = 84 + k * 50, n = norm(cross(sub(T[1], T[0]), sub(T[2], T[0])));
      [n, T[0], T[1], T[2]].forEach((v, j) => v.forEach((x, c) => dv.setFloat32(o + j * 12 + c * 4, x, true))); });
    return new Uint8Array(buf);
  }
  // build: returns {stl, dims, tris, overhang, fused}
  async function build(facets, opts, manifoldLib) {
    const F = orient(facets);
    const S = slabs(F, opts);
    let zmin = 1e9, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    S.forEach(s => s.top.concat(s.bot).forEach(p => { for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } }));
    const off = [-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, opts.t / 2]; // support facets' plane -> bottom of their slab at z=0
    S.forEach(s => { s.top = s.top.map(p => add(p, off)); s.bot = s.bot.map(p => add(p, off)); });
    zmin = 0;
    let tris = [], fused = false;
    if (manifoldLib) {
      try {
        const { Manifold, Mesh } = manifoldLib;
        const parts = [];
        S.forEach(s => {
          const m = slabMesh(s);
          const mesh = new Mesh({ numProp: 3, vertProperties: new Float32Array(m.verts.flat()), triVerts: new Uint32Array(m.tris.flat()) });
          mesh.merge();
          try { const mf = new Manifold(mesh); if (!mf.isEmpty()) parts.push(mf); } catch (e) { /* skip degenerate */ }
        });
        let U = Manifold.union(parts);
        try { const T2 = U.trimByPlane([0, 0, 1], 0); U.delete(); U = T2; } catch (e) {}
        const g = U.getMesh();
        const vp = g.vertProperties, tv = g.triVerts, np = g.numProp;
        for (let i = 0; i < tv.length; i += 3) { const v = (k) => [vp[tv[i + k] * np], vp[tv[i + k] * np + 1], vp[tv[i + k] * np + 2]]; tris.push([v(0), v(1), v(2)]); }
        parts.forEach(p => p.delete()); U.delete();
        fused = true;
      } catch (e) { tris = []; fused = false; }
    }
    if (!fused) S.forEach(s => { const m = slabMesh(s); m.tris.forEach(t => tris.push(t.map(i => m.verts[i]))); });
    let tot = 0, over = 0;
    tris.forEach(T => { const c = cross(sub(T[1], T[0]), sub(T[2], T[0])), A = Math.hypot(...c) / 2; if (A < 1e-9) return; tot += A; const nz = c[2] / (2 * A); if (nz < -0.6 && Math.min(T[0][2], T[1][2], T[2][2]) > 0.9) over += A; });
    const ov = tot ? over / tot : 0;
    let b0 = [1e9, 1e9, 1e9], b1 = [-1e9, -1e9, -1e9]; tris.forEach(T => T.forEach(p => { for (let i = 0; i < 3; i++) { b0[i] = Math.min(b0[i], p[i]); b1[i] = Math.max(b1[i], p[i]); } }));
    return { stl: stlBinary(tris), dims: [b1[0] - b0[0], b1[1] - b0[1], b1[2] - Math.max(0, b0[2])], tris: tris.length, overhang: ov, fused };
  }
  const api = { build, slabs, orient };
  if (typeof module !== 'undefined') module.exports = api; else root.FoldSolid = api;
})(typeof window !== 'undefined' ? window : globalThis);
