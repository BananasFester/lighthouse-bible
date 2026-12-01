# Lighthouse

A Bible reader with guided studies that go from the shore to the deep, made for friends and family.

Jesus is the light in the dark. Lighthouse is meant to be a quiet, safe place to read his word and grow, whoever you are and wherever you're starting from.

## What's in it

- **Reader.** The whole Bible in three public-domain translations: Berean Standard Bible (the default), World English Bible and King James Version. It has paragraph and poetry layout, highlights in five colors, bookmarks, notes, verse comparison, search, verse images and read aloud.
- **Guided studies.** 16 studies with 84 sessions, at four levels: Simple, Growing, Deep and Scholar. Each session walks through the passage: read, observe, interpret and apply, then a memory verse and a prayer. Simple sessions add a family activity. Deep and Scholar sessions add background and Greek and Hebrew word studies.
- **Study builder.** Claude writes a new study on any passage or topic, at the level you choose.
- **Ask Claude.** Questions about a passage or a study session, answered at the reader's depth.
- **Practice.** 8 reading plans, a verse of the day, a prayer journal, memory verses with spaced review, and a reading streak.
- **NASB, NASB 1995, NIV and ESV.** These are copyrighted, so they open in YouVersion or on Bible Gateway instead of inside the app.

## Run it

You need Node 18 or newer. There are no packages to install.

```
npm run build     # validates the studies and writes the site to dist/
npm run serve     # http://localhost:8765
```

`npm start` does both.

## Where it runs

The live app is a Claude artifact called "Lighthouse Bible" on claude.ai. Inside Claude the page can use Claude's capabilities through `window.claude.use()`:

| Capability | What Lighthouse uses it for |
| --- | --- |
| `db` and `user` | Notes, highlights, progress and journal synced to each viewer's Claude account |
| `sample` | Ask Claude and the study builder |
| `tts` | Natural read-aloud voices |
| `downloads` | Exporting notes and saving verse images |

`dist/` also works as a plain static site, on your own machine, GitHub Pages or S3. There, data stays in the browser's local storage, and Ask Claude and the study builder are hidden. Read aloud uses the browser's own voices.

## Project layout

```
src/app.html        page shell: fonts, icon sprite, tab bar (CSS and JS get inlined by the build)
src/app.css         all styles, with the light "dawn harbor" and dark "night sea" themes
src/app.js          the app: storage and sync, router, views, reader, studies, builder,
                    Ask Claude, read aloud, artwork
src/core.js         book list, reference parsing, verse of the day list, reading plans
src/studies.mjs     the guided study content
public/bible/       Bible text: one JSON file per book, per translation
data/meta.json      book codes and verse counts
build.mjs           validates content and writes dist/
scripts/serve.mjs   local server for dist/
scripts/fetch_sources.sh, scripts/build_bible.py
                    regenerate public/bible/ from the original sources (rarely needed)
test/               browser tests (Python and Playwright)
CLAUDE.md           project guide for Claude Code
```

## Tests

The tests use Python 3 and Playwright:

```
pip install -r test/requirements.txt
python -m playwright install chromium
npm test              # build, then run the suites against dist/
npm run test:visual   # the same, plus screenshots in test/shots/
```

On Windows, if `python3` isn't found, run `node build.mjs` and then `python test/all.py`. To use a Chrome you already have, set `CHROME_PATH` to its path.

## Bible data

The text in `public/bible/` is already generated and committed. To rebuild it from the sources:

```
bash scripts/fetch_sources.sh     # downloads about 230 MB into data_raw/ (git-ignored)
python3 scripts/build_bible.py
```

Sources:
- BSB and KJV: [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases), pinned to the commit in the fetch script.
- WEB: the [world-english-bible](https://www.npmjs.com/package/world-english-bible) npm package, version 1.0.1. This is where the paragraph and poetry layout comes from.

The BSB has been in the public domain since 2023 and the WEB is public domain. The KJV is public domain in the United States. Never add NASB, NIV or ESV text to this repo.

## Updating the live app on Claude

Claude Code works on the code here. To publish a new version of the live app, use a Claude chat that can publish artifacts. Ask it to build this repo and republish "Lighthouse Bible", or attach the built `dist/index.html`. Republishing keeps the app's link, its capabilities and everyone's saved data. CLAUDE.md has the details Claude needs.

## Push to GitHub

Create an empty repository on GitHub (no README or license), then run this in this folder:

```
git init
git add .
git commit -m "Lighthouse Bible"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```

If the GitHub repository already has a README or other files, run `git pull origin main --allow-unrelated-histories` before `git push`.
