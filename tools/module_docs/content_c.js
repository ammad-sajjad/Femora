// Part C: Cycle tab (modules 11 and 12).
module.exports = function build(c, { P, H1, H2, H3, B, N, PB, table, gap, box, qa }) {
  const { Paragraph, TextRun, AlignmentType, TableOfContents } = require('docx');
  const BERRY = '9B1B4E';

  // Cover
  c.push(new Paragraph({ spacing: { before: 2400, after: 200 }, alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'Femora', bold: true, size: 72, color: BERRY })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new TextRun({ text: 'Module Details, Part C: Cycle Tab', size: 36, bold: true })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 },
    children: [new TextRun({ text: 'Module 11: Cycle calendar and daily log    |    Module 12: Cycle prediction', size: 22, color: '555555' })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
    children: [new TextRun({ text: 'FYP presentation preparation notes', size: 22, color: '555555' })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'How it works, what it is made of, why we chose it, alternatives, costs, risks, future work and likely panel questions', size: 20, italics: true, color: '777777' })] }));
  c.push(PB());
  c.push(new Paragraph({ children: [new TextRun({ text: 'Contents', bold: true, size: 32, color: BERRY })], spacing: { after: 200 } }));
  c.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }));
  c.push(P('(If the contents list looks empty in Word, right-click it and choose "Update Field".)'));
  c.push(PB());

  // ===== overview
  c.push(H1('Part C at a glance'));
  c.push(P('The Cycle tab is where she records her periods and how she feels, and where Femora predicts her next period, ovulation and fertile window. It is the **data source for almost everything else**: the Home screen, hormone insights, trends, reminders, the PDF report and the doctor QR all read from what she logs here. **It runs entirely on her phone**, with no internet needed.'));
  c.push(table(['#', 'Module', 'What it does', 'Made with'], [
    ['11', 'Cycle calendar and daily log', 'Log period start and end; month calendar with period, expected, fertile and ovulation days; daily log of symptoms, mood, sleep, stress, energy and notes; "Your cycles" history; warnings', 'Flutter widgets drawn by us; data in the encrypted on-phone store (and the encrypted cloud backup)'],
    ['12', 'Cycle prediction', 'Next period (with an "expected between" range), ovulation, fertile window, period length, current phase; learns from her own cycles', 'Bayesian shrinkage model in Dart; constants learned in Python from 1,665 real cycles'],
  ], [500, 2200, 4338, 2600]));
  c.push(gap());
  c.push(box('The one-line story for the panel', [
    '"She taps when her period starts and ends. Femora predicts the rest, starting from the average woman on day one and learning her own pattern with every cycle, tested on 1,665 real cycles: within 3 days about 80% of the time."',
  ]));
  c.push(PB());

  // ===== MODULE 11
  c.push(H1('Module 11: Cycle calendar and daily log'));
  c.push(H2('11.1 What it is'));
  [
    '**Period buttons** at the top: "My period started today" / "It started on another day" (up to 6 months back), and while a period is on: "My period ended today" / "It ended on another day".',
    '**Month calendar** with arrows to move between months, a "Day N" badge, and a legend: Period (dark red), Expected (pink outline), Fertile (light green), Ovulation (dark green). Today has a ring.',
    '**Daily log** for any day: symptoms (cramps, bloating, headache, fatigue, acne, backache, breast tenderness, nausea, hair loss, excess hair), flow (spotting, light, medium, heavy), mood (great, good, okay, low, bad), sleep hours (0 to 14 in half hours), stress (1 to 5), energy (1 to 5) and free-text notes. Also reachable as Quick Log on Home.',
    '**"Your cycles"**: each period with its cycle length and period length ("24-day cycle · period 5 days", or "current cycle · ongoing"), plus average length and regularity. Tap a period to change its start date or remove it (with Undo).',
    '**"Worth knowing" cards**: warnings worked out from her history (see 11.3).',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('11.2 How it works (what it is made of)'));
  [
    '**Screens and widgets**: Flutter (Dart). The calendar grid, coloured day circles and legend are our own widgets, not a calendar package, so they match the app design and can show four kinds of day.',
    '**Data model**: each period is a PeriodEntry (start date, optional end date). Each daily log is a SymptomLog (date, symptoms, flow, mood, sleep, stress, energy, notes). Up to 48 periods (4 years) and 365 daily logs are kept.',
    '**Storage**: HealthStore saves everything on the phone, encrypted with AES-256-GCM (key in the Android Keystore), per account. With "Back up my data" on, an encrypted copy goes to MongoDB a few seconds after each change.',
    '**Checks when logging**: no future dates; two period starts must be at least 15 days apart ("A period was already logged on …"); an end date must be within 15 days of its start and before the next period. Gaps over 60 days are treated as a missed log and not used for averages.',
    '**After every change** the prediction is recalculated (Module 12), and the Home screen, reminders and report update automatically.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('11.3 Warnings ("Worth knowing")'));
  c.push(table(['Situation', 'What she is told'], [
    ['Period later than the expected range', '"Your period is X days later than expected. Stress, illness, travel and pregnancy can all delay a period…" (predictions pause)'],
    ['More than 90 days since the last period', 'Please see a doctor if not pregnant or breastfeeding, and she did not just miss logging one'],
    ['Last cycle shorter than 21 days', 'Cycles of 21 to 35 days are typical; frequent short cycles are worth mentioning to a doctor'],
    ['Last cycle longer than 35 days', 'Repeated long cycles are worth checking, and are one sign of PCOS'],
    ['Recent cycles vary by more than 7 days (3+ cycles)', 'Irregular; PCOS is one possible cause; suggests the PCOS check'],
    ['Period longer than 7 days', 'Should be checked by a doctor'],
  ], [3600, 6038]));
  c.push(P('These thresholds (21 to 35 days, 7 days variation, 7-day period, 90 days) follow common gynaecology guidance (e.g. NHS, ACOG).'));

  c.push(H2('11.4 Why this design, and alternatives'));
  c.push(table(['Choice', 'Why', 'Alternative and why not'], [
    ['Only the start date is required', 'Fewer taps means she keeps using it; the start date is all the prediction needs', 'Long daily forms: people stop logging after a week'],
    ['Our own calendar widget', 'Shows period, expected, fertile and ovulation in one grid, in our design', 'table_calendar package: generic look, harder to show four kinds of day'],
    ['Simple tap lists for symptoms and mood', 'One tap each; same 10 symptoms used by hormone insights and trends', 'Free text only: cannot be counted or charted'],
    ['On the phone, encrypted', 'Works offline, private, instant', 'Server database as the main store: needs internet; a privacy cost for no benefit (the cloud copy is only a backup)'],
    ['"It started on another day"', 'She can add past periods, so predictions are personal from the first day she installs it', 'Only "today": new users would wait months for personal predictions'],
  ], [2400, 3500, 3738]));

  c.push(H2('11.5 Cost, and what if we did not have it'));
  c.push(P('**Cost: none** (on the phone; the cloud backup is on the free MongoDB tier). **Without it**, Femora would have no cycle data: no predictions, no Home screen, no hormone insights, trends, reminders or report. It is the foundation of the app.'));

  c.push(H2('11.6 Privacy and security'));
  [
    'Cycle data is among the most sensitive data a woman has. It is encrypted on the phone, encrypted again in the backup, never stored with her name, and never sold or shared.',
    'App lock (fingerprint, face or PIN) protects it on a shared phone.',
    'She can delete one period, all her data, or her account.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('11.7 Known limitations'));
  c.push(table(['Issue', 'Plan'], [
    ['If she never logs the end of a period, it counts as ongoing for 10 days at most (it was 14 before the 13 December fixes).', 'Fixed; logging the end date still gives the most accurate period length'],
    ['Flow is self-judged (spotting to heavy); no pad or cup count.', 'Enough to flag heavy bleeding; a count can be added later'],
    ['Only the start date can be changed in place; an end date is changed with "It ended on another day".', 'Fine for now'],
    ['Warnings are now in Urdu too; the insight cards and reminder text are still English-only, pending Urdu review.', 'Native speaker review'],
    ['Self-reported data: forgetting to log makes cycles look longer.', 'Gaps over 60 days are ignored; reminders help'],
  ], [5600, 4038]));

  c.push(H2('11.8 Panel questions and answers'));
  c.push(...qa([
    ['What does she have to enter?', 'Only the start date of each period. The end date and daily logs are optional but make the predictions and insights better.'],
    ['Where is the cycle data stored?', 'On her phone, encrypted with AES-256-GCM, per account. With backup on, an encrypted copy is kept in MongoDB without her name.'],
    ['What if she logs a period twice by mistake?', 'Starts less than 15 days apart are refused with a clear message, and she can change the start of any period or remove it from "Your cycles" (with Undo).'],
    ['What if she forgets to log a period for months?', 'A gap over 60 days is treated as a missed log, not a real cycle, so it does not spoil her average. After 90 days the app suggests seeing a doctor if she is not pregnant.'],
    ['How do you decide a cycle is irregular?', 'When her recent cycles vary by more than 7 days, the usual clinical definition. Single cycles under 21 or over 35 days are also pointed out.'],
    ['Why these symptoms?', 'They are the common menstrual and hormonal symptoms, including the PCOS signs (acne, hair loss, excess hair), so hormone insights can find patterns.'],
    ['Why not use a calendar package?', 'We needed four kinds of day in one grid in our own design; a custom widget was simpler than bending a package.'],
    ['Can she log for past days?', 'Yes: periods up to 6 months back, and daily logs for any day.'],
  ]));
  c.push(PB());

  // ===== MODULE 12
  c.push(H1('Module 12: Cycle prediction'));
  c.push(H2('12.1 What it predicts'));
  [
    '**Next period** date, plus an **"expected between"** range (e.g. 23 to 29 Dec).',
    '**Ovulation day** and the **fertile window** (5 days before ovulation to 1 day after).',
    '**Period length** (how many days to colour as expected).',
    '**Current phase**: menstrual, follicular, ovulation window or luteal, used by Home and hormone insights.',
    '**Late detection**: when the expected range has passed with no new period, predictions pause and she is told.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('12.2 How it works: Bayesian shrinkage'));
  c.push(P('On day one we know nothing about her, so the best guess is the **average woman** (29.3 days). As she logs cycles, we move towards **her own average**, but gradually, so one unusual month does not throw it off. This is called **shrinkage** (her average is "shrunk" towards the population average) and comes from Bayesian statistics.'));
  c.push(box('The formula', [
    'Predicted cycle length = (n × her average + 1.07 × 29.3) ÷ (n + 1.07)',
    'n = number of completed cycles she has logged. 1.07 = how many "average cycles" the population is worth (learned from data).',
    'n = 0 → 29.3 (rounded to 29).   n = 1 → about half hers.   n = 6 → about 85% hers.',
  ]));
  c.push(gap());
  c.push(table(['Prediction', 'Rule', 'Constant from the data'], [
    ['Next period', 'Last start + predicted cycle length', 'Population mean 29.3 days, weight 1.07'],
    ['Ovulation', 'Next period − 13 days', 'Median luteal phase 13 days'],
    ['Fertile window', 'Ovulation − 5 days to ovulation + 1 day', 'Sperm about 5 days, egg about 1 day (biology)'],
    ['Period length', 'Same shrinkage: her periods vs 5.24 days', 'Mean period 5.24 days, weight 2'],
    ['"Expected between" range', '± 1.28 × spread (her own spread, shrunk towards 3.01 days), at least ± 2 days', 'Covers the real date about 88% of the time'],
  ], [2300, 3900, 3438]));
  c.push(gap());
  c.push(P('**Worked example (tested live)**: a woman with 24-day cycles. With no history the app predicts 29 days; after one 24-day cycle 27; after two 26; after three 25; after six or more about 24. Her ovulation and next period move earlier with it.'));

  c.push(H2('12.3 How the model was made'));
  [
    '**Dataset**: Fehring et al. 2013, Marquette University: **159 women, 1,665 cycles**, with ovulation confirmed by hormone tests. Average cycle 29.3 days (SD 3.89); 7.4% of cycles were outside 21 to 35 days.',
    '**Script**: ml/cycle_eval.py (Python, pandas, scikit-learn). It learns the constants (29.3, 1.07, 3.01, 5.24, 13, 1.28) and writes them into the app as lib/models/cycle_params.dart, so app and study always match.',
    '**Testing method**: 5-fold cross-validation **grouped by woman** (GroupKFold): the women used for testing were never seen in training. Each cycle is predicted using only the cycles before it (walk-forward), exactly as in real use.',
    '**Compared against**: population average, her last cycle, her plain average, a smoothed average (EWMA), and a Random Forest machine-learning model.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('12.4 Results'));
  c.push(table(['Cycles she has logged', 'Average error (days)', 'Within 3 days'], [
    ['None (day one)', '3.08', '67%'],
    ['1', '2.48', '77%'],
    ['2', '2.20', '82%'],
    ['3 to 5', '2.26', '80%'],
    ['6 or more', '2.06', '83%'],
    ['All predictions', '2.25', '80%'],
  ], [3800, 2900, 2938]));
  c.push(gap());
  c.push(table(['Method (all predictions)', 'Average error', 'Within 3 days'], [
    ['**Shrinkage (ours)**', '**2.25**', '**80.2%**'],
    ['Her own average', '2.29', '79.2%'],
    ['Random Forest (machine learning)', '2.33', '78.8%'],
    ['Her last cycle', '2.79', '72.1%'],
    ['Population average only', '2.95', '72.0%'],
  ], [4600, 2500, 2538]));
  c.push(gap());
  c.push(P('**Ovulation**: "next period − 13" was within 3 days of the hormone-confirmed ovulation 84% of the time (86% with 3+ cycles), versus 69% for the common "day 14" rule. **Period length**: average error 0.69 days.'));

  c.push(H2('12.5 Why this approach, and alternatives'));
  c.push(table(['Alternative', 'Why we did not use it'], [
    ['"Every cycle is 28 days, ovulation on day 14" (calendar method)', 'Simple but wrong for most women; our study: 69% within 3 days for ovulation versus 84% for ours'],
    ['Her plain average', 'Unstable with 1 or 2 cycles (one odd month dominates); shrinkage beats it, especially early'],
    ['Random Forest / machine learning', 'Tested: slightly worse (2.33 vs 2.25 days), needs more data, harder to explain, heavier on the phone'],
    ['Deep learning (LSTM on cycle sequences)', 'Needs far more data per woman than one person logs; not explainable; no accuracy gain expected for cycle length'],
    ['Server-side prediction', 'Needs internet and sends sensitive dates to a server; ours is a few lines of maths on the phone'],
    ['Measured ovulation (LH tests, temperature, wearables)', 'Most accurate but costs money and effort; future option to log LH tests'],
  ], [3600, 6038]));
  c.push(P('**Why "Bayesian" matters for the panel**: it is principled (prior = population, evidence = her cycles), explainable in one sentence, and the weight 1.07 was **learned from data**, not guessed.'));

  c.push(H2('12.6 Cost, and what if we did not have it'));
  c.push(P('**Cost: none.** No server, no model file, no internet; it runs instantly on any phone. **Without it** she would only see a log of past periods: no next-period date, fertile window, phase, reminders or Home body clock.'));

  c.push(H2('12.7 Known limitations'));
  [
    '**Not contraception.** The app says: "These are estimates, not a medical result and not a way to prevent pregnancy."',
    '**Dates only**: an early or late ovulation in one month is not detected; it is corrected the next month.',
    '**Less accurate for very irregular cycles** (e.g. PCOS); the "expected between" range widens and the irregularity warning appears.',
    '**Dataset** is American women in a fertility-awareness study, mostly regular cycles; Pakistani women and PCOS may differ. The anonymous research summaries (with her consent) could recalibrate it.',
    '**Not for** pregnancy, breastfeeding, menopause transition or hormonal contraception, where cycles behave differently.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('12.8 Future work'));
  [
    'Log LH ovulation test results and basal body temperature to confirm ovulation each month.',
    'Use the resting heart-rate rise (Module 7) as an extra ovulation signal.',
    'Recalibrate the constants on anonymous Pakistani data, and a separate setting for PCOS.',
    'Modes for pregnancy, postpartum and perimenopause.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('12.9 Panel questions and answers'));
  c.push(...qa([
    ['How does Femora predict her next period?', 'It starts from the average woman (29.3 days) and moves towards her own average as she logs cycles, using Bayesian shrinkage. The next period is her last start plus that length.'],
    ['What is Bayesian shrinkage, simply?', 'Mixing what we know about all women with what we know about her, trusting her own data more the more of it there is. One unusual cycle cannot throw it off.'],
    ['Where does 1.07 come from?', 'Learned from the Fehring data: it is the weight that gave the smallest errors. Her own cycles count more than the population after about one cycle.'],
    ['How accurate is it?', 'Tested on 1,665 real cycles from 159 women, never testing on women it was trained on: within 3 days 80% of the time, average error 2.25 days; 67% on day one, 83% after six cycles.'],
    ['Why not machine learning?', 'We tested a Random Forest: it was slightly worse (2.33 vs 2.25 days), needs more data and is harder to explain. The simplest model that wins is the right choice.'],
    ['How do you find ovulation?', '13 days before the predicted next period, because the phase after ovulation is the most stable. Within 3 days of hormone-confirmed ovulation 84% of the time, versus 69% for "day 14".'],
    ['Why is the fertile window 7 days?', 'Sperm survive about 5 days and the egg about 1 day, so 5 days before ovulation to 1 day after.'],
    ['Is it the same for every woman?', 'Only in the first month. After that it follows her own cycle length: shorter cycles mean earlier ovulation.'],
    ['Can she use it to avoid pregnancy?', 'No, and the app says so. It is an estimate from dates, not a contraceptive method.'],
    ['What about women with PCOS?', 'Cycles vary more, so the expected range is wider and the app points out irregular or long cycles as a reason to take the PCOS check or see a doctor.'],
    ['How did you avoid overfitting?', 'Cross-validation grouped by woman: each test woman was unseen in training, and each cycle was predicted only from earlier cycles.'],
    ['Why does it not predict when her period is late?', 'Any prediction then is likely wrong and could hide a pregnancy. It tells her the period is late and resumes when she logs the next one.'],
    ['Why is the dataset not Pakistani?', 'No public Pakistani cycle dataset with confirmed ovulation exists. The model is simple enough to recalibrate, and the anonymous research data can do that.'],
  ]));
  c.push(PB());

  // ===== problems and fixes
  require('./section_fixes.js').partC(c, { P, H1, H2, B, PB, table, gap, qa });

  // ===== cheat sheet
  c.push(H1('Quick revision sheet'));
  c.push(table(['Fact', 'Value'], [
    ['Required input', 'Period start date only'],
    ['Daily log', '10 symptoms, flow (4 levels), mood (5 levels), sleep, stress 1-5, energy 1-5, notes'],
    ['Storage', 'On the phone (AES-256-GCM, Android Keystore) + encrypted MongoDB backup; 48 periods, 365 logs'],
    ['Logging checks', 'No future dates; starts at least 15 days apart; gaps over 60 days ignored'],
    ['Warnings', 'Late; over 90 days; cycle under 21 or over 35; variation over 7 days; period over 7 days'],
    ['Model', 'Bayesian shrinkage: (n × hers + 1.07 × 29.3) ÷ (n + 1.07)'],
    ['Ovulation', 'Next period − 13 days; fertile window −5 to +1 days'],
    ['Data', 'Fehring 2013: 159 women, 1,665 cycles; GroupKFold by woman, walk-forward'],
    ['Accuracy', '80% within 3 days, MAE 2.25 days (67% day one, 83% after 6+ cycles)'],
    ['Versus', 'Random Forest 2.33; plain average 2.29; population 2.95; ovulation "day 14" 69% vs ours 84%'],
    ['Demo', '24-day cycles: 29 → 27 → 26 → 25 days'],
    ['Not for', 'Contraception, pregnancy, breastfeeding, menopause, hormonal contraception'],
    ['Fixed 13 Dec', '10-day rule, flow level, change a start date, Undo after remove, Urdu warnings'],
    ['Open items', 'LH/temperature logging, pregnancy and other modes, under-18 consent'],
  ], [3000, 6638]));
  c.push(PB());

  // ===== plain-language summary of the prediction model (added by hand in Word, kept word for word)
  require('./section_c_simple.js')(c, { P, H1, H2, B, N });
};
