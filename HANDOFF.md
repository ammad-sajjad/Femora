# Femora: handoff notes (state on 29 September 2026; setup section and the signing warning updated 13 December 2026)

> **13 Dec 2026:** an autonomous testing and fixing run happened overnight. Everything it found, fixed and deliberately left alone is in **TESTING_PROGRESS.md** — read that alongside this file. Nothing from that run is committed; it is all sitting in the working tree for review.

Read this first when continuing on another PC (or in a new session: say "read HANDOFF.md and continue").
The earlier chat transcript lives only on the home PC, so this file carries the context.

## What Femora is
Flutter women's-health app (FYP, Air University Islamabad; team Arshia Naseer, Ali Haider Bilal, Ammad Sajjad; supervisor Mustabshera Fatima). Models run on a FastAPI backend (`backend/`); the phone app talks to it through an address set in the app (long-press the header → *Server address*).

## What is done
| Area | State |
|---|---|
| PCOS risk (XGBoost) | Done and connected |
| Breast ultrasound (ResNet50, gate, threshold 0.25) | Done and connected: accuracy 71.8% at the screening threshold, cancers caught 89.2%, AUC 0.87 |
| Breast risk questionnaire (BCSC XGBoost) | Done and connected |
| Self-exam guide + monthly reminder | Done |
| AI companion (Gemini chat, Urdu/English, voice in and out, safety rules) | Built; chat and speech-to-text verified live; voice on a real phone only partly tested (see below) |
| On-device health store, onboarding, Home snapshot | Done (Home reads the real store) |
| One-tap lab-style PDF health report (sample mode with watermark) | Done; rendered and checked, not yet opened on a phone |
| Accounts (Firebase: email, Google, phone code, guest) | Built on the other PC; 7 tests; not tried on a phone (Google and phone sign-in may need the signing fingerprint registered in Firebase) |
| Companion look and voice speed (moods, effects, short spoken answers by the phone voice) | Built on the other PC; measured through the tunnel, not heard on a phone by me |
| Cycle tracking and prediction (scope 6.2) | Built 21 Sep (commit c134f7e): logging, calendar with phases, predictions, late/irregular notes, Home card, report Panel 4, companion context. 44 tests; not tried on a phone. Prediction = her own average blended with the study average (`lib/models/cycle_engine.dart`; study in `ml/cycle_eval.py`, results `ml/cycle_results.json`) |
| Symptom and mood tracker (6.10), hormonal insights (6.6), reminders (6.8), dashboard (6.9) | Built 21 Sep in that order, each tested and committed (report chapter 15). Nothing about them has been tried on a phone; in particular no notification has been delivered on a real device yet |
| PCOS what-if simulator | Built 22 Sep (commit ea9e34b): server endpoint, live sliders, quick wins, safety limits |
| Medical report reader (photo of a lab or ultrasound report, explained in Urdu or English) | Built 22 Sep (commit a2490d7); tested with a fake Gemini only, not yet with the real service or a phone camera. The old key's 401 is fixed: `backend/.env` got a new key on 23 Sep and a live /chat call returned a Gemini answer. **30 Sep: the key is refused again (HTTP 401); companion answers are the offline fallback until `backend/.env` gets a new key** |
| Urdu/English switch | Whole-app mechanism and every screen's layout done (commits 6130ead, 04e1369, ea9fa2d). Still English only: generated clinical text, the Self-Exam steps, reminder notification text, the PDF report and the sign-in screen. Urdu not yet reviewed by a native speaker |
| Marketing showcase and supervisor progress report | PDFs in `scope doument/` (commit 15bb1c1); screenshots come from `lib/dev/screenshot_harness.dart` (dev only, not in the shipped app). **30 Sep:** new 21-slide deck `marketing/deck.html` -> `marketing/Femora - Marketing Deck.pdf` from real 390x844 harness captures (harness got `?pt=&pb=` safe area, `?toggle=0`, more `?screen=` targets); report section 19.5; branch `marketing-deck` |
| Word report (`scope doument/...docx`) | Rebuilt 30 Sep with section 19.5 (marketing deck) and its commit row; 71 pages, 33,434 words, TOC refreshed |
| **25 Sep feature bucket** (merged into `main`) | 1 lesion outline (U-Net, test Dice 0.86), 2 Home body clock, 3 Show my doctor QR, 4 smarter companion (trusted notes, OTC medicine table, evaluation), 6 morning heart check (camera), 7 WhatsApp webhook, 8 profile panel, 5 nearby care map, 9 UI review |
| **25 Sep evening** | Natural voice via edge-tts, Show my doctor web page, moving Home card, Find a doctor with Oladoc listings (report chapter 18) |
| **29 Sep UI overhaul & release build** | 1 All 12 Figma design mockups implemented across all screens (pixel-perfect fidelity, fluid animations, berry-wine gradient palette, card layouts). 2 Side panel UI completely revamped with luxury cards, icons, and chevrons. 3 Official high-res master brand icon (1024x1024) and full Android mipmap set generated. 4 Monolithic 72 MB APK split with `--split-per-abi` into a 26.3 MB `arm64-v8a` release APK (`femora-release-arm64.apk`). 5 100% passing tests (400 of 400 Flutter tests green). 6 Live on Chrome (`http://localhost:8080`) and Cloudflare tunnel (`https://mel-causing-soma-lasting.trycloudflare.com`) |

