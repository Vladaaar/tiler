const { test } = require("node:test");
const assert = require("node:assert/strict");
const { withDpi, crc32 } = require("../export-metadata.js");
function chunk(type, data) {
  const b = Buffer.alloc(data.length + 12);
  b.writeUInt32BE(data.length);
  b.write(type, 4);
  data.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, b.length - 4)), b.length - 4);
  return b;
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", Buffer.alloc(13)),
  chunk("IDAT", Buffer.from([7, 8, 9])),
  chunk("IEND", Buffer.alloc(0)),
]);
test("PNG contains exactly one valid pHYs chunk with selected physical DPI, pixels stay unchanged", () => {
  for (const dpi of [72, 150, 300]) {
    const output = Buffer.from(withDpi(withDpi(png, "png", 96), "png", dpi));
    let phys = 0;
    for (let at = 8; at < output.length; ) {
      const n = output.readUInt32BE(at),
        type = output.toString("ascii", at + 4, at + 8);
      assert.equal(
        output.readUInt32BE(at + 8 + n),
        crc32(output.subarray(at + 4, at + 8 + n)),
      );
      if (type === "pHYs") {
        phys++;
        assert.equal(output[at + 16], 1);
        assert.ok(Math.abs(output.readUInt32BE(at + 8) * 0.0254 - dpi) < 0.013);
      }
      if (type === "IDAT")
        assert.deepEqual(
          output.subarray(at + 8, at + 8 + n),
          Buffer.from([7, 8, 9]),
        );
      at += n + 12;
    }
    assert.equal(phys, 1);
  }
});
test("JPEG JFIF density is written and updated without recompressing image data", () => {
  const input = Uint8Array.from([
    255, 216, 255, 218, 0, 2, 20, 30, 40, 255, 217,
  ]);
  for (const dpi of [72, 150, 300]) {
    const out = Buffer.from(withDpi(withDpi(input, "jpeg", 96), "jpeg", dpi));
    assert.equal(out[13], 1);
    assert.equal(out.readUInt16BE(14), dpi);
    assert.equal(out.readUInt16BE(16), dpi);
    assert.deepEqual(out.subarray(20), Buffer.from(input.subarray(2)));
  }
});

test("individual tiles archive preserves filenames, bytes and CRCs", () => {
  const files = [
    { name: "tile-01.png", data: Uint8Array.of(1, 2, 3, 4) },
    { name: "плитка.png", data: Uint8Array.of(5, 6, 7) },
  ];
  const { zip, crc32 } = require("../export-metadata.js");
  const archive = zip(files),
    view = new DataView(archive.buffer);
  let offset = 0;
  for (const file of files) {
    assert.equal(view.getUint32(offset, true), 0x04034b50);
    assert.equal(view.getUint32(offset + 14, true), crc32(file.data));
    const nameLength = view.getUint16(offset + 26, true),
      start = offset + 30 + nameLength;
    assert.equal(
      new TextDecoder().decode(archive.slice(offset + 30, start)),
      file.name,
    );
    assert.deepEqual(archive.slice(start, start + file.data.length), file.data);
    offset = start + file.data.length;
  }
  assert.equal(view.getUint32(offset, true), 0x02014b50);
  assert.equal(view.getUint32(archive.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(archive.length - 14, true), files.length);
});
