import assert from "node:assert/strict";
import fs from "node:fs";

const idx = fs.readFileSync("components/premium-index.ts", "utf8");
const slugs = Array.from(
  idx.matchAll(/slug:\s*"(pro-[^"]+)"/g),
  (m) => m[1],
);
const tiers = Array.from(idx.matchAll(/tier:\s*"premium"/g));
const files = fs
  .readdirSync("components/premium")
  .filter((f) => f.endsWith(".tsx"))
  .sort();

assert.equal(slugs.length, 50, `Expected 50 premium slugs, found ${slugs.length}`);
assert.equal(new Set(slugs).size, 50, "Duplicate premium slug found");
assert.equal(tiers.length, 50, `Expected 50 tier: "premium" entries, found ${tiers.length}`);
assert.deepEqual(
  files,
  slugs.map((s) => `${s}.tsx`).sort(),
  "Mismatch between components/premium/*.tsx files and premium-index.ts",
);

for (const slug of slugs) {
  assert.ok(
    idx.includes(`"./premium/${slug}"`),
    `Missing lazy import for ${slug}`,
  );
  assert.ok(
    !fs.existsSync(`.next/server/app/source/${slug}.body`),
    `SECURITY LEAK: Premium source ${slug} found in static public output!`,
  );
}

console.log(
  "PREMIUM AUDIT PASSED: 50/50 unique premium entries, 50/50 files, 0 static source leaks!",
);
