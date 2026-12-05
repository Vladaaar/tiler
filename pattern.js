/* Shared pure geometry: works from file:// and in Node's test runner. */
(function (root) {
  "use strict";
  const mod = (x, n) => ((x % n) + n) % n;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  function rationalAngle(degrees) {
    // A rational rotation has an exactly rectangular repeat. Error < 0.1°.
    let best = { p: 0, q: 1, error: Infinity };
    const radians = (degrees * Math.PI) / 180;
    for (let p = -80; p <= 80; p++)
      for (let q = -80; q <= 80; q++) {
        if ((!p && !q) || gcd(Math.abs(p), Math.abs(q)) !== 1) continue;
        const a = Math.atan2(p, q);
        const error = Math.abs(
          Math.atan2(Math.sin(a - radians), Math.cos(a - radians)),
        );
        const size = Math.hypot(p, q);
        if (
          (error <= Math.PI / 1800 &&
            (best.error > Math.PI / 1800 ||
              size < Math.hypot(best.p, best.q))) ||
          (error < best.error && best.error > Math.PI / 1800)
        )
          best = { p, q, error };
      }
    return { ...best, degrees: (Math.atan2(best.p, best.q) * 180) / Math.PI };
  }
  function config(state) {
    const tile = state.tiles[0];
    const W = Math.min(tile.width, tile.height) + state.gap;
    const L = Math.max(tile.width, tile.height) + state.gap;
    const count = state.tiles.length;
    let period, cols, rows, I, J, denominator, numerator;
    if (state.pattern === "running") {
      const fraction = state.offset / 100;
      let best = Infinity;
      for (let d = 1; d <= 100; d++) {
        const n = Math.round(fraction * d),
          e = Math.abs(fraction - n / d);
        if (e < best - 1e-8) {
          best = e;
          denominator = d;
          numerator = n;
        }
      }
      cols = Math.max(2, Math.ceil(Math.sqrt(count)));
      rows = denominator * Math.max(1, Math.ceil(count / (cols * denominator)));
      // Square world repeat: both axes integral mm; required for rational rotation.
      period = lcm(L * cols, W * rows);
      cols = period / L;
      rows = period / W;
    } else {
      period = 2 * lcm(L, W);
      I = period / (2 * L);
      J = period / (2 * W);
      const multiplier = Math.max(1, Math.ceil(Math.sqrt(count / (2 * I * J))));
      period *= multiplier;
      I *= multiplier;
      J *= multiplier;
    }
    const rotation = rationalAngle(state.angle);
    return {
      W,
      L,
      count,
      period,
      cols,
      rows,
      I,
      J,
      denominator,
      numerator,
      rotation,
      physicalSize: period * Math.hypot(rotation.p, rotation.q),
      state,
    };
  }
  function locate(x, y, c) {
    if (c.state.pattern === "running") {
      const row = Math.floor(y / c.W);
      const shift =
        (mod(row, c.denominator) * c.L * c.numerator) / c.denominator;
      const col = Math.floor((x - shift) / c.L);
      return {
        x: mod(x - shift, c.L),
        y: mod(y, c.W),
        width: c.L,
        height: c.W,
        a: mod(col, c.cols),
        b: mod(row, c.rows),
        vertical: false,
      };
    }
    const i0 = Math.floor((x + y) / (2 * c.L));
    for (let i = i0; i >= i0 - 1; i--) {
      let j = -Math.floor((y - i * c.L) / c.W);
      let tx = x - i * c.L - j * c.W,
        ty = y - i * c.L + j * c.W;
      if (tx >= 0 && tx < c.L && ty >= 0 && ty < c.W)
        return {
          x: tx,
          y: ty,
          width: c.L,
          height: c.W,
          a: mod(i, c.I),
          b: mod(j, c.J),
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
          a: mod(i, c.I),
          b: mod(j, c.J),
          vertical: true,
        };
    }
    return null;
  }
  function tileIndex(cell, c) {
    const key =
      c.state.pattern === "running"
        ? cell.b * c.cols + cell.a
        : (cell.a * c.J + cell.b) * 2 + Number(cell.vertical);
    if (c.state.arrangement === "regular") return mod(key, c.count);
    // Bijective shuffled cycle: each complete cycle includes every material.
    let stride = Math.max(1, c.count - 1);
    while (gcd(stride, c.count) !== 1) stride--;
    const block = Math.floor(key / c.count);
    let hash =
      (Math.imul(block ^ c.state.seed, 0x45d9f3b) ^ c.state.seed) >>> 0;
    return mod(mod(key, c.count) * stride + (hash % c.count), c.count);
  }
  const api = { mod, gcd, lcm, rationalAngle, config, locate, tileIndex };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TilerPattern = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
