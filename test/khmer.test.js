const test = require("node:test");
const assert = require("node:assert");
const K = require("../src/khmer.js");

const show = (s) => s.replace(/​/g, "|");

test("inserts ZWSP between Khmer words", () => {
  assert.strictEqual(show(K.addBreaks("ខ្ញុំស្រលាញ់ប្រទេសកម្ពុជា")), "ខ្ញុំ|ស្រលាញ់|ប្រទេស|កម្ពុជា");
});

test("no ZWSP next to spaces or Khmer punctuation", () => {
  assert.strictEqual(show(K.addBreaks("សួស្តីពិភពលោក។ ខ្ញុំ")), "សួស្តី|ពិភពលោក។ ខ្ញុំ");
});

test("leaves Latin text alone", () => {
  assert.strictEqual(K.addBreaks("Hello world 123"), "Hello world 123");
});

test("is idempotent (existing ZWSPs are replaced, not doubled)", () => {
  const once = K.addBreaks("ខ្ញុំស្រលាញ់ប្រទេសកម្ពុជា");
  assert.strictEqual(K.addBreaks(once), once);
});

test("stripZwsp removes all breaks", () => {
  assert.strictEqual(K.stripZwsp(K.addBreaks("ខ្ញុំស្រលាញ់")), "ខ្ញុំស្រលាញ់");
});
