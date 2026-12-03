/* global Office, Word, KhmerBreak */
"use strict";

var ZWSP = KhmerBreak.ZWSP;
var BATCH = 40; // paragraphs per Word.run sync round

// ---------- UI helpers ----------
function $(id) { return document.getElementById(id); }
function status(msg, kind) {
  var el = $("status");
  el.textContent = msg;
  el.className = kind || "";
}
function setBusy(busy) {
  ["btn-add", "btn-remove"].forEach(function (id) { $(id).disabled = busy; });
}

// ---------- core: process a set of paragraphs ----------
/*
 * Strategy that keeps all formatting:
 *  1. Delete any existing ZWSP in the paragraph (only if the result would change).
 *  2. Split the paragraph into one Range per character with the wildcard search "?".
 *  3. Insert ZWSP *after* the character that ends each Khmer word. Inserted text
 *     inherits that character's font, so nothing is reformatted.
 * If Word's character ranges don't line up with paragraph.text (fields, content
 * controls, inline images...), the paragraph is skipped and counted.
 */
async function processParagraphs(context, paragraphs, mode) {
  var result = { changed: 0, skipped: 0, breaks: 0 };

  paragraphs.load("items/text");
  await context.sync();
  var todo = paragraphs.items.filter(function (p) {
    if (mode === "remove") return p.text.indexOf(ZWSP) !== -1;
    return KhmerBreak.hasKhmer(p.text) && KhmerBreak.addBreaks(p.text) !== p.text;
  });

  for (var start = 0; start < todo.length; start += BATCH) {
    var batch = todo.slice(start, start + BATCH);

    // Step 1: remove existing ZWSPs.
    var zw = batch.map(function (p) {
      if (p.text.indexOf(ZWSP) === -1) return null;
      var r = p.search(ZWSP, { matchCase: true });
      r.load("items");
      return r;
    });
    await context.sync();
    zw.forEach(function (r) { if (r) r.items.forEach(function (x) { x.delete(); }); });
    await context.sync();

    if (mode === "remove") {
      result.changed += batch.length;
      continue;
    }

    // Step 2: character ranges.
    var chars = batch.map(function (p) {
      p.load("text");
      var c = p.search("?", { matchWildcards: true });
      c.load("items/text");
      return c;
    });
    await context.sync();

    // Step 3: insert ZWSP.
    batch.forEach(function (p, i) {
      var text = p.text;
      var items = chars[i].items;
      var joined = items.map(function (x) { return x.text; }).join("");
      if (joined !== text) { result.skipped++; return; }
      var pos = KhmerBreak.breakPositions(text);
      pos.forEach(function (k) { items[k - 1].insertText(ZWSP, "End"); });
      result.breaks += pos.length;
      result.changed++;
    });
    await context.sync();
  }
  return result;
}

// Selection if something is selected, otherwise the whole document body.
async function targetParagraphs(context) {
  var sel = context.document.getSelection();
  sel.load("text");
  await context.sync();
  return sel.text.length > 0 ? sel.paragraphs : context.document.body.paragraphs;
}

async function run(mode) {
  setBusy(true);
  status(mode === "remove" ? "Removing…" : "Adding word breaks…");
  try {
    await Word.run(async function (context) {
      var paras = await targetParagraphs(context);
      var r = await processParagraphs(context, paras, mode);
      var msg = mode === "remove"
        ? "Removed ZWSP from " + r.changed + " paragraph(s)."
        : "Inserted " + r.breaks + " word breaks in " + r.changed + " paragraph(s).";
      if (r.skipped) msg += " Skipped " + r.skipped + " paragraph(s) with fields/objects.";
      status(msg, "ok");
    });
  } catch (e) {
    console.error(e);
    status("Error: " + (e.message || e), "err");
  } finally {
    setBusy(false);
  }
}

// ---------- auto mode ----------
/*
 * Typing inside a word would get wrong breaks, so auto mode waits until you
 * leave a paragraph (cursor moves to another one), then processes it.
 * Needs WordApi 1.6 (paragraph change events + unique paragraph ids).
 */
var auto = { on: false, dirty: new Set(), current: null, handler: null, working: false };

async function currentParagraphId() {
  return Word.run(async function (context) {
    var p = context.document.getSelection().paragraphs.getFirst();
    p.load("uniqueLocalId");
    await context.sync();
    return p.uniqueLocalId;
  });
}

async function flushDirty() {
  if (auto.working || auto.dirty.size === 0) return;
  auto.working = true;
  try {
    var cur = await currentParagraphId();
    auto.current = cur;
    var ids = Array.from(auto.dirty).filter(function (id) { return id !== cur; });
    if (!ids.length) return;
    ids.forEach(function (id) { auto.dirty.delete(id); });
    await Word.run(async function (context) {
      var coll = context.document.body.paragraphs;
      coll.load("items/uniqueLocalId");
      await context.sync();
      var wanted = new Set(ids);
      var list = coll.items.filter(function (p) { return wanted.has(p.uniqueLocalId); });
      // Wrap the plain array in a collection-like object for processParagraphs.
      var fake = { items: list, load: function () { list.forEach(function (p) { p.load("text"); }); } };
      var r = await processParagraphs(context, fake, "add");
      if (r.breaks) status("Auto: inserted " + r.breaks + " break(s).", "ok");
    });
  } catch (e) {
    console.error(e);
  } finally {
    auto.working = false;
  }
}

async function enableAuto() {
  if (!Office.context.requirements.isSetSupported("WordApi", "1.6")) {
    $("auto").checked = false;
    status("Auto mode needs a newer Word (WordApi 1.6). Use the buttons instead.", "err");
    return;
  }
  await Word.run(async function (context) {
    auto.handler = context.document.onParagraphChanged.add(function (ev) {
      (ev.uniqueLocalIds || []).forEach(function (id) { auto.dirty.add(id); });
    });
    await context.sync();
  });
  Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, flushDirty);
  auto.on = true;
  status("Auto mode on: paragraphs are processed when you move to another paragraph.", "ok");
}

async function disableAuto() {
  if (auto.handler) {
    await Word.run(auto.handler.context, async function (context) {
      auto.handler.remove();
      await context.sync();
    });
    auto.handler = null;
  }
  Office.context.document.removeHandlerAsync(Office.EventType.DocumentSelectionChanged, { handler: flushDirty });
  auto.on = false;
  auto.dirty.clear();
  status("Auto mode off.");
}

// ---------- boot ----------
Office.onReady(function (info) {
  if (info.host !== Office.HostType.Word) return;
  try { KhmerBreak.breakPositions("ខ្ញុំ"); } catch (e) {
    status(e.message, "err");
    setBusy(true);
    $("auto").disabled = true;
    return;
  }
  $("btn-add").onclick = function () { run("add"); };
  $("btn-remove").onclick = function () { run("remove"); };
  $("auto").onchange = function (e) { (e.target.checked ? enableAuto : disableAuto)().catch(function (err) {
    status("Error: " + err.message, "err");
  }); };
  $("toggle-marks").onclick = function () {
    // Word has no API to toggle formatting marks; just tell the user how.
    status("To see breaks: Home ▸ ¶ (Show/Hide). ZWSP appears as a small box/gray mark.");
  };
});
