const { test } = require("node:test");
const assert = require("node:assert/strict");
const L = require("../layout.js"),
  P = require("../pattern.js");
const state = (extra = {}) => ({
  width: 200,
  height: 600,
  gap: 3,
  gapY: null,
  tiles: Array.from({ length: 3 }, () => ({ width: 200, height: 600 })),
  pattern: "herringbone",
  offset: 100 / 3,
  leftCount: 1,
  rightSame: true,
  stackCount: 3,
  rotateNext: true,
  symmetry: "none",
  ...extra,
});
function sample(c, b) {
  const out = [];
  L.cells(c, b, (cell) => out.push(cell));
  return out;
}
function at(cells, x, y) {
  return cells.filter((cell) => L.contains(cell.points, x, y));
}
test("new herringbone preserves the proven rectangular repeat, all materials and DPI sizes", () => {
  for (const count of [1, 3, 18]) {
    const s = state({
        tiles: Array.from({ length: count }, () => ({
          width: 200,
          height: 600,
        })),
      }),
      c = L.build(s),
      old = P.config({ ...s, angle: 45 });
    assert.ok(Math.abs(c.widthMm - old.widthMm) < 1e-8);
    assert.ok(Math.abs(c.heightMm - old.heightMm) < 1e-8);
    const cells = sample(c, {
      x: 0,
      y: 0,
      right: c.widthMm,
      bottom: c.heightMm,
    });
    assert.equal(new Set(cells.map((p) => p.index)).size, count);
    for (let i = 0; i < 200; i++) {
      const x = P.mod(i * 73.71, c.widthMm),
        y = P.mod(i * 39.17, c.heightMm),
        hit = at(cells, x, y);
      if (!hit.length) continue;
      const point = P.exportPoint(x / c.widthMm, y / c.heightMm, old),
        cell = P.locate(point.x, point.y, old);
      assert.equal(hit[0].index, P.tileIndex(cell, old));
    }
  }
});
test("periodic polygon layouts close geometry and material IDs across both export edges", () => {
  for (const pattern of [
    "herringbone",
    "running",
    "stacks",
    "chevron",
    "rhombus",
    "hexagon",
  ]) {
    const c = L.build(state({ pattern })),
      a = sample(c, { x: -100, y: -100, right: 500, bottom: 500 });
    for (const delta of [
      { x: c.widthMm, y: 0 },
      { x: 0, y: c.heightMm },
    ]) {
      const b = sample(c, {
        x: -100 + delta.x,
        y: -100 + delta.y,
        right: 500 + delta.x,
        bottom: 500 + delta.y,
      });
      for (let i = 0; i < 80; i++) {
        const x = Math.sin(i * 17.27) * 250 + 200.123,
          y = Math.cos(i * 3.71) * 250 + 200.456,
          A = at(a, x, y),
          B = at(b, x + delta.x, y + delta.y);
        assert.equal(A.length, B.length, pattern);
        if (A.length) assert.equal(A[0].index, B[0].index, pattern);
      }
    }
  }
});
test("zero-joint layouts cover the plane without overlaps or accidental holes", () => {
  for (const pattern of [
    "herringbone",
    "running",
    "stacks",
    "chevron",
    "rhombus",
    "hexagon",
    "penrose",
  ]) {
    const c = L.build(state({ pattern, gap: 0, gapY: 0 })),
      cells = sample(c, { x: -1000, y: -1000, right: 1000, bottom: 1000 });
    for (let i = 0; i < 500; i++)
      assert.equal(
        at(
          cells,
          Math.sin(i * 17.27) * 999 + 0.123,
          Math.cos(i * 3.71) * 999 + 0.456,
        ).length,
        1,
        pattern,
      );
  }
});
test("unequal herringbone stacks retain formats, cover the plane and have a periodic material lattice", () => {
  const c = L.build(
    state({
      width: 200,
      height: 600,
      rightSame: false,
      rightWidth: 100,
      rightHeight: 500,
      leftCount: 2,
      rightCount: 3,
      gap: 0,
      gapY: 0,
    }),
  );
  const cells = sample(c, { x: -1000, y: -1000, right: 1000, bottom: 1000 });
  for (let i = 0; i < 500; i++)
    assert.equal(
      at(
        cells,
        Math.sin(i * 17.27) * 999 + 0.123,
        Math.cos(i * 3.71) * 999 + 0.456,
      ).length,
      1,
    );
  assert.ok(c.basis.some((p) => p.width === 600 && p.height === 200));
  assert.ok(c.basis.some((p) => p.width === 100 && p.height === 500));
});
test("independent joints relink in UI and geometry keeps horizontal and vertical sizes separate", () => {
  const c = L.build(
    state({ pattern: "running", gap: 7, gapY: 11, offset: 0, tiles: [{}] }),
  );
  assert.equal(c.widthMm, 607);
  assert.equal(c.heightMm, 211);
  assert.equal(c.basis[0].width, 600);
  assert.equal(c.basis[0].height, 200);
});
test("finite shapes inherit dimensions, enforce triangle inequality, and bound obtuse triangles", () => {
  const c = L.build(state());
  assert.equal(
    L.shape({ shape: "rectangle", dimensions: {} }, c).width,
    c.widthMm,
  );
  assert.deepEqual(
    L.shape({ shape: "rectangle", dimensions: {}, lastDimension: 500 }, c),
    { width: 500, height: 500, points: null },
  );
  assert.equal(
    L.shape({ shape: "circle", dimensions: { radius: 250 } }, c).width,
    500,
  );
  assert.throws(
    () => L.shape({ shape: "triangle", dimensions: { a: 1, b: 2, c: 3 } }, c),
    /triangle/,
  );
  const triangle = L.shape(
    { shape: "triangle", dimensions: { a: 3, b: 5, c: 7 } },
    c,
  );
  assert.ok(triangle.width > 3);
  assert.ok(triangle.points.every((p) => p.x >= 0 && p.x <= triangle.width));
});
test("symmetry disables seamless export; central group fills only integer proportions", () => {
  for (const symmetry of ["center", "group"]) {
    const c = L.build(state({ symmetry, gap: 0, gapY: 0 }));
    assert.equal(c.periodic, false);
    const cells = sample(c, { x: -1000, y: -1000, right: 1000, bottom: 1000 });
    for (let i = 0; i < 300; i++)
      assert.equal(
        at(
          cells,
          Math.sin(i * 17.27) * 999 + 0.123,
          Math.cos(i * 3.71) * 999 + 0.456,
        ).length,
        1,
        symmetry,
      );
  }
  const c = L.build(state({ symmetry: "group", height: 617 }));
  assert.equal(
    at(sample(c, { x: -500, y: -500, right: 500, bottom: 500 }), 0.123, 0.456)
      .length,
    0,
  );
});
test("Penrose is aperiodic and stable while the viewport changes", () => {
  const c = L.build(state({ pattern: "penrose" }));
  assert.equal(c.periodic, false);
  const a = sample(c, { x: -800, y: -800, right: 800, bottom: 800 }),
    b = sample(c, { x: -1600, y: -1600, right: 1600, bottom: 1600 });
  for (const cell of a) {
    const other = b.find((p) => p.key === cell.key);
    assert.ok(other);
    assert.equal(other.index, cell.index);
    assert.deepEqual(other.points, cell.points);
  }
});

test("hexagons keep six equal sides and the requested physical edge length", () => {
  for (const gap of [0, 3, 11]) {
    const c = L.build(state({ pattern: "hexagon", hexSide: 123, gap }));
    for (const cell of c.basis) {
      const edges = cell.points.map((p, i) => {
        const q = cell.points[(i + 1) % 6];
        return Math.hypot(p.x - q.x, p.y - q.y);
      });
      edges.forEach((e) => assert.ok(Math.abs(e - 123) < 1e-8));
    }
  }
});
test("vertical stagger closes both repeat vectors and preserves materials", () => {
  const c = L.build(
    state({ pattern: "running", offsetAxis: "vertical", offsetVertical: 50 }),
  );
  const a = sample(c, { x: 0, y: 0, right: 500, bottom: 500 });
  const b = sample(c, {
    x: c.widthMm,
    y: 0,
    right: c.widthMm + 500,
    bottom: 500,
  });
  for (let i = 0; i < 100; i++) {
    const x = i * 4.371 + 0.123,
      y = i * 3.721 + 0.456,
      A = at(a, x, y),
      B = at(b, x + c.widthMm, y);
    assert.equal(A.length, B.length);
    if (A.length) assert.equal(A[0].index, B[0].index);
  }
});
