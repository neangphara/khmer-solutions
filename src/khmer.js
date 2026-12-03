/*
 * Khmer word-break core: pure string logic, no Word APIs.
 * Works in the add-in (as a global `KhmerBreak`) and in Node (for tests).
 */
(function (root) {
  "use strict";

  var ZWSP = "​";
  var KHMER_RE = /[ក-៿᧠-᧿]/;
  var ZWSP_RE = /​/g;

  var segmenter = null;
  function getSegmenter() {
    if (segmenter) return segmenter;
    if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") {
      throw new Error(
        "This version of Word has no Intl.Segmenter. Use Microsoft 365 / Word 2021+ (Windows WebView2, Mac) or Word on the web."
      );
    }
    segmenter = new Intl.Segmenter("km", { granularity: "word" });
    return segmenter;
  }

  function isKhmerWord(seg) {
    return seg.isWordLike !== false && KHMER_RE.test(seg.segment);
  }

  function hasKhmer(text) {
    return KHMER_RE.test(text);
  }

  function stripZwsp(text) {
    return text.replace(ZWSP_RE, "");
  }

  /**
   * Returns the indexes (into `text`, which must not contain ZWSP) where a
   * ZWSP should be inserted: between every two adjacent Khmer words.
   * A ZWSP is never added next to spaces, punctuation (។ ៕ etc.) or Latin text.
   */
  function breakPositions(text) {
    if (!hasKhmer(text)) return [];
    var positions = [];
    var prev = null;
    var segs = getSegmenter().segment(text);
    for (var it = segs[Symbol.iterator](), r = it.next(); !r.done; r = it.next()) {
      var seg = r.value;
      if (prev && isKhmerWord(prev) && isKhmerWord(seg)) positions.push(seg.index);
      prev = seg;
    }
    return positions;
  }

  /** Text with existing ZWSPs removed and fresh ones inserted. */
  function addBreaks(text) {
    var clean = stripZwsp(text);
    var pos = breakPositions(clean);
    var out = "";
    var last = 0;
    for (var i = 0; i < pos.length; i++) {
      out += clean.slice(last, pos[i]) + ZWSP;
      last = pos[i];
    }
    return out + clean.slice(last);
  }

  var api = {
    ZWSP: ZWSP,
    hasKhmer: hasKhmer,
    stripZwsp: stripZwsp,
    breakPositions: breakPositions,
    addBreaks: addBreaks,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KhmerBreak = api;
})(typeof self !== "undefined" ? self : this);
