const { test } = require("node:test");
const assert = require("node:assert/strict");
const P = require("../pattern.js");
const state = (extra = {}) => ({
  tiles: Array.from({ length: 18 }, () => ({ width: 200, height: 600 })),
  pattern: "herringbone",
  gap: 3,
  offset: 100 / 3,
  angle: 45,
  ...extra,
});
function sameCell(a, b, c) {
  assert.ok(a);
  assert.ok(b);
  assert.equal(a.vertical, b.vertical);
  assert.ok(Math.abs(a.x - b.x) < 1e-4);
  assert.ok(Math.abs(a.y - b.y) < 1e-4);
  assert.equal(P.tileIndex(a, c), P.tileIndex(b, c));
}
test("herringbone covers the plane with exact tile dimensions and grout pitches", () => {
  for (const dims of [
    [200, 600],
    [231, 617],
    [600, 200],
    [200, 200],
    [1, 10000],
  ]) {
    const c = P.config(state({ tiles: [{ width: dims[0], height: dims[1] }] }));
    for (let n = 0; n < 10000; n++) {
      const cell = P.locate(
        Math.sin(n * 17.27) * 10000 + 0.123,
        Math.cos(n * 3.71) * 10000 + 0.456,
        c,
      );
      assert.ok(cell);
      assert.ok(cell.x >= 0 && cell.x < cell.width);
      assert.ok(cell.y >= 0 && cell.y < cell.height);
      assert.equal(Math.min(cell.width, cell.height) - 3, Math.min(...dims));
      assert.equal(Math.max(cell.width, cell.height) - 3, Math.max(...dims));
    }
  }
});
test("geometry AND material IDs match both rectangular repeat vectors at arbitrary angles", () => {
  for (const pattern of ["herringbone", "running"])
    for (const gap of [0, 3, 100])
      for (const offset of [0, 25, 100 / 3, 50, 73, 100])
        for (const angle of [0, 5, 37, 45, 90, -125, 135, 180]) {
          const c = P.config(state({ pattern, gap, offset, angle }));
          assert.ok(Math.abs(c.U.x * c.V.x + c.U.y * c.V.y) < 0.01);
          for (let n = 0; n < 10; n++) {
            const x = 0.123 + n * 179.17,
              y = 0.478 + n * 123.71,
              a = P.locate(x, y, c);
            sameCell(a, P.locate(x + c.U.x, y + c.U.y, c), c);
            sameCell(a, P.locate(x + c.V.x, y + c.V.y, c), c);
          }
        }
});
test("rotation approximation stays within a tenth of a degree", () => {
  for (let a = -180; a <= 180; a++)
    assert.ok(P.rationalAngle(a).error < Math.PI / 1800);
});
test("default repeat is readable, rectangular and fits all three DPI exports", () => {
  const c = P.config(
    state({
      tiles: Array.from({ length: 3 }, () => ({ width: 200, height: 600 })),
    }),
  );
  assert.ok(c.widthMm < 1000 && c.heightMm < 1000);
  assert.notEqual(c.widthMm, c.heightMm);
  assert.equal(c.cellCount, 4);
  for (const { dpi } of P.EXPORT_PRESETS) {
    assert.equal(P.exportProblem(c, dpi), null);
    const size = P.exportSize(c, dpi);
    assert.ok(
      Math.abs((size.width * 25.4) / dpi - c.widthMm) <= 25.4 / dpi / 2,
    );
    assert.ok(
      Math.abs((size.height * 25.4) / dpi - c.heightMm) <= 25.4 / dpi / 2,
    );
  }
  assert.deepEqual(P.exportSize(c, 72), {
    width: 1628,
    height: 2417,
    dpi: 72,
    widthMm: c.widthMm,
    heightMm: c.heightMm,
  });
});
test("straight staggered repeat uses row closure instead of a common square multiple", () => {
  for (const offset of [0, 25, 100 / 3, 50, 73]) {
    const c = P.config(
      state({
        pattern: "running",
        angle: 0,
        offset,
        tiles: Array.from({ length: 3 }, () => ({ width: 200, height: 600 })),
      }),
    );
    assert.ok(c.widthMm <= 603 * 3);
    assert.ok(c.heightMm <= 203 * 100);
    const seen = new Set();
    P.eachCell(c, (cell) => seen.add(P.tileIndex(cell, c)));
    assert.equal(seen.size, 3);
  }
});
test("canonical vector cells and sampled export include all 18 materials", () => {
  for (const pattern of ["herringbone", "running"]) {
    const c = P.config(
        state({ pattern, angle: pattern === "herringbone" ? 45 : 0 }),
      ),
      vectorSeen = new Set(),
      rasterSeen = new Set();
    let total = 0;
    P.eachCell(c, (cell) => {
      total++;
      vectorSeen.add(P.tileIndex(cell, c));
      const found = P.locate(
        cell.x + cell.width * 0.37,
        cell.y + cell.height * 0.61,
        c,
      );
      assert.equal(P.tileIndex(found, c), P.tileIndex(cell, c));
    });
    assert.equal(total, c.cellCount);
    assert.equal(vectorSeen.size, 18);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const point = P.exportPoint((x + 0.5) / 256, (y + 0.5) / 256, c),
          cell = P.locate(point.x, point.y, c);
        if (
          cell &&
          cell.x >= 1.5 &&
          cell.y >= 1.5 &&
          cell.x < cell.width - 1.5 &&
          cell.y < cell.height - 1.5
        )
          rasterSeen.add(P.tileIndex(cell, c));
      }
    assert.equal(rasterSeen.size, 18);
  }
});
test("changing DPI changes only pixel density, not tile geometry, period or material assignment", () => {
  const c = P.config(state());
  const a = P.exportSize(c, 72),
    b = P.exportSize(c, 150),
    d = P.exportSize(c, 300);
  assert.equal(a.widthMm, b.widthMm);
  assert.equal(a.heightMm, d.heightMm);
  assert.ok(Math.abs(b.width / d.width - 0.5) < 0.001);
  assert.ok(Math.abs(a.width / d.width - 72 / 300) < 0.001);
  assert.equal((200 * 72) / 25.4, 566.9291338582677);
});
test("impractical exact periods fail explicitly instead of downsampling physical sizes", () => {
  const c = P.config(state({ angle: 0 }));
  assert.match(P.exportProblem(c, 72), /45°/);
  assert.ok(P.exportSize(c, 72).width > 100000);
});
