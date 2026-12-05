(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const P = TilerPattern;
  let nextId = 1;
  const createTile = (color = "#000000") => ({
    id: nextId++,
    width: 200,
    height: 600,
    color,
    image: null,
    rotation: 0,
    name: "Цветная плитка",
  });
  const state = {
    tiles: [
      createTile("#000000"),
      createTile("#ffffff"),
      createTile("#92969c"),
    ],
    pattern: "herringbone",
    offset: 100 / 3,
    angle: 45,
    gap: 3,
    grout: "#d5d3cf",
    zoom: 1,
    format: "jpeg",
    dpi: 72,
    repeat: false,
  };
  let selected = null,
    locked = true,
    dragId = null,
    raf = 0,
    toastTimer,
    exporting = false;
  const swatchColors = ["#000000", "#d5bfa2", "#88624d", "#c97443", "#ffffff"];
  function toast(message) {
    $("toast").textContent = message;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("toast").hidden = true), 6500);
  }
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const rgbText = (hex) => rgb(hex).join(", ");
  function parseRGB(value) {
    const a = value
      .split(/[,\s]+/)
      .filter(Boolean)
      .map(Number);
    return a.length === 3 &&
      a.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
      ? "#" + a.map((v) => v.toString(16).padStart(2, "0")).join("")
      : null;
  }
  function swatches(container, colors, change) {
    $(container).replaceChildren(
      ...colors.map((color) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "swatch";
        b.style.setProperty("--swatch", color);
        b.dataset.color = color;
        b.ariaLabel = `Цвет RGB ${rgbText(color)}`;
        b.onclick = () => change(color);
        return b;
      }),
    );
  }
  function markSwatches(container, color) {
    $(container)
      .querySelectorAll("button")
      .forEach((b) => {
        b.classList.toggle("active", b.dataset.color === color);
        b.setAttribute("aria-pressed", String(b.dataset.color === color));
      });
  }
  function makeMaterial(tile, size = 256) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = tile.color;
    ctx.fillRect(0, 0, size, size);
    if (tile.image) {
      ctx.translate(size / 2, size / 2);
      ctx.rotate((tile.rotation * Math.PI) / 180);
      ctx.drawImage(tile.image, -size / 2, -size / 2, size, size);
    }
    return canvas;
  }
  function renderTileList() {
    const list = $("tile-list");
    list.replaceChildren();
    state.tiles.forEach((tile, index) => {
      const b = document.createElement("button");
      b.className = "tile-card";
      b.draggable = true;
      b.ariaLabel = `Плитка ${index + 1}, ${tile.width} на ${tile.height} мм. Редактировать`;
      const thumb = document.createElement("span");
      thumb.className = "tile-thumb";
      thumb.style.backgroundImage = `url(${makeMaterial(tile, 100).toDataURL()})`;
      const label = document.createElement("small");
      label.textContent = `${tile.width} × ${tile.height}`;
      b.append(thumb, label);
      b.onclick = () => openEditor(tile);
      b.ondragstart = (e) => {
        dragId = tile.id;
        b.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(tile.id));
      };
      b.ondragend = () => {
        dragId = null;
        b.classList.remove("dragging");
      };
      b.ondragover = (e) => {
        if (dragId !== null) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
        }
      };
      b.ondrop = (e) => {
        if (dragId === null) return;
        e.preventDefault();
        e.stopPropagation();
        const from = state.tiles.findIndex((t) => t.id === dragId),
          to = state.tiles.indexOf(tile);
        if (from < 0) return;
        const [moved] = state.tiles.splice(from, 1);
        state.tiles.splice(to, 0, moved);
        dragId = null;
        renderTileList();
        schedule();
      };
      list.append(b);
    });
    const add = document.createElement("button");
    add.className = "add-tile";
    add.textContent = "+";
    add.ariaLabel = "Добавить чёрную плитку 200 на 600 мм";
    add.onclick = () => {
      const tile = createTile();
      state.tiles.push(tile);
      syncFormat(200, 600);
      renderTileList();
      schedule();
      openEditor(tile);
    };
    list.append(add);
    $("tile-count").textContent = state.tiles.length;
  }
  function schedule() {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (state.repeat && P.exportProblem(P.config(state), 72)) {
          state.repeat = false;
          $("repeat-toggle").setAttribute("aria-pressed", "false");
        }
        renderPreview();
        updateExportInfo();
      });
  }
  function paint(
    canvas,
    width,
    height,
    { exportMode = false, c = P.config(state), viewWidth, viewHeight } = {},
  ) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const materials = state.tiles.map((t) => ({
      data: makeMaterial(t).getContext("2d").getImageData(0, 0, 256, 256).data,
      portrait: t.height > t.width,
    }));
    const grout = rgb(state.grout),
      frame = ctx.createImageData(width, height),
      data = frame.data,
      seen = new Set();
    const radians = (state.angle * Math.PI) / 180,
      cos = Math.cos(radians),
      sin = Math.sin(radians);
    const scale = (viewWidth || width) / width;
    const sy = (viewHeight || height) / height;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        let wx, wy;
        if (exportMode) {
          const point = P.exportPoint((x + 0.5) / width, (y + 0.5) / height, c);
          wx = point.x;
          wy = point.y;
        } else {
          const nx = (x - width / 2 + 0.5) * scale,
            ny = (y - height / 2 + 0.5) * sy;
          wx = cos * nx + sin * ny;
          wy = -sin * nx + cos * ny;
        }
        const cell = P.locate(wx, wy, c);
        let r = grout[0],
          g = grout[1],
          b = grout[2];
        if (cell) {
          const half = state.gap / 2;
          if (
            cell.x >= half &&
            cell.x < cell.width - half &&
            cell.y >= half &&
            cell.y < cell.height - half
          ) {
            const idx = P.tileIndex(cell, c);
            seen.add(idx);
            const mat = materials[idx];
            let u = (cell.x - half) / (cell.width - state.gap),
              v = (cell.y - half) / (cell.height - state.gap);
            if (cell.vertical) {
              const t = u;
              u = v;
              v = 1 - t;
            }
            if (mat.portrait) {
              const t = u;
              u = 1 - v;
              v = t;
            }
            const offset =
              (Math.min(255, Math.floor(v * 256)) * 256 +
                Math.min(255, Math.floor(u * 256))) *
              4;
            const a = mat.data[offset + 3] / 255;
            r = mat.data[offset] * a + r * (1 - a);
            g = mat.data[offset + 1] * a + g * (1 - a);
            b = mat.data[offset + 2] * a + b * (1 - a);
          }
        }
        const i = (y * width + x) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = 255;
      }
    ctx.putImageData(frame, 0, 0);
    return seen;
  }
  function paintExport(canvas, width, height, c) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx)
      throw Error(
        "Браузер не смог выделить память для изображения. Выберите меньший DPI.",
      );
    ctx.fillStyle = c.state.grout;
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(
      (width * c.U.x) / (c.widthMm * c.widthMm),
      (height * c.V.x) / (c.heightMm * c.heightMm),
      (width * c.U.y) / (c.widthMm * c.widthMm),
      (height * c.V.y) / (c.heightMm * c.heightMm),
      0,
      0,
    );
    const seen = new Set(),
      half = c.state.gap / 2;
    P.eachCell(c, (cell) => {
      const idx = P.tileIndex(cell, c),
        tile = c.state.tiles[idx];
      const w = cell.width - c.state.gap,
        h = cell.height - c.state.gap;
      const x = cell.x + half,
        y = cell.y + half;
      const corners = [
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h],
      ].map(([px, py]) => P.unitPoint(px, py, c));
      const minX = Math.min(...corners.map((p) => p.x)),
        maxX = Math.max(...corners.map((p) => p.x));
      const minY = Math.min(...corners.map((p) => p.y)),
        maxY = Math.max(...corners.map((p) => p.y));
      for (let v = Math.ceil(-maxY); v <= Math.floor(1 - minY); v++)
        for (let u = Math.ceil(-maxX); u <= Math.floor(1 - minX); u++) {
          ctx.save();
          ctx.translate(x + u * c.U.x + v * c.V.x, y + u * c.U.y + v * c.V.y);
          ctx.fillStyle = tile.color;
          ctx.fillRect(0, 0, w, h);
          if (tile.image) {
            ctx.beginPath();
            ctx.rect(0, 0, w, h);
            ctx.clip();
            ctx.translate(w / 2, h / 2);
            ctx.scale(w, h);
            ctx.rotate(
              ((tile.rotation +
                (cell.vertical ? 90 : 0) -
                (tile.height > tile.width ? 90 : 0)) *
                Math.PI) /
                180,
            );
            ctx.drawImage(tile.image, -0.5, -0.5, 1, 1);
          }
          ctx.restore();
          seen.add(idx);
        }
    });
    return seen;
  }
  function renderPreview() {
    const wrap = $("preview-wrap"),
      rect = wrap.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width)),
      height = Math.max(1, Math.round(rect.height));
    const c = P.config(state);
    if (state.repeat) {
      const unit = document.createElement("canvas");
      const ratio = c.widthMm / c.heightMm;
      paintExport(
        unit,
        Math.max(1, Math.round(512 * Math.min(1, ratio))),
        Math.max(1, Math.round(512 / Math.max(1, ratio))),
        c,
      );
      const cv = $("preview");
      cv.width = width;
      cv.height = height;
      const ctx = cv.getContext("2d");
      const cellSize = Math.min(width / 2, (height / 2) * ratio),
        cellHeight = cellSize / ratio;
      for (let y = 0; y < Math.ceil(height / cellHeight); y++)
        for (let x = 0; x < Math.ceil(width / cellSize); x++)
          ctx.drawImage(
            unit,
            x * cellSize,
            y * cellHeight,
            cellSize,
            cellHeight,
          );
      ctx.strokeStyle = "#5474f3";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      for (let x = cellSize; x < width; x += cellSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = cellHeight; y < height; y += cellHeight) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else {
      const viewWidth = width / (0.34 * state.zoom);
      paint($("preview"), width, height, {
        c,
        viewWidth,
        viewHeight: height / (0.34 * state.zoom),
      });
    }
    $("zoom-label").textContent = Math.round(state.zoom * 100) + "%";
    $("pattern-badge").textContent = state.repeat
      ? "Повтор экспортируемого раппорта"
      : state.pattern === "herringbone"
        ? "Прямая ёлочка"
        : "Укладка вразбежку";
  }
  function updateExportInfo() {
    const c = P.config(state),
      size = P.exportSize(c, state.dpi);
    let text = `Раппорт ${c.widthMm.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} × ${c.heightMm.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} мм. ${size.width} × ${size.height} px при ${state.dpi} DPI. Все ${state.tiles.length} материалов в регулярном повторе.`;
    if (c.rotation.error > 0.00001)
      text += ` Угол экспорта ${c.rotation.degrees.toFixed(2)}°.`;
    const problem = P.exportProblem(c, state.dpi);
    if (problem) text += " " + problem;
    $("export-info").textContent = text;
    document.querySelectorAll("[data-dpi]").forEach((button) => {
      const dpi = +button.dataset.dpi,
        dims = P.exportSize(c, dpi),
        issue = P.exportProblem(c, dpi);
      button.querySelector("small").textContent =
        `${dpi} DPI · ${dims.width} × ${dims.height} px${issue ? " · слишком большой файл" : ""}`;
    });
  }
  $("zoom-in").onclick = () => {
    state.zoom = Math.min(3, state.zoom + 0.25);
    schedule();
  };
  $("zoom-out").onclick = () => {
    state.zoom = Math.max(0.25, state.zoom - 0.25);
    schedule();
  };
  $("repeat-toggle").onclick = () => {
    if (!state.repeat) {
      const issue = P.exportProblem(P.config(state), 72);
      if (issue) {
        toast(issue);
        return;
      }
    }
    state.repeat = !state.repeat;
    $("repeat-toggle").setAttribute("aria-pressed", String(state.repeat));
    schedule();
  };
  document.querySelectorAll("[data-pattern]").forEach(
    (button) =>
      (button.onclick = () => {
        state.pattern = button.dataset.pattern;
        state.angle = state.pattern === "herringbone" ? 45 : 0;
        state.offset = 100 / 3;
        $("angle").value = $("angle-number").value = String(state.angle);
        $("offset").value = String(state.offset);
        $("offset-value").textContent = "⅓";
        $("offset-control").hidden = state.pattern !== "running";
        document.querySelectorAll("[data-pattern]").forEach((b) => {
          b.classList.toggle("active", b === button);
          b.setAttribute("aria-pressed", String(b === button));
        });
        schedule();
      }),
  );
  function bindNumber(rangeId, numberId, key, min, max) {
    const change = (e) => {
      const n = Number(e.target.value);
      if (!Number.isFinite(n) || e.target.value === "" || n < min || n > max) {
        e.target.setCustomValidity(`Введите число от ${min} до ${max}`);
        e.target.reportValidity();
        return;
      }
      e.target.setCustomValidity("");
      state[key] = Math.round(n);
      $(rangeId).value = $(numberId).value = String(state[key]);
      schedule();
    };
    $(rangeId).oninput = change;
    $(numberId).onchange = change;
  }
  bindNumber("angle", "angle-number", "angle", -180, 180);
  bindNumber("gap", "gap-number", "gap", 0, 100);
  $("angle").onpointerdown = (e) => ($("angle").step = e.ctrlKey ? "1" : "5");
  document.addEventListener("keydown", (e) => {
    if (e.key === "Control") $("angle").step = "1";
  });
  document.addEventListener("keyup", (e) => {
    if (e.key === "Control") $("angle").step = "5";
  });
  window.addEventListener("blur", () => ($("angle").step = "5"));
  function setOffset(value) {
    state.offset = value;
    $("offset").value = String(value);
    $("offset-value").textContent =
      Math.abs(value - 100 / 3) < 0.01
        ? "⅓"
        : value === 25
          ? "¼"
          : value === 50
            ? "½"
            : `${Math.round(value)}%`;
    schedule();
  }
  $("offset").oninput = (e) => setOffset(Math.round(+e.target.value));
  document
    .querySelectorAll("[data-offset]")
    .forEach((b) => (b.onclick = () => setOffset(+b.dataset.offset)));
  function setGrout(color) {
    state.grout = color;
    $("grout").value = color;
    $("grout-rgb").value = rgbText(color);
    $("grout-rgb").setCustomValidity("");
    markSwatches("grout-presets", color);
    schedule();
  }
  swatches("grout-presets", swatchColors, setGrout);
  $("grout").oninput = (e) => setGrout(e.target.value);
  $("grout-rgb").onchange = (e) => {
    const color = parseRGB(e.target.value);
    if (color) setGrout(color);
    else {
      e.target.setCustomValidity("Три целых числа от 0 до 255, через запятую");
      e.target.reportValidity();
    }
  };
  function openEditor(tile) {
    selected = tile;
    locked = true;
    updateEditor();
    $("tile-dialog").showModal();
  }
  function updateEditor() {
    if (!selected) return;
    $("tile-width").value = selected.width;
    $("tile-height").value = selected.height;
    $("tile-color").value = selected.color;
    $("tile-rgb").value = rgbText(selected.color);
    $("lock").textContent = locked
      ? "🔒 Пропорции сохранены"
      : "🔓 Пропорции свободны";
    $("lock").setAttribute("aria-pressed", String(locked));
    resizeEditor();
    markSwatches("tile-presets", selected.color);
  }
  function resizeEditor() {
    if (!selected) return;
    const stage = $("tile-stage");
    const maxW = Math.max(70, stage.clientWidth || 220),
      maxH = stage.clientHeight || 240;
    const scale = Math.min(maxW / selected.width, maxH / selected.height);
    $("editable-tile").style.width = `${selected.width * scale}px`;
    $("editable-tile").style.height = `${selected.height * scale}px`;
    const cv = $("tile-canvas");
    cv.width = Math.max(1, Math.round(selected.width * scale * 2));
    cv.height = Math.max(1, Math.round(selected.height * scale * 2));
    cv.getContext("2d").drawImage(
      makeMaterial(selected),
      0,
      0,
      cv.width,
      cv.height,
    );
  }
  $("tile-dialog").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      e.preventDefault();
      e.target.blur();
    }
  });
  $("tile-dialog").addEventListener("close", () => {
    selected = null;
  });
  $("lock").onclick = () => {
    locked = !locked;
    updateEditor();
  };
  function syncFormat(width, height) {
    state.tiles.forEach((tile) => {
      tile.width = width;
      tile.height = height;
    });
  }
  function changeDimension(key, value) {
    if (!selected || !Number.isFinite(value) || value < 1 || value > 10000) {
      toast("Размер плитки — от 1 до 10 000 мм.");
      updateEditor();
      return;
    }
    const ratio = selected.width / selected.height;
    const linked = key === "width" ? value / ratio : value * ratio;
    if (locked && (linked < 1 || linked > 10000)) {
      toast(
        "Связанный размер выходит за диапазон 1–10 000 мм. Уменьшите размер или откройте замок.",
      );
      updateEditor();
      return;
    }
    selected[key] = Math.round(value);
    if (locked) {
      if (key === "width")
        selected.height = Math.max(
          1,
          Math.min(10000, Math.round(selected.width / ratio)),
        );
      else
        selected.width = Math.max(
          1,
          Math.min(10000, Math.round(selected.height * ratio)),
        );
    }
    syncFormat(selected.width, selected.height);
    updateEditor();
    renderTileList();
    schedule();
  }
  $("tile-width").onchange = (e) =>
    changeDimension("width", e.target.value === "" ? NaN : +e.target.value);
  $("tile-height").onchange = (e) =>
    changeDimension("height", e.target.value === "" ? NaN : +e.target.value);
  let resize = null;
  $("editable-tile").onpointerdown = (e) => {
    const handle = e.target.dataset.handle;
    if (!handle || !selected) return;
    e.preventDefault();
    const rect = $("editable-tile").getBoundingClientRect();
    resize = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width: selected.width,
      height: selected.height,
      scale: rect.width / selected.width,
      handle,
      target: e.target,
    };
    e.target.setPointerCapture(e.pointerId);
  };
  $("editable-tile").onpointermove = (e) => {
    if (!resize || !selected || e.pointerId !== resize.id) return;
    const step = e.ctrlKey ? 1 : 10;
    const dx = (e.clientX - resize.x) / resize.scale,
      dy = (e.clientY - resize.y) / resize.scale,
      h = resize.handle;
    let w = resize.width + (h.includes("e") ? dx : h.includes("w") ? -dx : 0),
      height =
        resize.height + (h.includes("s") ? dy : h.includes("n") ? -dy : 0);
    if (locked) {
      if (
        h === "n" ||
        h === "s" ||
        (Math.abs(dy / resize.height) > Math.abs(dx / resize.width) &&
          h.length === 2)
      ) {
        height = Math.round(height / step) * step;
        w = (height * resize.width) / resize.height;
      } else {
        w = Math.round(w / step) * step;
        height = (w * resize.height) / resize.width;
      }
    } else {
      if (h.includes("e") || h.includes("w")) w = Math.round(w / step) * step;
      if (h.includes("n") || h.includes("s"))
        height = Math.round(height / step) * step;
    }
    if (locked && (w < 1 || w > 10000 || height < 1 || height > 10000)) return;
    selected.width = Math.max(1, Math.min(10000, Math.round(w)));
    selected.height = Math.max(1, Math.min(10000, Math.round(height)));
    syncFormat(selected.width, selected.height);
    updateEditor();
    schedule();
  };
  function stopResize() {
    if (resize) {
      resize = null;
      renderTileList();
    }
  }
  $("editable-tile").onpointerup = stopResize;
  $("editable-tile").onpointercancel = stopResize;
  function setTileColor(color) {
    if (!selected) return;
    selected.color = color;
    selected.image = null;
    selected.rotation = 0;
    $("tile-rgb").setCustomValidity("");
    updateEditor();
    renderTileList();
    schedule();
  }
  swatches(
    "tile-presets",
    ["#000000", "#ffffff", "#92969c", "#d5bfa2", "#c97443"],
    setTileColor,
  );
  $("tile-color").oninput = (e) => setTileColor(e.target.value);
  $("tile-rgb").onchange = (e) => {
    const color = parseRGB(e.target.value);
    if (color) setTileColor(color);
    else {
      e.target.setCustomValidity("Три целых числа от 0 до 255, через запятую");
      e.target.reportValidity();
    }
  };
  $("rotate-image").onclick = () => {
    if (!selected) return;
    selected.rotation = (selected.rotation + 90) % 360;
    updateEditor();
    renderTileList();
    schedule();
  };
  $("delete-tile").onclick = () => {
    if (!selected) return;
    state.tiles = state.tiles.filter((t) => t !== selected);
    if (!state.tiles.length) state.tiles.push(createTile());
    $("tile-dialog").close();
    renderTileList();
    schedule();
  };
  async function metadata(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const d = new DataView(bytes.buffer);
    let dx = 300,
      dy = 300;
    // PNG pHYs (pixels/metre), JPEG JFIF and EXIF TIFF resolution tags.
    if (d.byteLength > 8 && d.getUint32(0) === 0x89504e47) {
      for (let o = 8; o + 12 <= bytes.length;) {
        const n = d.getUint32(o);
        if (n > bytes.length - o - 12) break;
        if (
          d.getUint32(o + 4) === 0x70485973 &&
          n === 9 &&
          bytes[o + 16] === 1
        ) {
          const x = d.getUint32(o + 8),
            y = d.getUint32(o + 12);
          if (x && y) {
            dx = x * 0.0254;
            dy = y * 0.0254;
          }
        }
        o += n + 12;
      }
    }
    if (bytes[0] === 255 && bytes[1] === 216) {
      for (let o = 2; o + 4 < bytes.length;) {
        if (bytes[o] !== 255) break;
        const marker = bytes[o + 1];
        if (marker === 218 || marker === 217) break;
        const len = d.getUint16(o + 2);
        if (len < 2 || o + 2 + len > bytes.length) break;
        const start = o + 4;
        if (
          marker === 224 &&
          len >= 16 &&
          String.fromCharCode(...bytes.slice(start, start + 5)) === "JFIF\0"
        ) {
          const unit = bytes[start + 7],
            x = d.getUint16(start + 8),
            y = d.getUint16(start + 10);
          if (x && y && unit) {
            dx = x * (unit === 2 ? 2.54 : 1);
            dy = y * (unit === 2 ? 2.54 : 1);
          }
        }
        if (
          marker === 225 &&
          len > 16 &&
          String.fromCharCode(...bytes.slice(start, start + 6)) === "Exif\0\0"
        ) {
          try {
            const base = start + 6,
              le = d.getUint16(base) === 0x4949;
            const ifd = base + d.getUint32(base + 4, le),
              entries = d.getUint16(ifd, le);
            let x,
              y,
              unit = 2;
            for (let k = 0; k < entries; k++) {
              const a = ifd + 2 + 12 * k;
              if (a + 12 > o + 2 + len) break;
              const tag = d.getUint16(a, le),
                type = d.getUint16(a + 2, le),
                count = d.getUint32(a + 4, le);
              if (tag === 0x128 && type === 3) unit = d.getUint16(a + 8, le);
              if (
                (tag === 0x11a || tag === 0x11b) &&
                type === 5 &&
                count === 1
              ) {
                const off = base + d.getUint32(a + 8, le);
                if (off + 8 <= o + 2 + len) {
                  const denominator = d.getUint32(off + 4, le);
                  const v = d.getUint32(off, le) / denominator;
                  if (Number.isFinite(v) && v > 0) {
                    if (tag === 0x11a) x = v;
                    else y = v;
                  }
                }
              }
            }
            if (unit === 2 || unit === 3) {
              if (x) dx = x * (unit === 3 ? 2.54 : 1);
              if (y) dy = y * (unit === 3 ? 2.54 : 1);
            }
          } catch {
            /* Ignore malformed optional metadata. */
          }
        }
        o += 2 + len;
      }
    }
    return { dx, dy };
  }
  async function loadImage(file) {
    if (!file.type.startsWith("image/"))
      throw Error(`«${file.name}»: выберите изображение.`);
    if (file.size > 40 * 1024 * 1024)
      throw Error(`«${file.name}»: максимум 40 МБ на изображение.`);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight)
        throw Error("Пустое изображение");
      const dpi = await metadata(file);
      return {
        image,
        width: Math.max(
          1,
          Math.min(10000, Math.round((image.naturalWidth / dpi.dx) * 25.4)),
        ),
        height: Math.max(
          1,
          Math.min(10000, Math.round((image.naturalHeight / dpi.dy) * 25.4)),
        ),
        name: file.name,
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function importFiles(files, replace = null) {
    const errors = [];
    let format = null;
    for (const file of files) {
      try {
        const loaded = await loadImage(file);
        if (replace) {
          Object.assign(replace, {
            image: loaded.image,
            name: loaded.name,
            rotation: 0,
          });
          break;
        }
        const tile = createTile();
        Object.assign(tile, loaded);
        if (!format) format = { width: loaded.width, height: loaded.height };
        tile.sourceWidth = loaded.width;
        tile.sourceHeight = loaded.height;
        state.tiles.push(tile);
      } catch (error) {
        errors.push(error.message || `Не удалось открыть «${file.name}».`);
      }
    }
    if (format) syncFormat(format.width, format.height);
    renderTileList();
    if (selected) updateEditor();
    schedule();
    if (errors.length) toast(errors.join(" "));
  }
  $("upload").onclick = () => $("files").click();
  $("files").onchange = async (e) => {
    await importFiles(e.target.files);
    e.target.value = "";
  };
  $("replace-image").onclick = () => $("replacement").click();
  $("replacement").onchange = async (e) => {
    if (selected) await importFiles(e.target.files, selected);
    e.target.value = "";
  };
  let dragDepth = 0;
  document.addEventListener("dragenter", (e) => {
    if ([...e.dataTransfer.types].includes("Files")) {
      e.preventDefault();
      dragDepth++;
      $("drop-overlay").hidden = false;
    }
  });
  document.addEventListener("dragover", (e) => {
    if ([...e.dataTransfer.types].includes("Files")) e.preventDefault();
  });
  document.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) $("drop-overlay").hidden = true;
  });
  document.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    $("drop-overlay").hidden = true;
    if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files);
  });
  window.addEventListener("blur", () => {
    dragDepth = 0;
    $("drop-overlay").hidden = true;
  });
  $("format-toggle").onclick = () => {
    const hidden = !$("format-menu").hidden;
    $("format-menu").hidden = hidden;
    $("format-toggle").setAttribute("aria-expanded", String(!hidden));
  };
  document.querySelectorAll("[data-format]").forEach(
    (button) =>
      (button.onclick = () => {
        state.format = button.dataset.format;
        state.dpi = +button.dataset.dpi;
        const preset = P.EXPORT_PRESETS.find((p) => p.dpi === state.dpi);
        $("format-label").textContent =
          `${state.format.toUpperCase()} ${preset.name}`;
        $("format-menu").hidden = true;
        $("format-toggle").setAttribute("aria-expanded", "false");
        updateExportInfo();
        downloadPattern();
      }),
  );
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".export-group")) {
      $("format-menu").hidden = true;
      $("format-toggle").setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      $("format-menu").hidden = true;
      $("format-toggle").setAttribute("aria-expanded", "false");
    }
  });
  async function downloadPattern() {
    if (exporting) return;
    const snapshot = {
      ...state,
      tiles: state.tiles.map((tile) => ({ ...tile })),
    };
    const c = P.config(snapshot),
      dpi = state.dpi,
      format = state.format;
    const issue = P.exportProblem(c, dpi);
    if (issue) {
      toast(issue);
      return;
    }
    exporting = true;
    $("export").disabled = true;
    $("format-toggle").disabled = true;
    document.body.classList.add("exporting");
    toast("Готовим бесшовную текстуру…");
    await new Promise((resolve) => setTimeout(resolve, 60));
    let canvas;
    try {
      const { width, height } = P.exportSize(c, dpi);
      canvas = document.createElement("canvas");
      const seen = paintExport(canvas, width, height, c);
      if (seen.size !== c.count)
        throw Error("Не удалось разместить все материалы в раппорте.");
      const raw = await new Promise((resolve) =>
        canvas.toBlob(resolve, `image/${format}`, 1),
      );
      if (!raw)
        throw Error(
          "Браузер не смог создать изображение. Выберите меньший DPI.",
        );
      const bytes = TilerExport.withDpi(await raw.arrayBuffer(), format, dpi);
      const blob = new Blob([bytes], { type: `image/${format}` });
      const url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = `tiler-${c.state.pattern}-${dpi}dpi-${width}x${height}.${format === "jpeg" ? "jpg" : "png"}`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast(
        `Текстура ${format.toUpperCase()} готова: ${width} × ${height} px, ${dpi} DPI.`,
      );
    } catch (error) {
      toast(error.message || "Не удалось экспортировать текстуру.");
    } finally {
      if (canvas) {
        canvas.width = canvas.height = 1;
      }
      exporting = false;
      $("export").disabled = false;
      $("format-toggle").disabled = false;
      document.body.classList.remove("exporting");
    }
  }
  $("export").onclick = downloadPattern;
  new ResizeObserver(() => {
    schedule();
    if (selected) resizeEditor();
  }).observe($("preview-wrap"));
  $("tile-dialog").addEventListener("toggle", () => {
    if (selected) resizeEditor();
  });
  renderTileList();
  setGrout(state.grout);
  schedule();
})();
