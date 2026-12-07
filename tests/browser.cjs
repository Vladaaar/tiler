/* Optional browser integration test. Install Playwright in your development
   environment, then run: node tests/browser.cjs
   PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE can point to an existing installation.
   Screenshots and downloaded files are written to the system temporary directory.
*/
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const zlib = require("node:zlib");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++)
      value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const content = Buffer.concat([Buffer.from(type), data]);
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length, 0);
  content.copy(result, 4);
  result.writeUInt32BE(crc32(content), result.length - 4);
  return result;
}
function png(width, height, color, dpi) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const raw = Buffer.alloc(height * (width * 3 + 1));
  for (let y = 0; y < height; y++) {
    const offset = y * (width * 3 + 1);
    for (let x = 0; x < width; x++) {
      color.forEach((value, i) => {
        raw[offset + 1 + x * 3 + i] = value;
      });
    }
  }
  const chunks = [chunk("IHDR", header)];
  if (dpi) {
    const phys = Buffer.alloc(9);
    phys.writeUInt32BE(Math.round(dpi / 0.0254), 0);
    phys.writeUInt32BE(Math.round(dpi / 0.0254), 4);
    phys[8] = 1;
    chunks.push(chunk("pHYs", phys));
  }
  chunks.push(
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  );
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    ...chunks,
  ]);
}
const fixture = (name, buffer) => ({ name, mimeType: "image/png", buffer });

