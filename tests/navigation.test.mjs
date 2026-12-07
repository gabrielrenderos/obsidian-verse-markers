import assert from "node:assert/strict";
import Module from "node:module";
import { test } from "node:test";
import { buildSync } from "esbuild";

const compiled = buildSync({
  entryPoints: ["src/detection.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  write: false,
});
const detection = new Module("detection");
detection._compile(compiled.outputFiles[0].text, "detection.cjs");
const {
  findVerseLineByRef,
  findVerseOffsetByRef,
  parseVerseSegments,
  readingAnchorIdForRef,
} = detection.exports;

function start(fragment) {
  return parseVerseSegments(fragment)[0].start;
}

test("resolves inline verses and range starts to their exact offsets", () => {
  const text = `[I] [1] ${"Long text ".repeat(100)}[2] Second. [3] Third. [II] [1] Next.`;
  for (const [fragment, marker] of [
    ["verse-I.3", "[3]"],
    ["verse-I.2:II.1", "[2]"],
    ["verse-II.1", "[1] Next"],
    ["verse-II", "[II]"],
  ]) {
    const ref = start(fragment);
    assert.equal(findVerseOffsetByRef(text, ref), text.indexOf(marker));
    assert.equal(findVerseLineByRef(text, ref), 0);
  }
});

test("resolves explicit and heading-derived verse parts", () => {
  const text = "[I] [1a] First. [1b] Second.\n[2] Start.\n## Heading\n> Continuation.\n[3] End.";
  assert.equal(findVerseOffsetByRef(text, start("verse-I.1b")), text.indexOf("[1b]"));
  const ref = start("verse-I.2b");
  assert.equal(findVerseOffsetByRef(text, ref), text.indexOf("Continuation."));
  assert.equal(findVerseLineByRef(text, ref), 3);
});

test("preserves line-based lookups and reports missing verses", () => {
  const text = "[1] First.\n[2] Second.\n[3] Third.";
  const ref = start("verse-3");
  assert.equal(findVerseOffsetByRef(text, ref), text.indexOf("[3]"));
  assert.equal(findVerseLineByRef(text, ref), 2);
  assert.equal(findVerseOffsetByRef(text, start("verse-4")), null);
  assert.equal(findVerseLineByRef(text, start("verse-4")), null);
});

test("uses the first child anchor when a chapter marker is omitted", () => {
  const text = "[I] [1] First. [2] Second.\n[II] [1a] Next.";
  const ref = start("verse-II:II");
  assert.equal(readingAnchorIdForRef(text, ref, true), "verse-II.1a");
  assert.equal(readingAnchorIdForRef(text, ref, false), "verse-II");
  assert.equal(readingAnchorIdForRef("[II] Introduction. [1] Next.", ref, true), "verse-II");
  assert.equal(readingAnchorIdForRef("[II] No children.", ref, true), "verse-II");
});
