# Living Care Case — remote user test (brief v4 + v5 changes)

A static, mobile-first site that lets people test the AA "Living Care Case" prototype on their own phone, then sends their answers to a pre-filled Google Form (which feeds a Google Sheet).

RCA MA Service Design · Group 5 · with the AA.

No server, no build step, no cookies or analytics. Plain files:

| File | What it is |
|---|---|
| `index.html` | Page shell + fonts |
| `styles.css` | Test wrapper (dark), question bottom sheets, AA app UI (phone frame) |
| `form-config.js` | **Google Form URL + 21 entry IDs.** Paste once. |
| `app.js` | Flow, recording, Google Form link. All copy is written here in English. `STORY` (times, date, +30 min, minimum seconds) is at the top. |
| `i18n.js` | Korean and Chinese (Simplified) translations, keyed by the exact English text. A missing key falls back to English. |
| `ko/index.html` | Old Korean link — now redirects to `/?lang=ko`. |

## Languages

The first screen asks for a language: **English / 한국어 / 中文**. Everything after that (slides, app screens, questions, debrief) is in that language.

- Direct links skip the choice: `?lang=ko`, `?lang=zh` (or `?lang=en`). Example: `https://your-site/?lang=zh`
- Choice answers are stored **in English** in every language, so the Sheet stays consistent. The free-text answer is in whatever language they typed.
- Field 1 ends with `EN`, `KO` or `ZH`, so you can filter by language.
- H2 counts as fixed when the final location says Row B / B구역 / B열 / B区 (and not A).
- To change wording: edit the English in `app.js`, then edit the same key in `i18n.js` for both languages (the key must match the English exactly).

## Flow

Language → Opening slides 1–5 (swipe or Back/Next) → About you → Scenario A/B/C (Start locked 10 s) →
Part 1 report (Steps 1–5, summary with planted **Row A**) → sheet →
Part 2 time choice → sheet →
"15 minutes later… 14:30" → waiting screen (Next after 5 s; *Add more details* works here) → sheet →
"It's 15:00…" → slot-moved screen (Next after 5 s) → sheet →
Wrap-up (one optional line) → Debrief (Row A revealed) + Submit.

- Question sheets slide up inside the phone ~600 ms after the last action, over the same screen, which stays behind a dimmed, blurred layer. Taps only, max 3 questions, one **Continue**. A handle lowers the sheet to look at the screen again (clear, scrollable, not tappable); each lowering is logged (field 21). The Scenario button is hidden while a sheet is open.
- "Why do you think your time slot changed?": the first three options are shuffled per participant; "I don't know" is always last.
- The yellow **Scenario** button sits top right on every app screen; every open is logged with the screen name.
- Tips ("Tip: tap Scenario any time.", 4 s, dismissible) at the start of Parts 1, 2 and 3 only. Never on the summary.

## Run locally

```bash
cd aa-user-test
python3 -m http.server 8777
```

Open http://localhost:8777

### Testing flags

- `?debug=1` — red **DEBUG** button: live recorded data, "skip to step", form URL shown instead of opened (with length and a truncation warning), "Reset all".
- `?reset=1` — clears saved progress on this browser and starts from the first slide.
- Combine: `?reset=1&debug=1`

Progress is saved in `localStorage`, so a refresh doesn't lose answers. It is cleared when the participant taps **Submit results**.

## Connect your Google Form

**Fastest: let a script build it.** Open https://script.google.com → New project → paste [`google-form-setup.gs`](google-form-setup.gs) → Save → Run `createForm` → allow permissions. The execution log prints the **pre-filled link**, the form edit link and the response sheet. Send the pre-filled link to Claude (or paste the IDs into `form-config.js` yourself).
If you use a university Google account, open the form → Settings → Responses → turn **off** "Restrict to users in …", or participants outside the university can't submit.

Or by hand:


1. Make a Google Form with these **21 questions, in this order**, all **not required**:

