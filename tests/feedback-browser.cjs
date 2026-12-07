const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.CHROMIUM_EXECUTABLE }
      : {}),
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      require("node:url").pathToFileURL(
        require("node:path").resolve(__dirname, "../index.html"),
      ).href,
    );
    await page.waitForFunction(() =>
      document.querySelector("#export-info").textContent.includes("DPI"),
    );
    async function open() {
      const box = await page.locator("#preview").boundingBox();
      for (const [x, y] of [
        [0.5, 0.5],
        [0.45, 0.45],
        [0.55, 0.55],
        [0.35, 0.35],
      ]) {
        await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
        if (await page.locator("#material-popover").isVisible()) return;
      }
      throw Error("materials");
    }
    await open();
    await page.locator("#add-color").click();
    await page.locator(".material-row input").fill("#123456");
    await page.locator(".material-row input").press("Tab");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForFunction(
      () => document.querySelectorAll(".material-row").length === 1,
    );
    await open();
    assert.equal(
      await page.locator(".material-row input").inputValue(),
      "#123456",
    );
    await page.locator(".brand").click();
    assert.equal(await page.locator(".material-row").count(), 1);
    await page.locator("[data-pattern=chevron]").click();
    await open();
    assert.equal(await page.locator(".material-row").count(), 0);
    await page.locator("#add-color").click();
    await page.locator('[data-variant="1"]').click();
    assert.equal(await page.locator(".material-row").count(), 0);
    await page.locator("#add-color").click();
    await page.locator(".material-row input").fill("#abcdef");
    await page.locator(".material-row input").press("Tab");
    await page.locator('[data-variant="0"]').click();
    assert.equal(
      await page.locator(".material-row input").inputValue(),
      "#000000",
    );
    await page.keyboard.press("Escape");
    await page.locator("[data-pattern=hexagon]").click();
    await page.locator("#width-badge").click();
    await page.locator("#dimension-input").fill("123");
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => document.querySelector("#width-badge").textContent === "123",
    );
    assert.equal(await page.locator("#height-badge").isVisible(), false);
    await page.locator("[data-pattern=running]").click();
    await page.locator("#offset-button").click();
    await page.locator("[data-offset-axis=vertical]").click();
    await page.locator("#offset").fill("50");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForFunction(
      () =>
        document
          .querySelector("[data-pattern=running]")
          .getAttribute("aria-pressed") === "true",
    );
    assert.equal(await page.locator("#offset").inputValue(), "50");
    await page
      .locator("#files")
      .setInputFiles(
        require("node:path").resolve(__dirname, "../assets/placeholder.png"),
      );
    await page.waitForFunction(
      () =>
        !document.querySelector(".spinner") &&
        document.querySelector(".image-thumb canvas"),
    );
    await page.waitForTimeout(600);
    await page.reload();
    await page.waitForFunction(() =>
      document.querySelector(".image-thumb canvas"),
    );
    await page.screenshot({
      path: require("node:path").join(
        require("node:os").tmpdir(),
        "tiler-updated.png",
      ),
    });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: persistence, logo, variant pools, hex side, vertical stagger, reload, no JS errors",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
