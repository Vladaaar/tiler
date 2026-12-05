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
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.goto(
      pathToFileURL(path.resolve(__dirname, "../index.html")).href,
    );
    await page.waitForFunction(
      () => document.getElementById("preview").width > 0,
    );
    assert.equal(await page.locator(".tile-card").count(), 3);
    assert.equal(await page.locator("#offset-control").isVisible(), false);
    await page.screenshot({
      path: path.join(directory, "desktop.png"),
      fullPage: true,
    });

    assert.equal(await page.locator("[data-dpi]").count(), 6);
    assert.equal(await page.locator("#angle-number").inputValue(), "45");
    const initialConfig = require("../pattern.js").config({
      tiles: Array.from({ length: 3 }, () => ({ width: 200, height: 600 })),
      pattern: "herringbone",
      gap: 3,
      offset: 100 / 3,
      angle: 45,
    });
    for (const format of ["jpeg", "png"])
      for (const dpi of [72, 150, 300]) {
        await page.locator("#format-toggle").click();
        const promise = page.waitForEvent("download", { timeout: 60000 });
        await page
          .locator(`[data-format="${format}"][data-dpi="${dpi}"]`)
          .click();
        const download = await promise;
        const file = path.join(directory, download.suggestedFilename());
        await download.saveAs(file);
        assert.equal(await download.failure(), null);
        const data = await fs.readFile(file);
        const dims = require("../pattern.js").exportSize(initialConfig, dpi);
        if (format === "png") {
          assert.equal(data.readUInt32BE(16), dims.width);
          assert.equal(data.readUInt32BE(20), dims.height);
          const phys = data.indexOf(Buffer.from("pHYs"));
          assert.ok(phys > 0);
          assert.ok(
            Math.abs(data.readUInt32BE(phys + 4) * 0.0254 - dpi) < 0.013,
          );
          if (dpi === 72) {
            const quality = await page.evaluate(async (base64) => {
              const image = new Image();
              image.src = "data:image/png;base64," + base64;
              await image.decode();
              const canvas = document.createElement("canvas");
              canvas.width = image.width;
              canvas.height = image.height;
              const ctx = canvas.getContext("2d");
              ctx.drawImage(image, 0, 0);
              const pixels = ctx.getImageData(
                0,
                0,
                image.width,
                image.height,
              ).data;
              const colors = [
                  [0, 0, 0],
                  [255, 255, 255],
                  [146, 150, 156],
                ],
                P = TilerPattern;
              const c = P.config({
                tiles: Array.from({ length: 3 }, () => ({
                  width: 200,
                  height: 600,
                })),
                pattern: "herringbone",
                gap: 3,
                offset: 100 / 3,
                angle: 45,
              });
              let checked = 0,
                bad = 0,
                transitions = 0,
                previous = -1;
              for (let y = 23; y < image.height; y += 73)
                for (let x = 17; x < image.width; x += 67) {
                  const world = P.exportPoint(
                      (x + 0.5) / image.width,
                      (y + 0.5) / image.height,
                      c,
                    ),
                    cell = P.locate(world.x, world.y, c);
                  if (
                    cell &&
                    cell.x > 4 &&
                    cell.y > 4 &&
                    cell.x < cell.width - 4 &&
                    cell.y < cell.height - 4
                  ) {
                    checked++;
                    const color = colors[P.tileIndex(cell, c)],
                      at = (y * image.width + x) * 4;
                    if (
                      color.some(
                        (value, k) => Math.abs(pixels[at + k] - value) > 3,
                      )
                    )
                      bad++;
                  }
                }
              for (let x = 0; x < image.width; x++) {
                const at = (Math.floor(image.height / 2) * image.width + x) * 4;
                let nearest = 0,
                  best = Infinity;
                colors.forEach((color, i) => {
                  const d = color.reduce(
                    (sum, value, k) => sum + (pixels[at + k] - value) ** 2,
                    0,
                  );
                  if (d < best) {
                    best = d;
                    nearest = i;
                  }
                });
                if (previous !== nearest) {
                  transitions++;
                  previous = nearest;
                }
              }
              return { checked, bad, transitions };
            }, data.toString("base64"));
            assert.ok(quality.checked > 100);
            assert.equal(quality.bad, 0, JSON.stringify(quality));
            assert.ok(quality.transitions < 30, JSON.stringify(quality));
          }
        } else {
          assert.equal(data.readUInt16BE(0), 0xffd8);
          const jfif = data.indexOf(Buffer.from("JFIF\0"));
          assert.ok(jfif > 0);
          assert.equal(data[jfif + 7], 1);
          assert.equal(data.readUInt16BE(jfif + 8), dpi);
        }
      }
    // Impractical angles report the physical problem before allocating a canvas.
    await page.locator("#angle-number").fill("0");
    await page.locator("#angle-number").press("Tab");
    await page.locator("#export").click();
    assert.match(await page.locator("#toast").textContent(), /45°/);
    await page.locator("#angle-number").fill("45");
    await page.locator("#angle-number").press("Tab");

    await page.locator(".tile-card").nth(1).click();
    await page.locator("#tile-width").fill("240");
    await page.locator("#tile-width").press("Enter");
    assert.equal(await page.locator("#tile-height").inputValue(), "720");
    await page.locator("#tile-width").fill("10000");
    await page.locator("#tile-width").press("Enter");
    assert.equal(await page.locator("#tile-width").inputValue(), "240");
    assert.equal(await page.locator("#tile-height").inputValue(), "720");
    await page.locator("#lock").click();
    const handle = page.locator('[data-handle="e"]');
    const box = await handle.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 17, box.y + box.height / 2);
    await page.mouse.up();
    const changedWidth = +(await page.locator("#tile-width").inputValue());
    assert.notEqual(changedWidth, 240);
    assert.equal(changedWidth % 10, 0);
    assert.equal(await page.locator("#tile-height").inputValue(), "720");
    await page.locator("#tile-rgb").fill("12, 34, 56");
    await page.locator("#tile-rgb").press("Tab");
    assert.equal(await page.locator("#tile-color").inputValue(), "#0c2238");
    await page.screenshot({ path: path.join(directory, "editor.png") });
    await page.getByRole("button", { name: "Готово", exact: true }).click();
    const labels = await page.locator(".tile-card small").allTextContents();
    assert.equal(
      new Set(labels).size,
      1,
      "editing any material updates the shared format",
    );

    // Native card drag/drop keeps every material.
    const before = await page
      .locator(".tile-thumb")
      .first()
      .getAttribute("style");
    await page
      .locator(".tile-card")
      .first()
      .dragTo(page.locator(".tile-card").last());
    assert.notEqual(
      await page.locator(".tile-thumb").first().getAttribute("style"),
      before,
    );
    assert.equal(await page.locator(".tile-card").count(), 3);

    await page.locator('[data-pattern="running"]').click();
    assert.equal(await page.locator("#offset-control").isVisible(), true);
    await page.locator('[data-offset="50"]').click();
    assert.equal(await page.locator("#offset-value").textContent(), "½");
    await page.locator("#angle-number").fill("37");
    await page.locator("#angle-number").press("Tab");
    await page.locator("#angle").focus();
    await page.keyboard.down("Control");
    assert.equal(await page.locator("#angle").getAttribute("step"), "1");
    await page.keyboard.up("Control");
    assert.equal(await page.locator("#angle").getAttribute("step"), "5");
    await page.locator("#angle-number").fill("0");
    await page.locator("#angle-number").press("Tab");
    await page.locator("#repeat-toggle").click();
    await page.waitForFunction(() =>
      document.getElementById("pattern-badge").textContent.includes("Повтор"),
    );
    await page.locator("#repeat-toggle").click();

    // Verify PNG metadata and the no-metadata 300 dpi fallback through the UI.
    await page
      .locator("#files")
      .setInputFiles(fixture("150dpi.png", png(300, 900, [13, 37, 51], 150)));
    await page.waitForFunction(
      () => document.querySelectorAll(".tile-card").length === 4,
    );
    await page.waitForFunction(
      () =>
        document.querySelector(".tile-card small").textContent === "51 × 152",
    );
    await page
      .locator("#files")
      .setInputFiles(fixture("fallback.png", png(300, 900, [71, 32, 28])));
    await page.waitForFunction(
      () =>
        document.querySelector(".tile-card small").textContent === "25 × 76",
    );

    // Deleting the last material restores a black 200 × 600 tile.
    while ((await page.locator(".tile-card").count()) > 1) {
      await page.locator(".tile-card").first().click();
      await page.locator("#delete-tile").click();
    }
    await page.locator(".tile-card").first().click();
    await page.locator("#delete-tile").click();
    assert.equal(await page.locator(".tile-card").count(), 1);
    assert.equal(
      await page.locator(".tile-card small").textContent(),
      "200 × 600",
    );

    const images = Array.from({ length: 17 }, (_, i) =>
      fixture(
        `tile-${i}.png`,
        png(
          200,
          600,
          [(i * 47) % 255, (i * 79 + 20) % 255, (i * 23 + 90) % 255],
          25.4,
        ),
      ),
    );
    await page.locator("#files").setInputFiles(images);
    await page.waitForFunction(
      () => document.querySelectorAll(".tile-card").length === 18,
    );
    await page.locator(".tile-card").first().click();
    const dims = [
      await page.locator("#tile-width").inputValue(),
      await page.locator("#tile-height").inputValue(),
    ];
    await page
      .locator("#replacement")
      .setInputFiles(
        fixture("replacement.png", png(300, 900, [200, 10, 100], 150)),
      );
    await page.waitForTimeout(100);
    await page.locator("#rotate-image").click();
    assert.deepEqual(
      [
        await page.locator("#tile-width").inputValue(),
        await page.locator("#tile-height").inputValue(),
      ],
      dims,
    );
    await page.getByRole("button", { name: "Готово", exact: true }).click();
    await page.locator('[data-pattern="herringbone"]').click();
    await page.locator("#gap-number").fill("0");
    await page.locator("#gap-number").press("Tab");
    for (const format of ["png", "jpeg"]) {
      await page.locator("#format-toggle").click();
      const promise = page.waitForEvent("download");
      await page.locator(`[data-format="${format}"][data-dpi="72"]`).click();
      const download = await promise;
      await download.saveAs(path.join(directory, download.suggestedFilename()));
      assert.equal(await download.failure(), null);
      assert.match(download.suggestedFilename(), /72dpi/);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.screenshot({
      path: path.join(directory, "mobile.png"),
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: offline launch, editor, resize, shared format, RGB, ordering, layouts, Ctrl, DPI, 18 materials, rotation, PNG/JPEG and mobile layout.",
    );
    console.log("QA artifacts:", directory);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
