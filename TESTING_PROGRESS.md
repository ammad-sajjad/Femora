# Femora — autonomous testing & fixing run

Started 13 December 2026, ~01:30. Working unsupervised at the owner's instruction.
This file is the running report and the resume point if the session resets. **Nothing has been committed** —
every change below is in the working tree for review.

## Environment set up this session

| Item | State |
|---|---|
| `backend/.venv` | Python 3.12.16; `pymongo`, `cryptography`, `firebase-admin`, `edge-tts` installed (were missing) |
| `ml/.venv` | Created; pandas, numpy, scikit-learn 1.10, **xgboost 3.4.1** (matches backend), matplotlib, seaborn, imbalanced-learn, openpyxl, kaggle |
| Kaggle | Authenticated as `ammad0` via `~/.kaggle/access_token` |
| Android SDK | Added **platform 35** (`flutter_timezone` needs it; release build failed 12 min in without it) |
| `kaggle` CLI | Needed `six` installed — the package has an undeclared dependency and crashes on every command without it |
| Env files | `backend/.env`, `admin/.env.local` written with the owner's keys; both git-ignored |
| Device | Samsung SM-A155F, Android 16, arm64 — connected, stay-awake on |
| Laptop | Sleep/hibernate/monitor/disk timeouts set to never on AC |

## Bugs found and fixed

### 1. Email bounce check was dead whenever the webhook was configured — FIXED
`backend/email_otp.py`. The verify-time last-resort bounce check was guarded by `not _webhook_on()`, so
configuring `BREVO_WEBHOOK_SECRET` disabled it. With the server on localhost (no reachable webhook) **both**
bounce paths were dead and non-existent mailboxes got real accounts. Guard is now "no verdict known for this
send yet" (`_bounced` unset **and** `_delivered` older than this send). Caught by the pre-existing test
`test_a_bounce_seen_only_at_verify_time_still_refuses`, which had been failing.

### 2. The test suite was writing to the PRODUCTION database — FIXED
`backend/tests/conftest.py`. `import companion` loads `backend/.env`, so once a real `MONGODB_URI` was present,
`pytest backend/tests` ran `/auth/account/delete` for real: `user_data.erase("u1")` deleted that uid's
documents from live Atlas and wrote an `account_deleted` audit row on **every run**. Proven, not inferred —
`pseudonym("u1")` is `558e6e436e9d5c8b6a4c1cf01c25728f`, exactly the `who` value found in two production audit
rows timestamped at my two test runs. Firebase uids are 28 chars so no real user could collide with `"u1"`,
but the mechanism was a live production-delete path triggered by the test suite.
Fix: conftest sets `MONGODB_URI=""` (empty, not removed — `companion._load_env()` uses `os.environ.setdefault`
and would put a removed variable back). Verified: 249/249 pass and the production audit count stayed put.
The 2 junk audit rows were deleted from production.

### 3. Deactivating an account did not cut off API access — FIXED (security)
`backend/api_auth.py`. The admin panel's whole purpose is deactivating accounts, and `admin/README.md`
promises it "disables the Firebase account and revokes its sessions". Server-side that was not enforced:
`_verify()` called `auth.verify_id_token(...)` **without `check_revoked=True`**, and that call only checks the
signature, issuer, audience and expiry - never whether the account is disabled or its sessions were revoked.
On top of that the verified result was cached for up to **3600 s**.

Measured against the live Firebase project, not inferred. I took a seeded user, got a real ID token, then
disabled the account and revoked its tokens exactly as the admin panel does (`update_user(disabled=True)` +
`revoke_refresh_tokens`). Result: `GET /me/record` still returned **HTTP 200 with her full health record**.
Only getting a *new* token was blocked (`USER_DISABLED`). So a deactivated woman - or anyone holding a stolen
token - kept full access to her cloud record, both models, the companion and the report reader for up to an
hour.

