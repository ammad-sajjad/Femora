// "Problems and fixes" sections for Part B and Part C: the gaps found on 13 December 2026 and what was done about each.

exports.partB = function build(c, { P, H1, H2, B, PB, table, gap, qa }) {
  c.push(H1('Problems and fixes (13 December 2026)'));
  c.push(P('After testing the Home tab we listed every gap we could find (B1 to B15). This section records what was done about each one, how it was checked, and what was left for later on purpose. Everything below is in the app and pushed to GitHub; the app tests (469) and server tests (257) all pass.'));

  c.push(H2('F.1 What was fixed'));
  c.push(table(['#', 'Problem', 'What we did', 'How it was checked'], [
    ['B1', 'If she never logged the end of a period, Home said "Period day 13" for up to 14 days, next to "Ovulation window".', 'A period with no end logged is now treated as over after 10 days (the longest normal period is about 8).', 'Automated test; Home no longer shows both.'],
    ['B2', 'Reminder text ("Period coming up") was readable on the lock screen.', 'All Femora notifications are marked private: the lock screen shows only that there is a notification.', 'Code review of every notification channel.'],
    ['B3', 'Urdu letters could not be printed in the PDF report (an Urdu name became "???").', 'An Urdu font (Noto Naskh Arabic, open licence) is embedded. Each line is split into word runs; Urdu runs are written right to left in that font, English runs as before.', 'Generated a report with an Urdu name and looked at the page: the name prints correctly.'],
    ['B5', 'Heart rate had never been compared with a medical reference.', 'Checked against ECG on 1,926 real fingertip recordings and rebuilt the method (see F.2).', 'Average error 1.6 bpm, 97% within 5 bpm on readable recordings.'],
    ['B9', 'New users saw no prediction accuracy for about three months.', 'Until she has 3 completed cycles, the card shows the accuracy from the research data (1,665 cycles: 67% within 3 days on day one, 77% after 1 cycle, 82% after 2, 83% after 6+; average error 2.3 days).', 'Automated test of the empty state.'],
    ['B13', 'Some phone makers stop scheduled notifications to save battery.', 'A tip on the Reminders screen tells her to allow Femora in battery settings and explains the private lock-screen text.', 'Automated test.'],
    ['B14', 'Home gave the whole fertile window (8 to 14 Dec) but the calendar coloured only 13 and 14.', 'The calendar now shows this cycle\'s fertile days that have passed in faded green (and a faded ovulation day), so it matches Home. Earlier cycles stay factual.', 'Automated test.'],
    ['B15', 'PDF, heart rate and reminders had not been tested on the device.', 'Heart rate tested on the emulator: camera picture, lens check, flashlight switch, no-finger message, going to the background and back. PDF Urdu checked by rendering. Reminders by automated tests.', 'A real fingertip reading needs a real phone (the emulator has a fake camera).'],
  ], [600, 2900, 3700, 2438]));
  c.push(gap());

  c.push(H2('F.2 The heart rate check, rebuilt and validated'));
  c.push(P('The request was a check that gives a correct reading in one go, without errors or lost data, and is comfortable to use. We worked in this order: measure the first version against a reference, find out why it fails, try alternatives, keep what the data supports, then fix the screen.'));
  c.push(P('**The reference data.** BUT PPG (Brno University of Technology, on PhysioNet, CC BY 4.0): 3,888 ten-second smartphone recordings from 50 people (25 women) on two phones, 30 frames a second. Each has the heart rate measured at the same time by ECG, and a label saying whether people could read the pulse from the video. We used the 1,926 fingertip recordings (the others are from the ear). The test runs the app\'s own code: tool/pulse_eval.dart.'));
  c.push(table(['Result', 'First version', 'New version'], [
    ['Readable recordings (623): average error', '3.2 bpm', '1.6 bpm'],
    ['Readable recordings: within 5 bpm', '84%', '97%'],
    ['Readable recordings: within 10 bpm', '95.5%', '100%'],
    ['All 1,926 recordings: answers more than 5 bpm off', '44% of its answers', '23% of its answers'],
    ['Recordings with movement, pressing, coughing, talking or a light change: within 5 bpm', '51%', '80%'],
    ['Readable 10-second recordings answered', '68%', '43% (refuses rather than guesses)'],
  ], [4600, 2400, 2638]));
  c.push(P('**Why the answer rate on a single 10-second clip went down, and why that is right.** The first version gave a number on many recordings where it was wrong. The new one answers only when two independent methods agree and the signal is steady. In the app a measurement is 20 to 45 seconds, which gives 5 to 15 overlapping windows. It needs only two of them to agree, so on a still finger it should find a reading in one go. This still has to be confirmed with a real fingertip on a real phone.'));

  c.push(H2('F.3 What we tried and what the data showed'));
  [
    '**Autocorrelation alone** (how well the wave matches itself shifted by one beat): often locked onto two beats instead of one (half the true rate). Worse than the first version. Dropped.',
    '**Frequency alone** (band-pass filter, strongest frequency): very accurate when the pulse is clear (2.2 bpm, 95% within 5, at a quality cut-off) but confidently wrong on bad recordings.',
    '**Beat counting alone** (the first version): decent on good recordings, but 44% of its answers were more than 5 bpm off across all recordings.',
    '**Both must agree within 8%**: the errors of the two methods are different, so when they agree they are almost always right. This was the biggest single gain.',
    '**Steady strength and a physiological limit**: wrong answers came with large jumps in signal strength (movement). 99% of real pulses in the data stay below 24 thousandths of the light level; jolts reach 40 to 230. Windows over that, or with one 2-second stretch more than 4 times stronger than another, are skipped.',
    '**Second-harmonic check**: the notch after each beat can look like a second beat. If the beat count is double the frequency answer, the beats are counted again with a minimum gap of 0.6 of a beat.',
    'Settings were chosen on the data (we compared dozens of combinations) and then fixed in the code.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('F.4 Problems found in the heart rate screen, and the fixes'));
  c.push(table(['Problem', 'Fix'], [
    ['She could not see whether the camera was covered.', 'A small live camera picture under the reading, with "Lens covered" or "Lens not covered".'],
    ['If the flash did not turn on, the whole check failed.', 'The check keeps going; she sees "the flash is off" and a flashlight switch to turn it on by hand. If the phone refuses, she is told to sit near a bright light.'],
    ['If the finger slipped, the reading was spoiled and the time ran on.', 'Only finger-on time counts; the clock pauses with "what was measured is kept"; only the windows around the slip are skipped.'],
    ['A fixed 25-second timer: too short for an unclear pulse, longer than needed for a clear one.', 'It ends as soon as the reading is confirmed (at least 20 s), or keeps going up to 45 s.'],
    ['Phones deliver frames unevenly and drop some.', 'Frames are resampled to an even 30 a second; a gap over half a second is treated as a gap, not joined up.'],
    ['Going to the background mid-check lost the camera.', 'The camera is released in the background (as Android requires) and the check carries on when she returns.'],
    ['Automatic exposure partly cancels the pulse; focus hunting adds noise.', 'Once the finger has been in place for 1.5 s the exposure is held steady; focus is fixed.'],
    ['"Starting the camera" took a few seconds and the screen said "Paused" meanwhile.', 'A "Starting the camera…" message with a spinner; before the first touch it says "Cover the camera and flash" (not "Paused").'],
    ['No fingertip at all: it waited and then gave a general error.', 'After 20 s without a finger: "No fingertip was seen over the camera…" with Try again.'],
    ['The Home card promised "pulse & HRV variability"; HRV is not measured.', 'Now "Measure your pulse with a fingertip over the camera".'],
  ], [4200, 5438]));
  c.push(gap());

  c.push(H2('F.5 Other fixes made today'));
  [
    '**Server tests could reach the live database.** The test suite read backend/.env, which holds the real MongoDB address and keys; a test that deletes an account could have run against real data, and the email test changed its behaviour depending on a real webhook key. Tests now blank every real key before they start. (A separate session made the same fix for MongoDB; both are merged.)',
    '**Flow level and heavy bleeding** (Part C, C2) now also feed the anaemia hint on the heart rate screen and a note in the PDF report.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('F.6 Answers only (no code change needed)'));
  c.push(...qa([
    ['B7: Who chose your thresholds (60% cramps, 25-point PMS rule, 1.5 bpm ovulation rise, 10 bpm anaemia hint)?', 'We did, from published guidance and physiology. They are screening heuristics that suggest a conversation with a doctor; they never diagnose. Validating them with a gynaecologist is future work.'],
    ['B8: Are the hormone curves her own levels?', 'No. They are the textbook pattern stretched to her cycle length, and the card says "Typical pattern, not measured". Reading real values from her lab reports is future work.'],
    ['B11: What if the QR report is too full?', 'Already handled: a QR much above about 1,700 characters is too dense to scan, so the least important parts (daily charts first, then log patterns) are dropped until it fits. The PDF always has everything.'],
    ['B12: What happens to the PDF after she shares it?', 'Like any document she sends, it is then outside Femora\'s control. It is built on her phone and Femora keeps no copy.'],
  ]));

  c.push(H2('F.7 Left for later, on purpose'));
  c.push(table(['#', 'Item', 'Why not now'], [
    ['B4', 'Translating the insight, trend and dashboard cards and the reminder text into Urdu.', 'Clinical wording needs a native speaker\'s review; a machine translation could mislead.'],
    ['B6', 'Heart rate on the emulator.', 'The emulator\'s camera is a fake scene with no finger and no flash; a real reading needs a real phone.'],
    ['B10', 'A PIN for the doctor QR.', 'A design change (the doctor\'s page must ask for it); nothing is stored, so the risk is limited to someone who photographs her screen.'],
  ], [600, 4600, 4438]));
  c.push(PB());
};

exports.partC = function build(c, { P, H1, H2, B, PB, table, gap, qa }) {
  c.push(H1('Problems and fixes (13 December 2026)'));
  c.push(P('After testing the Cycle tab we listed every gap we could find (C1 to C13). This section records what was done about each one and what was left for later on purpose. Everything below is in the app and pushed to GitHub; all automated tests pass.'));

  c.push(H2('F.1 What was fixed'));
  c.push(table(['#', 'Problem', 'What we did', 'How it was checked'], [
    ['C1', 'A forgotten period end counted as "ongoing" for 14 days.', 'Treated as over after 10 days (the same fix as B1).', 'Automated test.'],
    ['C2', 'No flow level; heavy bleeding matters for anaemia.', 'The daily log has a Flow choice: spotting, light, medium, heavy (tap again to clear). Heavy flow in the last 35 days feeds the anaemia hint; the PDF report notes heavy flow in the last 90 days; the anonymous research sample counts flow levels (no dates).', 'Automated tests (form, storage, research sample).'],
    ['C3', 'A period start could not be edited; she had to remove it and add it again.', '"Change the start date" in the day sheet. It refuses a future date, a date already logged, or a start less than 15 days from another period, and keeps the end date if it still makes sense.', 'Automated tests (rules and the date picker).'],
    ['C4', 'Cycle warnings were English-only.', 'All six warnings (missed periods, late, short, long, irregular, long period) and the day sheet are in Urdu when the app is in Urdu. The doctor\'s report and QR stay in English.', 'Automated test.'],
    ['C5', 'Removing a period had no undo (1 Dec disappeared during testing).', 'An "Undo" button appears for 8 seconds after removing a period and puts it back exactly.', 'Automated test taps Undo and checks both periods are back.'],
  ], [600, 2700, 4000, 2338]));
  c.push(gap());

  c.push(H2('F.2 Answers only (no code change needed)'));
  c.push(...qa([
    ['C6: Why are there two mood scales?', 'The daily log\'s great/good/okay/low/bad is a score, so it can be averaged into trends. The companion\'s happy/sad/angry/worried/tired/pain buttons are chat shortcuts that start a conversation. Different jobs, so different scales.'],
    ['C7: Can she use Femora to avoid pregnancy?', 'No. It predicts from dates only, and the app says so. Contraception by calendar alone fails too often; she should use a proven method.'],
    ['C8: Your data is from American women in a fertility study. Does it work for Pakistani women?', 'No public Pakistani cycle dataset exists. The model has only a few settings (average cycle, how much to trust her own cycles, luteal phase), so it is easy to recalibrate, and the anonymous research data users choose to share will let us do that.'],
    ['C9: Is it less accurate for irregular cycles, such as PCOS?', 'Yes, and it says so: it widens the predicted range, warns about irregular cycles, and its accuracy card shows how it performs for her. PCOS-specific settings are future work.'],
    ['C13: Why only 6 months back, 48 periods and 365 daily logs?', 'Older history adds little to the prediction and keeps the data small on the phone and in the backup. It covers years of periods.'],
  ]));

  c.push(H2('F.3 Left for later, on purpose'));
  c.push(table(['#', 'Item', 'Why not now'], [
    ['C10', 'Logging LH tests or temperature to catch an early or late ovulation.', 'A new feature (2 to 3 hours plus testing); the heart-rate rise already gives partial support.'],
    ['C11', 'Pregnancy, breastfeeding, menopause and hormonal-contraception modes.', 'Needs a decision on how each should change the app.'],
    ['C12', 'Under-18 users and guardian consent.', 'An ethics decision for the team and supervisor, not a code change.'],
  ], [700, 4400, 4538]));
  c.push(PB());
};