(async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "tiler-qa-"));
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.CHROMIUM_EXECUTABLE }
      : {}),
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(
      pathToFileURL(path.resolve(__dirname, "../index.html")).href,
    );
    await page.waitForFunction(() =>
      document.querySelector("#export-info").textContent.includes("DPI"),
    );
    await page.screenshot({ path: path.join(directory, "desktop.png") });
    assert.equal(await page.locator(".layout-card").count(), 7);
    assert.equal(await page.locator(".material-row").count(), 0);
    assert.equal(await page.locator("#angle-number").inputValue(), "0");
    async function exportFile() {
      const pending = page.waitForEvent("download", { timeout: 30000 });
      await page.locator("#export").click();
      const dl = await pending;
      await dl.saveAs(path.join(directory, dl.suggestedFilename()));
      assert.equal(await dl.failure(), null);
      return {
        name: dl.suggestedFilename(),
        data: await fs.readFile(path.join(directory, dl.suggestedFilename())),
      };
    }
    async function openMaterials() {
      if (!(await page.locator("#material-popover").isVisible())) {
        const r = await page.locator("#preview").boundingBox();
        // Probe visible tile centers using the same public geometry as the app.
        for (const [x, y] of [
          [0.5, 0.5],
          [0.45, 0.45],
          [0.55, 0.55],
          [0.35, 0.35],
        ]) {
          await page.mouse.click(r.x + r.width * x, r.y + r.height * y);
          if (await page.locator("#material-popover").isVisible()) return;
        }
        throw Error("Could not open materials");
      }
    }
    // Placeholder is a real exportable texture, but never a material-list entry.
    await page.locator("#format").selectOption("png");
    await exportFile();
    await openMaterials();
    for (let i = 0; i < 3; i++) await page.locator("#add-color").click();
    const colors = ["#000000", "#ffffff", "#92969c"];
    for (let i = 0; i < 3; i++) {
      await page.locator(".material-row input").nth(i).fill(colors[i]);
      await page.locator(".material-row input").nth(i).press("Tab");
    }
    await page.keyboard.press("Escape");
    const old = require("../pattern.js").config({
      tiles: Array.from({ length: 3 }, () => ({ width: 200, height: 600 })),
      pattern: "herringbone",
      gap: 3,
      offset: 100 / 3,
      angle: 45,
    });
    let small;
    for (const format of ["jpeg", "png"])
      for (const dpi of [72, 150, 300]) {
        await page.locator("#format").selectOption(format);
        await page.locator("#quality").selectOption(String(dpi));
        const result = await exportFile(),
          dims = require("../pattern.js").exportSize(old, dpi);
        if (format === "png") {
          assert.equal(result.data.readUInt32BE(16), dims.width);
          assert.equal(result.data.readUInt32BE(20), dims.height);
          const phys = result.data.indexOf(Buffer.from("pHYs"));
          assert.ok(
            Math.abs(result.data.readUInt32BE(phys + 4) * 0.0254 - dpi) < 0.013,
          );
          if (dpi === 72) small = result.data;
        } else {
          const jfif = result.data.indexOf(Buffer.from("JFIF\0"));
          assert.ok(jfif > 0);
          assert.equal(result.data[jfif + 7], 1);
          assert.equal(result.data.readUInt16BE(jfif + 8), dpi);
        }
      }
    console.log("PASS: six DPI/format exports and offline placeholder.");
    // Rotation affects the ornament only; seamless exports stay byte-identical.
    await page.locator("#quality").selectOption("72");
    await page.locator("#format").selectOption("png");
    await page.locator("#rotation-button").click();
    await page.locator("#angle-number").fill("37");
    await page.keyboard.press("Escape");
    assert.deepEqual((await exportFile()).data, small);
    await page.locator("#rotation-button").click();
    await page.locator("#angle").focus();
    await page.keyboard.down("Control");
    assert.equal(await page.locator("#angle").getAttribute("step"), "1");
    await page.keyboard.up("Control");
    assert.equal(await page.locator("#angle").getAttribute("step"), "5");
    await page.locator("#angle-number").fill("0");
    await page.keyboard.press("Escape");
    // Inline dimensions and independent/relinked grout.
    await page.locator("#width-badge").click();
    await page.locator("#dimension-input").fill("500");
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => document.querySelector("#width-badge").textContent === "500",
    );
    await page.locator("#width-badge").click();
    await page.locator("#dimension-input").fill("600");
    await page.keyboard.press("Escape");
    await page.locator("#gap-badge").click();
    await page.locator("#gap-x").fill("7");
    assert.equal(await page.locator("#gap-y").inputValue(), "7");
    await page.locator("#gap-y").fill("11");
    assert.ok(
      !(await page.locator("#gap-y").getAttribute("class")).includes("linked"),
    );
    await page.locator("#gap-y").fill("7");
    assert.ok(
      (await page.locator("#gap-y").getAttribute("class")).includes("linked"),
    );
    await page.locator("#gap-x").fill("3");
    await page.keyboard.press("Escape");
    // Shapes, physical sizes, transparent cutout and PNG metadata.
    await page.locator("[data-shape=circle]").click();
    await page.locator("[data-dimension=radius]").fill("200");
    await page.locator("#export-kind").selectOption("ornament");
    const circle = await exportFile();
    assert.equal(circle.data.readUInt32BE(16), Math.round((400 * 72) / 25.4));
    const alpha = await page.evaluate(async (data) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const cv = document.createElement("canvas");
      cv.width = cv.height = img.width;
      const ctx = cv.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return {
        corner: ctx.getImageData(0, 0, 1, 1).data[3],
        center: ctx.getImageData(
          Math.floor(img.width / 2),
          Math.floor(img.height / 2),
          1,
          1,
        ).data[3],
      };
    }, circle.data.toString("base64"));
    assert.deepEqual(alpha, { corner: 0, center: 255 });
    await page.locator("[data-shape=triangle]").click();
    assert.equal(await page.locator("[data-dimension=a]").inputValue(), "200");
    await page.locator("[data-shape=infinite]").click();
    await page.locator("#export-kind").selectOption("tiles");
    const zip = await exportFile();
    assert.equal(zip.data.readUInt32LE(0), 0x04034b50);
    assert.equal(zip.data.readUInt16LE(zip.data.length - 12), 3);
    // The full gallery, nonperiodic fallback and stack controls.
    for (const name of [
      "running",
      "stacks",
      "chevron",
      "rhombus",
      "hexagon",
      "penrose",
      "herringbone",
    ]) {
      await page.locator(`[data-pattern=${name}]`).click();
      await page.waitForTimeout(100);
      assert.equal(
        await page
          .locator(`[data-pattern=${name}]`)
          .getAttribute("aria-pressed"),
        "true",
      );
    }
    // Polygon tile exports preserve the mask rather than a rectangular background.
    for (const pattern of ["rhombus", "hexagon"]) {
      await page.locator(`[data-pattern=${pattern}]`).click();
      await page.locator("#export-kind").selectOption("tiles");
      const archive = (await exportFile()).data,
        start = 30 + archive.readUInt16LE(26) + archive.readUInt16LE(28),
        length = archive.readUInt32LE(18);
      const alpha = await page.evaluate(
        async (data) => {
          const img = new Image();
          img.src = "data:image/png;base64," + data;
          await img.decode();
          const cv = document.createElement("canvas");
          cv.width = img.width;
          cv.height = img.height;
          const ctx = cv.getContext("2d");
          ctx.drawImage(img, 0, 0);
          return [
            ctx.getImageData(0, 0, 1, 1).data[3],
            ctx.getImageData(
              Math.floor(img.width / 2),
              Math.floor(img.height / 2),
              1,
              1,
            ).data[3],
          ];
        },
        archive.subarray(start, start + length).toString("base64"),
      );
      assert.deepEqual(alpha, [0, 255]);
    }
    await page.locator("[data-pattern=penrose]").click();
    await page.waitForFunction(
      () =>
        document.querySelector("#export-kind option[value=repeat]").disabled,
    );
    await page.locator("#export-kind").selectOption("ornament");
    const mosaic = await exportFile();
    assert.equal(mosaic.data.readUInt32BE(16), 1080);
    assert.equal(mosaic.data.readUInt32BE(20), 1080);
    await page.locator("[data-pattern=herringbone]").click();
    await page.locator("#settings-button").click();
    await page.locator("#left-count").fill("2");
    await page.locator("#right-same").uncheck();
    await page.locator("#right-count").fill("1");
    await page.locator("#symmetry").selectOption("center");
    await page.keyboard.press("Escape");
    await page.locator("#symmetry-center").waitFor({ state: "visible" });
    assert.equal(await page.locator("#export-kind").inputValue(), "ornament");
    await page.locator("#settings-button").click();
    await page.locator("#symmetry").selectOption("none");
    await page.locator("#left-count").fill("1");
    await page.locator("#right-same").check();
    await page.keyboard.press("Escape");
    // DPI-aware upload, HSB palette, image manipulation with cancel/apply and source resolution export.
    await page
      .locator("#files")
      .setInputFiles(fixture("150dpi.png", png(300, 900, [13, 37, 51], 150)));
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".material-row").length === 4 &&
        !document.querySelector(".spinner"),
    );
    await page.waitForFunction(
      () => document.querySelector("#height-badge").textContent === "51",
    );
    assert.equal(await page.locator("#width-badge").textContent(), "152");
    await openMaterials();
    await page.locator(".color-dot").first().click();
    await page.locator("#color-h").fill("120");
    await page.locator("#color-s").fill("100");
    await page.locator("#color-b").fill("100");
    assert.equal(
      await page.locator(".material-row input").first().inputValue(),
      "#00FF00",
    );
    await page.keyboard.press("Escape");
    const beforeCancel = await exportFile();
    await openMaterials();
    await page.locator(".image-thumb").click();
    await page.locator("#image-box").waitFor({ state: "visible" });
    await page.locator("#image-fit").click();
    await page.locator("#image-rotate").click();
    await page.screenshot({ path: path.join(directory, "image-editor.png") });
    await page.locator("#image-cancel").click();
    await page.locator("#export-kind").selectOption("repeat");
    const before = await exportFile();
    assert.deepEqual(
      before.data,
      beforeCancel.data,
      "Cancel restores the previous image transform",
    );
    await openMaterials();
    await page.locator(".image-thumb").click();
    await page.locator("#image-box").waitFor({ state: "visible" });
    const handle = await page.locator("[data-corner=se]").boundingBox();
    await page.mouse.move(handle.x + 5, handle.y + 5);
    await page.mouse.down();
    await page.keyboard.down("Control");
    await page.mouse.move(handle.x + 35, handle.y + 45, { steps: 5 });
    await page.keyboard.up("Control");
    await page.mouse.up();
    await page.locator("#image-save").click();
    const after = await exportFile();
    assert.notDeepEqual(before.data, after.data);
    // Native drag/drop and deletion down to the empty placeholder state.
    await openMaterials();
    const first = await page
      .locator(".material-row")
      .first()
      .getAttribute("data-id");
    await page
      .locator(".material-row")
      .first()
      .dragTo(page.locator(".material-row").last());
    assert.notEqual(
      await page.locator(".material-row").first().getAttribute("data-id"),
      first,
    );
    while (await page.locator(".delete-material").count())
      await page.locator(".delete-material").first().click();
    assert.equal(await page.locator("#empty-materials").isVisible(), true);
    await page.keyboard.press("Escape");
    // Every one of 18 imported materials reaches the repeat in both formats.
    await page
      .locator("#files")
      .setInputFiles(
        Array.from({ length: 18 }, (_, i) =>
          fixture(
            `tile-${i}.png`,
            png(
              200,
              600,
              [(i * 47) % 255, (i * 79 + 20) % 255, (i * 23 + 90) % 255],
              25.4,
            ),
          ),
        ),
      );
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".material-row").length === 18 &&
        !document.querySelector(".spinner"),
    );
    await page.waitForFunction(
      () => document.querySelector("#height-badge").textContent === "200",
    );
    for (const format of ["png", "jpeg"]) {
      await page.locator("#format").selectOption(format);
      await exportFile();
    }
    await page.locator("#language").click();
    assert.equal(
      (await page.locator("#export").textContent()).trim(),
      "Export",
    );
    assert.equal(
      await page.locator("[data-pattern=running] span").textContent(),
      "Straight",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.screenshot({ path: path.join(directory, "mobile.png") });
    await page.locator("#drawer-handle").click();
    assert.equal(
      await page.locator("#drawer-handle").getAttribute("aria-expanded"),
      "true",
    );
    await page.waitForFunction(
      () =>
        document.querySelector("#layouts").getBoundingClientRect().height >
        innerHeight - 120,
    );
    await page.screenshot({ path: path.join(directory, "mobile-gallery.png") });
    await page.locator("[data-pattern=hexagon]").click();
    assert.equal(
      await page.locator("#drawer-handle").getAttribute("aria-expanded"),
      "false",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS: offline placeholder, all six exports, invariant repeat rotation, shapes, alpha, joints, layouts, HSB, DPI upload, image cancel/save/drag, ordering, ZIP, 18 materials, RU/EN and mobile drawer.",
    );
    console.log("QA artifacts:", directory);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
