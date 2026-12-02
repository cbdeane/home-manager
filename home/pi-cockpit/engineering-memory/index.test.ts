// Run with the Pi package's Node/TS loader (for example through the Nix check).
// This intentionally uses node:test only; it has no npm/runtime test dependency.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chunksFor, cosine, lock, MAX_CHARS, MAX_METADATA_BYTES, runGit, validateIndex } from "./index.ts";

const sha = "a".repeat(40);
test("fenced README examples never become headings or metadata", () => {
 const chunks = chunksFor("README guide.md", sha, "# Real title\n\n```md\n# Fake heading\n**Status:** Tombstoned\n```\n\nreal claim", sha);
 assert.equal(chunks.length, 1); assert.deepEqual(chunks[0].headingPath, ["Real title"]);
 assert.equal(chunks[0].status, undefined); assert.match(chunks[0].text, /Fake heading/);
});
test("child headings inherit parent metadata and tombstones remain section scoped", () => {
 const chunks = chunksFor("parvi/page.md", sha, "# Page\n**Status:** Current\nparent\n## Old\n**Tombstoned:** true\nold\n## New\nnew", sha);
 assert.equal(chunks.find(c => c.text.endsWith("parent"))?.normalizedStatus, "current");
 assert.equal(chunks.find(c => c.text.endsWith("old"))?.normalizedStatus, "tombstoned");
 assert.equal(chunks.find(c => c.text.endsWith("new"))?.normalizedStatus, "current");
});
test("hard splitting bounds UTF-8 chunks and encodes every citation segment", () => {
 const chunks = chunksFor("space dir/a#b.md", sha, `# T\n\n${"é".repeat(4000)}`, sha);
 assert.ok(chunks.length > 1); assert.ok(chunks.every(c => Buffer.byteLength(c.text, "utf8") <= MAX_CHARS)); assert.match(chunks[0].url, /space%20dir\/a%23b\.md/);
 assert.equal(new Set(chunks.map(c => c.id)).size, chunks.length);
});
test("citations skip blank lines after headings", () => {
 const [chunk] = chunksFor("systems/example.md", sha, "# Title\n\nclaim", sha);
 assert.equal(chunk.lineStart, 3);
 assert.equal(chunk.lineEnd, 3);
 assert.match(chunk.url, /#L3-L3$/);
});
test("large inherited metadata is bounded in embedding and persisted records", () => {
 const chunks = chunksFor("systems/example.md", sha, `# Title\n**Evidence:** ${"x".repeat(5000)}\n${"claim ".repeat(2000)}`, sha);
 const [chunk] = chunks;
 assert.ok(chunks.length > 1);
 assert.ok(Buffer.byteLength(chunk.text, "utf8") <= MAX_CHARS);
 assert.match(chunk.metadata.Evidence, /\[truncated; see citation\]$/);
 assert.ok(chunks.every(c => Buffer.byteLength(JSON.stringify(c.metadata), "utf8") <= MAX_METADATA_BYTES));
 assert.ok(chunks.every(c => c.evidence === c.metadata.Evidence));
});
test("persisted headings are bounded and semantic metadata is prioritized", () => {
 const chunks = chunksFor("systems/example.md", sha, `# ${"h".repeat(5000)}\n**Established:** ${"x".repeat(5000)}\n**Status:** Current\n${"claim ".repeat(2000)}`, sha);
 assert.ok(chunks.every(c => Buffer.byteLength(c.title, "utf8") <= 500 && c.headingPath.every(h => Buffer.byteLength(h, "utf8") <= 500)));
 assert.ok(chunks.every(c => c.status === "Current" && c.metadata.Status === "Current"));
});
test("index validation and cosine reject malformed and zero vectors", () => {
 assert.throws(() => cosine(Array(768).fill(0), Array(768).fill(0)));
 assert.throws(() => validateIndex({ schema: 1, revision: sha, indexedAt: new Date().toISOString(), model: "nomic-embed-text", baseUrl: "https://ollama.phantomlink.org/v1", dimensions: 768, owner: "luhono", project: "engineering-memory", chunks: [{ embedding: Array(768).fill(0) }] }));
});
test("busy lock is retained and is never removed by a contender", { concurrency: false }, async () => {
 const oldHome = process.env.HOME, home = await mkdtemp(join(tmpdir(), "memory-lock-")); process.env.HOME = home;
 try {
  await lock(async () => {
   const path = join(home, ".local/state/pi-cockpit/memory/sync.lock");
   const before = await stat(path);
   await assert.rejects(lock(async () => undefined));
   const after = await stat(path);
   assert.equal(after.ino, before.ino);
  });
 } finally {
  process.env.HOME = oldHome;
 }
});
test("dead stale lock is reclaimed", { concurrency: false }, async () => {
 const oldHome = process.env.HOME, home = await mkdtemp(join(tmpdir(), "memory-stale-lock-")); process.env.HOME = home;
 try {
  const dir = join(home, ".local/state/pi-cockpit/memory"), path = join(dir, "sync.lock");
  await mkdir(path, { recursive: true });
  await writeFile(join(path, "owner.json"), JSON.stringify({ pid: 2147483647, createdAt: "2000-01-01T00:00:00.000Z" }));
  await utimes(path, new Date(0), new Date(0));
  let ran = false; await lock(async () => { ran = true; }); assert.equal(ran, true);
 } finally { process.env.HOME = oldHome; }
});
test("malformed dead stale lock is reclaimed", { concurrency: false }, async () => {
 const oldHome = process.env.HOME, home = await mkdtemp(join(tmpdir(), "memory-malformed-lock-")); process.env.HOME = home;
 try {
  const path = join(home, ".local/state/pi-cockpit/memory/sync.lock"); await mkdir(path, { recursive: true });
  await writeFile(join(path, "owner.json"), "{"); await utimes(path, new Date(0), new Date(0));
  let ran = false; await lock(async () => { ran = true; }); assert.equal(ran, true);
 } finally { process.env.HOME = oldHome; }
});
test("git child is terminated on timeout", { concurrency: false }, async () => {
 const oldGit = process.env.ENGINEERING_MEMORY_GIT;
 process.env.ENGINEERING_MEMORY_GIT = process.env.TEST_SHELL || "/bin/sh";
 const started = Date.now();
 try { await assert.rejects(runGit(["10"], undefined, 20), /timeout/); assert.ok(Date.now() - started < 2000); }
 finally { process.env.ENGINEERING_MEMORY_GIT = oldGit; }
});
