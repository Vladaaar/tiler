const { test } = require("node:test");
const assert = require("node:assert/strict");
const P = require("../pattern.js");
const state = (extra = {}) => ({
  tiles: Array.from({ length: 18 }, () => ({ width: 200, height: 600 })),
  pattern: "herringbone",
  gap: 3,
  offset: 100 / 3,
  angle: 0,
  arrangement: "random",
  seed: 12345,
  ...extra,
});
function sameCell(a, b, c) {
  assert.ok(a);
  assert.ok(b);
  assert.equal(a.vertical, b.vertical);
  assert.ok(Math.abs(a.x - b.x) < 1e-5);
  assert.ok(Math.abs(a.y - b.y) < 1e-5);
  assert.equal(P.tileIndex(a, c), P.tileIndex(b, c));
}
test("herringbone covers the plane exactly with rectangular tiles, including noninteger aspect ratios", () => {
  for (const dims of [
    [200, 600],
    [231, 617],
    [600, 200],
    [200, 200],
    [1, 10000],
  ]) {
    const c = P.config(state({ tiles: [{ width: dims[0], height: dims[1] }] }));
    for (let n = 0; n < 10000; n++) {
      const x = Math.sin(n * 17.27) * 10000 + 0.123,
        y = Math.cos(n * 3.71) * 10000 + 0.456;
      const cell = P.locate(x, y, c);
      assert.ok(cell, JSON.stringify({ dims, x, y }));
      assert.ok(cell.x >= 0 && cell.x < cell.width);
      assert.ok(cell.y >= 0 && cell.y < cell.height);
    }
  }
});
test("both layouts repeat geometry AND material IDs at every export boundary after rotation", () => {
  for (const pattern of ["herringbone", "running"])
    for (const gap of [0, 3, 100])
      for (const offset of [0, 25, 100 / 3, 50, 73, 100])
        for (const angle of [0, 5, 37, 90, -125, 180]) {
          const c = P.config(state({ pattern, gap, offset, angle })),
            { p, q } = c.rotation;
          for (let n = 0; n < 10; n++) {
            const x = 0.123 + n * 179.17,
              y = 0.478 + n * 123.71;
            const a = P.locate(x, y, c);
            sameCell(a, P.locate(x + q * c.period, y - p * c.period, c), c);
            sameCell(a, P.locate(x + p * c.period, y + q * c.period, c), c);
          }
        }
});
test("rotation approximation stays within a tenth of a degree", () => {
  for (let a = -180; a <= 180; a++) {
    const r = P.rationalAngle(a);
    assert.ok(r.error < Math.PI / 1800);
  }
});
test("all 18 materials occur in a sampled exported repeat, in regular and random modes", () => {
  for (const pattern of ["running", "herringbone"])
    for (const arrangement of ["regular", "random"]) {
      const c = P.config(state({ pattern, arrangement })),
        seen = new Set();
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const cell = P.locate(
            ((x + 0.5) / 256) * c.period,
            ((y + 0.5) / 256) * c.period,
            c,
          );
          if (
            cell &&
            cell.x >= 1.5 &&
            cell.y >= 1.5 &&
            cell.x < cell.width - 1.5 &&
            cell.y < cell.height - 1.5
          )
            seen.add(P.tileIndex(cell, c));
        }
      assert.equal(seen.size, 18, pattern + " " + arrangement);
    }
});
test("reordering materials changes the material associated with an index, not geometry", () => {
  const s = state(),
    c = P.config(s),
    cell = P.locate(77, 99, c);
  const index = P.tileIndex(cell, c);
  s.tiles[index].marker = "original";
  s.tiles.reverse();
  assert.notEqual(s.tiles[index].marker, "original");
  assert.deepEqual(P.locate(77, 99, P.config(s)), cell);
});
