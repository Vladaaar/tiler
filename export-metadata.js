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
      for (let at = 8; at + 12 <= bytes.length; ) {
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
    for (let at = 2; at + 4 < out.length; ) {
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
  // Store entries without recompressing PNG/JPEG. A single download also works
  // when the browser blocks multiple automatic downloads.
  function zip(files) {
    const local = [],
      central = [];
    let offset = 0;
    for (const file of files) {
      const name = new TextEncoder().encode(file.name);
      const data = new Uint8Array(file.data);
      const checksum = crc32(data);
      const header = new Uint8Array(30 + name.length);
      const h = new DataView(header.buffer);
      h.setUint32(0, 0x04034b50, true);
      h.setUint16(4, 20, true);
      h.setUint16(6, 0x0800, true);
      h.setUint32(14, checksum, true);
      h.setUint32(18, data.length, true);
      h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true);
      header.set(name, 30);
      local.push(header, data);
      const entry = new Uint8Array(46 + name.length);
      const e = new DataView(entry.buffer);
      e.setUint32(0, 0x02014b50, true);
      e.setUint16(4, 20, true);
      e.setUint16(6, 20, true);
      e.setUint16(8, 0x0800, true);
      e.setUint32(16, checksum, true);
      e.setUint32(20, data.length, true);
      e.setUint32(24, data.length, true);
      e.setUint16(28, name.length, true);
      e.setUint32(42, offset, true);
      entry.set(name, 46);
      central.push(entry);
      offset += header.length + data.length;
    }
    const directory = concatenate(central);
    const end = new Uint8Array(22),
      e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, files.length, true);
    e.setUint16(10, files.length, true);
    e.setUint32(12, directory.length, true);
    e.setUint32(16, offset, true);
    return concatenate([...local, directory, end]);
  }
  const api = { withDpi, crc32, zip };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TilerExport = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
