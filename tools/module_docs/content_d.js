// Part D: PCOS tab (modules 13 and 14).
module.exports = function build(c, { P, H1, H2, H3, B, N, PB, table, gap, box, qa }) {
  const { Paragraph, TextRun, AlignmentType, TableOfContents } = require('docx');
  const BERRY = '9B1B4E';

  // Cover
  c.push(new Paragraph({ spacing: { before: 2400, after: 200 }, alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'Femora', bold: true, size: 72, color: BERRY })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new TextRun({ text: 'Module Details, Part D: PCOS Tab', size: 36, bold: true })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 },
    children: [new TextRun({ text: 'Module 13: PCOS questionnaire and result    |    Module 14: PCOS risk model', size: 22, color: '555555' })] }));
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
  c.push(H1('Part D at a glance'));
  c.push(P('PCOS (polycystic ovary syndrome) is one of the most common hormonal conditions in women of reproductive age, and many women do not know they have it. The PCOS tab asks about 2 minutes of questions a woman can answer herself, and a machine-learning model estimates how closely her answers match the pattern seen in women diagnosed with PCOS. It is a **screening and awareness tool, not a diagnosis**: every result tells her that only a doctor can confirm PCOS.'));
  c.push(table(['#', 'Module', 'What it does', 'Made with'], [
    ['13', 'PCOS questionnaire and result', 'Questionnaire (body, cycle, 5 symptoms, lifestyle); result led by Low / Moderate / High with what it means, the model score, the top reasons, guidance cards, a "What if" simulator, and "Has a doctor confirmed PCOS?"', 'Flutter screens; result saved in the encrypted on-phone store; English and Urdu questions'],
    ['14', 'PCOS risk model', 'Turns the answers into a probability (0 to 100%) and finds which answers pushed it up', 'XGBoost with monotonic constraints, trained in Python on 541 women; runs on our FastAPI server (Railway)'],
  ], [500, 2200, 4338, 2600]));
  c.push(gap());
  c.push(box('The one-line story for the panel', [
    '"She answers questions she can answer without any test. An XGBoost model trained on 541 women from 10 hospitals scores her risk (AUC 0.88 on women it never saw), and a doctors\' rule makes sure irregular cycles with acne or excess hair are never called Low. When it says High, about 3 in 4 really had PCOS. It always sends her to a doctor to confirm."',
  ]));
  c.push(PB());

  // ===== MODULE 13
  c.push(H1('Module 13: PCOS questionnaire and result'));
  c.push(H2('13.1 What it is'));
  [
    '**Start card**: "Check Your PCOS Risk", "Start Assessment", about 2 to 3 minutes, and a note that the pill, pregnancy or breastfeeding make the result less reliable. It says only "Our AI model estimates your risk in seconds": no training numbers (such as 541 records) are shown to the user.',
    '**Questionnaire** ("PCOS Risk Check"), in 4 sections:',
  ].forEach((t) => c.push(B(t)));
  [
    '**About you**: age, height (cm), weight (kg); optional waist and hip (inches), "enter both or neither". Age, height and weight are pre-filled from onboarding, so she is not asked twice. A hint under age says it is not used in the score and is kept for her report.',
    '**Your cycle**: regular or irregular (with a hint: "Irregular = cycles shorter than 21 or longer than 35 days, or varying a lot"), and how many days her period lasts (a 1 to 15 stepper, starting at 5).',
    '**Symptoms** in the past 6 months (tap any): weight gain, excess facial or body hair, skin darkening, hair thinning or loss, acne.',
    '**Lifestyle**: "Do you exercise regularly?" (Yes or No). The fast-food question was removed on 13 December 2026 (see Problems and fixes).',
  ].forEach((t) => c.push(B(t, 1)));
  [
    '**Result card**: the percentage and level together (e.g. **"69% • High Risk"**), then what the level means ("About 3 in 4 women with this result in the study had PCOS. Only a doctor can confirm it."), and up to 3 tags showing the answers that raised her risk most (e.g. "BMI 28.1", "Skin Darkening", "Excess Hair Growth").',
    '**Has a doctor confirmed PCOS?**: Yes / No / Not checked yet. Optional; she can change it any time.',
    '**What if I changed something?**: quick wins (exercise regularly, 5% or 10% lighter, all together) and her own sliders, each showing the new estimate.',
    '**Hormonal Trends** chart: textbook LH, FSH and estrogen curves over a 28-day cycle, and how LH typically looks in PCOS. It says clearly that these are textbook shapes, not her measured levels.',
    '**Actionable Guidance** cards. Each one leads somewhere: "See a Specialist" opens Find a doctor (gynaecologists); "Keep Monitoring" and "Track Your Cycle" open the Cycle tab; "Nutrition Adjustments" and "Lifestyle Focus" ask the AI companion for a simple meal or exercise plan.',
    '**Retake**: the questionnaire opens with her previous answers filled in.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('13.2 How it works, step by step'));
  [
    'She fills in the questionnaire. The app checks every number is in range (age 12 to 60, height 120 to 210 cm, weight 25 to 200 kg, waist 15 to 70 in, hip 15 to 80 in), that waist and hip are given together with a believable ratio (0.6 to 1.2), and that the 2 choice questions are answered ("Please answer all required questions").',
    'The app sends the answers to our server (**POST /predict/pcos**) with her Firebase sign-in token. The server checks the ranges again, refuses anything outside them, and allows at most 60 PCOS checks a minute from one address.',
    'The server works out **BMI** = weight ÷ height² and the **waist-to-hip ratio** (if she skipped the tape measure, it uses 0.89, the middle value in the training data).',
    'The XGBoost model (Module 14) returns a probability, and the server turns it into a level: **Low under 30%, Medium 30 to 60%, High 60% and over**. **Two-signs rule**: if she has irregular cycles plus excess hair, acne or hair loss (two of the three Rotterdam criteria doctors use), a Low is raised to Moderate and the app says why.',
    'The server finds which answers pushed her risk up (SHAP values, see 14.4) and returns the top 3 as tags, plus guidance cards chosen by rules and the disclaimer.',
    'The phone saves the result **with her answers** (date, percent, level, BMI, reasons, answers) in the encrypted store, so it is still there after the app restarts.',
    'The result then appears in other places: the Home screen (a High result suggests seeing a gynaecologist), **Panel 1 of the PDF report**, the doctor QR summary, and the AI companion can explain it.',
  ].forEach((t) => c.push(N(t)));

  c.push(H2('13.3 Guidance rules'));
  c.push(table(['When', 'Card', 'What it says (short)'], [
    ['High risk', 'See a Specialist', 'A gynaecologist can confirm with an ultrasound and hormone blood tests (LH, FSH, AMH, testosterone)'],
    ['Medium risk', 'Keep Monitoring', 'Track your cycles for 2 to 3 months and see a doctor if they stay irregular'],
    ['BMI 25 or more, or weight gain', 'Nutrition Adjustments', 'High-fibre, low-glycaemic food and lean protein to steady blood sugar and insulin'],
    ['Does not exercise regularly', 'Lifestyle Focus', 'About 150 minutes of moderate activity a week, including strength training'],
    ['Irregular cycles', 'Track Your Cycle', 'Log period dates in Femora so irregularity can be followed'],
    ['None of the above', 'Healthy Habits', 'Low risk: keep a balanced diet, stay active, keep logging'],
  ], [2600, 2200, 4838]));

  c.push(H2('13.4 The "What if" simulator'));
  [
    'It re-scores her answers with only the things she can change: **weight, waist and exercise**. Symptoms cannot be changed with a slider, so they are not offered.',
    'Quick wins are offered only when they apply: "Exercise regularly" if she said No, and "5% / 10% lighter" only if her BMI is 25 or more. A line under the slider says that in this model weight on its own changes the estimate only a little.',
    '**Safety limits**: the weight slider never goes below a healthy BMI of 18.5 ("Being underweight introduces separate endocrine strain"). If she is already at or below that, weight loss is not offered at all.',
    'It always shows the note: "This shows what the model would estimate if those answers were different. It describes patterns from a small study, not what will happen to you. Please do not change your diet, exercise or weight because of it without asking your doctor."',
    'Server: **POST /predict/pcos/whatif**, up to 8 scenarios in one call.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('13.5 Why this design, and alternatives'));
  c.push(table(['Choice', 'Why', 'Alternative and why not'], [
    ['Only questions she can answer herself', 'Anyone can use it at home, free, in 2 minutes', 'Ask for blood tests or an ultrasound: most users do not have them, and that is the doctor\'s job'],
    ['Yes/No symptoms, not severity scores', 'Matches the training data (Yes/No columns); quick and clear', 'Ferriman-Gallwey hair score: more precise but needs a 9-body-area diagram and training'],
    ['Waist and hip optional', 'Many women have no tape measure; a typical value is used instead', 'Make it required: people would quit or guess'],
    ['Reasons shown as tags', 'She sees why, not just a number; builds trust', 'Number only: a "black box"'],
    ['Answers kept and pre-filled on retake', 'She only changes what changed', 'Start empty each time: tedious'],
    ['"Has a doctor confirmed PCOS?"', 'Lets us check the model against real diagnoses later (with her consent)', 'No follow-up: no way to measure real-world accuracy'],
  ], [2400, 3500, 3738]));

  c.push(H2('13.6 Cost, and what if we did not have it'));
  c.push(P('**Cost: none extra.** The model runs on the same Railway server as the rest of Femora and takes about 0.015 seconds per check. **Without it**, Femora would only warn about irregular cycles in the Cycle tab and could not bring together her symptoms, body and lifestyle into one risk estimate. PCOS often goes undiagnosed for years, so an early nudge to a doctor is the point of this module.'));

  c.push(H2('13.7 Privacy and security'));
  [
    'Her answers and result are stored on the phone, encrypted with AES-256-GCM, and in the encrypted backup only if "Back up my data" is on.',
    'The server does not save the answers; it scores them and forgets them.',
    'The anonymous research copy (only if "Help improve Femora" is on) keeps the yes/no answers, period days, waist-to-hip ratio, BMI, result and the doctor\'s answer, but **not** her exact age, height, weight or name.',
    'Every request needs her Firebase sign-in token, so the API cannot be used anonymously from outside the app.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('13.8 Panel questions and answers'));
  c.push(...qa([
    ['Is this a diagnosis?', 'No. It is a risk estimate from self-reported answers. Every result says to see a gynaecologist or endocrinologist, who confirms PCOS with an ultrasound and blood tests.'],
    ['Why ask questions instead of tests?', 'So any woman can use it at home for free. The model was deliberately trained only on answers a woman knows herself.'],
    ['How long does it take?', 'About 2 minutes. Age, height and weight are already filled in from onboarding.'],
    ['What if she does not know her waist and hip?', 'They are optional. The model uses 0.89, the middle value of the 541 women.'],
    ['Why show the reasons?', 'So the result is explainable. The tags come from SHAP values: how much each answer pushed her score up.'],
    ['What does "What if" do?', 'It re-scores her answers with more exercise or a lower weight, and shows the change. It never suggests going below a healthy BMI and says not to change anything without a doctor.'],
    ['Why ask if a doctor confirmed it?', 'With her consent it gives us real, labelled examples to measure and improve the model on Pakistani women.'],
    ['Does it work offline?', 'No. The model is on our server, so it needs internet. Her last result stays on the phone offline.'],
    ['Is it in Urdu?', 'The questions, options and buttons are. The guidance text and the What-if card are still English; they are forced left-to-right so English reads correctly inside the Urdu layout.'],
  ]));
  c.push(PB());

  // ===== MODULE 14
  c.push(H1('Module 14: PCOS risk model'));
  c.push(H2('14.1 The dataset'));
  [
    '**"Polycystic ovary syndrome (PCOS)"** by Prasoon Kottarathil, on Kaggle: **541 women from 10 hospitals in Kerala, India**; **177 (about 33%) diagnosed with PCOS** by doctors. Licence CC-BY-NC-SA 4.0 (non-commercial use).',
    'It has 40+ columns: body measures, cycle, symptoms, lifestyle, and clinical results (hormone blood tests, ultrasound follicle counts).',
    '**Why this one**: it is the best-known public PCOS dataset, it comes from South Asian women (closer to Pakistan than Western data), and it has the self-reportable columns we need.',
    '**Cleaning**: a few lab columns had typing errors ("1.99.", "a"); these were turned into blanks and filled with the middle value. Cycle "R/I" was turned into irregular yes/no, and waist ÷ hip into a ratio.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('14.2 The 10 inputs'));
  c.push(table(['Input', 'From the questionnaire', 'Allowed direction'], [
    ['BMI', 'Height and weight', 'Can only raise risk'],
    ['Irregular cycle', 'Regular / Irregular', 'Can only raise risk'],
    ['Period days', 'Stepper (1 to 15)', 'Learned freely'],
    ['Waist-to-hip ratio', 'Waist ÷ hip (or 0.89)', 'Learned freely'],
    ['Weight gain, excess hair, skin darkening, hair loss, acne', 'Symptom taps', 'Can only raise risk'],
    ['Regular exercise', 'Yes / No', 'Can only lower risk'],
  ], [3600, 3000, 3038]));
  c.push(gap());
  c.push(P('**Age is asked but not used by the model.** Every woman in the dataset was 20 to 48, and PCOS patients were only about 2 years younger on average, so an early model learned a false rule ("younger = higher risk"). Age was removed for that reason.'));

  c.push(P('**Fast food was removed on 13 December 2026.** It was the 2nd strongest input although it is not a medical sign of PCOS. The model was retrained without it (ml/pcos_train.py); see 14.5.'));

  c.push(H2('14.3 How the model was made'));
  [
    '**Model**: XGBoost (gradient-boosted decision trees): 300 small trees, each at most 3 levels deep, learning rate 0.05. Each tree corrects the mistakes of the ones before it.',
    '**Monotonic constraints**: the model is forced so that a symptom can only raise the risk and regular exercise can only lower it. Without this, small data can produce silly rules (e.g. "acne lowers risk"). Period days and waist-to-hip are left free because their effect is not one-directional.',
    '**Class imbalance**: only a third of the women had PCOS, so **SMOTE** creates extra synthetic PCOS examples, but **only inside the training data** (never the test data), so the test is honest.',
    '**Testing**: 5-fold stratified cross-validation to compare models, then a final model trained on 80% and tested once on the held-out **20% (109 women)**. Random seed 42, so it can be repeated exactly.',
    '**A reference model** with the full clinical data (blood tests, ultrasound) was trained too, to show the ceiling: how much is lost by using only self-reported answers.',
    '**Where it runs**: ml/pcos_train.py (the notebook\'s recipe without fast food) writes pcos_xgb.json and pcos_meta.json, including the exact library versions; the server loads them at start-up. The first version came from the notebook in ml/notebooks/pcos.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('14.4 How the result is explained (SHAP)'));
  c.push(P('For each woman, XGBoost can split her score into a contribution from each answer (**SHAP values**, from game theory: how much each "player" added to the result). The server keeps the answers that pushed her risk up by a meaningful amount, sorted by size, and shows the top 3 as tags. A BMI of 25 or more is always shown first.'));

  c.push(H2('14.5 Results'));
  c.push(table(['Held-out test (109 women)', 'Result', 'In plain words'], [
    ['Accuracy', '80.7%', '88 of 109 women put on the right side of 50%'],
    ['Recall (sensitivity)', '72%', 'Of 36 women with PCOS, 26 were found and 10 missed'],
    ['Precision', '70%', 'Of 37 women flagged, 26 really had PCOS'],
    ['F1', '0.71', 'Balance of recall and precision'],
    ['ROC-AUC', '0.88', 'Ranks a PCOS woman above a non-PCOS woman 88% of the time'],
  ], [3000, 1600, 5038]));
  c.push(gap());
  c.push(P('**Compared with the first model (with fast food)**: on the 109 test women accuracy went from 84.4% to 80.7% and AUC stayed 0.88. In 5-fold cross-validation, which uses all 541 women and is the more reliable measure, accuracy went **up** from 79.8% to 81.7% and recall from 75% to 79%. So the model is about as good, and no longer depends on a non-medical input.'));
  c.push(P('**Do the risk levels mean something?** Yes, on the same 109 test women:'));
  c.push(table(['Level', 'Women', 'How many really had PCOS'], [
    ['Low (under 30%)', '54', '11%'],
    ['Medium (30 to 60%)', '24', '29%'],
    ['High (60% and over)', '31', '74%'],
  ], [3600, 2400, 3638]));
  c.push(gap());
  c.push(P('**Model comparison** (5-fold cross-validation, mean; self-report rows are the current 10 inputs):'));
  c.push(table(['Inputs', 'Model', 'Accuracy', 'Recall', 'ROC-AUC'], [
    ['Self-report (the app)', 'Logistic regression', '0.806', '0.820', '0.873'],
    ['Self-report (the app)', 'Random forest', '0.810', '0.780', '0.869'],
    ['Self-report (the app)', '**XGBoost (used)**', '0.817', '0.791', '0.862'],
    ['Full clinical (reference)', 'Logistic regression', '0.865', '0.859', '0.932'],
    ['Full clinical (reference)', 'Random forest', '0.891', '0.813', '0.948'],
    ['Full clinical (reference)', 'XGBoost', '0.884', '0.848', '0.949'],
  ], [2700, 2500, 1500, 1400, 1538]));
  c.push(gap());
  c.push(P('**How to read this honestly**: on self-reported answers the three models are within about 2 points of each other, and the differences are smaller than the run-to-run spread (± 3 to 5 points). Logistic regression found slightly more PCOS cases (recall 0.82), but learned medically wrong rules (14.11). We chose XGBoost because it supports **monotonic constraints** and exact **SHAP explanations**, not because it scored highest. Blood tests and ultrasound add about 7 to 8 points of AUC (0.87 → 0.95): that is the price of a test anyone can take at home.'));
  c.push(P('**Most important inputs** (XGBoost): weight gain 37%, excess hair 17%, skin darkening 12%, period days 10%, the rest 3 to 5% each (acne, exercise, BMI, waist-to-hip, irregular cycle, hair loss).'));

  c.push(H2('14.6 Worked examples (run on the real model, 13 December 2026)'));
  c.push(P('All examples: 160 cm, 55 kg (BMI 21.5), 5-day periods, no waist or hip measured.'));
  c.push(table(['She answers', 'Risk', 'Tags shown'], [
    ['Regular cycles, no symptoms, exercises', 'Low (13%)', 'none ("Healthy Habits")'],
    ['Same, but irregular cycles', 'Low (13%)', 'Irregular Cycles'],
    ['Irregular + acne', '**Moderate** (17%, raised by the two-signs rule, with the reason shown)', 'Acne, Irregular Cycles'],
    ['Irregular + acne + excess hair', 'High (66%)', 'Excess Hair Growth, Acne, Irregular Cycles'],
    ['72 kg (BMI 28.1), irregular, weight gain, excess hair, skin darkening, acne, no exercise', 'High (98%)', 'BMI 28.1, Skin Darkening, Excess Hair Growth'],
    ['72 kg, weight gain, no exercise, but regular cycles and no other symptoms', 'Moderate (34%)', 'BMI 28.1, Weight Gain'],
    ['The 66% example again with age 40 instead of 24', 'High (66%)', 'Same (age is not used)'],
  ], [5200, 1600, 2838]));
  c.push(gap());
  c.push(P('**What if** for the 98% example: exercise regularly 97% (−0.5 points); 5% or 10% lighter no change; all together 97% (−0.5). Her symptoms drive the score, which is why the card now says weight alone changes it only a little.'));

  c.push(H2('14.7 Why this approach, and alternatives'));
  c.push(table(['Alternative', 'Why we did not use it'], [
    ['Rotterdam criteria as a checklist (2 of: irregular cycles, high androgens, polycystic ovaries)', 'It is how doctors diagnose, but the full check needs a blood test or ultrasound. We use the part a woman can report herself as a safety rule on top of the model: irregular cycles plus excess hair, acne or hair loss is never shown as Low'],
    ['Logistic regression', 'Scored the same, but learned three medically wrong rules: hair loss lowers risk, higher BMI lowers risk, exercise raises risk (see 14.11). With it, "exercise regularly" in What if would raise her risk. XGBoost with constraints cannot learn these'],
    ['Random forest', 'About the same accuracy; no monotonic constraints, larger file'],
    ['Deep learning (neural network)', '541 rows is far too few; it would overfit and be hard to explain'],
    ['Full clinical model (AUC 0.95)', 'Needs blood tests and an ultrasound that a woman at home does not have'],
    ['Running the model on the phone', 'Possible later (the model file is small); the server lets us update it without an app update'],
  ], [3600, 6038]));

  c.push(H2('14.8 Known limitations'));
  [
    '**Small dataset**: 541 women, one region of India, tested on 109. The numbers could move a few points with different data.',
    '**Diagnosis labels**: "PCOS yes/no" comes from the hospitals; the exact criteria used are not documented in the dataset.',
    '**Irregular cycles count for little in the model on their own** (13% → 13% in the example), although they are a core criterion for doctors. In this dataset the yes/no cycle column separated PCOS less clearly than the symptoms did. The two-signs rule covers the important case (irregular cycles with an androgen sign), and the Cycle tab still flags irregular cycles.',
    '**Weight change hardly moves the score** for most women (BMI importance about 4%), so the "lighter" what-if often shows no change. The card now says so.',
    '**Medium band reads high**: women rated Medium had PCOS about 3 in 10 times while the model said about 4 in 10 (SMOTE makes PCOS look more common in training). So under the percentage the app says what the level means in real women ("About 3 in 10 women with this result in the study had PCOS").',
    '**Teenagers**: the app accepts age 12 and up, but the data was 20 to 48; in the first years after periods start, irregular cycles and acne are common.',
    '**Threshold**: the levels (30%, 60%) were chosen, not tuned; at 50% the model misses about 1 in 4 PCOS cases. For screening, a lower threshold could catch more.',
    '**Needs internet**, because the model runs on the server.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('14.9 Future work'));
  [
    'Recalibrate on Pakistani women, using the anonymous answers where a doctor confirmed (or ruled out) PCOS.',
    'Add more detailed questions (hair score, cycle length in days taken from the Cycle tab instead of a yes/no).',
    'Use her logged cycles from the Cycle tab automatically for "irregular".',
    'Tune the thresholds for screening (catch more cases, accept more false alarms), and calibrate the probabilities.',
    'A note or minimum age for under-18s.',
    'Run the model on the phone so it works offline.',
    'Translate the guidance and What-if card into Urdu.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('14.10 Panel questions and answers'));
  c.push(...qa([
    ['What model do you use and why?', 'XGBoost with monotonic constraints. It is accurate on small tabular data, it lets us force symptoms to only raise risk, and it gives exact per-answer explanations (SHAP).'],
    ['How accurate is it?', 'On 109 women it never saw: AUC 0.88, accuracy 81%, recall 72%, precision 70%; in cross-validation over all 541 women, accuracy 82%. Of women it rates High, about 3 in 4 really had PCOS; of those it rates Low, about 1 in 10 did.'],
    ['Logistic regression scored the same or better. Why not use it?', 'Its scores were the same (within the error bars), but when we looked at what it learned, three weights point the wrong medical way: hair loss lowers the risk (in all 5 folds), higher BMI lowers it (3 of 5), and regular exercise raises it (2 of 5, and in the final model). Shown to a woman, "exercise more" or "lose weight" would raise her estimate. XGBoost with monotonic constraints cannot learn rules like that, and gives the per-answer reasons we show. A logistic regression with its weights forced to the medical direction is a fair option when we retrain on more data.'],
    ['Did the model overfit?', 'A little, and it is controlled. Training accuracy 89.5% against 81.7% on unseen women in cross-validation (an 8-point gap). An unrestricted deep XGBoost reached 99.9% on training and no better on new women, which is what bad overfitting looks like. Small trees, slow learning and the direction rules keep ours in check, and the 109 held-out women confirmed it: AUC 0.88, the same as cross-validation.'],
    ['How much data after SMOTE?', 'Training had 432 women (141 with PCOS, 291 without). SMOTE added 150 synthetic PCOS examples, giving 582 (291 and 291). The 109 test women were never touched.'],
    ['What are monotonic constraints?', 'Rules we give the model: a symptom can only raise risk, exercise can only lower it. They stop small data from learning nonsense like "acne lowers risk".'],
    ['What is SMOTE and was there leakage?', 'SMOTE makes synthetic examples of the smaller class (PCOS). We applied it only inside each training fold, never to test data, so the test results are honest.'],
    ['Why is age not used?', 'Everyone in the data was 20 to 48 and PCOS patients were only slightly younger, so the model learned "younger = higher risk", which is not true for app users. We removed it.'],
    ['Why did you remove fast food?', 'It was the 2nd strongest input, but it is not a medical sign of PCOS; it probably stood in for diet and weight in that group. Without it, AUC stayed 0.88 and cross-validation accuracy went up slightly (80% → 82%), so we removed it.'],
    ['Irregular cycles barely change the score. Why?', 'In this dataset the yes/no cycle column separated PCOS less clearly than the symptoms. Because doctors diagnose PCOS from two of three signs, we added a rule: irregular cycles with excess hair, acne or hair loss are never shown as Low.'],
    ['How much do you lose by not using blood tests?', 'AUC 0.95 with full clinical data versus 0.87 to 0.88 with self-report. That is the price of a test anyone can take at home for free.'],
    ['Is an Indian dataset valid for Pakistan?', 'It is South Asian and the closest public data, but not ideal. The "doctor confirmed" answers will let us measure and recalibrate on Pakistani women.'],
    ['How do you explain a result?', 'SHAP values split her score into a contribution per answer; the top ones become tags like "Excess Hair Growth".'],
    ['Why 30% and 60%?', 'They make three clear groups: on test women, 11%, 29% and 74% really had PCOS. They were chosen, not tuned, and could be lowered for screening.'],
    ['What happens if the model is wrong?', 'A false High sends her to a doctor, which is safe. A false Low is the risk, so the result never says "you do not have PCOS", the two-signs rule catches the classic combination, and irregular cycles are still flagged in the Cycle tab.'],
    ['What does "Rotterdam Diagnostics Alignment" mean?', 'Doctors diagnose PCOS with the Rotterdam criteria: two of three signs, namely irregular or absent ovulation, signs of too much androgen (excess hair, acne, hair loss, or a blood test), and polycystic ovaries on ultrasound. We use the two signs a woman can report herself, and the two-signs rule follows them; the ultrasound part is left to the doctor.'],
    ['Does 98% mean she has PCOS?', 'No. The app shows the percentage with the level ("98% • High Risk") and right under it what that means: "About 3 in 4 women with this result in the study had PCOS. Only a doctor can confirm it."'],
  ]));
  c.push(PB());

  c.push(H2('14.11 Training checks: overfitting, SMOTE and why not logistic regression'));
  c.push(P('Rerun on 13 December 2026 with the notebook\'s exact recipe on the Kaggle data (script: ml/pcos_training_checks.py), on the 11-input model before fast food was removed. The SMOTE counts are the same for the current model, and its overfitting gap is similar (89.5% training against 81.7% unseen).'));
  c.push(H3('How much data, before and after SMOTE'));
  c.push(table(['Data', 'Women', 'With PCOS', 'Without PCOS'], [
    ['Whole dataset', '541', '177 (33%)', '364'],
    ['Test set, kept aside (20%)', '109', '36', '73'],
    ['Training set (80%)', '432', '141', '291'],
    ['Training set after SMOTE', '582 (+150 synthetic)', '291', '291'],
  ], [3600, 2200, 1900, 1938]));
  c.push(P('SMOTE makes each new PCOS example by picking a real PCOS woman and one of her nearest PCOS neighbours and creating a point between them, so the training data is 50/50. It is only applied to training data. **Without SMOTE** (measured on the first model), recall on the test set fell from 75% to 67% (one in three PCOS cases missed instead of one in four); AUC stayed similar (0.90 vs 0.88).'));
  c.push(H3('Did the model overfit?'));
  c.push(table(['Model (5-fold cross-validation)', 'Training accuracy', 'Unseen accuracy', 'Gap'], [
    ['**XGBoost with constraints (used, no fast food)**', '89.5%', '81.7%', '8 points'],
    ['XGBoost without constraints (first model, with fast food)', '94.5%', '82.2%', '12 points'],
    ['XGBoost, large (depth 8, 1,000 trees; first model)', '99.9%', '79.7%', '20 points (overfit)'],
    ['Random forest', '100%', '81.0%', '19 points (memorises)'],
    ['Logistic regression', '81.6%', '80.6%', '1 point'],
  ], [4000, 1900, 1900, 1838]));
  [
    '**Some overfitting, kept small**: an 8-point gap is normal with 541 women. Small trees (depth 3), a slow learning rate (0.05) and the monotonic constraints keep it there; the large version shows what happens without them.',
    '**It did not hurt the result**: on the 109 held-back women the final model scored 81% accuracy and AUC 0.88, in line with cross-validation (82%).',
    '**More data would help**: with 25%, 50%, 75% and 100% of the training data, the AUC rose 0.81, 0.84, 0.86, 0.87 (measured on the first model). It has not levelled off.',
  ].forEach((t) => c.push(B(t)));
  c.push(H3('Why not logistic regression?'));
  c.push(P('It scored about the same (cross-validated accuracy 80.6%, recall 82%, AUC 0.87) and overfits least. But its weights show what it learned, and three of them point the wrong medical way:'));
  c.push(table(['Answer', 'What logistic regression learned', 'Folds where it happened'], [
    ['Hair loss', 'Lowers the risk', '5 of 5'],
    ['Higher BMI', 'Lowers the risk', '3 of 5'],
    ['Regular exercise', 'Raises the risk', '2 of 5 (and the final model)'],
  ], [2600, 3800, 3238]));
  c.push(P('In the app this would mean the What-if card telling her that exercising or losing weight raises her PCOS risk. With the constraints XGBoost cannot learn that, and SHAP gives the reasons we show. A logistic regression with its weights forced in the medical direction is a fair option to compare when we retrain on more data.'));
  c.push(H3('Are the percentages trustworthy?'));
  c.push(table(['Result group (109 test women)', 'Model said, on average', 'Really had PCOS'], [
    ['High, 60% and over (31)', '85%', '74%'],
    ['Medium, 30 to 60% (24)', '43%', '29%'],
    ['Low, under 30% (54)', '11%', '11%'],
  ], [4000, 2800, 2838]));
  c.push(P('Low results are accurate and High results are mostly right; the Medium band reads somewhat high (SMOTE makes PCOS look more common in training: 50% instead of 33%). Calibrating the probabilities is future work.'));
  c.push(H3('Can it be reproduced?'));
  c.push(P('The first model (trained on Kaggle) could only be reproduced in its overall results: single women\'s scores differed by up to 10 points with newer libraries. The current model is made by ml/pcos_train.py, and pcos_meta.json records the exact versions (xgboost 3.4.1, scikit-learn 1.10.0, imbalanced-learn 0.14.2, pandas 3.1.2, numpy 2.5.3), so it can be rebuilt exactly.'));
  c.push(PB());

  c.push(H2('14.12 Training questions and answers'));
  c.push(...qa([
    ['While training, did the model overfit?', 'A little, and it is kept under control. In cross-validation it scored 89.5% on the training women and about 80 to 82% on women it had not seen. A big unrestricted XGBoost scored 99.9% on training and no better on new women, and random forest scored 100%: that is real overfitting. Small trees (depth 3), a slow learning rate (0.05) and the direction rules keep ours in check, and the 109 held-back women gave the same AUC (0.88) as cross-validation.'],
    ['What problems came up during training?', '(1) Dirty data: typing errors such as "1.99." and "a" in lab columns, fixed by turning them into blanks and filling with the middle value. (2) A misleading column: "Cycle length(days)" really holds period length. (3) Few PCOS cases (33%), fixed with SMOTE in training data only. (4) A false age rule ("younger = higher risk"), fixed by removing age. (5) Medically wrong rules on small data, fixed with monotonic constraints. (6) Fast food came out as a top input, so it was removed. (7) The first model could not be rebuilt exactly, so the training script now records library versions.'],
    ['How much data did we have after SMOTE?', '541 women: 109 kept aside for the test, 432 for training (141 with PCOS, 291 without). SMOTE added 150 synthetic PCOS examples, so training had 582 (291 and 291). Each synthetic example is a point between two similar real PCOS women.'],
    ['Why did we choose XGBoost?', 'Not because it scored highest: all three models were within about 2 points. It lets us force directions (symptoms can only raise risk, exercise can only lower it), it gives exact per-answer explanations (SHAP) for the tags, and it suits small table data and runs in about 0.015 s.'],
    ['Did we try other models?', 'Yes: logistic regression, random forest, XGBoost with and without the direction rules, a large XGBoost, a full clinical reference model (blood tests and ultrasound, AUC 0.95), versions without fast food, and with and without SMOTE. Not tried: neural networks (541 women is too few), automatic tuning and probability calibration.'],
    ['Logistic regression overfits least and found slightly more PCOS cases. Why did we not use it?', 'Because of what it learned. Three of its rules point the wrong medical way: hair loss lowers the risk (all 5 folds), higher BMI lowers it (3 of 5), and regular exercise raises it (2 of 5, and the final model). In the What-if card it would tell a woman that exercising or losing weight raises her risk. XGBoost with constraints cannot learn rules like that.'],
    ['What happens without SMOTE?', 'The model missed 1 in 3 PCOS cases instead of 1 in 4 (recall 67% against 75%), with a similar AUC.'],
  ]));
  c.push(PB());

  // ===== problems and fixes
  c.push(H1('Problems and fixes (13 December 2026)'));
  c.push(P('Every weakness found in Part D, what was fixed the same day, and the answer for the ones that are kept as they are.'));
  c.push(H2('F.1 Fixed'));
  c.push(table(['#', 'Problem', 'What we did'], [
    ['D1', 'Labels overstated the model ("COHORT DATASET • v2.4", "CLINICAL AI INTELLIGENCE", "ENDOCRINE DIAGNOSTIC INTELLIGENCE", "hyperandrogenism & ultrasound indicators")', 'Now "PCOS RISK SCREENING", "SCREENING, NOT A DIAGNOSIS", "SCREENING BASIS: Rotterdam Diagnostics Alignment", "Cycle regularity and androgen signs such as excess hair and acne (no ultrasound needed)". English and Urdu, with a test'],
    ['D2', 'The big percentage read as certainty ("98%")', 'The percentage stays with the level ("69% • High Risk"), and a line under it says what the level means ("About 3 in 4 women with this result in the study had PCOS. Only a doctor can confirm it."). Training numbers (541) were removed from the start card and the What if note'],
    ['D4', 'Irregular cycles barely changed the score', 'Two-signs rule on the server: irregular cycles plus excess hair, acne or hair loss is never shown as Low; the app explains why. Same rule in What if'],
    ['D5', 'Fast food was the 2nd strongest input', 'Removed: question, What-if switch and model input. Retrained with ml/pcos_train.py; AUC unchanged (0.88), cross-validation accuracy 82%. Older app versions that still send it are accepted and it is ignored'],
    ['D6', '"5% / 10% lighter" usually showed no change', 'A line under the slider: "In this model, weight on its own changes the estimate only a little: symptoms matter most. Losing weight is still good for PCOS."'],
    ['D7', 'Age was asked but not used', 'A hint under age: not used in the score (the study only included adult women), kept for her report'],
    ['D8', 'No mention of the pill, pregnancy or breastfeeding', 'A note on the start card: the result is less reliable, because the pill can hide irregular cycles and acne'],
    ['D10', 'After a result, the hormone chart text did not say it was textbook', 'Now: "The typical pattern in PCOS (textbook shapes, not your measured levels)"'],
    ['D11', 'Waist without hip was silently ignored; impossible ratios were accepted', 'She must enter both or neither, and a waist-to-hip ratio outside 0.6 to 1.2 is refused with a message'],
    ['S1', 'No request limit on /predict/pcos and What if', 'Limited to 60 a minute and 1,000 a day per address, separate from the chat limit so the What-if slider is not blocked. Tested'],
  ], [600, 3900, 5138]));
  c.push(H2('F.2 Kept as they are, with the answer'));
  c.push(table(['#', 'Problem', 'Answer'], [
    ['D3', 'Teenagers (age 12+) can use it, but the data was 20 to 48', 'In the first years after periods start, irregular cycles and acne are common, so a teenager may get a false High; every result sends her to a doctor. A note or minimum age is future work'],
    ['D9', 'Guidance cards and What-if text are English only', 'Questions, options, levels and notes are Urdu; the longer medical text needs a native speaker\'s review before translating'],
    ['D12', 'Needs internet', 'The model runs on the server so it can be updated without an app update; her last result stays on the phone offline. On-phone model is future work'],
    ['S2', 'The model files are public on GitHub', 'They contain decision rules, not any woman\'s data. The dataset itself is not in the repository'],
    ['S3', 'Dataset licence is non-commercial (CC-BY-NC-SA)', 'Fine for a final-year project. A paid version would need retraining on licensed or our own data'],
    ['S4', 'Answers are sent to the server', 'Over HTTPS with a sign-in token, checked against limits, not stored and not logged'],
    ['S5', 'The result is stored on the phone', 'Encrypted (AES-256-GCM). Backup and the anonymous research copy only if she opts in; the research copy has no exact age, height, weight or name'],
    ['S6', 'Someone could lie in the answers', 'It is a self-check, so she only fools herself. Nothing else depends on it'],
  ], [600, 3900, 5138]));
  c.push(PB());

  // ===== cheat sheet
  c.push(H1('Quick revision sheet'));
  c.push(table(['Fact', 'Value'], [
    ['What it is', 'Screening and awareness, not a diagnosis'],
    ['Questions', 'Age, height, weight, optional waist and hip (both or neither); regular or irregular; period days; 5 symptoms; exercise'],
    ['Model inputs', '10: BMI, irregular, period days, waist-to-hip, 5 symptoms, exercise (age not used, fast food removed)'],
    ['Model', 'XGBoost, 300 trees, depth 3, monotonic constraints, SMOTE in training only'],
    ['Data', 'Kottarathil (Kaggle): 541 women, 10 hospitals, Kerala, India; 177 with PCOS'],
    ['Test (109 women)', 'AUC 0.88, accuracy 80.7%, recall 72%, precision 70%; cross-validation accuracy 81.7%'],
    ['Levels', 'Low < 30% (11% had PCOS), Medium 30-60% (29%), High ≥ 60% (74%)'],
    ['Two-signs rule', 'Irregular cycles + excess hair, acne or hair loss → never Low'],
    ['Full clinical ceiling', 'AUC 0.95 with blood tests and ultrasound'],
    ['Top inputs', 'Weight gain 37%, excess hair 17%, skin darkening 12%, period days 10%'],
    ['Explanations', 'SHAP values → top 3 tags; BMI ≥ 25 shown first'],
    ['What if', 'Weight, waist, exercise; never below BMI 18.5'],
    ['Where it runs', 'FastAPI server on Railway, about 0.015 s per check; needs sign-in token; 60 checks a minute per address'],
    ['Saved', 'On the phone, encrypted, with answers; backup and anonymous copy only if she opts in'],
    ['SMOTE', '432 training women (141 PCOS) → 582 (291 + 291); 150 synthetic; test 109 untouched'],
    ['Overfitting', 'Train 89.5% vs unseen 81.7% (8 points); large XGBoost 99.9% vs 79.7%'],
    ['Why not logistic regression', 'Same scores, but learned hair loss and BMI lower risk, exercise raises it'],
    ['Still open', 'Teenagers, Urdu for guidance, offline, calibration (see Problems and fixes)'],
  ], [3000, 6638]));
  c.push(PB());

  // ===== plain-language summary
  c.push(H1('PCOS model explained simply'));
  c.push(P('A plain-language summary of Module 14 for revision.'));
  c.push(H2('1. What the model does'));
  c.push(P('It looks at her answers and asks: "How much does she look like the women in our data who had PCOS?" The answer is a percentage. It does not look inside her body; it compares patterns.'));
  c.push(H2('2. What XGBoost is'));
  c.push(P('Imagine 300 people each asking a few yes/no questions ("Excess hair? Then is BMI over 25?"). The first person makes a rough guess; each next person fixes some of the mistakes of the ones before. Adding up all 300 small guesses gives the final score. That is gradient-boosted trees.'));
  c.push(H2('3. The three tricks that keep it honest'));
  c.push(B('**Monotonic rules**: a symptom can only raise her risk, exercise can only lower it. The model is not allowed to learn nonsense from small data.'));
  c.push(B('**SMOTE only in training**: there were fewer PCOS women, so we made extra practice examples, but never touched the test women.'));
  c.push(B('**A test it never saw**: 109 women were kept aside and only used once, at the end.'));
  c.push(H2('4. Why the result shows reasons'));
  c.push(P('SHAP splits her score like a bill split between friends: each answer "paid" a part. The answers that paid the most become her tags.'));
  c.push(H2('Five points to remember'));
  c.push(N('Answers she knows herself, no tests needed.', 'steps2'));
  c.push(N('XGBoost trained on 541 women; AUC 0.88 on 109 unseen women.', 'steps2'));
  c.push(N('High means about 3 in 4 really had PCOS; Low means about 1 in 10.', 'steps2'));
  c.push(N('Rules keep it sensible, and SHAP explains every result.', 'steps2'));
  c.push(N('It is screening, not diagnosis: a doctor confirms with an ultrasound and blood tests.', 'steps2'));
};
