import assert from "node:assert/strict";
import fs from "node:fs";
const text = (path) => fs.readFileSync(path, "utf8");
const index = text("components/library-index.ts");
const catalog = text("components/catalog.ts");
const slugs = Array.from(
  (catalog + index).matchAll(/slug: "([^"]+)",/g),
  (match) => match[1],
);
const files = fs
  .readdirSync("components/library")
  .filter((f) => f.endsWith(".tsx"));
assert.equal(slugs.length, new Set(slugs).size, "Duplicate slug");
assert.deepEqual(files.sort(), slugs.map((slug) => slug + ".tsx").sort());
for (const slug of slugs) {
  const src = "components/library/" + slug + ".tsx";
  assert.ok(
    (catalog + index).includes('"./library/' + slug + '"'),
    "Missing preview import: " + src,
  );
  assert.equal(
    text(".next/server/app/source/" + slug + ".body"),
    text(src),
    "Out of date source: " + src,
  );
}
console.log(
  "Verified " +
    slugs.length +
    " unique previews and matching production source files.",
);
