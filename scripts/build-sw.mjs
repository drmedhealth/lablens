// Writes out/sw.js after `next build`: a version stamped per build, the list of
// app-shell files to precache, and the caching policy from src/lib/pwa/policy.ts.
// Usage: node scripts/build-sw.mjs (runs automatically as `postbuild`).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import ts from "typescript";

const root = process.cwd();
const out = resolve(root, "out");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const policySource = readFileSync(resolve(root, "src/lib/pwa/policy.ts"), "utf8");
const policyJs = ts
  .transpileModule(policySource, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
  })
  .outputText.replace(/^export\s+/gm, "")
  .replace(/^\/\/# sourceMappingURL.*$/m, "");

// Evaluate the policy here too, to compute the precache list with the same rules.
const policy = await import(
  `data:text/javascript;base64,${Buffer.from(
    ts.transpileModule(policySource, {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
    }).outputText,
  ).toString("base64")}`
);

const files = walk(out).map((file) => relative(out, file));
const precache = policy.precacheList(files);

// The version changes whenever any shipped file changes.
const hash = createHash("sha256");
for (const file of files.sort()) {
  if (file === "sw.js") continue;
  hash.update(file);
  hash.update(readFileSync(join(out, file)));
}
const version = `${new Date().toISOString().slice(0, 10)}-${hash.digest("hex").slice(0, 12)}`;

const sw = readFileSync(resolve(root, "scripts/sw.template.js"), "utf8")
  .replace("__VERSION__", version)
  .replace("__PRECACHE__", JSON.stringify(precache, null, 2))
  .replace("/* __POLICY__ */", policyJs);

writeFileSync(join(out, "sw.js"), sw);
console.log(`[lablens] wrote out/sw.js (version ${version}, ${precache.length} files to precache)`);
