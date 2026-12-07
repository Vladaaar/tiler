// Run after npm ci. Exercises the Android export adapter without an emulator.
const assert = require("node:assert/strict");
const vm = require("node:vm");
(async () => {
  const result = await require("esbuild").build({
    entryPoints: ["scripts/native.js"],
    bundle: true,
    write: false,
    format: "iife",
    plugins: [
      {
        name: "native-test",
        setup(build) {
          build.onResolve({ filter: /^@capacitor\// }, (args) => ({
            path: args.path,
            namespace: "mock",
          }));
          build.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({
            contents:
              args.path === "@capacitor/core"
                ? "export const Capacitor={isNativePlatform:()=>true}"
                : args.path === "@capacitor/filesystem"
                  ? `export const Directory={Cache:'CACHE'};export const Filesystem={async writeFile(options){globalThis.calls.push(options);return {uri:'file:///cache/'+options.path}}}`
                  : `export const Share={async share(options){globalThis.calls.push(options)}}`,
          }));
        },
      },
    ],
  });
  const context = {
    window: {},
    calls: [],
    FileReader: class {
      readAsDataURL(blob) {
        blob
          .arrayBuffer()
          .then((data) => {
            this.result =
              "data:application/octet-stream;base64," +
              Buffer.from(data).toString("base64");
            this.onload();
          })
          .catch((error) => {
            this.error = error;
            this.onerror();
          });
      }
    },
  };
  vm.runInNewContext(result.outputFiles[0].text, context);
  await context.window.TilerNative.download(
    new Blob([Uint8Array.of(0, 255, 42)]),
    "tile.png",
  );
  assert.equal(context.calls[0].data, "AP8q");
  assert.equal(context.calls[0].directory, "CACHE");
  assert.equal(context.calls[0].path, "exports/tile.png");
  assert.equal(context.calls[1].files[0], "file:///cache/exports/tile.png");
  console.log(
    "PASS: native export preserves bytes and shares the cached file URI",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
