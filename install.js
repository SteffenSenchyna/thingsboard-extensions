/*
 * Copyright © 2023 ThingsBoard, Inc.
 */
const fse = require("fs-extra");
const path = require("path");
const zlib = require("zlib");
const { execSync } = require("child_process");

// The bundle's build, in this placeholder's place (src/app/components/shared/feedback/feedback.models.ts, appBuild — what
// a user's feedback says it was sent from): padded to its length, so the source map still lines up.
const BUILD_PLACEHOLDER = "__TB_EXT_BUILD_STAMP____________________";
// The bundle's entry; its chunks are named after it.
const ENTRY_NAME = "thingsboard-extension-widgets";

let _projectRoot = null;

// The bundle is its entry (thingsboard-extension-widgets.js: what ThingsBoard loads) and its chunks
// (thingsboard-extension-widgets-<name>-<hash>.js: the core the entry imports, and each app's, loaded as it opens) — each
// uploaded as a resource of its own (scripts/load-extensions.py). The target folder holds this build's files alone.
(async () => {
  const target = targetDir();
  await fse.ensureDir(target);
  for (const old of await fse.readdir(target)) {
    if (old.startsWith(ENTRY_NAME) && (old.endsWith(".js") || old.endsWith(".js.map") || old.endsWith(".js.gz"))) {
      await fse.remove(path.join(target, old));
    }
  }
  const files = (await fse.readdir(sourceDir())).filter((f) => f.startsWith(ENTRY_NAME) && f.endsWith(".js"));
  for (const file of files) {
    await moveFileWithSourceMap(path.join(sourceDir(), file), path.join(target, file));
  }
  // The build stamp is in whichever file holds the placeholder (the core chunk).
  let stamped = false;
  for (const file of files) {
    stamped = (await stampBuild(path.join(target, file))) || stamped;
  }
  if (!stamped) {
    console.warn("Build stamp: placeholder not found");
  }
  // Each chunk's gzipped copy (<chunk>.js.gz): ThingsBoard sends resources uncompressed, so the entry's loader reads a chunk
  // from its copy and unzips it in the browser (src/chunk-loader.js) — a quarter of the bytes on a phone's cellular network.
  for (const file of files.filter((f) => f !== `${ENTRY_NAME}.js`)) {
    const source = await fse.readFile(path.join(target, file));
    const zipped = zlib.gzipSync(source, { level: 9 });
    await fse.writeFile(path.join(target, `${file}.gz`), zipped);
    console.log(`Gzipped: ${file}.gz (${Math.round(source.length / 1024)} KB → ${Math.round(zipped.length / 1024)} KB)`);
  }
})();

// The build ("2026-11-12 14:05 b3e6aa1": when, and the commit it was built on) into the bundle.
async function stampBuild(file) {
  const pad = (n) => String(n).padStart(2, "0");
  const d = new Date();
  let hash = "";
  try {
    hash = execSync("git rev-parse --short HEAD", { cwd: projectRoot() }).toString().trim();
  } catch {
    // Not a checkout: the time alone.
  }
  const when = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const stamp = `${when}${hash ? ` ${hash}` : ""}`.slice(0, BUILD_PLACEHOLDER.length).padEnd(BUILD_PLACEHOLDER.length, " ");
  const code = await fse.readFile(file, "utf8");
  const parts = code.split(BUILD_PLACEHOLDER);
  if (parts.length < 2) {
    return false;
  }
  await fse.writeFile(file, parts.join(stamp));
  console.log(`Stamped build: ${stamp.trim()} (${path.basename(file)})`);
  return true;
}

// Function to move the main package and its source map
async function moveFileWithSourceMap(sourceFilePath, targetFilePath) {
  try {
    // Move the main JavaScript file
    await fse.move(sourceFilePath, targetFilePath, { overwrite: true });
    console.log(`Moved: ${path.basename(targetFilePath)}`);

    // Check if a source map exists and move it if found
    const sourceMapPath = `${sourceFilePath}.map`;
    const targetMapPath = `${targetFilePath}.map`;

    if (await fse.pathExists(sourceMapPath)) {
      await fse.move(sourceMapPath, targetMapPath, { overwrite: true });
      console.log(`Moved: ${path.basename(targetMapPath)}`);
    } else {
      console.log(`Source map not found for: ${sourceFilePath}`);
    }
  } catch (err) {
    console.error(`Error moving files: ${err.message}`);
  }
}

function projectRoot() {
  if (!_projectRoot) {
    _projectRoot = __dirname;
  }
  return _projectRoot;
}

function sourceDir() {
  // `yarn build` has its own output folder so it never wipes or moves the
  // bundle `yarn start` / `yarn dev` serves from dist/widget-extension.
  return path.join(projectRoot(), "dist", "widget-extension-build", "system");
}

function targetDir() {
  return path.join(projectRoot(), "target", "generated-resources");
}