| # | Title | Type |
|---|---|---|
| 1 | Participant ID | Short answer |
| 2 | Drive frequency | Short answer |
| 3 | Broken down before | Short answer |
| 4 | Age range | Short answer |
| 5 | H1 report time | Short answer |
| 6 | H1 effort (1–5) | Short answer |
| 7 | H1 added details during report | Short answer |
| 8 | H1 added details while waiting | Short answer |
| 9 | H1 expected arrival if details added | Short answer |
| 10 | H2 location fixed | Short answer |
| 11 | H2 noticed something wrong | Short answer |
| 12 | Scenario opened | Short answer |
| 13 | H3 slot chosen | Short answer |
| 14 | H3 seconds to decide | Short answer |
| 15 | H3 confidence (1–5) | Short answer |
| 16 | H4 waiting: what they would do | Short answer |
| 17 | H4 moved: reason chosen | Short answer |
| 18 | H4 moved: what they would do | Short answer |
| 19 | H4 moved: acceptable (1–5) | Short answer |
| 20 | One thing to change | Paragraph |
| 21 | Question sheet lowered | Short answer |

2. Responses tab → **Link to Sheets**.
3. ⋮ menu → **Get pre-filled link**. Type `1`, `2`, `3` … `21` into the questions → **Get link** → copy.
4. In `form-config.js`, set `baseUrl` to the part before `?` and replace the 21 `entry.…` IDs in order (or send the link to Claude).
5. Test with `?debug=1`: the debrief screen shows the full URL. Open it and check all 21 answers are filled.

Until the form is connected, participants see "Form not connected — use Copy my answers".

## What is recorded

| # | Example | How |
|---|---|---|
| 1 | `P-7K2Q · 2026-12-12 14:03 · mobile` | ID made when they tap **I agree**; local time; device from the browser |
| 3 | `Yes · cover: AA` | broken down before, plus cover membership (no field of its own) |
| 5 | `total=87.3; steps=4.1,6.2,3.0,9.8,5.5; summary=21.4` | `performance.now()`, first tap on Step 1 → **Send report**. Time on each step adds up if they go back |
| 7 / 8 | `yes · Photo` / `no · opened` / `no` | during report: the collapsible; while waiting: the *Add more details* screen |
| 9 | `Sooner` / `Later` / `No change` / `Not sure` / `n.a.` | asked only if they added something while waiting |
| 10 | `yes · "Riverside Retail Park, Row B" · Change taps 2 (location 1) · 21.4s` | **yes** if the final location says Row B (and not Row A) |
| 12 | `3 · step2, summary, time-choice` | every Scenario open, with the screen it was opened on |
| 13 / 14 | `16:00–17:00` / `6.2` | seconds from arriving on the time screen to **Done** |
| 17 | `Urgent cases came in nearby · correct` | `correct`, `wrong` or `don't know` |
| 21 | `3 · waiting 1, moved 2` / `0` | times a question sheet was lowered ("Look at the screen again") to see the screen behind it; sheets: report, time, waiting, moved |

Free text is capped at 300 characters.

## Deploy (free)

### Option A — Netlify Drop (fastest, ~1 minute, no Git)
1. Go to https://app.netlify.com/drop and log in.
2. Drag the **`aa-user-test` folder** onto the page.
3. You get a link like `https://random-name.netlify.app`. Site settings → change the name if you like.
4. To update: Deploys tab → drag the folder again.

### Option B — GitHub Pages
```bash
cd aa-user-test
git init && git add . && git commit -m "User test site"
gh repo create aa-user-test --public --source=. --push
```
Then on GitHub: **Settings → Pages → Source: Deploy from a branch → `main` / root → Save**. The link appears after ~1 minute: `https://<your-username>.github.io/aa-user-test/`.

### Option C — Vercel
`npx vercel` inside the folder, accept the defaults (framework: Other, no build command).

After deploying, open the link on your own phone and complete the whole flow once with `?debug=1`, then once without.

When you change `app.js` or `styles.css`, bump `?v=9` in `index.html` so phones don't use an old cached copy.
