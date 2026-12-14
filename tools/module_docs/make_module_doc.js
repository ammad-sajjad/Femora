// Femora module document, in the same layout as the Air University module-document template.
const fs = require('fs');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType,
  LevelFormat, BorderStyle, TabStopType, VerticalAlign, HeightRule } = require('docx');

const F = 'Times New Roman', SZ = 24;
const W1 = 3500, W2 = 6868, TW = W1 + W2;
const b = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
const borders = { top: b, bottom: b, left: b, right: b };
const m = { top: 60, bottom: 60, left: 100, right: 100 };

const p = (text, o = {}) => new Paragraph({ alignment: o.align || AlignmentType.LEFT, spacing: { before: 40, after: 40 },
  children: [new TextRun({ text, bold: !!o.bold, font: F, size: SZ })] });
const cell = (children, w, o = {}) => new TableCell({ borders, margins: m, width: { size: w, type: WidthType.DXA },
  columnSpan: o.span, verticalAlign: o.v || VerticalAlign.TOP, children: Array.isArray(children) ? children : [children] });
const row2 = (a, bb, o = {}) => new TableRow({ height: o.h ? { value: o.h, rule: HeightRule.ATLEAST } : undefined,
  children: [cell(p(a, { bold: o.boldA, align: o.alignA }), W1), cell(p(bb, { bold: o.boldB, align: o.alignB }), W2)] });
const full = (text, o = {}) => new TableRow({ children: [cell(p(text, { bold: o.bold, align: o.align }), TW, { span: 2 })] });
const bullet = (t) => new Paragraph({ numbering: { reference: 'dots', level: 0 }, spacing: { before: 60, after: 60 },
  alignment: AlignmentType.LEFT, children: [new TextRun({ text: t, font: F, size: SZ })] });
const modRow = (name, items) => new TableRow({ cantSplit: true, children: [
  cell(p(name, { bold: true }), W1), cell(items.map(bullet), W2)] });

const C = AlignmentType.CENTER;
const modules = [
  ['User Management & Onboarding', [
    'Sign-in with email and a one-time code, Google, or guest mode (Firebase Authentication).',
    'Onboarding: name, age, height and weight (BMI), language (English / Urdu) and health interests.',
    'Profile management, optional app lock, and an option to delete all personal data.',
    'Health data encrypted on the phone (AES-256), with encrypted cloud backup (on by default, can be turned off) and restore.']],
  ['Menstrual Cycle Tracking & Prediction', [
    'Log period dates on an interactive cycle calendar.',
    'Next-period prediction shown as a likely date range, with ovulation and fertile window estimates.',
    'Bayesian model built from the Fehring clinical dataset (159 women, 1,665 cycles): about 67% within 3 days on day one, about 82% after 3+ logged cycles.',
    'Current cycle phase and days to next period on the home dashboard, with a plain accuracy note.']],
  ['PCOS / PCOD Risk Detection', [
    'Questionnaire of 10 self-report answers: cycle regularity, BMI, symptoms and exercise.',
    'XGBoost model trained on 541 women (Kaggle, Kerala) with SMOTE balancing; AUC 0.88 on held-out test data.',
    'Result as a percentage with a Low / Medium / High risk band and the answers that raised the score.',
    'What-if view showing how the estimate would change with different answers; awareness only, not a diagnosis.']],
  ['Breast Ultrasound Screening', [
    'Upload a breast ultrasound image (PNG / JPG) from the gallery or camera; images that are not ultrasound scans are refused.',
    'ResNet50 CNN (transfer learning) fine-tuned on BUSI, BrEaST and BUS-BRA (2,897 scans) classifies the scan as normal, benign or malignant.',
    'U-Net model outlines the lesion, with Original / AI Focus / Outline views.',
    'Sensitivity 89.2% on held-out test scans; result given as awareness only, with advice to see a doctor.']],
  ['Breast Cancer Risk Assessment & Self-Exam', [
    'Risk questionnaire for women without a scan: age, family history, biopsy history and breast density.',
    'XGBoost model trained on the BCSC Risk Estimation Dataset; result shown as a risk level compared with an average woman of the same age.',
    'NICE NG12 rules flag warning symptoms that need a doctor.',
    'Step-by-step breast self-examination guide.']],
  ['AI Healthcare Companion', [
    'Health chat in English or Urdu, by text or voice, powered by Google Gemini.',
    'Answers read aloud using Microsoft neural voices.',
    'Uses the user\'s own results (cycle, PCOS, scan and daily log) to personalise answers.',
    'Lab report reader: photograph a report and get it explained in plain language.']],
  ['Daily Tracker & Hormonal Health Insights', [
    'Daily log of symptoms, mood, sleep, stress, energy and notes.',
    'Trend charts with plain-language notes.',
    'Phase-by-phase insights with textbook hormone curves (estrogen, progesterone, LH), clearly marked as an illustration.',
    'Symptoms that keep coming back are flagged as worth discussing with a doctor.']],
  ['Health Dashboard, Reports & Doctor Sharing', [
    'Health dashboard: cycle history, symptom patterns and how well past predictions did.',
    'Downloadable PDF health report.',
    'Doctor QR code that opens the same report on the doctor\'s phone; nothing is uploaded or stored.']],
  ['Nearby Care & Find a Doctor', [
    'Hospitals, gynaecologists, clinics, labs and breast imaging centres near the user, on a map and in a list (OpenStreetMap).',
    'The user\'s location is used only for this search.',
    'Find a Doctor: doctor listings by specialty and city in Pakistan (Oladoc), with ratings and reviews.',
    'Helps the user act on a high-risk result by finding the right specialist.']],
  ['Notification & Reminder System', [
    'Period, fertile window and ovulation reminders based on the prediction.',
    'Daily log reminder and medication reminders at times chosen by the user.',
    'Each reminder can be switched on or off; reminders are scheduled on the phone and work offline.']],
  ['Admin Portal (Web)', [
    'Next.js web portal hosted on Vercel, with a secure admin sign-in.',
    'List all user accounts and activate or deactivate them; a deactivated user is signed out of the app.',
    'Activity overview and anonymous, opt-in statistics for cycles, PCOS and breast health results.']],
];

