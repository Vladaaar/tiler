const fs = require("node:fs/promises");
(async () => {
  await fs.rm("dist", { recursive: true, force: true });
  await fs.mkdir("dist");
  for (const file of [
    "index.html",
    "styles.css",
    "app.js",
    "pattern.js",
    "layout.js",
    "export-metadata.js",
    "site.webmanifest",
  ])
    await fs.copyFile(file, "dist/" + file);
  await fs.cp("assets", "dist/assets", { recursive: true });
  await require("esbuild").build({
    entryPoints: ["scripts/native.js"],
    bundle: true,
    outfile: "dist/native.js",
    format: "iife",
    platform: "browser",
  });
  const html = await fs.readFile("dist/index.html", "utf8");
  await fs.writeFile(
    "dist/index.html",
    html.replace(
      '<script src="app.js">',
      '<script src="native.js"></script><script src="app.js">',
    ),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
