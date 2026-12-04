/*
 * Khmer word-break core: pure string logic, no Word APIs.
 * Works in the add-in (as a global `KhmerBreak`) and in Node (for tests).
 *
 * Words are found with the word list in dictionary.js (loaded before this
 * file in the add-in, required in Node). Each run of Khmer letters is split
 * into character clusters, then into the dictionary words that cover the most
 * of it with the fewest words. A ZWSP is only placed between two known words,
 * so text the dictionary does not know (names, new words) is never cut.
 */
(function (root) {
  "use strict";

  var ZWSP = "​";
  var KHMER_RE = /[ក-៿᧠-᧿]/;
  var ZWSP_RE = /​/g;

  // A run of text that can hold words: Khmer letters, signs, Khmer digits,
  // and the joiners (ZWNJ/ZWJ) that sometimes appear inside words.
  var RUN_RE = /[ក-៓៝០-៩‌‍]+/g;
  // One unit inside a run: a cluster (base letter + subscripts + vowels/signs),
  // a group of Khmer digits, or any single leftover character.
  var UNIT_RE = /[ក-ឳ](?:្[ក-ឳ]|[឴-៑៓៝‌‍])*|[០-៩]+|[\s\S]/g;
  var DIGITS_RE = /^[០-៩]+$/;

  var MAX_WORD_UNITS_CAP = 30;
  var dict = null; // { words: Set of keys, maxUnits: number }

  /** Lookup key: drop joiners, and treat subscript DA (្ដ) and TA (្ត) alike. */
  function key(s) {
    return s.replace(/[‌‍]/g, "").replace(/្ដ/g, "្ត");
  }

  function units(s) {
    return s.match(UNIT_RE) || [];
  }

  function loadDictionary(list) {
    var words = new Set();
    var maxUnits = 1;
    for (var i = 0; i < list.length; i++) {
      // Entries may carry punctuation ("ជិត!", "កម្ម,") or several words.
      var parts = String(list[i]).split(/[^ក-៓៝‌‍]+/);
      for (var j = 0; j < parts.length; j++) {
        if (!parts[j]) continue;
        var k = key(parts[j]);
        if (!k) continue;
        words.add(k);
        var n = units(k).length;
        if (n > maxUnits) maxUnits = n;
      }
    }
    return { words: words, maxUnits: Math.min(maxUnits, MAX_WORD_UNITS_CAP) };
  }

  function getDictionary() {
    if (dict) return dict;
    var list =
      typeof module !== "undefined" && module.exports
        ? require("./dictionary.js")
        : root.KhmerDictionary;
    if (!list || !list.length) {
      throw new Error("Khmer dictionary not loaded: dictionary.js must load before khmer.js.");
    }
    dict = loadDictionary(list);
    return dict;
  }

  /** Replace the word list (an array of strings). Mainly for tests. */
  function setDictionary(list) {
    dict = loadDictionary(list);
  }

  /**
   * Splits one run into tokens [{start, end, known}] (offsets into the run).
   * Picks the split with the fewest unknown units, then the fewest words.
   */
  function segmentRun(run) {
    var d = getDictionary();
    var u = units(run);
    var n = u.length;
    var off = [0];
    for (var i = 0; i < n; i++) off.push(off[i] + u[i].length);

    // best[i] = cost to segment the first i units: [unknownUnits, tokens]
    var best = [[0, 0]];
    var from = [0];
    var known = [true];
    for (i = 1; i <= n; i++) {
      best[i] = null;
      for (var len = 1; len <= Math.min(d.maxUnits, i); len++) {
        var s = i - len;
        if (!best[s]) continue;
        var piece = run.slice(off[s], off[i]);
        var isWord = d.words.has(key(piece)) || DIGITS_RE.test(piece);
        if (!isWord && len > 1) continue; // unknown text goes one unit at a time
        var cost = [best[s][0] + (isWord ? 0 : 1), best[s][1] + 1];
        if (!best[i] || cost[0] < best[i][0] || (cost[0] === best[i][0] && cost[1] < best[i][1])) {
          best[i] = cost;
          from[i] = s;
          known[i] = isWord;
        }
      }
    }

    var tokens = [];
    for (i = n; i > 0; i = from[i]) {
      tokens.unshift({ start: off[from[i]], end: off[i], known: known[i], units: i - from[i] });
    }

    // A one-cluster "word" (ក, ល, ជា...) next to unknown text is more likely a
    // piece of a word missing from the dictionary, so treat it as unknown too.
    var unknownBefore = tokens.map(function (t) { return !t.known; });
    for (i = 0; i < tokens.length; i++) {
      if (tokens[i].known && tokens[i].units === 1 && (unknownBefore[i - 1] || unknownBefore[i + 1])) {
        tokens[i].known = false;
      }
    }
    return tokens;
  }

  function hasKhmer(text) {
    return KHMER_RE.test(text);
  }

  function stripZwsp(text) {
    return text.replace(ZWSP_RE, "");
  }

  /**
   * Returns the indexes (into `text`, which must not contain ZWSP) where a
   * ZWSP should be inserted: between every two adjacent known Khmer words.
   * A ZWSP is never added next to spaces, punctuation (។ ៕ etc.), Latin text,
   * or Khmer text that is not in the dictionary.
   */
  function breakPositions(text) {
    if (!hasKhmer(text)) return [];
    var positions = [];
    RUN_RE.lastIndex = 0;
    var m;
    while ((m = RUN_RE.exec(text))) {
      var tokens = segmentRun(m[0]);
      for (var i = 1; i < tokens.length; i++) {
        if (tokens[i - 1].known && tokens[i].known) positions.push(m.index + tokens[i].start);
      }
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
    setDictionary: setDictionary,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KhmerBreak = api;
})(typeof self !== "undefined" ? self : this);
