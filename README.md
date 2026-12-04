# khmer-solutions

Khmer language tools for Microsoft Office. First add-in: **Khmer Word Break** for Word.

Inserts an invisible zero-width space (ZWSP, U+200B) between Khmer words so Word
wraps lines and justifies text correctly. It works on the selection, or on the whole document when nothing is selected.

## How it works

| Piece | File |
|---|---|
| Khmer word list (17k entries; add missing words here) | `src/dictionary.js` |
| Word segmentation: splits Khmer text into character clusters, then picks the split into dictionary words that leaves the least unknown text with the fewest words | `src/khmer.js` |
| Word integration: splits each paragraph into character ranges, then calls `insertText(ZWSP, "End")` after each word-ending character, so formatting is kept | `src/taskpane.js` |
| Ribbon button + task pane registration | `manifest.xml` |

Rules: a ZWSP is inserted only **between two Khmer words found in the dictionary**, never next to spaces,
`។ ៕`, Latin text, or Khmer text the dictionary does not know (names, missing words stay unbroken). Existing ZWSPs are removed first, so running it twice is safe.

**Auto mode** (needs WordApi 1.6 / Microsoft 365) marks paragraphs as you edit
them and processes each one when the cursor moves to another paragraph, so a word you are still typing is never split.

## Run it

```bash
npm install
npm run certs      # one-time: trust the localhost HTTPS certificate
npm start          # starts https://localhost:3000 and opens Word with the add-in sideloaded
npm stop           # unload
npm test           # unit tests for the segmentation logic
```

Word on the web: run `npm run serve`, then in Word go to **Insert ▸ Add-ins ▸ Upload My Add-in** and choose `manifest.xml`.

## Publish with GitHub Pages (automatic)

1. Push this repo to GitHub as `khmer-solutions`.
2. On GitHub, open **Settings ▸ Pages ▸ Build and deployment ▸ Source** and choose **GitHub Actions**.
3. Every push to `main` runs `.github/workflows/pages.yml`: tests, build for
   `https://<your-username>.github.io/khmer-solutions`, then deploy.
4. Give users: `https://<your-username>.github.io/khmer-solutions/install/KhmerWordBreak-install.zip`

## Install on other computers

1. **Host it once.** Put the add-in on any free HTTPS static host (GitHub Pages, Vercel, Netlify, Azure Static Web Apps):
   ```bash
   npm run build -- https://YOUR-HOST/path
   ```
   Upload everything in `dist/`, then check that `https://YOUR-HOST/path/taskpane.html` opens in a browser.
2. **Give people** `dist/install/KhmerWordBreak-install.zip` (it is also on your host at `/install/KhmerWordBreak-install.zip`).
   - Windows: unzip, double-click **Install (Windows).cmd**, restart Word. No admin rights needed.
   - Mac: unzip, right-click **Install (Mac).command** ▸ Open, restart Word.
   - Word on the web: Insert ▸ Add-ins ▸ Upload My Add-in ▸ `manifest.xml`.
3. **Updating** code on the host reaches every user automatically on Word's next start. Re-send the zip only when `manifest.xml` changes.

For a company or school with Microsoft 365: an admin can upload `dist/manifest.xml` in the
**Microsoft 365 admin center ▸ Settings ▸ Integrated apps**. It then appears in everyone's Word automatically, with no installer.

## Limitations

- Word breaking is only as good as `src/dictionary.js`: a word missing from it may be split into smaller words it does contain (for example `កម្ពុជា` → `កម្ពុ|ជា`). Add the word to the list and push.
- Paragraphs where Word's characters don't match the paragraph's plain text (fields, content controls, inline images) are skipped and counted in the status message.
- Fix individual mistakes by hand: put the cursor there and type or delete a ZWSP (Windows: type `200B` then `Alt+X`).
