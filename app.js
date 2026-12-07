(async () => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    L = TilerLayout,
    P = TilerPattern;
  const dict = {
    brand: ["плиточник", "tiler"],
    repeat: ["Раппорт", "Repeat"],
    ornament: ["Орнамент", "Pattern"],
    tiles: ["Отдельные плитки", "Individual tiles"],
    export: ["Экспорт", "Export"],
    exportKind: ["Вариант экспорта", "Export type"],
    quality: ["Качество", "Quality"],
    format: ["Формат", "Format"],
    layouts: ["Раскладки", "Layouts"],
    allLayouts: ["Все раскладки", "All layouts"],
    canvas: ["Холст с паттерном", "Pattern canvas"],
    shape: ["Форма орнамента", "Pattern shape"],
    infinite: ["Бесконечный", "Infinite"],
    rectangle: ["Прямоугольник", "Rectangle"],
    triangle: ["Треугольник", "Triangle"],
    circle: ["Круг", "Circle"],
    mm: ["мм", "mm"],
    tileWidth: ["Длина плитки", "Tile length"],
    tileHeight: ["Ширина плитки", "Tile width"],
    joint: ["Шов", "Joint"],
    outline: ["Показать раппорт", "Show repeat outline"],
    offset: ["Смещение", "Offset"],
    rotateNext: ["Поворот следующей группы", "Rotate next group"],
    settings: ["Настройки раскладки", "Layout settings"],
    center: ["Центр симметрии", "Symmetry center"],
    resizeImage: ["Изменить размер изображения", "Resize image"],
    rotateImage: ["Повернуть изображение", "Rotate image"],
    rotation: ["Вращение орнамента", "Pattern rotation"],
    zoomOut: ["Уменьшить", "Zoom out"],
    zoomIn: ["Увеличить", "Zoom in"],
    resetView: ["Вписать раппорт", "Fit repeat"],
    materials: ["Материалы", "Materials"],
    emptyMaterials: ["Добавьте цвет или изображение", "Add a color or image"],
    addColor: ["+ Добавить цвет", "+ Add color"],
    addImage: ["+ Добавить изображение", "+ Add image"],
    color: ["Цвет", "Color"],
    saturation: ["Насыщенность / яркость", "Saturation / brightness"],
    hue: ["Цветовой тон", "Hue"],
    horizontal: ["По горизонтали", "Horizontal"],
    vertical: ["По вертикали", "Vertical"],
    jointColor: ["Цвет шва", "Joint color"],
    leftStack: ["Левая стопка", "Left stack"],
    rightStack: ["Правая стопка", "Right stack"],
    sameRight: ["Правая — такая же", "Same right stack"],
    symmetry: ["Симметрия", "Symmetry"],
    off: ["Выключена", "Off"],
    fromCenter: ["Из центра", "From center"],
    aroundGroup: ["Вокруг группы", "Around a group"],
    stack: ["Стопка", "Stack"],
    two: ["Две плитки", "Two tiles"],
    three: ["Три плитки", "Three tiles"],
    pShape: ["Буквой П", "U-shaped"],
    cancel: ["Отмена", "Cancel"],
    save: ["Сохранить", "Save"],
    dropImages: ["Отпустите изображения", "Drop your images"],
    herringbone: ["Ёлочка", "Herringbone"],
    running: ["Прямая", "Straight"],
    stacks: ["Стопками", "Basket weave"],
    chevron: ["Шеврон", "Chevron"],
    rhombus: ["Ромб", "Rhombus"],
    hexagon: ["Шестигранник", "Hexagon"],
    penrose: ["Мозаика Пенроуза", "Penrose mosaic"],
    remove: ["Удалить материал", "Delete material"],
    move: ["Перетащите для изменения порядка", "Drag to reorder"],
    loading: ["Загрузка", "Loading"],
    image: ["Изображение", "Image"],
    hex: ["Цвет HEX", "HEX color"],
    invalidColor: ["Введите HEX: #RRGGBB", "Enter HEX: #RRGGBB"],
    invalidNumber: ["Проверьте значение", "Check the value"],
    invalidTriangle: [
      "Сумма двух сторон должна быть больше третьей",
      "The sum of two sides must exceed the third",
    ],
    preparing: ["Готовим изображение…", "Preparing image…"],
    done: ["Экспорт готов", "Export ready"],
    tooLarge: [
      "Изображение слишком большое. Выберите меньший DPI или размер.",
      "The image is too large. Choose a lower DPI or smaller size.",
    ],
    loadingWait: [
      "Дождитесь загрузки изображений",
      "Wait for the images to load",
    ],
    noMaterials: [
      "Добавьте хотя бы один материал",
      "Add at least one material",
    ],
    downloadError: [
      "Не удалось создать изображение",
      "Could not create the image",
    ],
    tileLimit: [
      "Слишком много плиток. Увеличьте масштаб.",
      "Too many tiles. Zoom in.",
    ],
    fileError: ["Не удалось открыть изображение", "Could not open image"],
    uploadError: [
      "Выберите изображение до 40 МБ",
      "Choose an image up to 40 MB",
    ],
    defaultSize: ["Размер по раппорту", "Size from repeat"],
    radius: ["Радиус", "Radius"],
    side: ["Сторона", "Side"],
    centerCut: ["Симметричный орнамент", "Symmetrical pattern"],
  };
  const names = [
    "herringbone",
    "running",
    "stacks",
    "chevron",
    "rhombus",
    "hexagon",
    "penrose",
  ];
  let nextId = 1,
    raf = 0,
    geometry = null,
    view = null,
    activeCell = null,
    hoverPoint = null,
    drag = null,
    edit = null,
    colorTarget = null,
    dimensionKey = null,
    dragId = null,
    exporting = false,
    toastTimer;
  const state = {
    language: "ru",
    tiles: [],
    pools: {},
    activeVariant: 0,
    offsetAxis: "horizontal",
    offsetVertical: 100 / 3,
    hexSide: 200,
    width: 200,
    height: 600,
    pattern: "herringbone",
    gap: 3,
    gapY: null,
    grout: "#d5d3cf",
    offset: 100 / 3,
    angle: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
    leftCount: 1,
    rightSame: true,
    rightCount: 1,
    rightWidth: 200,
    rightHeight: 600,
    symmetry: "none",
    centerX: 0,
    centerY: 0,
    stackCount: 2,
    stackMode: "2",
    rotateNext: true,
    shape: "infinite",
    dimensions: {},
    lastDimension: null,
    exportKind: "repeat",
    dpi: 72,
    format: "jpeg",
    outline: true,
  };
  let placeholder = null;
  const t = (key) => dict[key]?.[state.language === "ru" ? 0 : 1] ?? key;
  const createTile = (kind = "color") => ({
    id: nextId++,
    kind,
    color: "#000000",
    image: null,
    name: "",
    loading: false,
    transform: null,
  });
  const defaultTile = {
    id: 0,
    kind: "placeholder",
    color: "#f0f1ec",
    image: null,
  };
  function poolKey(pattern = state.pattern, variant = state.activeVariant) {
    return ["chevron", "penrose"].includes(pattern)
      ? `${pattern}:${variant}`
      : "common";
  }
  function syncPool() {
    state.pools[poolKey()] = state.tiles;
  }
  function materials() {
    syncPool();
    const tiles = [...(state.tiles.length ? state.tiles : [defaultTile])];
    tiles.pools = [0, 1].map((v) => {
      const pool = state.pools[poolKey(state.pattern, v)];
      return pool?.length ? pool : [defaultTile];
    });
    return tiles;
  }
  function switchVariant(v) {
    syncPool();
    state.activeVariant = v;
    state.tiles = state.pools[poolKey()] ??= [];
    renderMaterials();
    schedule();
  }

  const effective = () => ({
    ...state,
    tiles: Array.from(
      {
        length:
          Math.max(...materials().pools.map((p) => p.length)) *
          (state.pattern === "chevron" ? 2 : 1),
      },
      () => ({
        width: state.width,
        height: state.height,
      }),
    ),
  });
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function icon(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
      u = document.createElementNS(s.namespaceURI, "use");
    u.setAttribute("href", `#i-${name}`);
    s.append(u);
    return s;
  }
  function toast(message) {
    $("toast").textContent = message;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("toast").hidden = true), 6000);
  }
  function translate() {
    document.documentElement.lang = state.language;
    document
      .querySelectorAll("[data-i18n]")
      .forEach((el) => (el.textContent = t(el.dataset.i18n)));
    document
      .querySelectorAll("[data-label]")
      .forEach((el) => el.setAttribute("aria-label", t(el.dataset.label)));
    document.querySelectorAll("[data-title]").forEach((el) => {
      el.title = t(el.dataset.title);
      el.setAttribute("aria-label", t(el.dataset.title));
    });
    $("language").textContent = state.language === "ru" ? "EN" : "RU";
    $("language").ariaLabel =
      state.language === "ru" ? "Switch to English" : "Переключить на русский";
    renderMaterials();
    renderShapeFields();
    updateControls();
    schedule(false);
  }
  $("language").onclick = () => {
    state.language = state.language === "ru" ? "en" : "ru";
    translate();
  };
  function closePopovers(except = null) {
    document.querySelectorAll(".popover").forEach((p) => {
      if (p.id !== except && p.id !== "image-popover") p.hidden = true;
    });
    if (except !== "color-popover") colorTarget = null;
  }
  function positionPopover(el, anchor) {
    const wr = $("workspace").getBoundingClientRect(),
      ar = anchor?.getBoundingClientRect?.();
    const x = ar ? ar.left - wr.left : anchor?.x ?? wr.width / 2,
      y = ar ? ar.top - wr.top : anchor?.y ?? wr.height / 2,
      ah = ar?.height ?? 0;
    const w = el.offsetWidth,
      h = el.offsetHeight;
    let left = x + 16,
      top = y + ah + 12;
    if (left + w > wr.width - 12) left = x - w - 12;
    if (top + h > wr.height - 60) top = y - h - 12;
    el.style.left = `${clamp(left, 12, Math.max(12, wr.width - w - 12))}px`;
    el.style.top = `${clamp(top, 12, Math.max(12, wr.height - h - 12))}px`;
  }
  function openPopover(id, anchor) {
    const el = $(id),
      was = !el.hidden;
    closePopovers(id);
    el.hidden = was;
    if (!was) positionPopover(el, anchor);
    return !was;
  }
  document.addEventListener("pointerdown", (e) => {
    if (
      e.target.closest(
        ".popover,.measure,.canvas-button,#symmetry-center,#preview,.image-controls",
      )
    )
      return;
    closePopovers();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (edit) finishImage(false);
      else closePopovers();
    }
  });
  function schedule(rebuild = true) {
    if (!ready) return;
    if (ready) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveProject, 350);
    }
    if (rebuild) geometry = null;
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        try {
          geometry ??= L.build(effective());
          updateControls();
          renderPreview();
          updateExportInfo();
        } catch (e) {
          toast(e.message === "triangle" ? t("invalidTriangle") : e.message);
        }
      });
  }
  function currentGeometry() {
    return geometry ?? (geometry = L.build(effective()));
  }
  function normalizedPose(
    tile,
    w = state.width,
    h = state.height,
    mode = "fill",
  ) {
    const img = tile.image || placeholder;
    if (!img) return { x: 0, y: 0, width: w, height: h, angle: 0 };
    const scale = (mode === "fit" ? Math.min : Math.max)(
      w / img.naturalWidth,
      h / img.naturalHeight,
    );
    return {
      x: 0,
      y: 0,
      width: img.naturalWidth * scale,
      height: img.naturalHeight * scale,
      angle: 0,
    };
  }
  function drawImagePose(ctx, tile, w, h, pose = null) {
    const img = tile.image;
    if (!img) return;
    if (tile.kind === "placeholder") {
      const pattern = ctx.createPattern(img, "repeat");
      pattern.setTransform(
        new DOMMatrix().scale(40 / img.naturalWidth, 40 / img.naturalHeight),
      );
      ctx.save();
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }
    const horizontal = w > h && state.height >= state.width;
    const tw = horizontal ? h : w,
      th = horizontal ? w : h;
    const p = pose || tile.transform || normalizedPose(tile, tw, th);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    if (horizontal) ctx.rotate(-Math.PI / 2);
    if (tile.transform || pose) ctx.scale(tw / state.width, th / state.height);
    ctx.translate(p.x, p.y);
    ctx.rotate((p.angle * Math.PI) / 180);
    ctx.drawImage(img, -p.width / 2, -p.height / 2, p.width, p.height);
    ctx.restore();
  }
  function polygonPath(ctx, points) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }
  function materialMask() {
    const w = state.width,
      h = state.height;
    if (["rhombus", "penrose"].includes(state.pattern))
      return [
        { x: 0, y: -h / 2 },
        { x: w / 2, y: 0 },
        { x: 0, y: h / 2 },
        { x: -w / 2, y: 0 },
      ];
    if (state.pattern === "hexagon")
      return [
        { x: -w / 2, y: 0 },
        { x: -w / 4, y: -h / 2 },
        { x: w / 4, y: -h / 2 },
        { x: w / 2, y: 0 },
        { x: w / 4, y: h / 2 },
        { x: -w / 4, y: h / 2 },
      ];
    return [
      { x: -w / 2, y: -h / 2 },
      { x: w / 2, y: -h / 2 },
      { x: w / 2, y: h / 2 },
      { x: -w / 2, y: h / 2 },
    ];
  }
  function drawCell(ctx, cell, tiles = materials(), outlineOnly = false) {
    const pts = cell.points;
    if (pts.length < 3) return;
    ctx.save();
    polygonPath(ctx, pts);
    if (outlineOnly) {
      ctx.stroke();
      ctx.restore();
      return;
    }
    const pool = tiles.pools?.[cell.variant ?? 0] ?? tiles;
    const tile =
      pool[
        (state.pattern === "chevron"
          ? Math.floor(cell.index / 2)
          : cell.index) % pool.length
      ] || defaultTile;
    ctx.fillStyle = tile.color || "#fff";
    ctx.fill();
    ctx.clip();
    if (tile.image) {
      if (pts.length === 4 && !["rhombus", "penrose"].includes(state.pattern)) {
        const a = pts[0],
          b = pts[1],
          d = pts[3];
        ctx.transform(
          (b.x - a.x) / cell.width,
          (b.y - a.y) / cell.width,
          (d.x - a.x) / cell.height,
          (d.y - a.y) / cell.height,
          a.x,
          a.y,
        );
        drawImagePose(ctx, tile, cell.width, cell.height);
      } else {
        const b = L.bounds(pts);
        ctx.translate(b.x, b.y);
        drawImagePose(ctx, tile, b.right - b.x, b.bottom - b.y);
      }
    }
    ctx.restore();
  }
  function worldPoint(x, y) {
    const co = Math.cos(view.radians),
      si = Math.sin(view.radians),
      px = (x - view.cx) / view.scale,
      py = (y - view.cy) / view.scale;
    return { x: co * px + si * py + view.ox, y: -si * px + co * py + view.oy };
  }
  function screenPoint(p) {
    const x = p.x - view.ox,
      y = p.y - view.oy,
      co = Math.cos(view.radians),
      si = Math.sin(view.radians);
    return {
      x: view.cx + view.scale * (co * x - si * y),
      y: view.cy + view.scale * (si * x + co * y),
    };
  }
  function paintRegion(ctx, c, b, tiles = materials(), outline = false) {
    L.cells(c, b, (cell) => drawCell(ctx, cell, tiles, outline));
  }
  function clipShape(ctx, sh) {
    ctx.beginPath();
    if (sh.radius)
      ctx.arc(sh.width / 2, sh.height / 2, sh.radius, 0, Math.PI * 2);
    else if (sh.points) {
      sh.points.forEach((p, i) =>
        i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y),
      );
      ctx.closePath();
    } else ctx.rect(0, 0, sh.width, sh.height);
    ctx.clip();
  }
  function renderPreview() {
    const canvas = $("preview"),
      rect = canvas.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio || 1, 2),
      w = rect.width,
      h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    if (edit) {
      renderImageEditor(ctx, w, h);
      return;
    }
    const c = currentGeometry(),
      finite = state.shape !== "infinite",
      sh = finite ? L.shape(state, c) : null;
    const pw = sh?.width ?? Math.min(c.widthMm, state.height * 8),
      ph = sh?.height ?? Math.min(c.heightMm, state.height * 8);
    const base = Math.min((w - 110) / pw, (h - 170) / ph, 0.85);
    view = {
      cx: w / 2,
      cy: h / 2 + 12,
      scale: Math.max(0.008, base) * state.zoom,
      radians: (state.angle * Math.PI) / 180,
      ox: (c.periodic ? c.widthMm / 2 : 0) + state.panX,
      oy: (c.periodic ? c.heightMm / 2 : 0) + state.panY,
      w,
      h,
    };
    const corners = [
        worldPoint(0, 0),
        worldPoint(w, 0),
        worldPoint(w, h),
        worldPoint(0, h),
      ],
      b = L.bounds(corners);
    ctx.save();
    if (sh) {
      ctx.translate(view.cx, view.cy);
      ctx.scale(view.scale, view.scale);
      ctx.translate(-sh.width / 2, -sh.height / 2);
      clipShape(ctx, sh);
      ctx.translate(sh.width / 2, sh.height / 2);
      ctx.scale(1 / view.scale, 1 / view.scale);
      ctx.translate(-view.cx, -view.cy);
    }
    ctx.translate(view.cx, view.cy);
    ctx.rotate(view.radians);
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.ox, -view.oy);
    const draw = () => {
      ctx.fillStyle = state.grout;
      ctx.fillRect(b.x, b.y, b.right - b.x, b.bottom - b.y);
      paintRegion(ctx, c, b);
    };
    if (sh) {
      draw();
    } else {
      ctx.globalAlpha = 0.8;
      draw();
      ctx.globalAlpha = 1;
      if (c.periodic) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, c.widthMm, c.heightMm);
        ctx.clip();
        draw();
        ctx.restore();
      }
    }
    ctx.restore();
    const outlinePoints = (
      sh
        ? sh.points ?? [
            { x: 0, y: 0 },
            { x: sh.width, y: 0 },
            { x: sh.width, y: sh.height },
            { x: 0, y: sh.height },
          ]
        : [
            { x: 0, y: 0 },
            { x: c.widthMm, y: 0 },
            { x: c.widthMm, y: c.heightMm },
            { x: 0, y: c.heightMm },
          ]
    ).map((p) =>
      sh
        ? {
            x: view.cx + (p.x - sh.width / 2) * view.scale,
            y: view.cy + (p.y - sh.height / 2) * view.scale,
          }
        : screenPoint(p),
    );
    if (state.outline && (c.periodic || sh)) {
      ctx.save();
      ctx.strokeStyle = "#0c8ce9";
      ctx.lineWidth = 1;
      if (sh?.radius) {
        const p = { x: view.cx, y: view.cy };
        ctx.beginPath();
        ctx.arc(p.x, p.y, sh.radius * view.scale, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        polygonPath(ctx, outlinePoints);
        ctx.stroke();
      }
      ctx.restore();
    }
    let selected = null;
    const focus = hoverPoint ?? screenPoint({ x: view.ox, y: view.oy });
    const wp = worldPoint(focus.x, focus.y);
    L.cells(
      c,
      { x: wp.x - 1, y: wp.y - 1, right: wp.x + 1, bottom: wp.y + 1 },
      (cell) => {
        if (L.contains(cell.points, wp.x, wp.y)) selected = cell;
      },
    );
    if (!selected)
      L.cells(
        c,
        {
          x: view.ox - state.height,
          y: view.oy - state.height,
          right: view.ox + state.height,
          bottom: view.oy + state.height,
        },
        (cell) => {
          const mid = cell.points.reduce(
            (m, p) => ({
              x: m.x + p.x / cell.points.length,
              y: m.y + p.y / cell.points.length,
            }),
            { x: 0, y: 0 },
          );
          const distance = (mid.x - view.ox) ** 2 + (mid.y - view.oy) ** 2;
          if (!selected || distance < selected.distance)
            selected = { ...cell, distance };
        },
      );
    activeCell = selected;
    positionAnnotations(outlinePoints, selected, sh);
    $("zoom-label").textContent = Math.round(state.zoom * 100) + "%";
  }
  function positionAnnotations(outline, cell, sh) {
    if (!view) return;
    const used = [],
      clampButton = (id, x, y) => {
        const el = $(id);
        if (el.hidden) return;
        const w = el.offsetWidth || 34,
          h = el.offsetHeight || 25;
        x = clamp(x, 12, Math.max(12, view.w - w - 12));
        y = clamp(y, 90, Math.max(90, view.h - h - 65));
        for (let tries = 0; tries < 15; tries++) {
          if (
            !used.some(
              (b) =>
                x < b.x + b.w + 7 &&
                x + w + 7 > b.x &&
                y < b.y + b.h + 7 &&
                y + h + 7 > b.y,
            )
          )
            break;
          y += h + 9;
          if (y + h > view.h - 65) {
            y = 90;
            x = clamp(x + w + 12, 12, Math.max(12, view.w - w - 12));
          }
        }
        el.style.left = x + "px";
        el.style.top = y + "px";
        used.push({ x, y, w, h });
      };
    const ob = L.bounds(outline),
      pts = cell?.points.map(screenPoint) ?? [],
      cb = pts.length ? L.bounds(pts) : ob;
    $("width-badge").textContent =
      state.pattern === "hexagon" ? state.hexSide : state.height;
    $("height-badge").hidden = state.pattern === "hexagon";
    $("height-badge").textContent = state.width;
    $("height-badge").classList.add("dimension-side");
    const edges = pts
      .map((a, i) => {
        const b = pts[(i + 1) % pts.length];
        return {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          length: Math.hypot(a.x - b.x, a.y - b.y),
        };
      })
      .sort((a, b) => a.length - b.length);
    function onEdge(id, edge) {
      if (!edge) return;
      const el = $(id);
      el.style.left = edge.x - el.offsetWidth / 2 + "px";
      el.style.top = edge.y - el.offsetHeight / 2 + "px";
      used.push({
        x: edge.x - el.offsetWidth / 2,
        y: edge.y - el.offsetHeight / 2,
        w: el.offsetWidth,
        h: el.offsetHeight,
      });
    }
    onEdge(
      "width-badge",
      edges.slice(Math.floor(edges.length / 2)).sort((a, b) => a.y - b.y)[0],
    );
    onEdge(
      "height-badge",
      edges.slice(0, Math.ceil(edges.length / 2)).sort((a, b) => b.x - a.x)[0],
    );
    const mid = pts.length
      ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }
      : { x: view.w / 2, y: view.h / 2 };
    clampButton("gap-badge", mid.x + 8, mid.y + 9);
    clampButton("repeat-eye", ob.right + 10, ob.y - 15);
    clampButton("offset-button", mid.x - 70, mid.y + 26);
    clampButton(
      "settings-button",
      Math.min(ob.right, view.w - 45) + 13,
      Math.min(ob.bottom, view.h - 120) + 13,
    );
    clampButton("group-rotation", view.w / 2 + 45, view.h / 2 - 65);
    const lines = $("dimension-lines");
    lines.replaceChildren();
    const cc = screenPoint({ x: state.centerX, y: state.centerY });
    if (!$("symmetry-center").hidden) {
      $("symmetry-center").style.left = cc.x - 11 + "px";
      $("symmetry-center").style.top = cc.y - 11 + "px";
    }
  }
  function updateControls() {
    document.querySelectorAll("[data-pattern]").forEach((b) => {
      b.classList.toggle("active", b.dataset.pattern === state.pattern);
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.pattern === state.pattern),
      );
    });
    $("gap-badge").querySelector("span").textContent =
      state.gap + (state.gapY !== null ? " × " + state.gapY : "");
    $("gap-badge").querySelector("i").style.background = state.grout;
    $("repeat-eye").hidden = !(
      currentGeometry().periodic || state.shape !== "infinite"
    );
    $("repeat-eye").setAttribute("aria-pressed", String(state.outline));
    $("settings-button").hidden = ![
      "herringbone",
      "chevron",
      "stacks",
    ].includes(state.pattern);
    $("offset-button").hidden = !["running", "stacks"].includes(state.pattern);
    $("group-rotation").hidden = state.pattern !== "stacks";
    $("group-rotation").setAttribute("aria-pressed", String(state.rotateNext));
    $("symmetry-center").hidden =
      state.pattern !== "herringbone" || state.symmetry === "none";
    $("rotation-value").textContent = state.angle + "°";
    document
      .querySelectorAll("[data-for]")
      .forEach(
        (el) =>
          (el.hidden = !el.dataset.for.split(" ").includes(state.pattern)),
      );
    const periodic = currentGeometry().periodic;
    $("export-kind").querySelector("[value=repeat]").disabled = !periodic;
    if (!periodic && state.exportKind === "repeat")
      state.exportKind = "ornament";
    $("export-kind").value = state.exportKind;
  }
  function renderLayouts() {
    names.forEach((name) => {
      const button = document.createElement("button");
      button.className = "layout-card";
      button.dataset.pattern = name;
      const cv = document.createElement("canvas");
      cv.width = 220;
      cv.height = 160;
      cv.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.dataset.i18n = name;
      label.textContent = t(name);
      button.append(cv, label);
      $("layout-list").append(button);
      const sample = {
        ...state,
        pattern: name,
        width: 20,
        height: 60,
        gap: 0.7,
        gapY: null,
        tiles: [defaultTile],
        hexSide: 20,
        offset: 50,
        symmetry: "none",
      };
      const c = L.build(sample),
        ctx = cv.getContext("2d");
      ctx.strokeStyle = "#8c9782";
      ctx.lineWidth = 0.65;
      ctx.translate(110, 80);
      ctx.scale(1.05, 1.05);
      L.cells(c, { x: -110, y: -80, right: 110, bottom: 80 }, (cell) =>
        drawCell(ctx, cell, [defaultTile], true),
      );
      button.onclick = () => {
        if (edit) finishImage(false);
        syncPool();
        if (
          state.pattern === "hexagon" &&
          name !== "hexagon" &&
          state.beforeHex
        ) {
          state.width = state.beforeHex.width;
          state.height = state.beforeHex.height;
        }
        if (name === "hexagon" && state.pattern !== "hexagon")
          state.beforeHex = { width: state.width, height: state.height };
        state.pattern = name;
        state.activeVariant = 0;
        state.tiles = state.pools[poolKey()] ??= [];
        if (name === "hexagon") {
          state.width = 2 * state.hexSide;
          state.height = Math.sqrt(3) * state.hexSide;
        }
        renderMaterials();
        state.panX = state.panY = 0;
        hoverPoint = null;
        closePopovers();
        schedule();
        if ($("layouts").classList.contains("expanded")) toggleDrawer(false);
        requestAnimationFrame(() => {
          if (innerWidth <= 600)
            button.scrollIntoView({
              block: "nearest",
              inline: "center",
              behavior: "smooth",
            });
        });
      };
    });
  }
  function renderShapeFields() {
    const box = $("shape-dimensions");
    box.replaceChildren();
    if (state.shape === "infinite") return;
    const c = currentGeometry(),
      keys =
        state.shape === "rectangle"
          ? ["width", "height"]
          : state.shape === "circle"
            ? ["radius"]
            : ["a", "b", "c"];
    const sh = L.shape({ ...state, shape: "rectangle" }, c);
    keys.forEach((key, i) => {
      const label = document.createElement("label"),
        input = document.createElement("input");
      input.type = "number";
      input.min = 1;
      input.max = 50000;
      input.step = 1;
      input.dataset.dimension = key;
      const fallback =
        state.shape === "triangle"
          ? c.widthMm
          : key === "radius"
            ? c.widthMm
            : key === "width"
              ? sh.width
              : sh.height;
      input.value =
        Math.round(
          (state.dimensions[key] ?? state.lastDimension ?? fallback) * 100,
        ) / 100;
      input.ariaLabel =
        key === "radius"
          ? t("radius")
          : state.shape === "triangle"
            ? `${t("side")} ${i + 1}`
            : key === "width"
              ? t("tileWidth")
              : t("tileHeight");
      input.title = state.dimensions[key] === undefined ? t("defaultSize") : "";
      if (state.shape === "circle") label.append("r");
      else if (state.shape === "triangle") label.append(key);
      label.append(input);
      box.append(label);
      input.oninput = () => {
        if (!input.reportValidity() || !input.value) return;
        const dimensions = { ...state.dimensions, [key]: +input.value };
        for (const name of ["width", "height", "radius", "a", "b", "c"])
          dimensions[name] ??= +input.value;
        const candidate = { ...state, lastDimension: +input.value, dimensions };
        try {
          L.shape(candidate, c);
        } catch {
          input.setCustomValidity(t("invalidTriangle"));
          return;
        }
        input.setCustomValidity("");
        state.dimensions = dimensions;
        state.lastDimension = +input.value;
        box.querySelectorAll("input").forEach((other) => {
          if (other !== input)
            other.value = dimensions[other.dataset.dimension];
        });
        schedule(false);
      };
      input.addEventListener(
        "input",
        () => {
          input.setCustomValidity("");
        },
        { capture: true },
      );
    });
    const unit = document.createElement("span");
    unit.className = "unit";
    unit.textContent = t("mm");
    box.append(unit);
  }
  document.querySelectorAll("[data-shape]").forEach(
    (b) =>
      (b.onclick = () => {
        state.shape = b.dataset.shape;
        document.querySelectorAll("[data-shape]").forEach((el) => {
          el.classList.toggle("active", el === b);
          el.setAttribute("aria-pressed", String(el === b));
        });
        renderShapeFields();
        closePopovers();
        schedule(false);
      }),
  );
  function renderMaterials() {
    const list = $("tile-list");
    list.replaceChildren();
    $("empty-materials").hidden = state.tiles.length > 0;
    $("material-variants").hidden = !["chevron", "penrose"].includes(
      state.pattern,
    );
    document.querySelectorAll("[data-variant]").forEach((b) => {
      b.textContent =
        state.pattern === "chevron"
          ? +b.dataset.variant === 0
            ? t("leftStack")
            : t("rightStack")
          : +b.dataset.variant === 0
            ? state.language === "ru"
              ? "Тонкий ромб"
              : "Thin rhombus"
            : state.language === "ru"
              ? "Толстый ромб"
              : "Thick rhombus";
      b.classList.toggle("active", +b.dataset.variant === state.activeVariant);
      b.setAttribute(
        "aria-pressed",
        String(+b.dataset.variant === state.activeVariant),
      );
    });
    state.tiles.forEach((tile) => {
      const row = document.createElement("div");
      row.className = "material-row";
      row.dataset.id = tile.id;
      row.draggable = true;
      const grip = document.createElement("span");
      grip.className = "drag-grip";
      grip.textContent = "⠿";
      grip.title = t("move");
      grip.setAttribute("aria-hidden", "true");
      row.append(grip);
      if (tile.kind === "color") {
        const swatch = document.createElement("button");
        swatch.className = "color-dot";
        swatch.style.background = tile.color;
        swatch.ariaLabel = t("color");
        swatch.onclick = () => openColor(tile, swatch);
        const hex = document.createElement("input");
        hex.value = tile.color.toUpperCase();
        hex.maxLength = 7;
        hex.ariaLabel = t("hex");
        hex.onchange = () => {
          const value = parseHex(hex.value);
          if (value) {
            tile.color = value;
            hex.setCustomValidity("");
            swatch.style.background = value;
            schedule();
          } else {
            hex.setCustomValidity(t("invalidColor"));
            hex.reportValidity();
          }
        };
        row.append(swatch, hex);
      } else {
        const thumb = document.createElement("button");
        thumb.className = "image-thumb";
        thumb.ariaLabel = tile.name || t("image");
        if (tile.loading) {
          const spin = document.createElement("span");
          spin.className = "spinner";
          thumb.append(spin);
        } else if (tile.image) {
          const img = document.createElement("canvas");
          img.width = img.height = 52;
          const ratio = Math.max(
            52 / tile.image.naturalWidth,
            52 / tile.image.naturalHeight,
          );
          img
            .getContext("2d")
            .drawImage(
              tile.image,
              (52 - tile.image.naturalWidth * ratio) / 2,
              (52 - tile.image.naturalHeight * ratio) / 2,
              tile.image.naturalWidth * ratio,
              tile.image.naturalHeight * ratio,
            );
          thumb.append(img);
        }
        const name = document.createElement("button");
        name.className = "material-name";
        name.textContent = tile.name;
        thumb.onclick = name.onclick = () => {
          if (!tile.loading) startImage(tile);
        };
        row.append(thumb, name);
      }
      const del = document.createElement("button");
      del.className = "delete-material";
      del.ariaLabel = t("remove");
      del.append(icon("trash"));
      del.onclick = () => {
        state.tiles.splice(state.tiles.indexOf(tile), 1);
        if (edit?.tile === tile) finishImage(false);
        if (colorTarget === tile) $("color-popover").hidden = true;
        renderMaterials();
        schedule();
      };
      row.append(del);
      row.ondragstart = (e) => {
        if (e.target.closest("input")) {
          e.preventDefault();
          return;
        }
        dragId = tile.id;
        e.dataTransfer.setData("text/plain", String(tile.id));
        row.classList.add("dragging");
      };
      row.ondragend = () => {
        dragId = null;
        row.classList.remove("dragging");
      };
      row.ondragover = (e) => {
        if (dragId !== null) e.preventDefault();
      };
      row.ondrop = (e) => {
        if (dragId === null) return;
        e.preventDefault();
        e.stopPropagation();
        reorder(dragId, tile.id);
        dragId = null;
      };
      grip.onpointerdown = (e) => {
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        dragId = tile.id;
        row.classList.add("dragging");
      };
      grip.onpointerup = (e) => {
        if (dragId === null) return;
        const target = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest(".material-row");
        if (target) reorder(dragId, +target.dataset.id);
        dragId = null;
        row.classList.remove("dragging");
      };
      list.append(row);
    });
  }
  document
    .querySelectorAll("[data-variant]")
    .forEach((b) => (b.onclick = () => switchVariant(+b.dataset.variant)));
  function reorder(fromId, toId) {
    const from = state.tiles.findIndex((x) => x.id === fromId),
      to = state.tiles.findIndex((x) => x.id === toId);
    if (from < 0 || to < 0 || from === to) return;
    const [tile] = state.tiles.splice(from, 1);
    state.tiles.splice(to, 0, tile);
    renderMaterials();
    schedule();
  }
  $("add-color").onclick = () => {
    state.tiles.push(createTile());
    renderMaterials();
    schedule();
  };
  $("upload").onclick = () => $("files").click();
  function parseHex(value) {
    value = value.trim();
    if (/^[0-9a-f]{6}$/i.test(value)) value = "#" + value;
    return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
  }
  function hexToHSB(hex) {
    let [r, g, b] = [1, 3, 5].map(
        (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
      ),
      max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      d = max - min,
      h = 0;
    if (d) {
      h =
        max === r
          ? ((g - b) / d) % 6
          : max === g
            ? (b - r) / d + 2
            : (r - g) / d + 4;
      h *= 60;
    }
    return { h: P.mod(h, 360), s: max ? (d / max) * 100 : 0, b: max * 100 };
  }
  function hsbToHex(h, s, v) {
    s /= 100;
    v /= 100;
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
        .toString(16)
        .padStart(2, "0");
    };
    return "#" + f(5) + f(3) + f(1);
  }
  let hsb = { h: 0, s: 0, b: 0 };
  function syncPicker() {
    ["h", "s", "b"].forEach(
      (k) => ($("color-" + k).value = Math.round(hsb[k])),
    );
    $("hue").value = hsb.h;
    $("saturation").style.background =
      `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),${hsbToHex(hsb.h, 100, 100)}`;
    const mark = $("saturation").querySelector("i");
    mark.style.left = hsb.s + "%";
    mark.style.bottom = hsb.b + "%";
    $("saturation").setAttribute("aria-valuenow", Math.round(hsb.s));
    $("saturation").setAttribute(
      "aria-valuetext",
      `${Math.round(hsb.s)}%, ${Math.round(hsb.b)}%`,
    );
  }
  function openColor(tile, anchor) {
    colorTarget = tile;
    hsb = hexToHSB(tile === "grout" ? state.grout : tile.color);
    syncPicker();
    $("color-popover").hidden = false;
    positionPopover($("color-popover"), anchor);
  }
  function applyColor(hex) {
    if (colorTarget === "grout") {
      state.grout = hex;
      $("grout-hex").value = hex.toUpperCase();
      $("grout-swatch").style.background = hex;
    } else if (colorTarget) {
      colorTarget.color = hex;
      const row = $("tile-list").querySelector(`[data-id="${colorTarget.id}"]`);
      if (row) {
        row.querySelector("input").value = hex.toUpperCase();
        row.querySelector(".color-dot").style.background = hex;
      }
    }
    schedule();
  }
  $("hue").oninput = (e) => {
    hsb.h = +e.target.value;
    syncPicker();
    applyColor(hsbToHex(hsb.h, hsb.s, hsb.b));
  };
  ["h", "s", "b"].forEach(
    (k) =>
      ($("color-" + k).oninput = (e) => {
        if (!e.target.value || !e.target.reportValidity()) return;
        hsb[k] = +e.target.value;
        syncPicker();
        applyColor(hsbToHex(hsb.h, hsb.s, hsb.b));
      }),
  );
  const saturationChange = (e) => {
    const r = $("saturation").getBoundingClientRect();
    hsb.s = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
    hsb.b = clamp(100 - ((e.clientY - r.top) / r.height) * 100, 0, 100);
    syncPicker();
    applyColor(hsbToHex(hsb.h, hsb.s, hsb.b));
  };
  $("saturation").onpointerdown = (e) => {
    e.preventDefault();
    $("saturation").setPointerCapture(e.pointerId);
    saturationChange(e);
  };
  $("saturation").onpointermove = (e) => {
    if (e.buttons) saturationChange(e);
  };
  $("saturation").onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    hsb.s = clamp(
      hsb.s + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0),
      0,
      100,
    );
    hsb.b = clamp(
      hsb.b + (e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0),
      0,
      100,
    );
    syncPicker();
    applyColor(hsbToHex(hsb.h, hsb.s, hsb.b));
  };
  ["#000000", "#d5bfa2", "#88624d", "#c97443", "#ffffff"].forEach((color) => {
    const b = document.createElement("button");
    b.className = "swatch";
    b.style.background = color;
    b.ariaLabel = color;
    b.onclick = () => {
      hsb = hexToHSB(color);
      syncPicker();
      applyColor(color);
    };
    $("color-presets").append(b);
  });
  function bindNumber(id, key, min, max, rebuild = true) {
    $(id).oninput = (e) => {
      const input = e.target;
      if (input.value === "" || !input.validity.valid) return;
      const n = +input.value;
      if (!Number.isFinite(n) || n < min || n > max) return;
      state[key] = n;
      schedule(rebuild);
    };
  }
  $("width-badge").onclick = () => openDimension("height", $("width-badge"));
  $("height-badge").onclick = () => openDimension("width", $("height-badge"));
  function openDimension(key, anchor) {
    if (state.pattern === "hexagon") key = "hexSide";
    dimensionKey = key;
    $("dimension-label").textContent = t(
      key === "height" ? "tileWidth" : "tileHeight",
    );
    $("dimension-input").value = state[key];
    if (openPopover("dimension-popover", anchor)) {
      $("dimension-input").focus();
      $("dimension-input").select();
    }
  }
  $("dimension-input").oninput = (e) => {
    if (!e.target.value || !e.target.validity.valid) return;
    state[dimensionKey] = +e.target.value;
    if (dimensionKey === "hexSide") {
      state.width = 2 * state.hexSide;
      state.height = Math.sqrt(3) * state.hexSide;
    }
    state.tiles.forEach((tile) => (tile.transform = null));
    schedule();
  };
  $("gap-badge").onclick = () => {
    openPopover("gap-popover", $("gap-badge"));
    $("gap-x").value = state.gap;
    $("gap-y").value = state.gapY ?? state.gap;
    $("gap-y").placeholder = state.gap;
    $("gap-y").classList.toggle("linked", state.gapY === null);
    $("grout-swatch").style.background = state.grout;
    $("grout-hex").value = state.grout.toUpperCase();
  };
  $("gap-x").oninput = (e) => {
    if (!e.target.value || !e.target.validity.valid) return;
    state.gap = +e.target.value;
    if (state.gapY === null) $("gap-y").value = state.gap;
    else if (state.gapY === state.gap) state.gapY = null;
    $("gap-y").classList.toggle("linked", state.gapY === null);
    schedule();
  };
  $("gap-y").oninput = (e) => {
    if (e.target.value === "") {
      state.gapY = null;
      e.target.classList.add("linked");
      schedule();
      return;
    }
    if (!e.target.validity.valid) return;
    state.gapY = +e.target.value === state.gap ? null : +e.target.value;
    e.target.classList.toggle("linked", state.gapY === null);
    schedule();
  };
  $("grout-swatch").onclick = () => openColor("grout", $("grout-swatch"));
  $("grout-hex").onchange = (e) => {
    const color = parseHex(e.target.value);
    if (!color) {
      e.target.setCustomValidity(t("invalidColor"));
      e.target.reportValidity();
      return;
    }
    e.target.setCustomValidity("");
    state.grout = color;
    $("grout-swatch").style.background = color;
    schedule();
  };
  $("repeat-eye").onclick = () => {
    state.outline = !state.outline;
    schedule(false);
  };
  $("offset-button").onclick = () =>
    openPopover("offset-popover", $("offset-button"));
  function setOffset(n) {
    state[state.offsetAxis === "vertical" ? "offsetVertical" : "offset"] = n;
    $("offset").value = n;
    $("offset-value").textContent =
      Math.abs(n - 100 / 3) < 0.001
        ? "⅓"
        : n === 25
          ? "¼"
          : n === 50
            ? "½"
            : Math.round(n) + "%";
    schedule();
  }
  document.querySelectorAll("[data-offset-axis]").forEach(
    (b) =>
      (b.onclick = () => {
        state.offsetAxis = b.dataset.offsetAxis;
        document.querySelectorAll("[data-offset-axis]").forEach((el) => {
          el.classList.toggle("active", el === b);
          el.setAttribute("aria-pressed", String(el === b));
        });
        setOffset(
          state[state.offsetAxis === "vertical" ? "offsetVertical" : "offset"],
        );
      }),
  );
  $("offset").oninput = (e) => setOffset(+e.target.value);
  document
    .querySelectorAll("[data-offset]")
    .forEach((b) => (b.onclick = () => setOffset(+b.dataset.offset)));
  $("rotation-button").onclick = () =>
    openPopover("rotation-popover", $("rotation-button"));
  function setAngle(n) {
    state.angle = clamp(n, -180, 180);
    $("angle").value = $("angle-number").value = state.angle;
    schedule(false);
  }
  $("angle").oninput = (e) => setAngle(+e.target.value);
  $("angle-number").oninput = (e) => {
    if (e.target.value && e.target.validity.valid) setAngle(+e.target.value);
  };
  $("angle").onpointerdown = (e) => ($("angle").step = e.ctrlKey ? "1" : "5");
  document.addEventListener("keydown", (e) => {
    if (e.key === "Control") $("angle").step = "1";
  });
  document.addEventListener("keyup", (e) => {
    if (e.key === "Control") $("angle").step = "5";
  });
  window.addEventListener("blur", () => ($("angle").step = "5"));
  $("settings-button").onclick = () =>
    openPopover("settings-popover", $("settings-button"));
  bindNumber("left-count", "leftCount", 1, 8);
  bindNumber("right-count", "rightCount", 1, 8);
  bindNumber("right-width", "rightWidth", 1, 10000);
  bindNumber("right-height", "rightHeight", 1, 10000);
  $("right-same").onchange = (e) => {
    state.rightSame = e.target.checked;
    $("right-options").hidden = state.rightSame;
    schedule();
  };
  $("symmetry").onchange = (e) => {
    state.symmetry = e.target.value;
    schedule();
  };
  $("stack-mode").onchange = (e) => {
    state.stackMode = e.target.value;
    if (e.target.value !== "p") state.stackCount = +e.target.value;
    schedule();
  };
  $("group-rotation").onclick = () => {
    state.rotateNext = !state.rotateNext;
    schedule();
  };
  bindNumber("center-x", "centerX", -100000, 100000);
  bindNumber("center-y", "centerY", -100000, 100000);
  $("symmetry-center").onpointerdown = (e) => {
    e.preventDefault();
    const p = worldPoint(
      e.offsetX + $("symmetry-center").offsetLeft,
      e.offsetY + $("symmetry-center").offsetTop,
    );
    drag = {
      type: "center",
      x: e.clientX,
      y: e.clientY,
      startX: state.centerX,
      startY: state.centerY,
      world: p,
      moved: false,
    };
    e.target.setPointerCapture(e.pointerId);
  };
  $("symmetry-center").onpointermove = (e) => {
    if (drag?.type !== "center") return;
    const r = $("preview").getBoundingClientRect(),
      p = worldPoint(e.clientX - r.left, e.clientY - r.top);
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3)
      drag.moved = true;
    if (drag.moved) {
      state.centerX = Math.round(drag.startX + p.x - drag.world.x);
      state.centerY = Math.round(drag.startY + p.y - drag.world.y);
      $("center-x").value = state.centerX;
      $("center-y").value = state.centerY;
      schedule();
    }
  };
  $("symmetry-center").onpointerup = () => {
    if (drag?.type === "center" && !drag.moved) {
      $("center-x").value = state.centerX;
      $("center-y").value = state.centerY;
      openPopover("center-popover", $("symmetry-center"));
    }
    drag = null;
  };
  function zoom(n) {
    state.zoom = clamp(n, 0.2, 6);
    schedule(false);
  }
  $("zoom-in").onclick = () => zoom(state.zoom * 1.25);
  $("zoom-out").onclick = () => zoom(state.zoom / 1.25);
  $("zoom-reset").onclick = () => {
    state.zoom = 1;
    state.panX = state.panY = 0;
    hoverPoint = null;
    schedule(false);
  };
  $("preview").onwheel = (e) => {
    if (edit) return;
    e.preventDefault();
    zoom(state.zoom * Math.exp(-e.deltaY * 0.001));
  };
  $("preview").onpointerdown = (e) => {
    const r = e.target.getBoundingClientRect(),
      p = { x: e.clientX - r.left, y: e.clientY - r.top };
    e.target.setPointerCapture(e.pointerId);
    if (edit) {
      drag = {
        type: "image-move",
        x: e.clientX,
        y: e.clientY,
        pose: { ...edit.pose },
      };
      return;
    }
    drag = {
      type: "canvas",
      x: e.clientX,
      y: e.clientY,
      point: p,
      panX: state.panX,
      panY: state.panY,
      moved: false,
    };
  };
  $("preview").onpointermove = (e) => {
    if (!drag) return;
    if (drag.type === "image-move") {
      edit.pose.x = drag.pose.x + (e.clientX - drag.x) / edit.scale;
      edit.pose.y = drag.pose.y + (e.clientY - drag.y) / edit.scale;
      schedule(false);
      return;
    }
    if (drag.type !== "canvas") return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4)
      drag.moved = true;
    if (drag.moved) {
      const co = Math.cos(view.radians),
        si = Math.sin(view.radians),
        dx = (e.clientX - drag.x) / view.scale,
        dy = (e.clientY - drag.y) / view.scale;
      state.panX = drag.panX - co * dx - si * dy;
      state.panY = drag.panY + si * dx - co * dy;
      schedule(false);
    }
  };
  $("preview").onpointerup = (e) => {
    if (drag?.type === "canvas" && !drag.moved) {
      hoverPoint = drag.point;
      const p = worldPoint(drag.point.x, drag.point.y);
      let found = false;
      L.cells(
        currentGeometry(),
        { x: p.x - 1, y: p.y - 1, right: p.x + 1, bottom: p.y + 1 },
        (cell) => {
          if (L.contains(cell.points, p.x, p.y)) found = true;
        },
      );
      if (found) {
        openPopover("material-popover", drag.point);
        schedule(false);
      } else closePopovers();
    }
    drag = null;
  };
  $("preview").onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openPopover("material-popover", { x: view.w / 2, y: view.h / 2 });
    }
  };
  document.addEventListener("pointercancel", () => (drag = null));
  function toggleDrawer(
    expanded = !$("layouts").classList.contains("expanded"),
  ) {
    $("layouts").classList.toggle("expanded", expanded);
    $("drawer-handle").setAttribute("aria-expanded", String(expanded));
    if (!expanded)
      requestAnimationFrame(() =>
        $("layout-list")
          .querySelector(".active")
          ?.scrollIntoView({ block: "nearest", inline: "center" }),
      );
  }
  let drawerStart = null;
  $("drawer-handle").onpointerdown = (e) => {
    drawerStart = e.clientY;
    e.target.setPointerCapture(e.pointerId);
  };
  $("drawer-handle").onpointerup = (e) => {
    if (drawerStart !== null) {
      const delta = e.clientY - drawerStart;
      toggleDrawer(Math.abs(delta) > 25 ? delta < 0 : undefined);
      drawerStart = null;
    }
  };
  function startImage(tile) {
    closePopovers();
    edit = {
      tile,
      pose: { ...(tile.transform || normalizedPose(tile)) },
      scale: 1,
      cx: 0,
      cy: 0,
    };
    document.body.classList.add("editing-image");
    $("image-controls").hidden = false;
    $("image-popover").hidden = false;
    schedule(false);
  }
  function finishImage(save) {
    if (!edit) return;
    if (save) edit.tile.transform = { ...edit.pose };
    edit = null;
    drag = null;
    document.body.classList.remove("editing-image");
    $("image-controls").hidden = true;
    $("image-popover").hidden = true;
    schedule();
  }
  $("image-fill").onclick = () => {
    edit.pose = normalizedPose(edit.tile, state.width, state.height, "fill");
    schedule(false);
  };
  $("image-fit").onclick = () => {
    edit.pose = normalizedPose(edit.tile, state.width, state.height, "fit");
    schedule(false);
  };
  $("image-rotate").onclick = () => {
    edit.pose.angle = P.mod(edit.pose.angle + 90, 360);
    schedule(false);
  };
  $("image-cancel").onclick = () => finishImage(false);
  $("image-save").onclick = () => finishImage(true);
  function renderImageEditor(ctx, w, h) {
    const scale = Math.min((w - 120) / state.width, (h - 170) / state.height),
      cx = w / 2,
      cy = h / 2 + 8;
    Object.assign(edit, { scale, cx, cy });
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.3;
    ctx.save();
    ctx.translate(edit.pose.x, edit.pose.y);
    ctx.rotate((edit.pose.angle * Math.PI) / 180);
    ctx.drawImage(
      edit.tile.image,
      -edit.pose.width / 2,
      -edit.pose.height / 2,
      edit.pose.width,
      edit.pose.height,
    );
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.beginPath();
    polygonPath(ctx, materialMask());
    ctx.fillStyle = edit.tile.color;
    ctx.fill();
    ctx.clip();
    ctx.translate(edit.pose.x, edit.pose.y);
    ctx.rotate((edit.pose.angle * Math.PI) / 180);
    ctx.drawImage(
      edit.tile.image,
      -edit.pose.width / 2,
      -edit.pose.height / 2,
      edit.pose.width,
      edit.pose.height,
    );
    ctx.restore();
    ctx.strokeStyle = "#0c8ce9";
    ctx.lineWidth = 1 / scale;
    polygonPath(ctx, materialMask());
    ctx.stroke();
    ctx.restore();
    const box = $("image-box"),
      p = edit.pose;
    box.style.width = p.width * scale + "px";
    box.style.height = p.height * scale + "px";
    box.style.left = cx + (p.x - p.width / 2) * scale + "px";
    box.style.top = cy + (p.y - p.height / 2) * scale + "px";
    box.style.transform = `rotate(${p.angle}deg)`;
    positionPopover($("image-popover"), {
      x: cx + (state.width * scale) / 2 + 10,
      y: cy + (state.height * scale) / 2 - 50,
    });
  }
  document.querySelectorAll("[data-corner]").forEach((handle) => {
    handle.onpointerdown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const corner = handle.dataset.corner,
        sx = corner.includes("e") ? 1 : -1,
        sy = corner.includes("s") ? 1 : -1,
        p = edit.pose,
        co = Math.cos((p.angle * Math.PI) / 180),
        si = Math.sin((p.angle * Math.PI) / 180);
      drag = {
        type: "image-resize",
        sx,
        sy,
        pose: { ...p },
        anchor: {
          x: p.x - (co * sx * p.width) / 2 + (si * sy * p.height) / 2,
          y: p.y - (si * sx * p.width) / 2 - (co * sy * p.height) / 2,
        },
      };
      handle.setPointerCapture(e.pointerId);
    };
    handle.onpointermove = (e) => {
      if (drag?.type !== "image-resize") return;
      const r = $("preview").getBoundingClientRect(),
        x = (e.clientX - r.left - edit.cx) / edit.scale - drag.anchor.x,
        y = (e.clientY - r.top - edit.cy) / edit.scale - drag.anchor.y,
        a = (drag.pose.angle * Math.PI) / 180,
        co = Math.cos(a),
        si = Math.sin(a),
        step = e.ctrlKey ? 1 : 10;
      let w = clamp((co * x + si * y) * drag.sx, 1, 50000),
        h = clamp((-si * x + co * y) * drag.sy, 1, 50000);
      if (!e.shiftKey) {
        const ratio = drag.pose.width / drag.pose.height;
        if (w / drag.pose.width > h / drag.pose.height) {
          w = Math.max(step, Math.round(w / step) * step);
          h = w / ratio;
        } else {
          h = Math.max(step, Math.round(h / step) * step);
          w = h * ratio;
        }
      } else {
        w = Math.max(1, Math.round(w / step) * step);
        h = Math.max(1, Math.round(h / step) * step);
      }
      edit.pose = {
        ...drag.pose,
        width: w,
        height: h,
        x: drag.anchor.x + (co * drag.sx * w) / 2 - (si * drag.sy * h) / 2,
        y: drag.anchor.y + (si * drag.sx * w) / 2 + (co * drag.sy * h) / 2,
      };
      schedule(false);
    };
    handle.onpointerup = () => (drag = null);
  });
  $("image-angle-handle").onpointerdown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const r = $("preview").getBoundingClientRect(),
      p = edit.pose,
      cx = r.left + edit.cx + p.x * edit.scale,
      cy = r.top + edit.cy + p.y * edit.scale;
    drag = {
      type: "image-rotate",
      angle: p.angle,
      start: Math.atan2(e.clientY - cy, e.clientX - cx),
      cx,
      cy,
    };
    e.target.closest("button").setPointerCapture(e.pointerId);
  };
  $("image-angle-handle").onpointermove = (e) => {
    if (drag?.type !== "image-rotate") return;
    const delta =
        ((Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx) - drag.start) *
          180) /
        Math.PI,
      step = e.ctrlKey ? 1 : 5;
    edit.pose.angle = Math.round((drag.angle + delta) / step) * step;
    schedule(false);
  };
  $("image-angle-handle").onpointerup = () => (drag = null);
  async function metadata(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const d = new DataView(bytes.buffer);
    let dx = 300,
      dy = 300;
    // PNG pHYs (pixels/metre), JPEG JFIF and EXIF TIFF resolution tags.
    if (d.byteLength > 8 && d.getUint32(0) === 0x89504e47) {
      for (let o = 8; o + 12 <= bytes.length; ) {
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
      for (let o = 2; o + 4 < bytes.length; ) {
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
  async function importFiles(files) {
    if (exporting) return;
    // Reserve all rows before decoding so each pending import can be cancelled.
    const targetPool = state.tiles;
    const jobs = Array.from(files, (file) => {
      const tile = createTile("image");
      tile.name = file.name;
      tile.loading = true;
      targetPool.push(tile);
      return { file, tile };
    });
    renderMaterials();
    schedule();
    const results = await Promise.allSettled(
      jobs.map(async ({ file, tile }) => {
        try {
          if (!file.type.startsWith("image/") || file.size > 40 * 1024 * 1024)
            throw Error(t("uploadError"));
          const loaded = await loadImage(file);
          if (!targetPool.includes(tile)) return null;
          tile.image = loaded.image;
          tile.sourceBlob = file;
          tile.loading = false;
          return loaded;
        } catch (e) {
          if (targetPool.includes(tile)) {
            targetPool.splice(targetPool.indexOf(tile), 1);
            toast(`${file.name}: ${t("fileError")}`);
          }
          return null;
        } finally {
          renderMaterials();
          schedule();
        }
      }),
    );
    // Input order wins over decode timing. Preserve DPI-aware import from the original app.
    const first = results.find(
      (r) => r.status === "fulfilled" && r.value,
    )?.value;
    if (first) {
      state.width =
        state.pattern === "hexagon" ? 2 * state.hexSide : first.width;
      state.height =
        state.pattern === "hexagon"
          ? Math.sqrt(3) * state.hexSide
          : first.height;
      state.tiles.forEach((tile) => (tile.transform = null));
      schedule();
    }
  }
  $("files").onchange = (e) => {
    const files = Array.from(e.target.files);
    e.target.value = "";
    importFiles(files);
  };
  let dragDepth = 0;
  document.addEventListener("dragenter", (e) => {
    if (Array.from(e.dataTransfer?.types || []).includes("Files")) {
      e.preventDefault();
      dragDepth++;
      $("drop-overlay").hidden = false;
    }
  });
  document.addEventListener("dragover", (e) => {
    if (Array.from(e.dataTransfer?.types || []).includes("Files"))
      e.preventDefault();
  });
  document.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) $("drop-overlay").hidden = true;
  });
  document.addEventListener("drop", (e) => {
    if (!e.dataTransfer?.files.length) return;
    e.preventDefault();
    dragDepth = 0;
    $("drop-overlay").hidden = true;
    importFiles(e.dataTransfer.files);
  });
  window.addEventListener("blur", () => {
    dragDepth = 0;
    $("drop-overlay").hidden = true;
  });
  function exportSpec() {
    const c = currentGeometry(),
      repeat =
        state.exportKind === "repeat" ||
        (state.exportKind === "ornament" &&
          state.shape === "infinite" &&
          c.periodic);
    let widthMm,
      heightMm,
      sh = null,
      width,
      height;
    if (state.exportKind === "tiles") {
      widthMm = state.width;
      heightMm = state.height;
    } else if (repeat) {
      widthMm = c.widthMm;
      heightMm = c.heightMm;
    } else if (state.shape === "infinite") {
      width = height = 1080;
      widthMm = heightMm = (1080 * 25.4) / state.dpi;
    } else {
      sh = L.shape(state, c);
      widthMm = sh.width;
      heightMm = sh.height;
    }
    width ??= Math.max(1, Math.round((widthMm * state.dpi) / 25.4));
    height ??= Math.max(1, Math.round((heightMm * state.dpi) / 25.4));
    return { c, repeat, widthMm, heightMm, width, height, sh };
  }
  function exportProblem(spec) {
    return spec.width > 24000 ||
      spec.height > 24000 ||
      spec.width *
        spec.height *
        (state.exportKind === "tiles"
          ? ["chevron", "penrose"].includes(state.pattern)
            ? materials().pools.flat().length
            : materials().length
          : 1) >
        (window.TilerNative ? 24000000 : 120000000) ||
      (spec.repeat && spec.c.cellCount > 50000)
      ? t("tooLarge")
      : null;
  }
  function updateExportInfo() {
    const spec = exportSpec(),
      issue = exportProblem(spec);
    $("export-info").textContent =
      `${spec.width} × ${spec.height} px · ${state.dpi} DPI`;
    $("export-info").title =
      `${spec.widthMm.toFixed(2)} × ${spec.heightMm.toFixed(2)} ${t("mm")}${issue ? " · " + issue : ""}`;
    $("quality").title = $("export-info").title;
  }
  $("export-kind").onchange = (e) => {
    state.exportKind = e.target.value;
    schedule(false);
  };
  $("quality").onchange = (e) => {
    state.dpi = +e.target.value;
    schedule(false);
  };
  $("format").onchange = (e) => {
    state.format = e.target.value;
    schedule(false);
  };
  async function encodeCanvas(canvas, format, dpi) {
    const raw = await new Promise((resolve) =>
      canvas.toBlob(resolve, `image/${format}`, 1),
    );
    if (!raw) throw Error(t("downloadError"));
    return TilerExport.withDpi(await raw.arrayBuffer(), format, dpi);
  }
  async function download(blob, name) {
    if (window.TilerNative) return window.TilerNative.download(blob, name);
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function exportPattern() {
    if (exporting) return;
    if (state.tiles.some((tile) => tile.loading)) {
      toast(t("loadingWait"));
      return;
    }
    const spec = exportSpec(),
      issue = exportProblem(spec);
    if (issue) {
      toast(issue);
      return;
    }
    const snapshot = { ...state, dimensions: { ...state.dimensions } },
      tiles = materials().map((tile) => ({
        ...tile,
        transform: tile.transform ? { ...tile.transform } : null,
      })),
      format = state.format,
      dpi = state.dpi,
      kind = state.exportKind,
      c = spec.c;
    tiles.pools = materials().pools.map((pool) =>
      pool.map((tile) => ({ ...tile })),
    );
    if (kind === "tiles" && ["chevron", "penrose"].includes(state.pattern)) {
      const all = tiles.pools.flat();
      tiles.splice(0, tiles.length, ...all);
    }
    exporting = true;
    $("workspace").inert = $("layouts").inert = true;
    $("export").disabled = true;
    document.body.classList.add("exporting");
    toast(t("preparing"));
    await new Promise((resolve) => setTimeout(resolve, 30));
    let canvas;
    try {
      canvas = document.createElement("canvas");
      canvas.width = spec.width;
      canvas.height = spec.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error(t("tooLarge"));
      const extension = format === "jpeg" ? "jpg" : "png";
      if (kind === "tiles") {
        const files = [];
        for (let i = 0; i < tiles.length; i++) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.scale(canvas.width / state.width, canvas.height / state.height);
          if (format === "jpeg") {
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, state.width, state.height);
          }
          ctx.save();
          ctx.translate(state.width / 2, state.height / 2);
          polygonPath(ctx, materialMask());
          ctx.clip();
          ctx.translate(-state.width / 2, -state.height / 2);
          ctx.fillStyle = tiles[i].color;
          ctx.fillRect(0, 0, state.width, state.height);
          drawImagePose(ctx, tiles[i], state.width, state.height);
          ctx.restore();
          files.push({
            name: `tile-${String(i + 1).padStart(2, "0")}-${dpi}dpi.${extension}`,
            data: await encodeCanvas(canvas, format, dpi),
          });
        }
        if (files.length === 1)
          await download(
            new Blob([files[0].data], { type: `image/${format}` }),
            files[0].name,
          );
        else
          await download(
            new Blob([TilerExport.zip(files)], { type: "application/zip" }),
            `tiler-tiles-${dpi}dpi.zip`,
          );
      } else {
        ctx.scale(canvas.width / spec.widthMm, canvas.height / spec.heightMm);
        if (format === "jpeg") {
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, spec.widthMm, spec.heightMm);
        }
        if (spec.sh) clipShape(ctx, spec.sh);
        ctx.fillStyle = snapshot.grout;
        ctx.fillRect(0, 0, spec.widthMm, spec.heightMm);
        let b = { x: 0, y: 0, right: spec.widthMm, bottom: spec.heightMm };
        if (!spec.repeat) {
          const ox = c.periodic ? c.widthMm / 2 : 0,
            oy = c.periodic ? c.heightMm / 2 : 0,
            r = (snapshot.angle * Math.PI) / 180,
            co = Math.cos(r),
            si = Math.sin(r),
            cx = spec.widthMm / 2,
            cy = spec.heightMm / 2;
          ctx.translate(cx, cy);
          ctx.rotate(r);
          ctx.translate(-ox, -oy);
          b = L.bounds(
            [
              [0, 0],
              [spec.widthMm, 0],
              [spec.widthMm, spec.heightMm],
              [0, spec.heightMm],
            ].map(([x, y]) => ({
              x: co * (x - cx) + si * (y - cy) + ox,
              y: -si * (x - cx) + co * (y - cy) + oy,
            })),
          );
        }
        const seen = new Set();
        L.cells(c, b, (cell) => {
          drawCell(ctx, cell, tiles);
          seen.add(cell.index);
        });
        if (spec.repeat && seen.size !== c.count)
          throw Error(t("downloadError"));
        const bytes = await encodeCanvas(canvas, format, dpi);
        await download(
          new Blob([bytes], { type: `image/${format}` }),
          `tiler-${c.pattern}-${spec.repeat ? "repeat" : "pattern"}-${dpi}dpi-${spec.width}x${spec.height}.${extension}`,
        );
      }
      toast(`${t("done")} · ${spec.width} × ${spec.height} px`);
    } catch (error) {
      toast(
        error.message === "Too many tiles"
          ? t("tooLarge")
          : error.message || t("downloadError"),
      );
    } finally {
      if (canvas) canvas.width = canvas.height = 1;
      exporting = false;
      $("workspace").inert = $("layouts").inert = false;
      $("export").disabled = false;
      document.body.classList.remove("exporting");
    }
  }
  $("export").onclick = exportPattern;
  let ready = false,
    saveTimer,
    dbPromise;
  function projectDB() {
    return (dbPromise ??= new Promise((resolve, reject) => {
      const r = indexedDB.open("tiler-project", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("projects");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    }));
  }
  async function saveProject() {
    try {
      syncPool();
      const pools = Object.fromEntries(
        Object.entries(state.pools).map(([k, p]) => [
          k,
          p.filter((t) => !t.loading).map(({ image, ...tile }) => tile),
        ]),
      );
      const data = { ...state, pools, tiles: [] };
      const db = await projectDB();
      db.transaction("projects", "readwrite")
        .objectStore("projects")
        .put(data, "current");
    } catch {
      toast(
        state.language === "ru"
          ? "Не удалось сохранить проект в браузере"
          : "Could not save project in this browser",
      );
    }
  }
  async function restoreProject() {
    try {
      const db = await projectDB();
      const data = await new Promise((resolve, reject) => {
        const r = db
          .transaction("projects")
          .objectStore("projects")
          .get("current");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      if (!data) return;
      Object.assign(state, data);
      for (const pool of Object.values(state.pools))
        for (const tile of pool) {
          nextId = Math.max(nextId, tile.id + 1);
          if (tile.sourceBlob) {
            const url = URL.createObjectURL(tile.sourceBlob);
            try {
              tile.image = new Image();
              tile.image.src = url;
              await tile.image.decode();
            } finally {
              URL.revokeObjectURL(url);
            }
          }
        }
      state.tiles = state.pools[poolKey()] ??= [];
    } catch {}
  }
  document.querySelector(".brand").onclick = (e) => {
    e.preventDefault();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && ready) saveProject();
  });
  const ph = new Image();
  ph.onload = () => {
    placeholder = ph;
    defaultTile.image = ph;
    schedule();
  }; // Embedded copy of assets/placeholder.png keeps Canvas export origin-clean on file://.
  ph.src =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAAAP9JREFUeAHt3LENhDAABEH/iw4QEf2XRoRI3ACUsbI008Lq0vvNOd+xsPu5xsr+g5QAMQFiAsQEiAkQEyAmQEyAmAAxAWICxASICRATICZATICYADEBYgLEBIgJEBMgJkBMgJgAMQFiAsQEiAkQEyAmQEyAmAAxAWICxASICRATICZATICYADEBYgLEBIgJEBMgtq3+t3Ps51iZBcQEiAkQEyAmQEyAmAAxAWICxASICRATICZATICYADEBYgLEBIgJEBMgJkBMgJgAMQFiAsQEiAkQEyAmQEyAmAAxAWICxASICRATICZATICYADEBYgLEBIgJEBMgJkBMgJgAsQ9dwgpUw/dO6wAAAABJRU5ErkJggg==";
  new ResizeObserver(() => schedule(false)).observe($("workspace"));
  await restoreProject();
  geometry = null;
  ready = true;
  renderLayouts();
  translate();
  document.querySelectorAll("[data-shape]").forEach((b) => {
    b.classList.toggle("active", b.dataset.shape === state.shape);
    b.setAttribute("aria-pressed", String(b.dataset.shape === state.shape));
  });
  for (const [id, key] of Object.entries({
    "left-count": "leftCount",
    "right-count": "rightCount",
    "right-width": "rightWidth",
    "right-height": "rightHeight",
    symmetry: "symmetry",
    "stack-mode": "stackMode",
    "gap-x": "gap",
    angle: "angle",
    "angle-number": "angle",
    quality: "dpi",
    format: "format",
  }))
    $(id).value = state[key];
  document.querySelectorAll("[data-offset-axis]").forEach((b) => {
    b.classList.toggle("active", b.dataset.offsetAxis === state.offsetAxis);
    b.setAttribute(
      "aria-pressed",
      String(b.dataset.offsetAxis === state.offsetAxis),
    );
  });
  $("right-same").checked = state.rightSame;
  $("right-options").hidden = state.rightSame;
  setOffset(
    state[state.offsetAxis === "vertical" ? "offsetVertical" : "offset"],
  );
  schedule();
})();
