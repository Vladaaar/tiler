/* Polygon layouts in millimetres. The original seamless lattice stays in pattern.js. */
(function (root) {
  "use strict";
  const P =
    typeof module !== "undefined" && module.exports
      ? require("./pattern.js")
      : root.TilerPattern;
  const mod = P.mod,
    R = Math.SQRT1_2;
  const point = (x, y) => ({ x, y });
  const rect = (x, y, w, h, extra = {}) => ({
    points: [
      point(x, y),
      point(x + w, y),
      point(x + w, y + h),
      point(x, y + h),
    ],
    width: w,
    height: h,
    ...extra,
  });
  function bounds(points) {
    return {
      x: Math.min(...points.map((p) => p.x)),
      y: Math.min(...points.map((p) => p.y)),
      right: Math.max(...points.map((p) => p.x)),
      bottom: Math.max(...points.map((p) => p.y)),
    };
  }
  function contains(points, x, y) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i],
        b = points[j];
      if (
        a.y > y !== b.y > y &&
        x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
      )
        inside = !inside;
    }
    return inside;
  }
  // Offset each edge by its normal: the requested joint stays constant on polygons too.
  function inset(points, gx, gy = gx) {
    if (!gx && !gy) return points.map((p) => point(p.x, p.y));
    const area = points.reduce((s, a, i) => {
        const b = points[(i + 1) % points.length];
        return s + a.x * b.y - b.x * a.y;
      }, 0),
      sign = area >= 0 ? 1 : -1;
    const lines = points.map((a, i) => {
      const b = points[(i + 1) % points.length],
        dx = b.x - a.x,
        dy = b.y - a.y,
        len = Math.hypot(dx, dy);
      const nx = (-dy / len) * sign,
        ny = (dx / len) * sign,
        d = Math.hypot(nx * gx, ny * gy) / 2;
      return { x: a.x + nx * d, y: a.y + ny * d, dx, dy };
    });
    const result = lines.map((b, i) => {
      const a = lines[mod(i - 1, lines.length)],
        d = a.dx * b.dy - a.dy * b.dx;
      if (Math.abs(d) < 1e-10) return point(b.x, b.y);
      const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / d;
      return point(a.x + t * a.dx, a.y + t * a.dy);
    });
    // Large joints must never turn a vanishing tile inside out.
    const valid = result.every((p) =>
      points.every((a, i) => {
        const b = points[(i + 1) % points.length];
        return (
          sign * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) >=
          -1e-7
        );
      }),
    );
    const nextArea = result.reduce((s, a, i) => {
      const b = result[(i + 1) % result.length];
      return s + a.x * b.y - b.x * a.y;
    }, 0);
    return valid && nextArea * area > 0 ? result : [];
  }
  function bezout(a, b) {
    let r = Math.abs(a),
      q = Math.abs(b),
      s = 1,
      t = 0,
      u = 0,
      v = 1;
    while (q) {
      const k = Math.floor(r / q);
      [r, q] = [q, r - k * q];
      [s, t] = [t, s - k * t];
      [u, v] = [v, u - k * v];
    }
    return { g: r, s: s * Math.sign(a), t: u * Math.sign(b) };
  }
  function hermite(u, v) {
    const D = Math.abs(u.x * v.y - u.y * v.x),
      z = bezout(u.y, v.y),
      a = Math.round(D / z.g);
    return { a, b: mod(u.x * z.s + v.x * z.t, a), d: z.g, count: D };
  }
  const canonical = (a, b, h) =>
    mod(b, h.d) * h.a + mod(a - Math.floor(b / h.d) * h.b, h.a);
  function expand(width, height, places, count) {
    const need = Math.max(1, Math.ceil(count / places));
    let best = { x: 1, y: need, score: Infinity };
    for (let x = 1; x <= need; x++) {
      const y = Math.ceil(need / x),
        score =
          x * y * (1 + 0.15 * Math.abs(Math.log((width * x) / (height * y))));
      if (score < best.score) best = { x, y, score };
    }
    return best;
  }
  function build(s) {
    if (
      s.offsetAxis === "vertical" &&
      ["running", "stacks"].includes(s.pattern)
    ) {
      const c = build({
        ...s,
        offsetAxis: "horizontal",
        offset: s.offsetVertical ?? s.offset,
      });
      return {
        ...c,
        kind: "transposed",
        source: c,
        widthMm: c.heightMm,
        heightMm: c.widthMm,
        s,
      };
    }
    const gx = s.gap,
      gy = s.gapY ?? gx,
      w = s.width ?? s.tiles[0]?.width ?? 200,
      l = s.height ?? s.tiles[0]?.height ?? 600;
    const count = Math.max(1, s.tiles.length),
      pattern = s.pattern;
    if (pattern === "herringbone") {
      const nl = s.leftCount ?? 1,
        nr = s.rightSame === false ? s.rightCount ?? 1 : nl;
      const rw = s.rightSame === false ? s.rightWidth ?? w : w,
        rl = s.rightSame === false ? s.rightHeight ?? l : l;
      // Two rectangular stacks tile a lattice, including different formats on each arm.
      const L = l + gx,
        W = nl * (w + gy),
        V = nr * (rw + gx),
        H = rl + gy,
        D = L * W + H * V;
      const tx = P.lcm(D / P.gcd(W - V, D), D / P.gcd(H + L, D));
      const ty = P.lcm(D / P.gcd(W + V, D), D / P.gcd(H - L, D));
      const U = point(
        Math.round(((W - V) * tx) / D),
        Math.round(((H + L) * tx) / D),
      );
      const T = point(
        Math.round(((W + V) * ty) / D),
        Math.round(((H - L) * ty) / D),
      );
      const base = hermite(U, T),
        e = expand(
          tx * Math.SQRT2,
          ty * Math.SQRT2,
          base.count * (nl + nr),
          count,
        );
      const h = hermite(
        point(U.x * e.x, U.y * e.x),
        point(T.x * e.y, T.y * e.y),
      );
      const basis = [];
      for (let k = 0; k < nl; k++)
        basis.push(rect(gx / 2, k * (w + gy) + gy / 2, l, w));
      for (let k = 0; k < nr; k++)
        basis.push(
          rect(L - V + k * (rw + gx) + gx / 2, W + gy / 2, rw, rl, {
            vertical: true,
          }),
        );
      return {
        kind: "lattice",
        pattern,
        widthMm: tx * Math.SQRT2 * e.x,
        heightMm: ty * Math.SQRT2 * e.y,
        cellCount: h.count * basis.length,
        h,
        A: point(L, H),
        B: point(V, -W),
        basis,
        count,
        periodic: !s.symmetry || s.symmetry === "none",
        transform: (p) => point((p.x - p.y) * R, (p.x + p.y) * R),
        inverse: (p) => point((p.x + p.y) * R, (-p.x + p.y) * R),
        s,
      };
    }
    if (pattern === "penrose")
      return {
        kind: "penrose",
        pattern,
        widthMm: (1080 * 25.4) / 72,
        heightMm: (1080 * 25.4) / 72,
        periodic: false,
        count,
        s,
        cellCount: 0,
      };
    let width,
      height,
      basis = [];
    if (pattern === "running") {
      // Reuse the proven row closure and material lattice, with independent joints.
      const old = P.config({
        ...s,
        tiles: Array.from({ length: count }, () => ({ width: w, height: l })),
        gap: 0,
        angle: 0,
      });
      const denominator = old.denominator,
        L = l + gx,
        W = w + gy;
      width = L;
      height = denominator * W;
      for (let row = 0; row < denominator; row++)
        basis.push(
          rect(
            (row * L * old.numerator) / denominator + gx / 2,
            row * W + gy / 2,
            l,
            w,
          ),
        );
    } else if (pattern === "stacks") {
      const n = s.stackCount ?? 2,
        rotate = s.rotateNext !== false;
      if (s.stackMode === "p") {
        width = Math.max(l + gx, 2 * (w + gx));
        height = l + w + 2 * gy;
        basis.push(rect((width - l) / 2, gy / 2, l, w));
        basis.push(
          rect((width - 2 * w - gx) / 2, w + 1.5 * gy, w, l, {
            vertical: true,
          }),
          rect((width + gx) / 2, w + 1.5 * gy, w, l, { vertical: true }),
        );
        if (rotate) {
          const motif = basis,
            size = Math.max(width, height),
            mw = width,
            mh = height;
          basis = [];
          for (let cy = 0; cy < 2; cy++)
            for (let cx = 0; cx < 2; cx++)
              for (const cell of motif) {
                const turn = (cx + cy) % 2;
                basis.push({
                  ...cell,
                  points: cell.points.map((p) => {
                    const x = p.x - mw / 2,
                      y = p.y - mh / 2;
                    return point(
                      cx * size + size / 2 + (turn ? -y : x),
                      cy * size + size / 2 + (turn ? x : y),
                    );
                  }),
                });
              }
          width = height = 2 * size;
        }
      } else {
        const size = Math.max(l + gx, n * (w + gy));
        width = size * (rotate ? 2 : 1);
        height = size * (rotate ? 2 : 1);
        for (let cy = 0; cy < (rotate ? 2 : 1); cy++)
          for (let cx = 0; cx < (rotate ? 2 : 1); cx++)
            for (let k = 0; k < n; k++) {
              const ox = cx * size,
                oy = cy * size;
              basis.push(
                rotate && (cx + cy) % 2
                  ? rect(
                      ox + (size - n * (w + gx)) / 2 + k * (w + gx) + gx / 2,
                      oy + (size - l) / 2,
                      w,
                      l,
                      { vertical: true },
                    )
                  : rect(
                      ox + (size - l) / 2,
                      oy + (size - n * (w + gy)) / 2 + k * (w + gy) + gy / 2,
                      l,
                      w,
                    ),
              );
            }
      }
      // Offset alternate motif rows without affecting the closed repeat.
      if (s.offset) {
        const extra = basis.map((c) => ({
          ...c,
          points: c.points.map((p) =>
            point(p.x + (width * s.offset) / 100, p.y + height),
          ),
        }));
        basis.push(...extra);
        height *= 2;
      }
    } else if (pattern === "chevron") {
      const n = s.leftCount ?? 1,
        rise = l / Math.SQRT2,
        pitch = (w + gy) * Math.SQRT2,
        band = n * pitch,
        x = rise;
      width = 2 * x;
      height = band;
      for (let k = 0; k < n; k++) {
        const y = k * pitch;
        basis.push({
          points: inset(
            [
              point(0, y),
              point(x, y + rise),
              point(x, y + rise + pitch),
              point(0, y + pitch),
            ],
            gx,
            gy,
          ),
          width: l,
          height: w,
        });
        basis.push({
          points: inset(
            [
              point(x, y + rise),
              point(2 * x, y),
              point(2 * x, y + pitch),
              point(x, y + rise + pitch),
            ],
            gx,
            gy,
          ),
          width: l,
          height: w,
        });
      }
    } else if (pattern === "rhombus") {
      const a = l + gx,
        b = w + gy;
      width = a;
      height = b;
      basis = [
        {
          points: inset(
            [
              point(0, b / 2),
              point(a / 2, 0),
              point(a, b / 2),
              point(a / 2, b),
            ],
            gx,
            gy,
          ),
          width: l,
          height: w,
        },
        {
          points: inset(
            [
              point(a / 2, 0),
              point(a, -b / 2),
              point(1.5 * a, 0),
              point(a, b / 2),
            ],
            gx,
            gy,
          ),
          width: l,
          height: w,
        },
      ];
    } else if (pattern === "hexagon") {
      const side = s.hexSide ?? w / 2;
      const a = side + gx / Math.sqrt(3),
        b = (Math.sqrt(3) * a) / 2;
      width = 3 * a;
      height = 2 * b;
      for (const [x, y] of [
        [a, b],
        [2.5 * a, 0],
      ])
        basis.push({
          points: inset(
            [
              point(x - a, y),
              point(x - a / 2, y - b),
              point(x + a / 2, y - b),
              point(x + a, y),
              point(x + a / 2, y + b),
              point(x - a / 2, y + b),
            ],
            gx,
            gx,
          ),
          width: 2 * side,
          height: Math.sqrt(3) * side,
        });
    }
    if (pattern === "chevron")
      basis.forEach((cell, i) => (cell.variant = i % 2));
    basis = basis.filter((c) => c.points.length > 2);
    const e = expand(width, height, basis.length || 1, count);
    return {
      kind: "grid",
      pattern,
      widthMm: width * e.x,
      heightMm: height * e.y,
      baseWidth: width,
      baseHeight: height,
      nx: e.x,
      ny: e.y,
      basis,
      count,
      periodic: true,
      cellCount: basis.length * e.x * e.y,
      s,
    };
  }
  function ordinaryCells(c, b, visit) {
    if (c.kind === "lattice") {
      const corners = [
          point(b.x, b.y),
          point(b.right, b.y),
          point(b.right, b.bottom),
          point(b.x, b.bottom),
        ].map(c.inverse),
        D = c.A.x * c.B.y - c.A.y * c.B.x;
      const ab = corners.map((p) =>
        point((p.x * c.B.y - p.y * c.B.x) / D, (c.A.x * p.y - c.A.y * p.x) / D),
      );
      const bb = bounds(ab),
        pad = 3;
      let total = 0;
      for (let a = Math.floor(bb.x) - pad; a <= Math.ceil(bb.right) + pad; a++)
        for (
          let d = Math.floor(bb.y) - pad;
          d <= Math.ceil(bb.bottom) + pad;
          d++
        ) {
          for (let k = 0; k < c.basis.length; k++) {
            const src = c.basis[k],
              points = src.points.map((p) =>
                c.transform(
                  point(
                    p.x + a * c.A.x + d * c.B.x,
                    p.y + a * c.A.y + d * c.B.y,
                  ),
                ),
              );
            const cb = bounds(points);
            if (
              cb.right < b.x ||
              cb.x > b.right ||
              cb.bottom < b.y ||
              cb.y > b.bottom
            )
              continue;
            visit({
              ...src,
              points,
              index: mod(canonical(a, d, c.h) * c.basis.length + k, c.count),
              key: `${a}:${d}:${k}`,
            });
            if (++total > 50000) throw Error("Too many tiles");
          }
        }
    } else {
      let total = 0;
      // Include basis polygons crossing motif boundaries (chevron, rhombus, hexagon).
      for (
        let y = Math.floor(b.y / c.baseHeight) - 2;
        y <= Math.ceil(b.bottom / c.baseHeight) + 2;
        y++
      )
        for (
          let x = Math.floor(b.x / c.baseWidth) - 2;
          x <= Math.ceil(b.right / c.baseWidth) + 2;
          x++
        )
          for (let k = 0; k < c.basis.length; k++) {
            const src = c.basis[k],
              points = src.points.map((p) =>
                point(p.x + x * c.baseWidth, p.y + y * c.baseHeight),
              ),
              cb = bounds(points);
            if (
              cb.right < b.x ||
              cb.x > b.right ||
              cb.bottom < b.y ||
              cb.y > b.bottom
            )
              continue;
            visit({
              ...src,
              points,
              index: mod(
                (mod(y, c.ny) * c.nx + mod(x, c.nx)) * c.basis.length + k,
                c.count,
              ),
              key: `${x}:${y}:${k}`,
            });
            if (++total > 50000) throw Error("Too many tiles");
          }
    }
  }
  const interpolate = (a, b, t) =>
    point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  function penrose(c, b, visit) {
    const phi = (1 + Math.sqrt(5)) / 2,
      side = c.s.height || 600;
    const extent = Math.max(
      Math.abs(b.x),
      Math.abs(b.y),
      Math.abs(b.right),
      Math.abs(b.bottom),
      side * 2,
    );
    const level = 8;
    if (c.penroseCells) {
      for (const cell of c.penroseCells) {
        const bb = bounds(cell.points);
        if (
          bb.right >= b.x &&
          bb.x <= b.right &&
          bb.bottom >= b.y &&
          bb.y <= b.bottom
        )
          visit(cell);
      }
      return;
    }
    c.penroseCells = [];
    const radius = side * Math.pow(phi, level);
    let ts = [];
    for (let i = 0; i < 10; i++) {
      let a = point(
          radius * Math.cos(((2 * i - 1) * Math.PI) / 10),
          radius * Math.sin(((2 * i - 1) * Math.PI) / 10),
        ),
        d = point(
          radius * Math.cos(((2 * i + 1) * Math.PI) / 10),
          radius * Math.sin(((2 * i + 1) * Math.PI) / 10),
        );
      if (i % 2) [a, d] = [d, a];
      ts.push([0, point(0, 0), a, d]);
    }
    for (let i = 0; i < level; i++) {
      const next = [];
      for (const [type, A, B, C] of ts) {
        if (type === 0) {
          const Q = interpolate(A, B, 1 / phi);
          next.push([0, C, Q, B], [1, Q, C, A]);
        } else {
          const Q = interpolate(B, A, 1 / phi),
            T = interpolate(B, C, 1 / phi);
          next.push([1, T, C, A], [1, Q, T, B], [0, T, Q, A]);
        }
      }
      ts = next;
    }
    const pairs = new Map();
    let n = 0;
    const variantCounts = [0, 0];
    const pk = (p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`;
    for (const [type, A, B, C] of ts) {
      const key = [pk(B), pk(C)].sort().join(":") + type,
        other = pairs.get(key);
      if (other) {
        const pts = [A, B, other[1], C];
        const bb = bounds(pts);
        const cell = {
          points: inset(pts, c.s.gap, c.s.gapY ?? c.s.gap),
          variant: type,
          width: side,
          height: side,
          index: variantCounts[type]++ % c.count,
          key,
        };
        c.penroseCells.push(cell);
        if (
          bb.right >= b.x &&
          bb.x <= b.right &&
          bb.bottom >= b.y &&
          bb.y <= b.bottom
        )
          visit(cell);
        pairs.delete(key);
      } else pairs.set(key, [type, A, B, C]);
    }
  }
  function clipAxis(points, axis, value, keepGreater) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i],
        b = points[(i + 1) % points.length],
        ai = keepGreater ? a[axis] >= value : a[axis] <= value,
        bi = keepGreater ? b[axis] >= value : b[axis] <= value;
      if (ai) out.push(a);
      if (ai !== bi)
        out.push(interpolate(a, b, (value - a[axis]) / (b[axis] - a[axis])));
    }
    return out;
  }
  function cells(c, b, visit) {
    if (c.kind === "transposed")
      return cells(
        c.source,
        { x: b.y, y: b.x, right: b.bottom, bottom: b.right },
        (cell) =>
          visit({ ...cell, points: cell.points.map((p) => point(p.y, p.x)) }),
      );
    if (c.kind === "penrose") return penrose(c, b, visit);
    if (c.periodic) return ordinaryCells(c, b, visit);
    const cx = c.s.centerX ?? 0,
      cy = c.s.centerY ?? 0,
      group = c.s.symmetry === "group",
      half = group ? (c.s.height ?? 600) / 2 : 0;
    const max =
      Math.max(
        Math.abs(b.x - cx),
        Math.abs(b.right - cx),
        Math.abs(b.y - cy),
        Math.abs(b.bottom - cy),
      ) + c.s.height;
    if (group) {
      for (let k = 0; k < 4; k++)
        ordinaryCells(
          c,
          { x: half, y: -half, right: max, bottom: max },
          (cell) => {
            const pts = clipAxis(
              clipAxis(cell.points, "x", half, true),
              "y",
              -half,
              true,
            );
            if (pts.length < 3) return;
            const co = Math.cos((k * Math.PI) / 2),
              si = Math.sin((k * Math.PI) / 2);
            visit({
              ...cell,
              points: pts.map((p) =>
                point(cx + co * p.x - si * p.y, cy + si * p.x + co * p.y),
              ),
              key: `${k}:${cell.key}`,
            });
          },
        );
      const w = c.s.width ?? 200,
        l = c.s.height ?? 600,
        n = l / w,
        g = c.s.gap;
      if (Number.isInteger(n))
        for (let k = 0; k < n; k++)
          visit({
            ...rect(cx - half, cy - half + (k * l) / n + g / 2, l, l / n - g),
            index: k % c.count,
            key: `center:${k}`,
          });
    } else
      for (const sx of [-1, 1])
        for (const sy of [-1, 1])
          ordinaryCells(c, { x: 0, y: 0, right: max, bottom: max }, (cell) => {
            const pts = clipAxis(
              clipAxis(cell.points, "x", 0, true),
              "y",
              0,
              true,
            );
            if (pts.length > 2)
              visit({
                ...cell,
                points: pts.map((p) => point(cx + sx * p.x, cy + sy * p.y)),
                key: `${sx}:${sy}:${cell.key}`,
              });
          });
  }
  function shape(s, c) {
    const d = s.dimensions || {},
      fallback = s.lastDimension;
    const value = (key, defaultValue) => d[key] ?? fallback ?? defaultValue;
    if (s.shape === "circle") {
      const r = value("radius", c.widthMm);
      return { width: 2 * r, height: 2 * r, points: null, radius: r };
    }
    if (s.shape === "triangle") {
      const a = value("a", c.widthMm),
        b = value("b", c.widthMm),
        cc = value("c", c.widthMm);
      if (a + b <= cc || a + cc <= b || b + cc <= a) throw Error("triangle");
      const x = (b * b + a * a - cc * cc) / (2 * a),
        h = Math.sqrt(Math.max(0, b * b - x * x));
      const min = Math.min(0, x),
        max = Math.max(a, x);
      return {
        width: max - min,
        height: h,
        points: [point(-min, h), point(a - min, h), point(x - min, 0)],
      };
    }
    return {
      width: value("width", c.widthMm),
      height: value("height", c.heightMm),
      points: null,
    };
  }
  const api = { build, cells, bounds, contains, inset, shape, rect, canonical };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TilerLayout = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
