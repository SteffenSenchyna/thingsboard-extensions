// Writes the ESF connector's generated parts into integrations/esf/request-connector.json from the dashboard's own definition
// of them (src/app/gateway-management/models/esf.models.ts, `ESF_CONNECTOR_CONFIG`), so the two stay the same:
//   - `mapping`: the unit's twin, its polls (`esf-twin.models.ts`, `esfTwinMapping`);
//   - `serverSideRpc`: the calls the dashboard makes (`ESF_CALLS`).
// The rest of the file (its name, log level, host, security) is kept as it is.
//
//   node scripts/esf-connector.mjs          write it
//   node scripts/esf-connector.mjs --check  only say whether it's up to date (exit 1 if not)
//
// Copy the file to the config-management playbook's role afterwards
// (roles/tb_gateway_esf_connector/files/esf-request-connector.json), as its README says.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "src/app/gateway-management/models/esf.models.ts");
const target = resolve(root, "integrations/esf/request-connector.json");

// The models bundled into one module. What they import from Angular and ThingsBoard is only used inside functions (forms,
// services), never as the module loads: those imports are stubbed.
const stub = {
  name: "stub-angular",
  setup(build) {
    build.onResolve({ filter: /^(@angular\/|@core\/|@shared\/|@home\/|@app\/|@modules\/|rxjs)/ }, (args) => ({ path: args.path, namespace: "stub" }));
    build.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: "module.exports = new Proxy({}, { get: () => function () {} });", loader: "js" }));
  },
};
const { outputFiles } = await build({ entryPoints: [source], bundle: true, format: "esm", platform: "neutral", write: false, plugins: [stub], logLevel: "silent" });
const models = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);
const generated = models.ESF_CONNECTOR_CONFIG;

const connector = JSON.parse(readFileSync(target, "utf8"));
const parts = ["mapping", "serverSideRpc"];
const changed = parts.filter((k) => JSON.stringify(connector[k] ?? []) !== JSON.stringify(generated[k]));

if (process.argv.includes("--check")) {
  console.log(changed.length ? `request-connector.json: out of date (${changed.join(", ")})` : "request-connector.json: up to date");
  process.exit(changed.length ? 1 : 0);
}
for (const k of parts) {
  connector[k] = generated[k];
}
writeFileSync(target, JSON.stringify(connector, null, 2) + "\n");
console.log(
  `request-connector.json: ${connector.mapping.length} twin polls, ${connector.serverSideRpc.length} calls${changed.length ? ` (${changed.join(", ")} written)` : " (unchanged)"}`
);