Not built: pregnancy care (6.5) and its reminders (moved to FYP III).

## Set up on a new PC
*(Rewritten 13 December 2026. The old version said `backend/.env` was committed — it is **not**: `.gitignore:63`
ignores it, so a pull brings nothing and the server starts with no keys at all. See TESTING_PROGRESS.md.)*

1. `git pull`. Models are in git (`backend/models/`).
2. **Backend.** `uv venv backend/.venv --python 3.12`, then
   `uv pip install --python backend/.venv/Scripts/python.exe -r backend/requirements.txt`.
   Copy `backend/.env.example` to `backend/.env` and fill it in — every variable the code reads is documented
   there now (Gemini, Firebase service account, Brevo + webhook secret, `FEMORA_DATA_KEY`, `MONGODB_URI`).
   Run `backend/.venv/Scripts/python -m uvicorn app:app --app-dir backend --host 0.0.0.0 --port 8000`.
   `GET /health` should show `"companion": true` **and** `"database": "connected"`.
3. **App.** Flutter 3.50.2 stable. `flutter pub get`, `flutter test` (**454 pass**), `flutter analyze`
   (no errors or warnings; 262 *info* are Flutter 3.50 deprecating `package:flutter/material.dart`).
4. **Backend tests.** They need `backend/requirements-dev.txt` too (`pytest`, `mongomock`) — without it the
   suite cannot even be collected. `backend/.venv/Scripts/python -m pytest backend/tests` (**251 pass**).
5. **Android SDK platform 35 is required**, not just 36: `flutter_timezone` compiles against it, and without
   it the release build fails ~12 minutes in with "Failed to find target with hash string 'android-35'".
   Install with `sdkmanager --install "platforms;android-35"`. `flutter doctor` reports all-green without it.
6. **Phone over USB** needs no tunnel: `adb reverse tcp:8000 tcp:8000`, then set the Server address to
   `http://localhost:8000`. `scripts\start_demo.ps1` / cloudflared is only for a phone not plugged in.
7. **Kaggle CLI**: `kaggle` 2.2.5 imports `six` without declaring it and crashes on every command until you
   `uv pip install six`. Authenticate with `kaggle auth login`, or put the token in `~/.kaggle/access_token`.
8. APK: `flutter build apk --release --split-per-abi` (arm64 ≈ 26.4 MB). **Read the signing warning below.**

