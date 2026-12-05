/* Millimetre geometry and an orthogonal export lattice. No raster-size assumptions. */
(function (root) {
  "use strict";
  const mod = (x, n) => ((x % n) + n) % n;
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const EXPORT_PRESETS = [
    { name: "small", dpi: 72 },
    { name: "medium", dpi: 150 },
    { name: "large", dpi: 300 },
  ];
  function rationalAngle(degrees) {
    let best = { p: 0, q: 1, error: Infinity };
    const radians = (degrees * Math.PI) / 180;
    for (let p = -80; p <= 80; p++)
      for (let q = -80; q <= 80; q++) {
        if ((!p && !q) || gcd(p, q) !== 1) continue;
        const a = Math.atan2(p, q),
          error = Math.abs(
            Math.atan2(Math.sin(a - radians), Math.cos(a - radians)),
          );
        if (
          (error <= Math.PI / 1800 &&
            (best.error > Math.PI / 1800 ||
              Math.hypot(p, q) < Math.hypot(best.p, best.q))) ||
          (error < best.error && best.error > Math.PI / 1800)
        )
          best = { p, q, error };
      }
    return { ...best, degrees: (Math.atan2(best.p, best.q) * 180) / Math.PI };
  }
  function bezout(a, b) {
    let r0 = Math.abs(a),
      r1 = Math.abs(b),
      s0 = 1,
      s1 = 0,
      t0 = 0,
      t1 = 1;
    while (r1) {
      const q = Math.floor(r0 / r1);
      [r0, r1] = [r1, r0 - q * r1];
      [s0, s1] = [s1, s0 - q * s1];
      [t0, t1] = [t1, t0 - q * t1];
    }
    return { g: r0, s: s0 * Math.sign(a), t: t0 * Math.sign(b) };
  }
  function hermite(u, v) {
    const D = Math.abs(u.i * v.j - u.j * v.i),
      { g, s, t } = bezout(u.j, v.j);
    const a = Math.round(D / g),
      d = g,
      b = mod(u.i * s + v.i * t, a);
    return { a, b, d, count: D };
  }
  function canonical(i, j, h) {
    const row = mod(j, h.d),
      column = mod(i - Math.floor(j / h.d) * h.b, h.a);
    return row * h.a + column;
  }
  function config(state) {
    const tile = state.tiles[0],
      W = Math.min(tile.width, tile.height) + state.gap,
      L = Math.max(tile.width, tile.height) + state.gap;
    const rotation = rationalAngle(state.angle),
      { p, q } = rotation,
      count = state.tiles.length;
    let denominator = 1,
      numerator = 0,
      basisCount = 2,
      kx,
      ky;
    if (state.pattern === "running") {
      let error = Infinity;
      for (let d = 1; d <= 100; d++) {
        const n = Math.round((state.offset / 100) * d),
          e = Math.abs(state.offset / 100 - n / d);
        if (e < error - 1e-8) {
          error = e;
          denominator = d;
          numerator = n;
        }
      }
      const H = denominator * W;
      kx = lcm(L / gcd(q, L), H / gcd(p, H));
      ky = lcm(L / gcd(p, L), H / gcd(q, H));
      basisCount = denominator;
    } else {
      kx = lcm((2 * L) / gcd(q - p, 2 * L), (2 * W) / gcd(q + p, 2 * W));
      ky = lcm((2 * L) / gcd(p + q, 2 * L), (2 * W) / gcd(p - q, 2 * W));
    }
    let U = { x: q * kx, y: -p * kx },
      V = { x: p * ky, y: q * ky };
    const baseWidth = Math.hypot(U.x, U.y),
      baseHeight = Math.hypot(V.x, V.y);
    function toBasis(vector) {
      return state.pattern === "running"
        ? {
            i: Math.round(vector.x / L),
            j: Math.round(vector.y / (denominator * W)),
          }
        : {
            i: Math.round((vector.x + vector.y) / (2 * L)),
            j: Math.round((vector.x - vector.y) / (2 * W)),
          };
    }
    const baseH = hermite(toBasis(U), toBasis(V)),
      needed = Math.max(1, Math.ceil(count / (baseH.count * basisCount)));
    // Keep every material and prefer a compact, nearly square block, without
    // forcing the physical repeat to be square or changing tile dimensions.
    let choice = { x: 1, y: needed, score: Infinity };
    for (let x = 1; x <= needed; x++) {
      const y = Math.ceil(needed / x),
        aspect = (baseWidth * x) / (baseHeight * y);
      const score = x * y * (1 + 0.15 * Math.abs(Math.log(aspect)));
      if (score < choice.score) choice = { x, y, score };
    }
    U = { x: U.x * choice.x, y: U.y * choice.x };
    V = { x: V.x * choice.y, y: V.y * choice.y };
    const h = hermite(toBasis(U), toBasis(V));
    return {
      W,
      L,
      count,
      rotation,
      denominator,
      numerator,
      U,
      V,
      h,
      basisCount,
      cellCount: h.count * basisCount,
      widthMm: Math.hypot(U.x, U.y),
      heightMm: Math.hypot(V.x, V.y),
      state,
    };
  }
  function locate(x, y, c) {
    if (c.state.pattern === "running") {
      const row = Math.floor(y / c.W),
        phase = mod(row, c.denominator),
        shift = (phase * c.L * c.numerator) / c.denominator,
        col = Math.floor((x - shift) / c.L);
      return {
        x: mod(x - shift, c.L),
        y: mod(y, c.W),
        width: c.L,
        height: c.W,
        a: col,
        b: Math.floor(row / c.denominator),
        phase,
        vertical: false,
      };
    }
    const i0 = Math.floor((x + y) / (2 * c.L));
    for (let i = i0; i >= i0 - 1; i--) {
      let j = -Math.floor((y - i * c.L) / c.W),
        tx = x - i * c.L - j * c.W,
        ty = y - i * c.L + j * c.W;
      if (tx >= 0 && tx < c.L && ty >= 0 && ty < c.W)
        return {
          x: tx,
          y: ty,
          width: c.L,
          height: c.W,
          a: i,
          b: j,
          vertical: false,
        };
      j = Math.floor((x - i * c.L - c.L + c.W) / c.W);
      tx = x - i * c.L - j * c.W - c.L + c.W;
      ty = y - i * c.L + j * c.W - c.W;
      if (tx >= 0 && tx < c.W && ty >= 0 && ty < c.L)
        return {
          x: tx,
          y: ty,
          width: c.W,
          height: c.L,
          a: i,
          b: j,
          vertical: true,
        };
    }
    return null;
  }
  function tileIndex(cell, c) {
    return mod(
      canonical(cell.a, cell.b, c.h) * c.basisCount +
        (c.state.pattern === "running" ? cell.phase : Number(cell.vertical)),
      c.count,
    );
  }
  function eachCell(c, visit) {
    for (let j = 0; j < c.h.d; j++)
      for (let i = 0; i < c.h.a; i++) {
        if (c.state.pattern === "running") {
          for (let phase = 0; phase < c.denominator; phase++)
            visit({
              x: i * c.L + (phase * c.L * c.numerator) / c.denominator,
              y: (j * c.denominator + phase) * c.W,
              width: c.L,
              height: c.W,
              a: i,
              b: j,
              phase,
              vertical: false,
            });
        } else {
          const x = i * c.L + j * c.W,
            y = i * c.L - j * c.W;
          visit({ x, y, width: c.L, height: c.W, a: i, b: j, vertical: false });
          visit({
            x: x + c.L - c.W,
            y: y + c.W,
            width: c.W,
            height: c.L,
            a: i,
            b: j,
            vertical: true,
          });
        }
      }
  }
  function exportPoint(u, v, c) {
    return { x: u * c.U.x + v * c.V.x, y: u * c.U.y + v * c.V.y };
  }
  function unitPoint(x, y, c) {
    return {
      x: (x * c.U.x + y * c.U.y) / (c.widthMm * c.widthMm),
      y: (x * c.V.x + y * c.V.y) / (c.heightMm * c.heightMm),
    };
  }
  function exportSize(c, dpi) {
    return {
      width: Math.max(1, Math.round((c.widthMm * dpi) / 25.4)),
      height: Math.max(1, Math.round((c.heightMm * dpi) / 25.4)),
      dpi,
      widthMm: c.widthMm,
      heightMm: c.heightMm,
    };
  }
  function exportProblem(c, dpi) {
    const { width, height } = exportSize(c, dpi);
    if (
      !Number.isSafeInteger(c.h.count) ||
      c.cellCount > 50000 ||
      width > 24000 ||
      height > 24000 ||
      width * height > 120000000
    )
      return `Раппорт ${Math.round(c.widthMm)} × ${Math.round(c.heightMm)} мм при ${dpi} DPI требует ${width} × ${height} px. ${c.state.pattern === "herringbone" ? "Для компактной ёлочки выберите поворот 45° или 135°." : "Выберите поворот 0° или 90° для компактного раппорта."} Можно также выбрать меньший DPI.`;
    return null;
  }
  const api = {
    mod,
    gcd,
    lcm,
    rationalAngle,
    config,
    locate,
    tileIndex,
    eachCell,
    exportPoint,
    unitPoint,
    exportSize,
    exportProblem,
    EXPORT_PRESETS,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TilerPattern = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
