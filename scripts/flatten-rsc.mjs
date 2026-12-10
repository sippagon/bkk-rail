// Post-build for `output: "export"`: Next writes prefetch segments as
// out/**/__next.<seg>/<child>.txt but the client requests out/**/__next.<seg>.<child>.txt.
// Copy each nested file to the dotted name so static hosts serve it (no host rewrites needed).
import { copyFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "out";
let copied = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) flatten(p, dir, name);
    else walk(p);
  }
}

function flatten(segDir, parent, prefix) {
  for (const name of readdirSync(segDir)) {
    const p = join(segDir, name);
    if (statSync(p).isDirectory()) flatten(p, parent, `${prefix}.${name}`);
    else {
      copyFileSync(p, join(parent, `${prefix}.${name}`));
      copied++;
    }
  }
}

walk(root);
console.log(`flatten-rsc: ${copied} prefetch files`);