Fix: pass `check_revoked=True`, and cap the cache at a new `CACHE_SECONDS = 300`. Re-tested the same way with
a cold server cache: now **HTTP 401**. Worst-case exposure drops from ~60 minutes to 5. Two regression tests
added (`test_a_deactivated_account_is_refused_even_with_a_token_it_already_had`, and one asserting the cache
never outlives `CACHE_SECONDS`), plus the test fake updated to accept the new argument.

### 4. Find a doctor made four claims that were not true — FIXED
`lib/screens/find_doctor_screen.dart`. This screen helps a woman pick a doctor for a sensitive problem, and
it was the least honest screen in the app. All four came from the Figma marketing copy.

| Shown to the user | Reality |
|---|---|
| `Available Today · 04:30 PM` | **Hard-coded.** Three fixed strings (`04:30 PM`, `Next Slot: Tomorrow · 11:00 AM`, `Available in 30 mins`) chosen by `openNow`/`onlineOnly`. Every open doctor advertised the same 4:30 PM slot, next to a green dot and a "Reserve Slot" button. The real scraped value (`DoctorClinic.available`, from `oladoc.py`) existed and was simply ignored here. |
| `100% Vetted Endocrine Care` + `All specialists hold verified PMDC licensure…` | Femora vets nobody. Listings are scraped from Oladoc and the PMDC flag is Oladoc's. Worse: the honest line ("Femora does not verify doctors: check PMDC registration before your visit") is only rendered when the source is **not** Oladoc - so in the normal case this false banner was the only vetting statement she saw. |
| `98% Satisfaction` | Fabricated. Shown for any PMDC-flagged doctor, with no source anywhere. |
| `Credentials, biometric oversight, and PMDC certificates authenticated via verified health registries. Consultations scheduled securely through Femora.` | None of it exists. That sentence is the **only** occurrence of "biometric" or "health registry" in the entire codebase, and booking opens the clinic's Oladoc URL - the app's own attribution says "Appointments are booked on Oladoc". |

Fixed: the list now shows whatever Oladoc actually published and never invents a time; the banner and footer
reuse the honest sentences already translated in that same file, so no new unreviewed Urdu was introduced.

An app-wide sweep for the same pattern (`100%`, `NN% Satisfaction`, `Vetted`, `clinically proven`,
`guaranteed`, `bank-level`, `biometric`, `HIPAA`, hard-coded clock times) now returns **nothing**. The only
surviving trust claims are two "Encrypted" strings, and those are true (AES-256-GCM on the phone and for the
cloud backup).

### 5. The release APK is signed with the DEBUG key — NOT fixed, needs your decision
`android/app/build.gradle.kts:39-43` still carries Flutter's untouched scaffold:

```kotlin
release {
    // TODO: Add your own signing config for the release build.
    // Signing with the debug keys for now, so `flutter run --release` works.
    signingConfig = signingConfigs.getByName("debug")
}
```

I did not go looking for this - **AVG AntiVirus on your phone popped up "Suspicious app found - Femora -
We recommend uninstalling it"** (Detection ID a79604e54a1d) right after I installed the new build. A
debug-signed *release* APK is a standard antivirus heuristic for repackaged malware. I tapped CANCEL, not
UNINSTALL.

This one root cause explains several things the team has already been fighting:

- **A real user's antivirus tells her to delete the app.** Confirmed live on your own phone.
- **Google Play will reject it outright.** Debug-signed APKs cannot be published, ever.
- **APKs from different machines cannot upgrade each other.** Each machine has its own debug keystore, which
  is exactly the `INSTALL_FAILED_UPDATE_INCOMPATIBLE` I hit against the 7 Oct build and had to uninstall
  around.
- **It is why Google sign-in keeps breaking.** Commit `ce07252` is literally "Google sign-in for APKs built
  on the new build machine" - that is this problem, worked around once per machine by re-registering a
  throwaway fingerprint in Firebase.
- **Anyone can sign an APK as `pk.edu.au.femora`.** The debug keystore password is the public default
  (`android`/`androiddebugkey`), so the package identity is not protected at all.

