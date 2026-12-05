/* Add physical resolution to browser-generated PNG/JPEG without recompression. */
(function (root) {
  "use strict";
  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++)
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function concatenate(parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
  function withDpi(bytes, format, dpi) {
    bytes = new Uint8Array(bytes);
    if (format === "png") {
      const chunk = new Uint8Array(21),
        d = new DataView(chunk.buffer);
      d.setUint32(0, 9);
      chunk.set([112, 72, 89, 115], 4);
      d.setUint32(8, Math.round(dpi / 0.0254));
      d.setUint32(12, Math.round(dpi / 0.0254));
      chunk[16] = 1;
      d.setUint32(17, crc32(chunk.subarray(4, 17)));
      const parts = [bytes.subarray(0, 8)],
        view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let at = 8; at + 12 <= bytes.length;) {
        const size = view.getUint32(at) + 12;
        if (at + size > bytes.length) throw Error("Повреждён PNG");
        const type = view.getUint32(at + 4);
        if (type !== 0x70485973) parts.push(bytes.subarray(at, at + size));
        if (type === 0x49484452) parts.push(chunk);
        at += size;
      }
      return concatenate(parts);
    }
    const out = bytes.slice(),
      d = new DataView(out.buffer);
    for (let at = 2; at + 4 < out.length;) {
      if (out[at] !== 255) break;
      const marker = out[at + 1];
      if (marker === 218 || marker === 217) break;
      const length = d.getUint16(at + 2);
      if (length < 2 || at + 2 + length > out.length) break;
      if (
        marker === 224 &&
        length >= 16 &&
        out[at + 4] === 74 &&
        out[at + 5] === 70 &&
        out[at + 6] === 73 &&
        out[at + 7] === 70 &&
        out[at + 8] === 0
      ) {
        out[at + 11] = 1;
        d.setUint16(at + 12, dpi);
        d.setUint16(at + 14, dpi);
        return out;
      }
      at += length + 2;
    }
    const jfif = new Uint8Array([
      255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0,
    ]);
    const view = new DataView(jfif.buffer);
    view.setUint16(12, dpi);
    view.setUint16(14, dpi);
    return concatenate([out.subarray(0, 2), jfif, out.subarray(2)]);
  }
  const api = { withDpi, crc32 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TilerExport = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
