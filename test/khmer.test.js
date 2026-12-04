const test = require("node:test");
const assert = require("node:assert");
const K = require("../src/khmer.js");

const show = (s) => s.replace(/​/g, "|");

test("inserts ZWSP between Khmer words", () => {
  assert.strictEqual(show(K.addBreaks("ខ្ញុំស្រលាញ់ប្រទេស")), "ខ្ញុំ|ស្រលាញ់|ប្រទេស");
});

test("no ZWSP next to spaces or Khmer punctuation", () => {
  assert.strictEqual(show(K.addBreaks("សួស្តីពិភព។ ខ្ញុំទៅ")), "សួស្តី|ពិភព។ ខ្ញុំ|ទៅ");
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

test("uses dictionary.js: known words are split, digits are their own word", () => {
  assert.strictEqual(
    show(K.addBreaks("ឆ្នាំ២០២៦គាត់ធ្វើការនៅភ្នំពេញ")),
    "ឆ្នាំ|២០២៦|គាត់|ធ្វើ|ការ|នៅ|ភ្នំពេញ"
  );
});

test("subscript DA and TA spellings both match the dictionary", () => {
  assert.strictEqual(show(K.addBreaks("ផ្លាស់ប្ដូរច្បាប់")), "ផ្លាស់ប្ដូរ|ច្បាប់");
  assert.strictEqual(show(K.addBreaks("ផ្លាស់ប្តូរច្បាប់")), "ផ្លាស់ប្តូរ|ច្បាប់");
});

test("custom dictionary: prefers the longest known words", () => {
  K.setDictionary(["សាលា", "រៀន", "សាលារៀន", "ទៅ"]);
  try {
    assert.strictEqual(show(K.addBreaks("ទៅសាលារៀន")), "ទៅ|សាលារៀន");
  } finally {
    K.setDictionary(require("../src/dictionary.js"));
  }
});

test("custom dictionary: never breaks next to unknown text", () => {
  K.setDictionary(["ទៅ", "ផ្សារ", "ជាមួយ", "ម្ដាយ"]);
  try {
    // "សុខា" (a name) is unknown; the one-syllable "ទៅ" beside it is glued on too.
    assert.strictEqual(show(K.addBreaks("សុខាទៅផ្សារជាមួយម្ដាយ")), "សុខាទៅផ្សារ|ជាមួយ|ម្ដាយ");
  } finally {
    K.setDictionary(require("../src/dictionary.js"));
  }
});

test("dictionary entries with punctuation are cleaned", () => {
  K.setDictionary(["ជិត!", "កម្ម,", "ថី?"]);
  try {
    assert.strictEqual(show(K.addBreaks("ជិតកម្មថី")), "ជិត|កម្ម|ថី");
  } finally {
    K.setDictionary(require("../src/dictionary.js"));
  }
});
