// Part C: 'Prediction model explained simply', a plain-language revision summary of Module 12.
// Added to the Word document by hand on 13 Dec 2026 and kept here word for word, so regenerating keeps it.
module.exports = function build(c, { P, H1, H2, B, N }) {
  c.push(H1("Prediction model explained simply"));
  c.push(P("A plain-language summary of how Module 12 works, written for revision. Everything here comes from sections 12.2 to 12.5."));
  c.push(H2("1. What the dataset is used for"));
  c.push(P("The dataset (Fehring et al. 2013: 159 women, 1,665 cycles) is a teacher and an exam. It is used once, on a computer. It does not run on the phone."));
  c.push(B("**Teacher:** it taught us a few numbers: 29.3 days (average cycle), 1.07 (trust weight), 3.01 days (usual wobble), 5.24 days (average period), 13 days (ovulation before next period)."));
  c.push(B("**Exam:** we pretended to be the app on real women (\"here are her first 3 cycles, predict the 4th\") and compared with what really happened. This gives the 80% within 3 days result. Test women were never seen in training."));
  c.push(H2("2. Bayesian shrinkage in plain words"));
  c.push(P("Think of guessing a bus ride in a new city. On day one you use what everyone says (30 minutes). After one ride of 24 minutes you guess about 27, because one ride could be a fluke. After six rides averaging 24 you trust yourself and guess 24 or 25. Femora does the same with cycle length: start with the average woman and slowly switch to her own pattern, so one unusual month cannot fool it."));
  c.push(P("Formula: predicted cycle length = (n × her average + 1.07 × 29.3) ÷ (n + 1.07), where n is the number of cycles she has logged."));
  c.push(B("**n = 0:** 100% average woman (29 days)."));
  c.push(B("**n = 1:** about half and half."));
  c.push(B("**n = 6:** about 85% her own pattern."));
  c.push(H2("3. The two constants that are easy to mix up"));
  c.push(B("**1.07 (the trust dial):** think of votes. The average woman gets 1.07 votes and each logged cycle gets 1 vote. Too high (e.g. 10) and the app is stubborn and learns her too slowly. Too low (e.g. 0.1) and one odd cycle throws it off. The script tried many values and kept the one with the smallest errors, which was 1.07. It was chosen by the data, not guessed."));
  c.push(B("**3.01 days (the usual wobble):** even a regular woman is not exact (28, 30, 27, 31). 3.01 days is how much one woman's cycles typically bounce around her own average. It sets the width of the \"expected between\" range: ± 1.28 × spread, at least ± 2 days. A new user gets about ± 4 days. Once she has logged cycles, her own wobble replaces it: steady women get a narrow range, irregular women a wider one."));
  c.push(B("**Not the same as 3.89:** 3.89 is the spread of all cycles of all women together. 3.01 is one woman around her own average, so it is smaller."));
  c.push(H2("4. Why simple maths and not an AI model"));
  c.push(B("**We tested it and simple won:** Random Forest made bigger errors (2.33 days) than shrinkage (2.25 days)."));
  c.push(B("**Too little data per person:** one woman logs only a few cycles a year, far too few to train an AI model. Shrinkage works from the first cycle."));
  c.push(B("**Explainable:** \"start from the average, move towards your own pattern\" can be said in one sentence. This matters for health."));
  c.push(B("**Private and free:** the maths runs on the phone, so no dates are sent to a server, no model file is needed, and it works offline."));
  c.push(P("Shrinkage is still a statistical model, just a small one. Panel line: \"The simplest model that wins is the right choice.\""));
  c.push(H2("5. How each prediction is made (example)"));
  c.push(P("Last period started 1 December and the predicted cycle is 27 days."));
  c.push(B("**Next period:** 1 December + 27 days = 28 December."));
  c.push(B("**Ovulation:** 13 days before that = 15 December."));
  c.push(B("**Fertile window:** 5 days before ovulation to 1 day after = 10 to 16 December (sperm live about 5 days, the egg about 1 day)."));
  c.push(B("**Expected between:** a range around 28 December, set by her wobble."));
  c.push(H2("Five points to remember"));
  c.push(N("We learned a few numbers from 1,665 real cycles.", 'steps2'));
  c.push(N("The app starts with the average woman and slowly shifts to the user's own pattern.", 'steps2'));
  c.push(N("We tested machine learning and the simple method was slightly better.", 'steps2'));
  c.push(N("Simple maths means offline, private, free and explainable.", 'steps2'));
  c.push(N("About 80% of predictions are within 3 days. It is not contraception.", 'steps2'));
};