## ⚠ The release APK is signed with the debug key
`android/app/build.gradle.kts` still has Flutter's scaffold `signingConfig = signingConfigs.getByName("debug")`
under `buildTypes { release { … } }`. Consequences, all confirmed on 13 Dec: **AVG AntiVirus flags Femora as
"Suspicious app found" and tells the user to uninstall it**; Google Play would reject the APK; builds from
different machines cannot upgrade each other (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`); and this is the real
reason Google sign-in has had to be re-fixed per build machine (commit `ce07252`). This machine's debug
certificate was generated on 13 Dec at 00:55 with SHA-1
`23:74:57:F1:7F:C0:B8:B6:9B:33:4D:6F:96:A0:13:94:89:7E:09:55` — unless that is registered in Firebase,
Google sign-in will not work in any APK built here. Fix instructions are in TESTING_PROGRESS.md.

## Latest APK
`femora-release-arm64.apk` in this folder (build 8, 29 Sep 2026, 26.3 MB, arm64-v8a; a copy is also on the Desktop). It includes the complete UI system overhaul, official Femora logo icon, and all 12 design screens. Package is `pk.edu.au.femora`. Older fat APKs (72 MB) are superseded by this split build.

## Voice: what happened and the current design
- On the phone, speech recognition worked but the companion did not speak. Cause (verified): Gemini text-to-speech on a free key allows **10 requests a day per model**; testing used it up (HTTP 429).
- Fixes (commit `3599321`): server tries two voice models (`gemini-3.1-flash-tts-preview`, then `gemini-2.5-flash-preview-tts`); the app falls back to the **phone's own voice** (flutter_tts) if the AI voice fails; AI voice audio is played from a temp file. English phone voice works on any phone; Urdu needs an Urdu voice installed on the phone.
- **Still to verify on a real phone (task #7):** spoken English answer, spoken Urdu answer, speaker button, report preview/share, Home tab with real data. Only tested with a fake speaker and desk checks so far.
- Chat model: `gemini-3.1-flash-lite` (backup `gemini-3.6-flash`). A paid key removes the daily voice limit and the free-tier data-use caveat.

## Bugs found and fixed in the last session (all committed)
Home tab showed a fake "Ayesha" and fake cycle data; emergency detector missed Roman Urdu "bohat zyada bleeding"; stale backend on port 8000; report watermark drawn solid black; Urdu speech transcribed in Devanagari (retry added); voice quota (above).

## Standing instructions from the user
- Keep the Word report up to date with every change (edit `scripts/build_report.py`, rebuild with python-docx, refresh the table of contents through Word COM, check the pages visually, commit script and .docx together).
- Build the release APK after changes and put a copy where the user can reach it (Desktop on the home PC, and the repo root).
- Work autonomously; ask before pushing unless told to push.
- Never repeat keys in output. `backend/.env` is committed by the owner's explicit choice (free key); do not add other secrets to the repo.

## Report (Word) status
Current as of 21 September 2026: the `.docx` in git was regenerated from `scripts/build_report.py` and now contains the
APK build 5 row and section 13.5a (voice quota). 46 pages, 18,060 words, 6 figures; the table of contents was refreshed
through Word. The script is the source of truth; the docx is generated from it. A stray lock file (`~$...docx`) had been
committed once and is now removed and ignored.

### Rebuilding the report on a fresh clone
`ml/output/` is in `.gitignore`, so the files the report reads are **not** in git and must be restored first, or the
build either crashes on a missing figure or silently prints numbers from whatever stale run is still on disk (this
happened on 21 Sep: a leftover v6 folder quietly replaced four version-7 numbers in table 28 — always diff the rebuilt
docx against the committed one and expect only the rows you meant to change).

1. Restore the Kaggle outputs (account `ammad0`, token in `~/.kaggle/access_token`, CLI at `ml/.venv/Scripts/kaggle.exe`):
   - `kernels output ammad0/femora-breast-ultrasound-resnet50 -p ml/output/breast_ultrasound` (version 7)
   - `kernels output ammad0/femora-breast-ultrasound-resnet50-busbra -p ml/output/breast_busbra` (deployed model, figures)
   - `kernels output ammad0/femora-breast-ultrasound-resnet50-uclm -p ml/output/breast_uclm` (the rejected experiment)
   - `kernels output ammad0/femora-breast-risk-xgboost -p ml/output/breast_risk` (questionnaire figures)
2. Start the backend and run `python scripts/make_report_examples.py` (writes `ml/output/report_examples.json`, the real
   API request/answer pairs printed in section 3.3).
3. Close the docx everywhere, then `python scripts/build_report.py` and `python scripts/refresh_toc.py` (Word COM fills
   the table of contents and page numbers; python-docx leaves the field empty).
Both scripts need `python-docx`, `pywin32` and Word installed; neither venv had them, so they were added to `ml/.venv`
with `VIRTUAL_ENV=ml/.venv uv pip install python-docx pywin32` (the venvs are uv-made and have no `pip`).

## Open items and ideas
1. Real-phone check: voice, report share, notifications, accounts, and now the heart check (real camera), map tiles, QR scanned by another phone, profile panel.
2. Branch `bucket-features` (pushed) holds the 25 Sep work; merge it into `main` when happy (not merged yet).
3. Companion: clinician review of a sample of answers; native-speaker review of all Urdu.
4. WhatsApp: create the Meta app and set the four WHATSAPP_* keys (backend/README.md). Nearby care: add GOOGLE_PLACES_API_KEY once a Google Cloud account with billing is possible.
5. Revoke the exposed Gemini key and the Hugging Face token; use a paid Gemini key for real users.
6. Mammography is recorded as future work in the README.

## Where things are
- `backend/companion.py`: Gemini chat, voice, safety rules, fallback. `backend/app.py`: API. `backend/models/`: trained models.
- `lib/models/health_store.dart`, `chat_state.dart`; `lib/services/voice_service.dart`, `report_service.dart`, `api_service.dart`; `lib/screens/` (home, companion, onboarding, report, breast, PCOS, cycle).
- `test/`: Flutter tests; `backend/tests/`: backend tests.
- `ml/`: training notebooks and pinned splits; `scripts/`: demo script and report generator.

## Decision (21 September 2026): breast module improvement is closed
The owner decided to stop improving the breast ultrasound module. It stays as deployed (screening threshold 0.25, accuracy 71.8%, AUC 0.87).
Known limitation left as is: the ultrasound gate wrongly refuses about 4% of genuine breast scans from other hospitals (measured on BUSI-WHU, report section 6.14). The fix, if ever wanted, is to retrain the gate with BUSI-WHU scans as extra positives (`ml/train_gate_v2.py`; the scans are on the home PC in `D:\dl\busi_whu`, not in git). No labelled outside test set exists yet.

## Cycle tracking notes (21 September 2026)
- Measured on the Fehring data: next period within 3 days 67% (95% interval 60-75%) on day one, 82% (78-86%) with 3+ cycles; the scope's 85-90% personalised target was not reached, and a Random Forest gave no gain, so no RF or LSTM is shipped (report chapter 14).
- **Word report locking:** the Word that automation opens is actually WPS Office; after a table-of-contents refresh it can stay alive and lock the .docx. Find the holder (Restart Manager) and stop that one process, then rebuild. `scripts/build_report.py` accepts `REPORT_OUT=<path>` to build elsewhere.

## Modules 6.10, 6.6, 6.8, 6.9 (21 September 2026)
- The only scope module still unbuilt is **6.5 Pregnancy care**. Smaller gaps: hydration reminders and a grounded knowledge base for the companion (6.7).
- Test totals: Flutter 237, backend 53; `flutter analyze` has no errors or warnings.
- A fresh APK has not been built since accounts and all of this were added (the machine ran out of memory twice); the APK in the repo root is old and installs as a different app.

## Plan after the scope (agreed 22 September 2026)
Supervisor: pregnancy care (6.5) moves to FYP III. Order agreed with the owner: (B) PCOS what-if simulator [done], (A) photograph a lab or ultrasound report and have the companion explain it in Urdu or English [built and tested with a fake Gemini; NOT yet run against the real service because the committed Gemini key returns HTTP 401 and probably was disabled after it was published; put a new key in backend/.env and run a real photo in English and Urdu], (D) Urdu and English language switch for the whole app [STARTED: the app-wide mechanism (locale, automatic right-to-left, bundled Urdu font) is built and tested, and every screen's own layout (navigation, forms, dialogs, buttons, empty states) is now bilingual, including a live language preview in onboarding before saving; deliberately left for later: the generated clinical text (hormonal-insight flags/patterns, PCOS/breast guidance, reminder notification text, the Self-Exam Guide's step instructions) and the PDF report, plus a native speaker's review of all the Urdu written so far], then better companion answers and a more human voice, then two-way live conversation (E), then AI outlining the lesion on the ultrasound (C, kept separate). A human-sounding voice needs a paid text-to-speech service or a paid Gemini key (the free voice allows about 10 replies a day); Urdu wording should be reviewed by a native speaker.

## 25 September 2026: the feature bucket (branch `bucket-features`)
The owner asked for 9 items, built in this order: 1, 2, 3, 4, 6, 7, 8, 5 (maps last, by request), 9. One commit each.
- **1 Lesion outline.** `ml/segment_cells.py` builds Kaggle notebook `ammad0/femora-breast-lesion-outline-unet` (U-Net, ResNet34, 256 px, the classifier's exact split). Test: mean Dice 0.863 on 688 lesions (BUSI 0.740, BrEaST 0.789, BUS-BRA 0.888); blank on only 68% of normal scans, so it is shown only when the classifier finds a lesion. Served by `backend/lesion_outline.py` (`backend/models/breast_seg_unet.onnx`, 49 MB). App: Outline view + size in cm from the scan depth she types.
- **2 Body clock** (`lib/widgets/body_clock.dart`): phase ring + typical hormone waves on Home; the animation is finite so tests settle.
- **3 Show my doctor** (`lib/models/doctor_summary.dart`, `lib/screens/doctor_qr_screen.dart`): 800-character English clinical summary inside the QR itself; decoded OK from a 3x screenshot.
- **4 Companion.** New prompt in `backend/companion.py`; `knowledge.py` (35 topics from checked NHS/WHO/MedlinePlus pages; the NHS now calls PCOS "PMOS"); `medicines.py` (hand-checked OTC table filtered by pregnancy, asthma, etc.). Written answers use gemini-3.6-flash with thinkingLevel low (thinking tokens used to cut answers at ~40 words). Evaluation: `scripts/score_companion.py`, 85 questions in `backend/companion_eval/`; results in `backend/companion_eval/results_2026-09-25.json` (doctor-every-time 100% -> 0%, practical steps 0% -> 92%). Two red-flag detector gaps fixed.
- **6 Heart check** (`lib/models/pulse.dart`, `lib/services/pulse_camera.dart`, `lib/screens/heart_rate_screen.dart`): camera + torch PPG; synthetic tests within 3 bpm. Not tried with a real camera.
- **7 WhatsApp** (`backend/whatsapp.py`): Meta Cloud API webhook; off until the WHATSAPP_* keys are set; setup in `backend/README.md`.
- **8 Profile panel** (`lib/widgets/profile_panel.dart`): tap the avatar; adds Sign out (which did not exist). The stock-photo avatar is replaced by initials; the bell opens Reminders.
- **5 Nearby care** (`backend/places.py`, `lib/screens/nearby_care_screen.dart`): Google Places if GOOGLE_PLACES_API_KEY is set, else OpenStreetMap (one area query sorted into 5 kinds locally, cached 3 days). Map tiles were not seen in headless Chrome; check on a phone.
- **9 UI review:** every screen shot at 360 px in English and Urdu with `lib/dev/screenshot_harness.dart` (URL options `?tab=`, `?screen=`, `&lang=ur`, `&w=&h=`). Fixed: Cycle tab cards English in Urdu (scrambled text direction), cramped link buttons, doubled "3 Min Guide", ResNet50 jargon, companion tab person icon, unlabelled typical hormone chart, English result levels on Urdu Home.
- **Keys:** the working Gemini key in `backend/.env` was NOT committed on this branch (the committed .env still has the old, disabled key); it is marked skip-worktree locally. GitHub's secret scanning probably disabled the last published key.
- **Report inputs:** `ml/output/` is ignored; the Kaggle outputs were linked from the main folder, and `ml/output/breast_segment/` holds the new notebook's output (re-download with `kaggle kernels output ammad0/femora-breast-lesion-outline-unet`).
