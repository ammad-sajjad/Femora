// Part B: what live testing on 13 Dec 2026 showed, the calendar explained, and the learning demo.
module.exports = function build(c, { P, H1, H2, B, N, PB, table, gap, box, qa }) {
  c.push(H1('Tested in the app: the calendar, the dashboard and the learning demo'));
  c.push(P('This section records what we checked on the emulator on 13 December 2026, how to read each colour on the calendar and Home screen, and a live demo that proves the cycle prediction learns from her own cycles. (The fixes made after this testing are listed in the "Problems and fixes" section.)'));

  c.push(H2('T.1 A month in Femora, from her side'));
  [
    '**Day 1**: Cycle tab → "My period started today" (or "It started on another day", up to 6 months back). This is the only required input.',
    '**During the period**: nothing required. Optionally log flow, mood, symptoms, sleep, stress and energy (Quick Log on Home).',
    '**The day it stops**: "My period ended today" (or "It ended on another day"). This teaches the app her period length. If she forgets, the app assumes her usual length.',
    '**Rest of the month**: optional daily logging. Home shows her phase; reminders (if on) announce the fertile window, ovulation and the coming period.',
    '**Next period**: "My period started today" again. Now the app knows a real cycle length and learns from it.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('T.2 Reading the calendar'));
  c.push(P('Example: period logged 1 to 5 December, first cycle (no history), today is 13 December.'));
  c.push(table(['Days', 'Look', 'Meaning'], [
    ['1-5 Dec', 'Dark red, filled', 'Period she logged'],
    ['6-12 Dec', 'No colour', 'Follicular phase: estrogen rising, an egg maturing'],
    ['13 Dec', 'Ring', 'Today'],
    ['13-18 Dec', 'Light green', 'Fertile window (only today onwards is coloured)'],
    ['17 Dec', 'Dark green', 'Estimated ovulation day'],
    ['19-29 Dec', 'No colour', 'Luteal phase: progesterone high; PMS near the end'],
    ['30-31 Dec', 'Pink outline', 'Expected next period (continues into January)'],
  ], [1800, 2200, 5638]));
  c.push(gap());
  c.push(H2('T.3 How the dates are calculated'));
  [
    '**Cycle length**: her average, pulled towards the population average of 29.3 days: (n × her average + 1.07 × 29.3) ÷ (n + 1.07), where n is the number of completed cycles. With no history it is 29.',
    '**Next period** = last period start + cycle length.',
    '**Ovulation** = next period − 13 days (the phase after ovulation is fairly constant).',
    '**Fertile window** = 5 days before ovulation to 1 day after (sperm survive about 5 days, the egg about 1). Always 7 days; it moves, it does not shrink.',
    '**Period length** is learned the same way from the end dates she logs (about 5 days by default).',
    'The **end date of a period does not move ovulation**: ovulation is counted backwards from the next period.',
  ].forEach((t) => c.push(B(t)));
  c.push(table(['Her usual cycle', 'Ovulation (start 1 Dec)', 'Fertile window', 'Next period'], [
    ['24 days', '12 Dec', '7-13 Dec', '25 Dec'],
    ['26 days', '14 Dec', '9-15 Dec', '27 Dec'],
    ['29 days (average)', '17 Dec', '12-18 Dec', '30 Dec'],
    ['35 days', '23 Dec', '18-24 Dec', '5 Jan'],
  ], [2400, 2600, 2300, 2338]));

  c.push(H2('T.4 Three display rules (and why)'));
  c.push(table(['Rule', 'What she sees', 'Why'], [
    ['Predictions pause when a period is late', 'After the expected date passes with no new period: no fertile, ovulation or expected days, and a "Your period is X days later than expected" card', 'Any prediction is likely wrong then, and could hide a pregnancy. They return as soon as she logs the next period.'],
    ['Past months show only what she logged', 'November shows her period days, never a green ovulation day', 'Her history stays factual; a guess about the past could be mistaken for a fact.'],
    ['Only today onwards is coloured', 'Home says "Fertile window 8 Dec to 14 Dec"; on 13 Dec the calendar colours only 13 and 14', 'Home states the whole window; the calendar marks the days she can still plan for. Both come from the same prediction.'],
  ], [2500, 3700, 3438]));

  c.push(H2('T.5 Live demo: the prediction learns from her'));
  c.push(P('Pretend she has 24-day cycles. Start with only 1 December logged, then add earlier periods with "It started on another day". Each one moves every date earlier.'));
  c.push(table(['Step', 'Logged', 'Cycle length used', 'Ovulation', 'Next period'], [
    ['Start', '1 Dec only', '29 (average)', '17 Dec', '30 Dec'],
    ['Test 1', '+ 7 Nov', '27', '15 Dec', '28 Dec'],
    ['Test 2', '+ 14 Oct', '26', '14 Dec', '27 Dec'],
    ['Test 3', '+ 20 Sep', '25', '13 Dec', '26 Dec'],
    ['6+ cycles', '...', 'about 24', 'about 12 Dec', 'about 25 Dec'],
  ], [1400, 1900, 2200, 2000, 2138]));
  c.push(gap());
  c.push(P('All three steps matched these numbers on the emulator. It does not jump straight to 24 because one or two short cycles can be a fluke (stress, illness, travel); it trusts her own data more with every cycle. After three completed cycles, the Health dashboard also shows prediction accuracy for her.'));
  c.push(box('Demo script for the panel (1 minute)', [
    '1. "A new user: Femora assumes the average 29-day cycle, so ovulation is 17 December."',
    '2. Add one earlier period 24 days before: "She has short cycles; the prediction moves to 27 days, ovulation 15 December."',
    '3. Add two more: "26, then 25 days. It learns gradually, so one odd month does not throw it off."',
    '4. "Tested on 1,665 real cycles, it is within 3 days about 80% of the time."',
  ]));
  c.push(gap());

  c.push(H2('T.6 What testing found and fixed'));
  c.push(table(['Found', 'Status'], [
    ['Home result "High · ..." was cut off by the Elevated badge', 'FIXED: the badge moved beside "PCOS risk"; the line now reads "High · 60%"'],
    ['If she never logs the end of a period, Home says "Period day 13" for up to 14 days (while also showing "Ovulation window")', 'FIXED: a period with no end logged is treated as over after 10 days'],
    ['Removing the wrong period in "Your cycles" makes the app treat her as late (no predictions)', 'Correct behaviour. FIXED: an Undo button now appears for 8 seconds after removing a period'],
    ['PCOS on Home is the result of the PCOS questionnaire, not of the calendar', 'Correct; the new "Has a doctor confirmed PCOS?" question is on the PCOS result screen'],
    ['Privacy message appeared once after sign-in, with both switches on', 'Working as designed'],
  ], [5200, 4438]));

  c.push(H2('T.7 Panel questions from testing'));
  c.push(...qa([
    ['Why does the calendar go blank when her period is late?', 'On purpose. Once a period is overdue, any prediction is likely to be wrong and could hide a pregnancy, so Femora stops predicting, shows a gentle late-period note, and starts again when she logs the next period.'],
    ['Why does November show no ovulation day?', 'Past months show only what she logged, so her history stays factual. Predictions are for today and the future, when they are useful.'],
    ['Home says the fertile window is 8 to 14 December but the calendar only colours 13 and 14. Which is right?', 'Both. Home states the whole window. The calendar now also shows the days of this window that have passed, in faded green, so the two match.'],
    ['Is the fertile window the same for every woman?', 'Only in the first month, when there is no history. After that it moves with her own cycle length: earlier for short cycles, later for long ones. It is always 7 days long.'],
    ['Can ovulation come early in one month?', 'Yes. The follicular phase varies most. Femora predicts from dates only, so it corrects the following month. Detecting it as it happens needs LH test strips or temperature; logging those is future work. The heart-rate rise after ovulation partly helps.'],
    ['Does ending her period later change her ovulation date?', 'No. Ovulation is counted 13 days back from the predicted next period; the end date only teaches her period length.'],
    ['How do you show that the model learns?', 'Live: add earlier 24-day cycles and the prediction moves 29 → 27 → 26 → 25 days, with ovulation and the next period moving with it.'],
    ['Why does it not trust her cycles immediately?', 'One unusual month (stress, illness, travel) would throw the prediction off. Weighting her cycles against the average makes it stable for new users and personal for regular ones.'],
  ]));
  c.push(PB());
};