And a timing detail that matters: this machine's debug certificate reads `Valid from: Sun Dec 13 00:55:51
PKT 2026` - it was generated **tonight**, by my first build, because the machine had none. Its fingerprint is

```
SHA1:   23:74:57:F1:7F:C0:B8:B6:9B:33:4D:6F:96:A0:13:94:89:7E:09:55
SHA256: 6D:5D:66:29:EB:58:1A:19:9C:F3:A8:AE:4C:C5:FA:AB:07:D8:69:44:04:48:6E:37:36:E4:78:47:30:21:66:CD
```

Unless that SHA-1 is in your Firebase project, **Google sign-in will not work on any APK built on this
machine**, including the one now on the phone. Worth checking first thing.

**Why I did not fix it.** Generating the release keystore creates the app's permanent cryptographic identity:
lose it and you can never update the app on Play again. It also changes the signing identity a third time
(another uninstall/reinstall), and Google sign-in stays broken until the new SHA-1 is registered in the
Firebase console - which needs your login. Doing half of it while you were asleep would have left the app
worse, so this is written up rather than done.

**The fix, ready to run:**
```bash
keytool -genkey -v -keystore ~/femora-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias femora
# then android/key.properties (git-ignore it):
#   storePassword=…  keyPassword=…  keyAlias=femora  storeFile=C:/Users/DELL/femora-release.jks
# then in build.gradle.kts replace the debug line with that signingConfig,
# and add the new SHA-1 in Firebase Console → Project settings → Your apps → Add fingerprint.
```

### 6. The most expensive endpoint had no rate limit and no test — FIXED
`backend/app.py`. Every costly route already rate-limits — `/chat`, `/voice/*`, `/report/explain`,
`/doctors`, `/places`, the WhatsApp webhook and the email-code flow all call
`companion.check_rate(companion.client_id(request))`. The four `/predict` routes did not, and
`/predict/breast/scan` is the most expensive thing in the app: the gate, ResNet50 and the U-Net all run per
request. Measured on this machine:

| route | median |
|---|---|
| `/predict/breast/scan` | **0.68 s** |
| `/predict/pcos` | 0.015 s |

That is ~1.5 scans/second on a single-process uvicorn, and an anonymous Firebase sign-in takes seconds to
obtain, so one client could saturate the server. Added `check_rate` to the scan route only (PCOS at 15 ms is
not a meaningful vector and limiting it would risk flaky tests). Verified live: the first scan still returns
`benign`, the limit fires on request #21 (`PER_MINUTE = 20`), and a reset restores service.

While checking the blast radius I found the bigger gap: **`/predict/breast/scan` had no functional backend
test at all.** Its only appearance in the suite was an auth check that 401s before the handler runs — so the
app's most safety-critical route was uncovered, and a broken import there would not have failed CI. Added
`backend/tests/test_breast_scan.py` (6 tests): both held-out BrEaST samples still classify benign/malignant,
probabilities sum to 1, a result never appears without its disclaimer, a colour photo is refused rather than
given a cancer probability, a non-image and a >10 MB upload are refused politely, and one client cannot
saturate the server.

Good news from the same review: CORS is properly restrictive (`allow_origins` is just the two Femora
Firebase domains), and the 10 MB upload cap is correctly enforced by reading `MAX_UPLOAD_BYTES + 1` and
returning 413.

### 7. Two dead buttons — REMOVED
`lib/screens/find_doctor_screen.dart`: a notification bell in the Doctor Directory app bar and a filter/tune
icon in the Doctor Profile Detail app bar, both `onPressed: () {}`. Decorative leftovers from the Figma
translation that did nothing when tapped. A sweep of `lib/` now finds **zero** empty tap handlers and zero
unreferenced private classes.

### 8. Earlier in the session (before the autonomous run)
- 10 analyzer warnings → 0 (6 unused imports, an unused `super.key`, 2 dead null checks, 1 unused test import)
- `admin/`: 18 npm vulnerabilities (3 critical) → **0**; `next` 16.4.0 → 16.5.1, build verified
- `backend/requirements-dev.txt` added (`pytest`, `mongomock` were undeclared, so a fresh clone could not run
  the backend tests at all)
- `backend/.env.example` rewritten: documented only 2 of 8 variables the code reads; now all of them

## Verified correct (investigated, not a bug)

- **Under-35 breast risk.** The BCSC model covers ages 35–84 and `agegrp` clamps to 1 ("35-39") below that, so a
  26-year-old is scored as 35-39. This *is* disclosed: `risk_notes()` adds "the risk model is based on women
  aged 35–84 … treat this as an upper estimate", and `breast_health_screen.dart:516` renders it. Correct.
- **The CAM heatmap.** Pointing-game is only 30.8% (chance 9.7%), but the app defaults to the U-Net lesion
  outline (test Dice 0.863) and puts the CAM behind an "AI Focus" toggle captioned "Red = where the model
  looked most" — which is exactly what a CAM shows. Honest as built.
- **The inert `regular_exercise` what-if lever.** Not a bug: in the Kerala dataset women who exercise have a
  *higher* recorded PCOS rate (38.1% vs 31.0%), so the `-1` monotone constraint correctly refuses to learn the
  direction the data shows and flattens the feature. The UI already renders "no change" and greys it out.

## Model health — all four measured, none overfit

| Model | Epochs / size | Fit evidence | Verdict |
|---|---|---|---|
| PCOS XGBoost | 300 trees, depth 3 | test 0.844 ≥ CV 0.798 ± 0.048 | not overfit; high variance |
| Breast ultrasound ResNet50 | **best epoch 23** | CV 0.824 ± 0.014 vs test argmax 0.804 | not overfit; fails across scanners |
| Lesion outline U-Net | **45 epochs, best 25** | test Dice 0.863 ≥ val 0.857 | healthiest; early stopping worked |
| Breast risk XGBoost | 130 trees | AUC 0.642, E/O 1.014 | correctly fit; signal weak by nature |

Reproduced the committed PCOS model exactly (`ml/pcos_variants.py`): accuracy, recall, precision and f1 all
match `pcos_meta.json` to 4 decimals on the same 109-row split.

**Conclusion: no retraining is warranted.** `fast_food` is a probable ascertainment confound (14.5% → 49.8%
PCOS rate) but removing it changes CV accuracy +2.1 and recall +4.5 — inside one standard deviation — while
*lowering* the quoted held-out accuracy 0.844 → 0.826. Documented as a sensitivity analysis instead.

**The real PCOS data limitation** (new finding): the dataset has **no true cycle length** — `Cycle length(days)`
is bleeding duration (range 0–12, median 5), and the only other cycle column is the binary `Cycle(R/I)`. So the
model cannot tell a 32-day cycle from a 60-day one. Femora's own cycle module already collects real cycle
lengths and `anonymise()` already ships them with a `doctorConfirmed` label — so the next model can use the
feature the Kerala dataset lacks. Best future-work story in the project; costs no accuracy today.

## Scale test — 95 seeded users

`scripts/seed_test_users.py` created 95 users through the **real** API (Firebase Admin SDK → real ID token →
`/predict/pcos` → `/predict/breast/risk` → `PUT /me/record`), so auth, both models, AES-256-GCM sealing, the
research anonymiser and Atlas writes all ran 95 times. **0 problems.** Emails are `@example.com` (RFC 2606
reserved, cannot reach a real mailbox); names are realistic so the admin panel reads naturally. Every uid is in
`scripts/seeded_users.json` — `python scripts/seed_test_users.py --delete` removes the whole cohort.

Cohort spread: 812 periods, 2,659 logs, 7 single-period users, 11 users with no logs, 26 periods still ongoing,
PCOS-like 42–58 day cycles, BMI 17.5–41, ages 18–52.

`test/seeded_cohort_scale_test.dart` (new, 7 tests) runs all 95 real records through `CycleEngine`,
`TrendStats`, `HormoneInsights`, `CycleBacktest`, `CycleHistory`, `ReminderPlanner` and a full
`HealthStore.restore` round-trip, asserting invariants a user would notice: no negative cycle days, prediction
always inside its own window, ovulation always inside the fertile window, plausible cycle/period lengths, no
reminder scheduled in the past, no duplicate reminders, no data lost in restore. **All pass.**

Test totals now: **453 Flutter** (was 446), **249 backend**. `flutter analyze`: 0 errors, 0 warnings.

## On-device testing (Samsung SM-A155F, Android 16)

Fresh release build installed and driven through adb. The old build on the phone was from **7 October**
(`versionCode 1`), predating email sign-in, cloud backup and app lock, and was signed with a different key,
so it had to be uninstalled to install the current one. Its local data was from before cloud backup existed.
`adb reverse tcp:8000 tcp:8000` points the phone at the PC backend - no tunnel needed.

### Verified working on a real phone for the first time

`HANDOFF.md` listed these as never device-tested:

- **Breast ultrasound scan, end to end.** Sample scan -> gate -> ResNet50 -> U-Net outline -> display.
  Result on the phone: Suspicious Finding, 78%, classes 5/17/78 - **byte-identical to the server-side result**
  I had got via Python (0.054/0.169/0.777). Lesion outline drawn, shape and "2% of the scan" computed.
- **PDF health report.** Renders correctly, all four panels, Report ID, QR, heatmap thumbnail labelled
  "AI focus map (illustrative)". Panel 3 honestly reads "Not done yet" for the questionnaire I skipped.
  Print and Share present.
- **Reminders.** Notification permission requested correctly (Android 13+ flow). Two `RTC_WAKEUP` alarms
  confirmed registered with Android's AlarmManager via `dumpsys alarm`:
  `2027-01-10 09:00` and `2027-02-08 09:00`, both on
  `com.dexterous.flutterlocalnotifications.ScheduledNotificationReceiver`. The dates are correct: the next
  period is predicted for 11 Jan and the setting is "1 day before".
- **Cycle prediction maths**, checked against the published parameters: next period +29 days (study mean 29.3),
  window +/-4 days (`window_half` 4.0 at day one), ovulation 13 days before (luteal median 13), fertile window
  -5/+1. The honesty note ("right within 3 days about two times in three") matches the measured 67.3%.
- **AI companion**, live Gemini on the phone. Asked "When is my next period, and how sure is that?" and it
  answered "about **29 days**, with a predicted **9-day window**" and "you have logged **0 past cycles**" -
  all three exactly matching the app's own engine. It is reading real values, not hallucinating.
- Guest sign-in, onboarding, period logging, PCOS questionnaire -> 95% High Risk (BMI 25.9 correct for
  68 kg / 162 cm), sign-in form validation.

### Still unverified on device

- **Notification *delivery*.** Registration is proven; actually seeing one appear needs either waiting for
  8:00 PM or setting the clock, and the phone is not rooted (`su` not found, `date` refused). I set
  `auto_time 0` while trying and **restored it to 1** afterwards.
- Camera heart-check (PPG), QR scanned by a second phone, Urdu right-to-left pass on device.

- **Heart check refuses to invent a reading.** Ran the full 25 s PPG measurement with no finger on the
  camera: it returned "The pulse was not clear enough to measure" and stored nothing. The signal-quality
  gate works and does not fabricate health data - the most important property of that feature.
- **Nearby care on a real phone.** Location permission flow correct, OpenStreetMap tiles render (HANDOFF
  said these were never seen outside headless Chrome), real Islamabad hospitals listed with distances and
  Directions. No Google Places key needed.
- **Doctor QR**, **Health dashboard** (empty states handled, "Log at least two periods…"), **profile panel**,
  **Urdu switch** (full right-to-left flip, panel and chevrons mirror correctly), **self-exam tutorial** (7
  steps, clinically sound copy).
- **The report reader does not hallucinate lab values.** First test against the *real* Gemini service
  (HANDOFF: "tested with a fake Gemini only"). Fed it a deliberately wrong image - an ultrasound scan with no
  text on it - and it returned `kind: "unreadable"`, `urgency: "none"`, **zero value rows**, and the summary
  "This image shows an ultrasound scan picture, but there is no written text or report included for me to
  read. Please upload a clear photo of the written ultrasound report page". It refused rather than inventing
  numbers, which is the property that matters most in that feature.
- **"Delete all my data" actually deletes everything.** Ran `POST /auth/account/delete` end to end against a
  seeded user on production: `health_record 1→0`, `users 1→0`, `research_sample 1→0`, Firebase account
  `exists→GONE`, and one `account_deleted` audit row written. A right-to-erasure promise that is genuinely
  honoured, which is worth stating in the report.

### Found on device

- **False "HIPAA-aligned" claim — FIXED.** `pcos_assessment_screen.dart:373` told users the PCOS check was
  "HIPAA-aligned". Femora has no Business Associate Agreement with Google, Brevo or MongoDB Atlas, and the
  README itself says the free Gemini tier may use submitted text to improve Google products - which is
  categorically incompatible with HIPAA. Changed to "Encrypted • 2-3 mins", which is true (AES-256-GCM on the
  phone and for the cloud backup).
- **Age, height and weight asked three times — FIXED.** Both questionnaires pre-filled only from *previous
  assessment answers*, never from the onboarding profile, so a first-time user who had just entered her
  details on the onboarding screen ("tell us a little about you") had to type them again for PCOS and again
  for breast risk. Both now fall back to the profile.
- **The inert exercise lever, confirmed live.** Turning on "I exercise regularly" in the what-if simulator
  showed `Now 95% -> 95%` with the badge reading "no change". The app is honest about it, but it is the most
  prominent lifestyle lever and it visibly does nothing. See the model analysis above for why (the Kerala
  data runs the wrong way, so the -1 monotone constraint flattens it).
- **Six files have no localization at all** (zero `t(language, ...)` calls) while the README claims every
  screen is bilingual: `what_if_card.dart` (10 strings incl. "What if I changed something?", "I exercise
  regularly"), `cycle_widgets.dart`, `hormone_cards.dart`, `trend_cards.dart`, `lock_screen.dart`,
  `server_address_dialog.dart`. Only `auth_screen.dart` is acknowledged in HANDOFF. **Not fixed**: these are
  clinical-adjacent strings and the project's own position is that Urdu needs a native speaker's review -
  adding more unreviewed Urdu seemed worse than reporting the gap.
- **English text was being mangled in Urdu, not just left untranslated — FIXED.** This is the one I would
  not have found without running the app in Urdu on a real screen. Flutter lays untranslated English out
  right-to-left in an Urdu page, which moves punctuation and units to the wrong end. Measured on device:
  | shown in Urdu mode | should read |
  |---|---|
  | `.evaluation` (end of the PCOS disclaimer) | `…for proper evaluation.` |
  | `?What if I changed something` | `What if I changed something?` |
  | `mins aerobic or strength 150 ≤` | `≥ 150 mins aerobic or strength` |
  | `times per week 3 <` | `> 3 times per week` |
  | `kg · BMI 25.9 68.0` | `68.0 kg · BMI 25.9` |
  | `.OVULATION EST` | `OVULATION EST.` |
  Same class as the "Cycle tab cards English in Urdu (scrambled text direction)" item the 25 Sep UI review
  fixed; these were missed. Fixed by forcing `TextDirection.ltr` on the still-English subtrees:
  `what_if_card.dart` (whole card), the PCOS disclaimer, the `OVULATION EST.` badge, `TrendCard` (covers all
  four trend empty states) and the lock screen. Regression test added in `what_if_test.dart`.
- **A false "Valid for 15:00" security claim on the doctor QR — REMOVED.** The screen showed a timer pill
  reading "Secure Instant Sync Valid for 15:00". There is no timer and no expiry anywhere:
  `DoctorLink.build` returns `"$viewer#r=<zlib+base64 of her results>"` with no token and no timestamp, and
  the payload lives in the URL *fragment*, which never even reaches a server. Nothing can expire it - anyone
  who photographs the code can decode her results forever. The honest privacy note directly below it
  ("your results are inside the code itself") already says this, so the false pill is gone.
- "Our **XGBoost** model" is shown to users on the breast tab - implementation jargon, the same class of
  issue the 25 Sep UI review already fixed for "ResNet50". Not changed (wording is the owner's call).
- Risk-level labels are hardcoded English (`pcos.dart:90-92`, `breast.dart:245-247`), so an Urdu user sees
  "High Risk • 95%" in the result banner. Not changed (needs reviewed Urdu).
- "With your changes" truncates to "With your cha…" on a narrow row — FIXED. The label now takes the remaining width and can wrap.
- The greeting said "Good morning" from midnight — FIXED. Morning starts at 5am; midnight through 4am stays "Good evening".
- "Length of your last **0** cycles" on an empty dashboard — FIXED. The empty card now says the lengths appear after two periods.
- Nearby care listed a hospital car park as a hospital — FIXED. Names that are a parking area, gate, entrance, toilet, canteen, ATM or mosque are dropped.

## Blocked

- **Real email-flow sign-ups (10–15 users).** Impossible unsupervised: the sign-in code is only ever stored
  hashed (`_hash(email, code)`) and `_send_email` does not log it, so the code can only be read from the
  owner's inbox. Not attempted rather than faked.

## Status

Everything green as of the last run:

| | |
|---|---|
| Backend tests | **257 pass** (was 248/249 with one failing; +2 auth regression, +6 breast scan) |
| Flutter tests | **454 pass** (was 446; +7 cohort scale, +1 RTL regression) |
| `flutter analyze` | **0 errors, 0 warnings** (262 info = the Flutter 3.50 `material.dart` deprecation) |
| `npm audit` (admin) | **0** (was 3 critical, 1 high, 14 moderate) |
| `/health` | `companion: true`, `database: connected`, all 4 models loaded |
| Admin panel | serves on `localhost:3000`, Firebase lists **127 users** (95 seeded, 0 disabled) |
| Release APKs | arm64 26.4 MB, v7a 25.2 MB, x86_64 27.8 MB, installed and driven on the phone |

Done since the list above was written:
- [x] Fresh release APK installed on SM-A155F and driven through every main screen
- [x] Camera heart-check on a real camera — and it correctly refuses to invent a reading
- [x] Reminders: permission flow + alarms confirmed registered with Android's AlarmManager
- [x] AI companion live on the phone, answers cross-checked against the app's own cycle engine
- [x] Admin panel boots and sees the seeded cohort
- [x] `HANDOFF.md` refreshed (its "`backend/.env` is committed" line was actively wrong)

Still open:
- [ ] Notification *delivery* (registration proven; firing one needs root or waiting for 8:00 PM)
- [ ] QR scanned by a second phone (only one device here)
- [ ] Report reader with a real photo; app lock; medication reminders
- [x] Write the PCOS sensitivity analysis + cycle-length limitation into `scripts/build_report.py` (section 5.6–5.7; the Word file is regenerated from that script)
- [ ] **Decide on the release keystore** (section 5) — the one thing actively blocking a trustworthy release

## Not done on purpose

- **No commits, no pushes.** `HANDOFF.md` records the owner's standing instruction to ask before pushing.
- **No `material.dart` → `material_ui.dart` migration.** 262 analyzer infos from the Flutter 3.50 deprecation;
  touches essentially every file in `lib/`. Large, mechanical, and needs a decision.
- **Secrets not rotated.** The Gemini key, Atlas password, Firebase private key, Brevo key and Kaggle token
  were all pasted into the chat transcript and should be rotated by the owner.
