#!/usr/bin/env node
/*
 * Builds a deployable copy of the add-in for a public HTTPS address.
 *
 *   node scripts/build.js https://your-host.example.com/khmer-word-break
 *
 * Output (dist/):
 *   dist/                         -> upload this whole folder to your HTTPS host
 *   dist/manifest.xml             -> manifest pointing at your host
 *   dist/install/                 -> what end users download
 *     KhmerWordBreak-install.zip  (manifest + Windows and Mac installers)
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
const dist = path.join(root, "dist");
const DEV_URL = "https://localhost:3000";
const APP = "KhmerWordBreak";
const GUID = "1ef8d4aa-61b8-4bac-9982-58ddb1d56828";

const url = (process.argv[2] || "").replace(/\/+$/, "");
if (!/^https:\/\/[^\s"'<>]+$/.test(url)) {
  console.error("Usage: node scripts/build.js https://your-host/path   (must be HTTPS)");
  process.exit(1);
}

// 1. Fresh dist/ with the web files.
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, "src"), dist, { recursive: true });

// 2. Production manifest.
const manifest = fs
  .readFileSync(path.join(root, "manifest.xml"), "utf8")
  .split(DEV_URL).join(url)
  .replace(/<AppDomain>[^<]*<\/AppDomain>/, `<AppDomain>${new URL(url).origin}</AppDomain>`);
fs.writeFileSync(path.join(dist, "manifest.xml"), manifest);

// 3. Installers (manifest is bundled inside the zip, so no download is needed at install time).
const inst = path.join(dist, "install", APP);
fs.mkdirSync(inst, { recursive: true });
fs.writeFileSync(path.join(inst, "manifest.xml"), manifest);

const crlf = (s) => s.replace(/\r?\n/g, "\r\n");
const tpl = (name) =>
  fs.readFileSync(path.join(root, "installers", name), "utf8")
    .split("{{APP}}").join(APP)
    .split("{{GUID}}").join(GUID);

fs.writeFileSync(path.join(inst, "Install (Windows).cmd"), crlf(tpl("install-windows.cmd")));
fs.writeFileSync(path.join(inst, "Uninstall (Windows).cmd"), crlf(tpl("uninstall-windows.cmd")));
for (const f of ["Install (Mac).command", "Uninstall (Mac).command"]) {
  const src = f.startsWith("Install") ? "install-mac.command" : "uninstall-mac.command";
  fs.writeFileSync(path.join(inst, f), tpl(src), { mode: 0o755 });
}
fs.writeFileSync(path.join(inst, "README.txt"), crlf(tpl("README.txt")));

// 4. Zip it (uses the system zip tool when present).
try {
  execFileSync("zip", ["-qr", `${APP}-install.zip`, APP], { cwd: path.join(dist, "install") });
  fs.rmSync(inst, { recursive: true });
  console.log(`Installer: dist/install/${APP}-install.zip`);
} catch {
  console.warn(`'zip' not found: zip the folder dist/install/${APP} yourself.`);
}

console.log(`Built dist/ for ${url}
Next: upload the contents of dist/ so that ${url}/taskpane.html loads in a browser.`);
