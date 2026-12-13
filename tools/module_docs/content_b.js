// Part B: Home tab (modules 3 to 10). Spliced into make.js's helpers by build_b.py.
module.exports = function build(c, { P, H1, H2, H3, B, N, PB, table, gap, box, qa, runs }) {
  const { Paragraph, TextRun, AlignmentType, TableOfContents } = require('docx');
  const BERRY = '9B1B4E';
  const W = 9638;

  // Cover
  c.push(new Paragraph({ spacing: { before: 2400, after: 200 }, alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'Femora', bold: true, size: 72, color: BERRY })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new TextRun({ text: 'Module Details, Part B: Home Tab', size: 36, bold: true })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 },
    children: [new TextRun({ text: 'Modules 3 to 10: Home dashboard, Hormone insights, Trends, Health dashboard, Heart rate, PDF report, Show my doctor (QR), Reminders', size: 22, color: '555555' })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
    children: [new TextRun({ text: 'FYP presentation preparation notes', size: 22, color: '555555' })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'How each part works, why we chose it, alternatives, costs, risks, future work and likely panel questions', size: 20, italics: true, color: '777777' })] }));
  c.push(PB());
  c.push(new Paragraph({ children: [new TextRun({ text: 'Contents', bold: true, size: 32, color: BERRY })], spacing: { after: 200 } }));
  c.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }));
  c.push(P('(If the contents list looks empty in Word, right-click it and choose "Update Field".)'));
  c.push(PB());

  // ===== overview
  c.push(H1('Part B at a glance'));
  c.push(P('The Home tab is the first screen after sign-in. It turns what she has logged into something useful: where she is in her cycle, what her body is likely doing, patterns in her symptoms and mood, how accurate Femora has been for her, and ways to take her information to a doctor. **Almost everything in Part B runs on her phone**, with no AI service and no server call, which makes it fast, free and private.'));
  c.push(table(['#', 'Module', 'What it does', 'How it works'], [
    ['3', 'Home dashboard', 'Today\'s cycle day and phase, the "body clock" ring, next period, and one suggestion for what to do next', 'Cycle model + rule-based priority list'],
    ['4', 'Hormone insights', 'What estrogen, progesterone and LH typically do in each phase, how her symptoms follow her cycle, symptoms worth checking', 'Textbook hormone curves + rules over her logs'],
    ['5', 'Trends', 'Charts and notes on mood, sleep, stress, energy and symptoms over the last 7, 30 or 90 days', 'Plain statistics over her logs'],
    ['6', 'Health dashboard and prediction analytics', 'Cycle history, symptom patterns, and how accurately Femora predicted her own past cycles', 'Replays her history ("backtesting")'],
    ['7', 'Heart rate', 'Measures pulse with a fingertip on the camera and flash; links resting rate to her cycle', 'Camera photoplethysmography (PPG), signal processing'],
    ['8', 'PDF health report', 'One-tap professional report to preview, save, print or share', 'pdf + printing packages, built on the phone'],
    ['9', 'Show my doctor (QR)', 'The whole report inside a QR code the doctor scans with any phone', 'Compressed data in the link\'s # part; static web page'],
    ['10', 'Reminders', 'Period coming, fertile window, ovulation day, daily log, medicines, monthly self-exam', 'Local phone notifications'],
  ], [500, 2100, 4138, 2900]));
  c.push(gap());
  c.push(box('The one-line story for the panel', [
    '"The Home tab turns her own logs into understanding and action, on her phone, instantly, and lets her carry that information to a doctor without uploading anything."',
  ]));
  c.push(PB());

  // ===== MODULE 3
  c.push(H1('Module 3: Home dashboard'));
  c.push(H2('3.1 What it is'));
  c.push(P('The first screen she sees. Everything on it comes from what she has actually done in the app (her on-phone record); nothing is invented.'));
  [
    '**Body clock**: her cycle drawn as a ring of phases (menstrual, follicular, ovulation, luteal) with a marker at today, the day number counting up, and the typical hormone waves underneath. Gentle animation; it stops if the phone asks for reduced motion.',
    '**Cycle facts**: cycle day, current phase, days until the next period, fertile window.',
    '**Next step**: one short suggestion, chosen by priority (see 3.2).',
    '**Quick cards** to her latest results and the other Home features.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('3.2 How it works'));
  c.push(P('The cycle facts come from the **cycle prediction model** (Bayesian shrinkage, explained in the Cycle module): it blends her own average cycle length with the population average (29.3 days), trusting her own data more as she logs more cycles.'));
  c.push(P('The **next-step suggestion** is a rule-based priority list. The first rule that applies wins:'));
  [
    'A breast-risk result with **red flags** (urgent symptoms) → see a doctor.',
    'An ultrasound flagged **suspicious** → "This is not a diagnosis, but please book a breast specialist visit."',
    'A **cycle warning** (very long or irregular cycles).',
    'A **high PCOS** result → "A gynaecologist can confirm it."',
    'She has **not logged today** → log symptoms and mood.',
    'No **breast self-exam** in 30 days → monthly self-exam reminder.',
    '**No period logged** yet → log the last period so predictions can start.',
    '**No check taken** yet → try the PCOS or breast questionnaire.',
    'Otherwise → "You are all caught up."',
  ].forEach((t) => c.push(N(t, 'steps')));
  c.push(H2('3.3 Why this approach, and alternatives'));
  c.push(table(['Choice', 'Why', 'Alternative and why not'], [
    ['Rule-based next step', 'Predictable, explainable, safe: urgent things always come first. Easy to test.', 'An AI (Gemini) choosing the suggestion: slower, needs the internet, costs money, and could put something trivial above an urgent result.'],
    ['Computed on the phone', 'Instant, works offline, nothing leaves the phone.', 'Server-side dashboard: slower and needs a connection for no benefit.'],
    ['Custom-drawn body clock (Flutter CustomPainter)', 'Unique, light, matches the app\'s design; no chart library needed.', 'A chart package: heavier and harder to make look like a cycle ring.'],
  ], [2300, 3600, 3738]));
  c.push(H2('3.4 Cost, and what if we did not have it'));
  c.push(P('**Cost: none.** It runs entirely on the phone. Without it, she would land on a list of features with no sense of where she is in her cycle or what matters most today, and urgent results could go unnoticed.'));
  c.push(H2('3.5 Known limitations'));
  c.push(table(['Issue', 'Plan'], [
    ['The hormone waves on the body clock are the **textbook average**, not her measured hormones. A panel may ask whether they are real.', 'Say so clearly: "illustrative, typical pattern"; the screen labels them that way. Real values would need blood tests or a hormone-tracking device.'],
    ['Predictions are less accurate for very irregular cycles (e.g. PCOS).', 'Shown with a range; the app stops predicting while a period is overdue.'],
    ['Only one suggestion at a time.', 'Deliberate: one clear action is better than a list. The rest are reachable from the cards.'],
  ], [5000, 4638]));
  c.push(H2('3.6 Panel questions and answers'));
  c.push(...qa([
    ['Where does the home screen data come from?', 'Only from what she logged and the checks she took, stored on her phone. Nothing is made up; if she has logged nothing, the screen asks her to start.'],
    ['How do you decide what to suggest?', 'A priority list of rules: urgent results first (red flags, a suspicious scan), then cycle warnings and high PCOS risk, then everyday tasks like logging today or the monthly self-exam.'],
    ['Why not use AI for the suggestion?', 'Safety and predictability. Rules guarantee an urgent result is never pushed down by something trivial, they work offline and they are easy to test.'],
    ['Are those hormone waves her real hormone levels?', 'No. They show the typical pattern for her cycle length, so she can understand her phase. Measuring real levels needs blood tests; we label them as illustrative.'],
    ['What is the body clock animation for?', 'Engagement and understanding: a ring shows at a glance where she is in her cycle. It respects the phone\'s "reduce motion" setting.'],
  ]));
  c.push(PB());

  // ===== MODULE 4
  c.push(H1('Module 4: Hormone insights'));
  c.push(H2('4.1 What it is'));
  c.push(P('A screen that explains, in plain language, what estrogen, progesterone and LH (luteinising hormone) typically do in each phase of her cycle, and then looks at **her own logs** to show how her symptoms and mood follow her cycle, plus symptoms worth checking with a doctor.'));
  c.push(H2('4.2 How it works'));
  [
    '**Phase background**: for each phase (menstrual, follicular, ovulation, luteal), short general information: what the hormones do and common symptoms. This is education, not her measured hormones.',
    '**Her patterns**: each logged day is placed in its cycle phase. For each phase the app counts how often each symptom was logged and her average mood. It needs at least **5 logged days in a phase** before comparing phases.',
    '**Example rules**: cramps logged on at least 60% of period days (with 3+ days logged) → a note about period pain; a symptom logged at least 25 percentage points more often in the luteal phase than the rest of the cycle → a premenstrual (PMS) pattern note; mood at least 0.6 points lower before her period → a mood note.',
    '**Persistent symptoms**: looks back 60 days (needs at least 10 logged days). Symptoms tracked: cramps, bloating, headache, fatigue, acne, backache, breast tenderness, nausea, hair loss, excess hair.',
    '**PCOS signs**: repeated acne, hair loss or extra hair growth, and especially irregular cycles together with acne or extra hair, give a note that this combination is what doctors look for with PCOS, and points her to the PCOS check.',
    'Every note is worded as **"worth knowing"**, never as a diagnosis.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('4.3 Why this approach, and alternatives'));
  c.push(table(['Choice', 'Why', 'Alternative and why not'], [
    ['Transparent rules with thresholds', 'Explainable ("acne on 40% of your logged days"), testable, and safe wording.', 'A machine-learning model: we have no labelled dataset of symptom logs with diagnoses to train it on, and it would be harder to explain.'],
    ['Minimum data before any pattern', 'Avoids false patterns from a few days of logs.', 'Show patterns immediately: misleading and alarming.'],
    ['Textbook hormone curves', 'Helps her understand her phase.', 'Measured hormones: need blood tests or a device (e.g. urine LH strips, wearables).'],
  ], [2400, 3500, 3738]));
  c.push(H2('4.4 Cost, and what if we did not have it'));
  c.push(P('**Cost: none** (on the phone). Without it, her logs would just sit there; she would not learn that her headaches cluster before her period, or that her acne and irregular cycles together are worth a PCOS check.'));
  c.push(H2('4.5 Known limitations'));
  c.push(table(['Issue', 'Plan'], [
    ['Hormone information is general, not her own levels.', 'Clearly labelled; future: import lab results via the report reader.'],
    ['Thresholds (60%, 25 points, 0.6 mood) were chosen by us from common sense and guidance, not clinically validated.', 'Present them as screening heuristics; validation with a gynaecologist is future work.'],
    ['Clinical wording in the cards is English-only, pending a native Urdu speaker\'s review.', 'Complete the translation with a reviewer.'],
    ['Patterns depend on her logging regularly; sparse logs give no insights.', 'Daily log reminder (Module 10) and "log today" suggestion on Home.'],
  ], [5000, 4638]));
  c.push(H2('4.6 Panel questions and answers'));
  c.push(...qa([
    ['Are these her real hormone levels?', 'No. The curves are the typical pattern for her cycle; the insights about her come from her logged symptoms and mood, placed in her cycle phases.'],
    ['How do you detect a PMS pattern?', 'If a symptom is logged at least 25 percentage points more often in the days before her period than in the rest of her cycle, across at least two cycles, we point it out.'],
    ['Why rules and not machine learning?', 'We have no labelled dataset of daily symptom logs with confirmed diagnoses, and rules are explainable and safe. The anonymous research data we now collect could make ML possible later.'],
    ['Could this scare a user?', 'Every note is worded as something worth knowing, never a diagnosis, and suggests a doctor only when the pattern is one doctors look for.'],
    ['How does it relate to PCOS?', 'Irregular cycles together with acne or extra hair growth is the combination doctors look for, so the app suggests the PCOS check. The PCOS score itself comes from the PCOS questionnaire.'],
    ['How much data is needed?', 'At least 5 logged days in a phase before phases are compared, and 10 logged days in the last 60 before a symptom is called persistent.'],
  ]));
  c.push(PB());

  // ===== MODULE 5
  c.push(H1('Module 5: Trends'));
  c.push(H2('5.1 What it is'));
  c.push(P('Charts and plain-language notes built from her daily log over the last **7, 30 or 90 days** (30 by default): **mood, sleep, stress, energy and symptoms**.'));
  c.push(H2('5.2 How it works'));
  [
    'Each day she can log mood (5 levels), sleep hours (0 to 14, in half hours), stress (1 to 5), energy (1 to 5), symptoms and notes.',
    'Averages and counts over the window; mood is shown in words (e.g. "mostly good").',
    'Notes appear only after **5 logged days**. Examples: average sleep below **7 hours** (adults usually need 7 to 9); high stress (4 or 5) on at least 30% of days; low mood on 5+ days and at least 40% of days.',
    '**Sleep and mood link**: with at least 8 days logging both, if her mood is at least 0.7 points better after 6+ hours of sleep than after short nights, the app points it out.',
    'Pure calculation code with no Flutter dependency, so it is fully unit-tested.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('5.3 Why, alternatives and cost'));
  c.push(table(['Choice', 'Why', 'Alternative and why not'], [
    ['Simple statistics on the phone', 'Instant, private, explainable.', 'Sending logs to an AI to summarise: slower, costs money, privacy cost, and can invent patterns.'],
    ['Guideline thresholds (7 to 9 hours sleep)', 'Based on public health guidance; easy to explain.', 'Personal thresholds learned per user: needs much more data.'],
    ['Minimum days before notes', 'Avoids drawing conclusions from 2 or 3 days.', 'Immediate notes: unreliable.'],
  ], [2400, 3500, 3738]));
  c.push(P('**Cost: none.** Without it, she logs every day but never sees what the logs mean, and loses motivation to keep logging.'));
  c.push(H2('5.4 Known limitations'));
  [
    'Correlation is not causation: "better mood after more sleep" is an observation, worded carefully.',
    'Self-reported data; inconsistent logging weakens the patterns.',
    'Card notes are English-only, pending Urdu review.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('5.5 Panel questions and answers'));
  c.push(...qa([
    ['How are trends calculated?', 'Averages and counts over the window she picks (7, 30 or 90 days), with notes only when there are at least 5 logged days and a clear threshold is crossed.'],
    ['Why 7 hours of sleep?', 'Public health guidance says adults usually need 7 to 9 hours; below 7 on average is worth mentioning.'],
    ['Is the sleep-mood link proven?', 'For her, it is an observation from her own logs, not proof of cause. We word it that way, and require at least 8 days with both logged.'],
    ['Why not let Gemini write the trends?', 'Statistics on the phone are instant, free, private and cannot invent a pattern that is not in the data.'],
  ]));
  c.push(PB());

  // ===== MODULE 6
  c.push(H1('Module 6: Health dashboard and prediction analytics'));
  c.push(H2('6.1 What it is'));
  c.push(P('One place to see her **cycle history** (bar chart of recent cycle lengths), **symptom patterns**, **hormone-related flags** and **how accurate Femora\'s predictions have been for her**, with a button to open the PDF report.'));
  c.push(H2('6.2 Prediction analytics: how it works'));
  c.push(P('This is a form of **backtesting** (also called walk-forward validation): for every cycle she has completed, the app asks "what would Femora have predicted for this cycle using only the cycles logged before it?" and compares that with what really happened. It also compares with the naive approach of simply assuming the average cycle length.'));
  [
    'Needs at least **3 completed cycles** before a summary is shown.',
    'Shows the average error in days, how often the prediction was within a few days, and whether Femora beat the simple average for her.',
    'This is the same method we used to evaluate the cycle model on the research dataset (159 women, 1,665 cycles), now run on her own history.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('6.3 Why this matters, alternatives and cost'));
  c.push(P('It answers the question every user and panel member asks: **"how accurate is it for me?"** It is honest: if the predictions are poor for her (e.g. very irregular cycles), the dashboard shows it. Alternative: only quoting the research accuracy (80% within 3 days) would hide how it performs for an individual. **Cost: none** (on the phone).'));
  c.push(H2('6.4 Known limitations'));
  [
    'Her own accuracy needs 3 completed cycles. Until then the card shows the accuracy measured in the research data (80% within 3 days; 67% on day one, 83% after 6 cycles), clearly labelled as the study figure.',
    'Depends on her logging period start dates accurately.',
    'Charts and flags are English-only, pending Urdu review.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('6.5 Panel questions and answers'));
  c.push(...qa([
    ['How do you know your predictions are accurate for a user?', 'We replay her history: for each past cycle we predict it using only earlier cycles, and compare with what happened. That is walk-forward validation, the same method we used on the research dataset.'],
    ['What is the accuracy of the cycle model overall?', 'On 1,665 real cycles from 159 women: within 3 days about 80% of the time overall, 67% on day one, rising to 83% after 6 or more cycles; average error 2.25 days.'],
    ['Why compare with the population average?', 'To prove personalisation helps: if Femora does not beat "assume 29 days" for her, she should know.'],
    ['Why 3 cycles minimum?', 'Fewer gives a meaningless accuracy figure; 3 completed cycles is the smallest history that tells something.'],
  ]));
  c.push(PB());

  // ===== MODULE 7
  c.push(H1('Module 7: Heart rate (camera)'));
  c.push(H2('7.1 What it is'));
  c.push(P('A "morning heart check": she places her fingertip over the phone\'s rear camera with the flash on for about 20 to 30 seconds, and the app measures her pulse. A small live camera picture shows whether the lens is covered, and a flashlight switch turns the flash on by hand if it did not come on. Morning resting readings are linked to her cycle.'));
  c.push(H2('7.2 How it works (photoplethysmography, PPG)'));
  [
    'Each heartbeat pushes a little more blood into the fingertip, which absorbs more light. With the flash shining through the finger, the **red level of the camera image rises and falls with the pulse**.',
    'Each frame is reduced to the average red and green of its centre (sampling every 4th pixel, for speed).',
    'The app checks the finger covers the lens: the frame must be strongly red with little green; otherwise it asks her to adjust.',
    'The frames are **resampled to an even 30 per second** (phones deliver frames unevenly and drop some) and read in **overlapping 10-second windows**, a new one every 2.5 s.',
    'In each window the rate is found **in two independent ways**: (1) beat by beat: the slow drift is removed, the wave smoothed, peaks found no closer than 0.33 s, and the rate taken from the **median** interval; (2) by frequency: a zero-phase **band-pass filter (0.6 to 3.3 Hz, 36 to 200 a minute)** and the strongest frequency (checking it is not the second harmonic of a slower beat).',
    'A window counts only if **both answers agree within 8%**, the frequency stands out clearly, and the pulse strength is steady and within what a real pulse can be (movement makes it jump). The windows that count must agree with each other; their median is the result.',
    '**Nothing is lost when the finger slips**: only time with the finger in place counts, the clock pauses, and the windows around the slip are skipped. The check ends as soon as the reading is confirmed (at least 20 s), or keeps going up to 45 s. If the app goes to the background the camera is released and the measurement continues on return.',
    'Result shown with context: about 60 to 100 bpm is the usual adult resting range.',
    '**Cycle link**: resting heart rate usually rises by a few beats after ovulation. With at least 3 resting readings before and after ovulation, a rise of 1.5 bpm or more supports that ovulation happened.',
    '**Gentle anaemia hint**: if her last three resting readings are at least 10 bpm above her usual level (needs 7+ readings), and she recently logged tiredness or had a period longer than 7 days, the app suggests checking haemoglobin.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('7.3 Why, alternatives and cost'));
  c.push(table(['Choice', 'Why', 'Alternative and why not'], [
    ['Phone camera PPG', 'Every smartphone has a camera and flash; no device to buy; works offline.', 'Smartwatch or pulse oximeter: more accurate, but costs money most users in Pakistan will not spend.'],
    ['Classic signal processing, two methods that must agree', 'Explainable, fast (about 6 ms per analysis), validated against ECG on 1,926 real recordings.', 'A deep-learning PPG model: needs training data and more processing, for little gain at rest.'],
    ['Median interval', 'Robust to a missed or extra beat.', 'Counting peaks per minute: one error changes the result a lot.'],
    ['Refuse rather than guess', 'A wrong number is worse than "please try again".', 'Always showing a number: on a bad recording it would often be wrong.'],
  ], [2300, 3600, 3738]));
  c.push(P('**Cost: none.** Without it, Femora would have no physical measurement at all, and no way to support ovulation detection or the anaemia hint.'));
  c.push(H2('7.4 Known limitations (be honest)'));
  [
    '**Not a medical device.** Checked against ECG on a public dataset of 1,926 fingertip recordings (BUT PPG, 2 phones, 50 people), not in a clinical study on our users. Present it as a wellness check.',
    'On a 10-second recording it answers only when the pulse is clear (about half of clean recordings); in the app the longer measurement gives it many windows to work with.',
    'Accuracy depends on finger pressure, movement, cold fingers and lighting.',
    'The ovulation and anaemia rules are heuristics based on known physiology, not validated thresholds.',
    'Needs the camera permission; does not work on phones without a rear flash.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('7.5 Panel questions and answers'));
  c.push(...qa([
    ['How can a camera measure heart rate?', 'Blood absorbs light. With the flash shining through her fingertip, each heartbeat makes the image slightly darker red. We track that red signal over time and count the beats. This is called photoplethysmography, the same principle as a pulse oximeter.'],
    ['How accurate is it?', 'We checked it against ECG on a public dataset (BUT PPG, PhysioNet: 1,926 fingertip recordings from 50 people on two phones). On recordings with a readable pulse the average error is 1.6 beats a minute, 97% within 5 and 100% within 10. Our first version was 3.2 and 84%. It is still a wellness check, not a medical device.'],
    ['What if the recording is bad?', 'It says so and asks her to try again instead of guessing. Two independent methods must agree, the pulse strength must be steady, and several 10-second windows must agree. On bad recordings this cut confident wrong answers sharply (from 44% of answers to 23%, almost all on recordings that people could not read either).'],
    ['What happens if her finger slips?', 'The clock pauses, a message asks her to put it back, and nothing measured so far is lost; only the few seconds around the slip are skipped.'],
    ['What if the flash does not turn on?', 'The measurement still runs. She sees "the flash is off" and a flashlight switch to turn it on by hand; if the phone refuses, she is told to sit near a bright light.'],
    ['How do you know the camera is covered?', 'Each frame must be strongly red with little green (light through skin). She also sees a small live camera picture, which should be evenly red.'],
    ['Why use the median interval?', 'If one beat is missed or a false peak appears, the median ignores it, whereas an average would be pulled off.'],
    ['Why link heart rate to the cycle?', 'Research shows resting heart rate rises by a few beats in the luteal phase after ovulation. Seeing that rise supports that ovulation happened, which matters for PCOS, where ovulation may not occur.'],
    ['Is the anaemia hint a diagnosis?', 'No. It is a gentle suggestion to check haemoglobin when her resting rate is clearly above her usual level and she reports tiredness or heavy periods. Anaemia is common among women in Pakistan.'],
    ['Why not use a smartwatch?', 'Most of our users do not have one. Every phone has a camera and flash.'],
  ]));
  c.push(PB());

  // ===== MODULE 8
  c.push(H1('Module 8: PDF health report'));
  c.push(H2('8.1 What it is'));
  c.push(P('One tap creates a professional health report she can **preview, save, print or share** (WhatsApp, email). It is designed to look like a clinical report a doctor is used to reading.'));
  c.push(H2('8.2 What is in it'));
  [
    'Her details: name, age, height, weight, BMI, interests.',
    'Cycle summary and a bar chart of her latest cycle lengths.',
    'Lab-style result tables (test, result, reference, flag) for PCOS risk, breast risk, ultrasound result and heart rate.',
    'The ultrasound heatmap image (if she did a scan).',
    'Lines over the last 30 days for logged values (mood, sleep, stress, energy).',
    'Explained medical reports, and a clear disclaimer: "Nothing here replaces an examination, imaging or tests ordered by a doctor."',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('8.3 How it works, and why'));
  c.push(P('Built entirely on the phone with the **pdf** and **printing** Flutter packages: the report is drawn as vector graphics, then shown with the system print/share sheet. Nothing is uploaded to create it. A **demo mode** with clearly marked sample data lets us show the report without entering anything.'));
  c.push(table(['Alternative', 'Why not'], [
    ['Generate the PDF on the server', 'Her data would have to leave the phone, and it would need a connection.'],
    ['Screenshot of the app', 'Not professional, hard to read, cannot be printed nicely.'],
    ['Plain-text summary only', 'Doctors scan tables faster; a PDF can be printed for a file.'],
  ], [3000, 6638]));
  c.push(P('**Cost: none.** Without it, she would have to explain months of data from memory in a short appointment.'));
  c.push(H2('8.4 Known limitations'));
  [
    'The report is in English (what doctors read fastest). **Urdu text she typed (for example her name) now prints correctly**: an Urdu font (Noto Naskh Arabic) is embedded and Urdu words are written right to left.',
    'Once shared, the PDF is outside Femora\'s control (as with any document she sends).',
    'Not a medical record; it is self-reported data plus screening results.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('8.5 Panel questions and answers'));
  c.push(...qa([
    ['Is the report generated on the server?', 'No. It is built on her phone with the pdf package, so her data does not need to leave the phone to create it.'],
    ['Why is it in English?', 'Clinical notes in Pakistan are written in English, so doctors read English reports fastest. Anything she typed in Urdu, such as her name, still prints correctly in Urdu script.'],
    ['Is this a medical record?', 'No. It is her own logs and Femora\'s screening results, with a clear disclaimer that it does not replace an examination or tests.'],
    ['What if she shares it by mistake?', 'Sharing is always her own action through the phone\'s share sheet; Femora never sends it anywhere by itself.'],
  ]));
  c.push(PB());

  // ===== MODULE 9
  c.push(H1('Module 9: Show my doctor (QR code)'));
  c.push(H2('9.1 What it is'));
  c.push(P('The doctor scans a QR code on her screen with **any phone camera**, and the report opens on the doctor\'s phone. No app, no account and no upload are needed.'));
  c.push(H2('9.2 How it works'));
  [
    'The report\'s content (the same numbers and notes as the PDF) is turned into compact JSON, **compressed with zlib** and encoded as base64url text.',
    'That text goes into a link: https://femora.web.app/#r=<data>. The data sits **after the # sign**, and a browser **never sends the part after # to any server**.',
    'femora.web.app is a fixed web page (doctor_view/index.html) that only unpacks the data and draws the report on the doctor\'s phone. Nothing is uploaded and nothing is stored.',
    'Dates are stored as whole days relative to the report date, to keep the code small. A QR code much above about 1,700 characters becomes too dense to scan from a screen, so the least important parts (daily charts, then log patterns) are dropped first when a report is very full.',
    'A short plain-text summary for the doctor is always in English and kept compact.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('9.3 Why this design, and alternatives'));
  c.push(table(['Alternative', 'Why not'], [
    ['Upload the report and put a link in the QR', 'Her health data would sit on a server, needing storage, access control and deletion. Our design stores nothing.'],
    ['A doctor app', 'Doctors will not install an app for one patient.'],
    ['Send the PDF on WhatsApp', 'Still possible (Module 8), but needs the doctor\'s number; a QR works face to face in seconds.'],
  ], [3200, 6438]));
  c.push(P('**Cost: none** (the page is a static file on free hosting). Without it, sharing would mean exchanging phone numbers or printing.'));
  c.push(H2('9.4 Known limitations'));
  [
    '**Anyone who scans or photographs the QR can read the report.** There is no password or expiry, because nothing is stored on a server to expire. She should only show it to her doctor.',
    'Very full reports lose their least important parts to fit in the QR.',
    'The doctor needs an internet connection once to load the web page (the data itself is in the QR).',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('9.5 Panel questions and answers'));
  c.push(...qa([
    ['Where is the report stored when the doctor scans it?', 'Nowhere. The whole report is inside the QR code, after the # in the link. Browsers never send that part to a server; the web page just unpacks it on the doctor\'s phone.'],
    ['How does so much data fit in a QR code?', 'It is compact JSON compressed with zlib, with dates stored as small numbers. If it is still too large, the least important parts are dropped first.'],
    ['Is it secure?', 'Nothing is uploaded or stored, so there is nothing to hack on a server. The trade-off is that anyone who scans the code can read it, like a printed report, so she shows it only to her doctor.'],
    ['Why not just send a PDF?', 'She can (Module 8). The QR works face to face in seconds without sharing phone numbers.'],
    ['Why is the summary in English?', 'Clinical notes in Pakistan are written in English, so doctors read it fastest.'],
  ]));
  c.push(PB());

  // ===== MODULE 10
  c.push(H1('Module 10: Reminders'));
  c.push(H2('10.1 What it is'));
  c.push(P('Notifications on her phone for: **period coming up** (on the day or 1 to 3 days before), **fertile window starting**, **estimated ovulation day**, **daily log** ("How are you feeling today?") at a time she chooses, **medicines** at times she sets, and the **monthly breast self-exam**.'));
  c.push(H2('10.2 How it works'));
  [
    'A pure function works out which reminders should exist from her settings and the cycle predictions; it is unit-tested.',
    'flutter_local_notifications schedules them on the phone (with the timezone package for correct local times). **Nothing is sent from any server.**',
    'Whenever she logs a period or her data loads, the reminders are recalculated, so they follow her actual cycle.',
    'No period predictions are scheduled while a period is overdue, to avoid wrong alerts.',
    'Turning a reminder on first asks for notification permission. Femora **only reminds about medicines she enters**; it never suggests medicines or doses.',
    'Delete all my data also erases every reminder and setting.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('10.3 Why, alternatives and cost'));
  c.push(table(['Choice', 'Why', 'Alternative and why not'], [
    ['Local notifications', 'Work offline, free, private, no server needed.', 'Push notifications (Firebase Cloud Messaging): need a server to know her cycle dates, a privacy cost for no benefit.'],
    ['Recalculated from predictions', 'Always matches her latest cycle.', 'Fixed monthly reminders: wrong for anyone whose cycle is not exactly regular.'],
  ], [2400, 3500, 3738]));
  c.push(P('**Cost: none.** Without reminders, users forget to log, which weakens every other module, and forget medicines and self-exams.'));
  c.push(H2('10.4 Known limitations'));
  [
    '**Private on the lock screen** (fixed): the lock screen shows only that Femora has a notification, not its text, so someone holding her phone does not read "Period coming up".',
    'Reminder text is English-only, pending Urdu review.',
    'Some phone makers stop scheduled notifications to save battery. The Reminders screen now shows a tip to allow Femora in battery settings.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('10.5 Panel questions and answers'));
  c.push(...qa([
    ['Do reminders need the internet or a server?', 'No. They are scheduled on her phone with local notifications; no server knows her cycle dates.'],
    ['How do reminders know when her period is coming?', 'They are calculated from the cycle model\'s prediction and recalculated every time she logs a period.'],
    ['What happens if her period is late?', 'Period predictions pause while it is overdue, so she does not get misleading alerts.'],
    ['Does Femora recommend medicines?', 'No. It only reminds her about medicines she enters herself, at the times she chooses.'],
    ['Could someone else see her reminders?', 'Not on the lock screen: Femora\'s notifications are marked private, so it shows only that there is a notification. Once the phone is unlocked they are visible, as with any app.'],
  ]));
  c.push(PB());

  // ===== tested in the app
  require('./section_b_demo.js')(c, { P, H1, H2, B, N, PB, table, gap, box, qa });

  // ===== problems and fixes
  require('./section_fixes.js').partB(c, { P, H1, H2, B, PB, table, gap, qa });

  // ===== cheat sheet
  c.push(H1('Quick revision sheet'));
  c.push(table(['Fact', 'Value'], [
    ['Where Part B runs', 'On the phone; no AI service, no server call (except loading the doctor\'s web page)'],
    ['Next-step order', 'Red flags → suspicious scan → cycle warning → high PCOS → log today → self-exam → log period → first check → all caught up'],
    ['Hormone curves', 'Textbook pattern for her cycle length; illustrative, not measured'],
    ['Hormone insight minimums', '5 logged days per phase; 10 logged days in 60 for "persistent"'],
    ['Trends', '7, 30 or 90 days (30 default); notes after 5 logged days; sleep guideline 7 to 9 hours'],
    ['Prediction analytics', 'Walk-forward replay of her own cycles; needs 3 completed cycles'],
    ['Cycle model accuracy', '80% within 3 days overall (67% day one, 83% after 6+ cycles); MAE 2.25 days; 1,665 cycles, 159 women'],
    ['Heart rate', 'Camera PPG; 10-s windows; beat count + band-pass frequency must agree within 8%; 20 to 45 s; 40 to 180 bpm'],
    ['Heart rate accuracy', 'Against ECG, 1,926 real recordings (BUT PPG): 1.6 bpm average error, 97% within 5 (first version 3.2, 84%)'],
    ['Ovulation support', 'Resting rate at least 1.5 bpm higher after ovulation (3+ readings each side)'],
    ['Anaemia hint', 'Last 3 resting readings at least 10 bpm above usual (7+ readings) plus tiredness or a period over 7 days'],
    ['PDF', 'pdf + printing packages, on the phone; English, with Urdu text printed in Noto Naskh'],
    ['QR', 'JSON → zlib → base64url after the # of femora.web.app; never uploaded; about 1,700 characters max'],
    ['Reminders', 'Local notifications: period, fertile window, ovulation, daily log, medicines, self-exam'],
    ['Calendar rules', 'Predictions pause when late; past months show only logged periods; colours from today onwards'],
    ['Learning demo', 'Add 24-day cycles: 29 → 27 → 26 → 25 days; ovulation 17 → 15 → 14 → 13 Dec'],
    ['Biggest open items', 'Clinical validation of heuristics, Urdu in the cards, QR PIN, heart rate tested on our own users'],
  ], [3000, 6638]));
};