const rows = [
  row2('Project Title', 'Femora: AI Powered Women’s Health & Wellness Application', { boldA: true, boldB: true, alignA: C, alignB: C }),
  row2('Supervisor Name', 'Mustabshera Fatima', { boldA: true, alignA: C, alignB: C }),
  row2('Co-Supervisor Name', '', { boldA: true, alignA: C, alignB: C }),
  full('Group information', { bold: true, align: C }),
  row2('Roll number', 'Student’s Name', { boldA: true, boldB: true, alignA: C, alignB: C }),
  row2('232428', 'Arshia Naseer', { alignA: C, alignB: C }),
  row2('232398', 'Ali Haider Bilal', { alignA: C, alignB: C }),
  row2('232497', 'Ammad Sajjad', { alignA: C, alignB: C }),
  row2('Module’s Name', 'Module Description with Deliverables', { boldA: true, boldB: true, alignA: C, alignB: C }),
  ...modules.map(([n, it]) => modRow(n, it)),
  full('Respected Evaluator, if you recommend some improvement or suggest a new module please mention in this section.'),
  row2('Evaluator’s Name:', 'Suggestions', { boldA: true, boldB: true, alignB: C }),
  ...Array.from({ length: 6 }, () => row2('', '', { h: 1000 })),
];

const doc = new Document({
  styles: { default: { document: { run: { font: F, size: SZ } } } },
  numbering: { config: [{ reference: 'dots', levels: [{ level: 0, format: LevelFormat.BULLET, text: '●', alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 540, hanging: 300 } }, run: { font: 'Arial', size: 16 } } }] }] },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 432 } } },
    children: [
      new Table({ width: { size: TW, type: WidthType.DXA }, columnWidths: [W1, W2], rows }),
      new Paragraph({ spacing: { before: 720 }, children: [] }),
      new Paragraph({ tabStops: [{ type: TabStopType.LEFT, position: 4900 }], children: [
        new TextRun({ text: 'Supervisor Signature:', font: F, size: SZ }), new TextRun({ text: '\tSignature FYP Committee Member', font: F, size: SZ })] }),
    ],
  }],
});
Packer.toBuffer(doc).then(buf => { fs.writeFileSync(process.argv[2], buf); console.log('written', process.argv[2]); });
