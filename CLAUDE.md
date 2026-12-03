# Lighthouse Bible

A Bible reader with leveled guided studies, built for the owner's friends and family (non-commercial). Plain JavaScript, no framework and no dependencies. The theme is Jesus as the light in the dark: a safe harbor for anyone coming to the light. Keep copy and art warm, gentle and welcoming.

## Commands

- `npm run build`: validates studies, plans and the verse of the day list, then writes `dist/` (`index.html` with `src/app.css`, `src/core.js` and `src/app.js` inlined, plus `studies.json` and `bible/` copied from `public/`). It fails on bad references, missing fields or any dash character.
- `node build.mjs --pwa`: the GitHub Pages build. It also adds `pwa/` (manifest, icons, `sw.js` with cache versions filled in) and the matching head tags at `<!--@@PWA@@-->` in `src/app.html`. Never publish a `--pwa` build to the Claude artifact.
- `npm run serve`: serves `dist/` at http://localhost:8765.
- `npm test`: builds, then runs `test/run.py` (no Claude, plain static hosting), `test/mock.py` (mocked `window.claude` capabilities), `test/builder.py` (study builder) and `test/family.py` (profiles, the picker, the kids' path and a full lesson, and profile sync). These need Python Playwright: `pip install -r test/requirements.txt` and `python -m playwright install chromium`, or set `CHROME_PATH`.
- `npm run test:visual`: also saves screenshots to `test/shots/v-*.png` (phone light and dark, desktop, 360px). Look at them after any UI change. If Google Fonts is blocked in your environment, run `bash test/get_fonts.sh` first.
- `node build.mjs --refs` lists every study passage, and `--plans` prints the reading plan days.

## Rules

- **No em dashes or en dashes** anywhere: app copy, study content, docs, commit messages, and text the app asks Claude to write (the prompts in `app.js` say so). The build rejects them in `src/app.*` and in study strings. If a regex needs them, write `\u2014` or `\u2013`.
- **BSB is the default translation.** WEB and KJV are the other built-in texts. NASB, NASB 1995, NIV and ESV are copyrighted. They appear only as outside links (`EXT` in `app.js`: YouVersion and Bible Gateway URLs). Never add their text to the repo or the page.
- **Everything must work without `window.claude`.** Capability features check `CAP.*`. Ask Claude and builder UI use the `ask-only` and `noask-only` classes, which follow `html.can-ask`. Storage falls back to localStorage.
- **Keep the localStorage prefix `lampbible:`** (from the app's old name). Changing it would orphan people's saved notes.
- **The main profile keeps the unprefixed doc keys** (`prefs`, `marks`...). Other people's keys start with `p-<id>-`. Don't move the main profile's data under a prefix.
- **Claude artifact hosting limits** (the live app runs there):
  - The content security policy blocks fetch to other hosts. Scripts must be inline (or from cdnjs and the like), styles inline or from Google Fonts, and images data:, blob: or inline SVG.
  - The sandbox blocks alert, confirm, prompt, window.open, window.print and `<a download>`. Use `confirmBox`, `openSheet` and `toast`, and save files with `CAP.downloads.save`.
  - Routes are plain hashes such as `#read-jhn-3-16` or `#study-meet-jesus`. Never use `#/path` or query strings, and never route names claude.ai reserves: settings, sidebar, customize, upgrade, downloads, comment-*.
  - The viewer sets `data-theme="light"` or `"dark"` on `<html>`. The CSS handles that and `prefers-color-scheme`, so the app has no theme switch of its own.

## Code map (`src/app.js`, by section comment)

- **utilities, storage**: `Store` keeps the docs `prefs`, `marks` (highlights, bookmarks), `notes`, `prog` (reading, studies, story path `sto`, plans, active days), `journal`, `memory` and `ans-<studyId>` (study answers) for the person reading, plus the family-wide `profiles` and `cs-<id>` (built studies). Each is saved to localStorage and, inside Claude, to the db collection `data/users/<userId>`. `Store.sid(k)` maps a key to its stored id (`p-<personId>-` prefix for everyone but the main profile), `Store.load(ns)` switches person, and `Store.upload()` sends up docs the account doesn't have yet. Other people's docs from the account are mirrored to localStorage.
- **people**: family profiles (`{id, name, age, ageYr, sex, color, ask, main}`), `ME.p` (who's reading, remembered per device in `lampbible:who`), the `vWho` picker (shown at load when there are 2+ people), `sheetPerson`, `setPerson`, `removePerson` and `makeMain` (gives the main role to someone else: the two people's docs trade keys, so each keeps their own data). `kidAge()` is the age for kids 12 and under (else 0): it switches to `vKidHome`, shapes the Ask Claude and builder prompts, and `ask: false` hides Ask Claude for that child.
- **capabilities**: `initCaps` loads `sample`, `tts` and `downloads` into `CAP`.
- **Bible text**: `loadBook(tr, bookIndex)` fetches `bible/<TR>/<CODE>.json`. Each chapter is `{c, v: [verses], m: layout digits, t: superscription, h: Psalm 119 headings}`.
- **router**: `route` and `paintCurrent` map `location.hash` to a view function that returns `{tab, top, body, mount}`.
- **views**: home (`HERO` harbor scene, verse of the day, levels), kids (`vKidHome`, the path of story lessons by unit, with stars from `prog.sto[id] = {ts, s}`; `vLesson` at `#learn-<id>`, a full screen lesson in the module state `L`: read cards, the `quiz` questions, then `verseGames` (missing word, build the verse) and pray; `vKidVerses` and `vKidMe`. `applyPerson` swaps in the four kid tabs, and `sound` plays soft WebAudio notes unless `prefs.snd` is false), reader (verse selection dock), studies and sessions, study builder (`buildPrompt`, `askJSON`, `generateStudy`, `normalizeStudy`), plans, me (library, journal, memory verses, preferences, About), search.
- **sheets, verse image** (canvas backgrounds in `BGS`), **ask Claude** (`openAsk`), **audio** (`Player`: Claude tts with a speechSynthesis fallback).
- **actions**: `ACTS` maps `data-act` attribute values to handlers. All clicks are delegated from one listener.
- `src/core.js`: `BOOKS`, `parseRef`, `formatRef`, `VOTD` (verse of the day refs), `STORIES` (the kids' Bible story path: `{id, t, ref, tease, q, pray, key, quiz}`; `key` is a verse inside the passage used for the word games, and each `quiz` item is `[question, right answer, wrong, wrong]`), `UNITS` (the stories grouped into units, in path order), `PLANS` and `buildPlan`. Core strings aren't curled by the build, so write curly apostrophes (’) there.

## Study content (`src/studies.mjs`)

A study has `id`, `level` (1 Simple, 2 Growing, 3 Deep, 4 Scholar), `title`, `topics` (from Jesus, Prayer, Faith, Family, Old Testament, Gospels, Letters, Wisdom, Theology, Prophecy), `minutes`, `summary`, `intro` and `sessions`.

Each session needs:
- `t` (title), `ref` (the passage), `ctx` (before you read)
- `obs`, `int` and `app` (question lists for observe, interpret and apply)
- `key` (memory verse) and `pray`

Level 1 sessions also need `kids` (a family activity). Levels 3 and 4 need `words` (`{w: transliteration, o: original, l: "Greek" or "Hebrew", m: meaning}`). Optional fields are `xref` (cross references), `bg` (background) and `deeper`.

References use book codes from `data/meta.json`, such as `"JHN 1:1-14"` or `"PSA 23"`. Write plain apostrophes and single quotes (') in the source. The build turns them into curly ones (’ and ‘), except in `id`, `ref`, `key`, `xref`, `topics` and `o`.

## Design

- Fonts: Fraunces for display (`--display`, with `"SOFT" 100`), Lora for Scripture (`--serif`), Nunito for the interface (`--sans`).
- Colors are CSS variables with light ("dawn harbor") and dark ("night sea") values. The hero scene has its own `--sky*`, `--sea-*`, `--lamp` and other variables.
- The art is hand-drawn SVG in `app.js`: `HERO`, `MARK` (logo) and `LV_ART` (level scenes, from the shore to the deep). Color SVG shapes with `style="fill:var(--x)"`, because presentation attributes don't take `var()`.
- Keep the art organic, never geometric: curved and uneven shapes, soft light from gradients, varied sizes. `HERO` builds its waves, stars and ripples from seeded random numbers (`seeded`, `waveLine`), so it looks hand made but is the same every visit. Don't put SVG filters inside `HERO`: the beam sweep repaints the scene every frame. The paper grain is a static CSS image on `.hero::after`. Clouds and gulls use the `day` class and only show in the light theme.
- `MARK_ART` is copied into `src/app.html` (the rail logo and the favicon). `scripts/make_icons.py` holds a copy of the hero lighthouse for the home screen icons. Update those copies when the art changes.
- Design phone-first and check 360px. From 960px wide, the tab bar becomes a side rail.

## Publishing the live app

The live app is the Claude artifact "Lighthouse Bible" (slug `b89c2f11-2328-4cc3-9801-23b5989cc375`). It is published from `dist/`, and its files sit at the artifact root: `index.html`, `studies.json` and `bible/<TR>/<CODE>.json`. Publish only from a Claude session with the artifact tools, using publish files in patch mode:
- `index.html` after app changes
- `studies.json` when studies change
- `bible/**` only when the Bible data changes

The artifact already declares the `db`, `user`, `sample`, `tts` and `downloads` capabilities, and they persist across publishes. Don't redeclare them unless a new capability is needed.

## GitHub Pages

The repo is public on GitHub, and `.github/workflows/pages.yml` deploys a `--pwa` build to Pages on every push to `main`. That copy installs to phone and tablet home screens and works offline. The service worker serves the page and `studies.json` network first and caches Bible books after they're read. After changing the icon art, rerun `python scripts/make_icons.py`.

## Bible data pipeline

`bash scripts/fetch_sources.sh` downloads the sources into `data_raw/`. Then `python3 scripts/build_bible.py` regenerates `public/bible/` and `data/meta.json`. The output is byte-identical to the committed files. Psalm superscriptions are split into `t`, and the WEB supplies the paragraph and poetry layout for all three translations.
