// Part A: "Database and Security" section, inserted before the revision sheet.
module.exports = function build(c, { P, H1, H2, H3, B, N, PB, table, gap, box, qa }) {
  c.push(H1('Database and Security'));
  c.push(P('This section covers where Femora keeps data, what exactly is stored, and how it is protected. It applies to the whole app, not only sign-in.'));

  c.push(H2('S.1 The database in one picture'));
  c.push(P('Phone (Flutter app) → HTTPS with her login token → FastAPI server on Railway → TLS → MongoDB Atlas (free M0 cluster, Mumbai region).'));
  [
    '**The app never talks to the database directly.** It has no database password; only our server does.',
    '**The phone keeps the main copy** (encrypted), so the app works offline. A few seconds after each change, the app sends her record to the server, which encrypts it and saves it.',
    '**On a new phone**, when she signs in and the phone has nothing yet, her backup is brought back automatically.',
    '**Guests** ("Look around first") are never backed up.',
    'Anyone can check the connection: the server\'s public health page shows "database": "connected".',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('S.2 What is stored, in simple terms'));
  c.push(table(['Collection', 'What it holds', 'Protection'], [
    ['users', 'Her two choices: "Back up my data" and "Help improve Femora" (on or off), and dates. Stored under her random account ID.', 'No name, no email.'],
    ['health_records', 'Her backup: profile, periods, daily logs, test results (not images), explained report text (not photos), heart readings. Only if backup is on.', 'Encrypted by the server with AES-256-GCM before saving; looks like scrambled text in the database.'],
    ['research_samples', 'An anonymous summary: age band (e.g. 25-29), BMI, cycle lengths, symptom counts, results, her PCOS questionnaire answers and whether a doctor confirmed PCOS. Only if "Help improve Femora" is on.', 'No name, no notes, no dates; its ID is a scrambled code (HMAC) that cannot be traced back without our key.'],
    ['audit_log', 'Important actions: backup on/off, help-improve on/off, account deleted, with the time.', 'No health content; scrambled ID.'],
  ], [1900, 4700, 3038]));
  c.push(gap());
  c.push(box('Never stored anywhere', [
    'Scan images and heatmaps (heatmap stays on the phone only), voice recordings, lab report photos, location, passwords (only in Firebase, hashed), email (only in Firebase), chat history (on the phone only), and her name next to her health data.',
  ]));
  c.push(gap());
  c.push(P('**Example of the anonymous summary:** age 25-29, BMI 25.0, cycles of 33 and 36 days, acne logged 12 times, PCOS risk 68% (high). Nothing in it says who she is.'));

  c.push(H2('S.3 Her choices'));
  [
    '**Both are on by default.** After her first sign-in, a one-time message explains them with two switches she can turn off right there; both are also in **Settings → Privacy**. The message also says that AI companion answers come from Google Gemini and her name is never sent.',
    '**Backup off** → her backup is deleted from the database (she is warned that a lost phone would then lose her data).',
    '**Help improve Femora off** → her anonymous summary is deleted.',
    '**Delete all my data on this phone** → empties the phone and her backup.',
    '**Delete my account** → her backup, summary and choices are deleted from the database first, then her Firebase account, then the phone is wiped. Only an "account deleted" audit entry remains, without health content.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('S.4 Why MongoDB'));
  c.push(table(['Reason', 'Explanation'], [
    ['Data is already JSON', 'The app stores her record as JSON; MongoDB stores documents in the same shape, so no conversion layer.'],
    ['Read per user, as a whole', 'Femora always loads one woman\'s record at a time; one document per user, no joins.'],
    ['Questionnaires change', 'New questions or fields can be added without migrating every old record.'],
    ['Different result shapes', 'PCOS, scan, breast-risk and lab results each have their own fields; documents store each in its true shape.'],
    ['Free managed service', 'Atlas free tier (512 MB) with encryption on disk and monitoring; each user needs only a few KB.'],
    ['Structure is still enforced', 'Pydantic models on the server check every request; the anonymous summary has a fixed shape.'],
  ], [2800, 6838]));
  c.push(P('**Alternative considered: PostgreSQL (Neon).** Also a good choice, with ACID transactions and SQL analytics; its JSONB columns could hold the same record. We chose MongoDB because the record is one evolving JSON document per user. MongoDB also supports ACID transactions since version 4.0, and single-document writes, which is all we do, are always atomic.'));

  c.push(H2('S.5 Security in six layers'));
  c.push(table(['Layer', 'What protects her', 'Technology'], [
    ['1. On her phone', 'Data encrypted on the phone; optional fingerprint, face or PIN lock; no database password inside the app', 'AES-256-GCM, Android Keystore, BiometricPrompt (local_auth)'],
    ['2. Login', 'Google, password or 6-digit email code; passwords never seen by us; fake addresses cannot become accounts', 'Firebase Authentication (scrypt-hashed passwords)'],
    ['3. Every request checked', 'Each request carries her login token, signed by Google and valid for 1 hour; the server checks the signature and refuses anything else (401). Her identity is taken from the token, never from the request, so nobody can ask for someone else\'s data', 'Firebase ID token (JWT), firebase-admin'],
    ['4. In transit', 'Everything is encrypted while travelling, app to server and server to database', 'HTTPS / TLS'],
    ['5. On the server', 'Backup encrypted again before saving, with the key kept only in Railway\'s secret settings, never in the database; her account ID is locked into the encryption; input checks; 2 MB size limit; rate limits', 'AES-256-GCM (cryptography), HMAC-SHA256, Pydantic, environment variables'],
    ['6. In the database', 'Username and strong password required; Atlas encrypts its disks; audit log of important actions', 'MongoDB Atlas'],
  ], [1900, 4900, 2838]));
  c.push(gap());
  c.push(P('**Plus data minimisation:** what is not stored cannot leak. No images, voice, photos or location; no ads, no tracking libraries, no selling or sharing of data.'));

  c.push(H2('S.6 Threats and our defences'));
  c.push(table(['Threat', 'Defence'], [
    ['The database is stolen or leaked', 'Backups are encrypted (key not in the database); summaries are anonymous; no images or voice stored'],
    ['Someone changes the user ID in a request to read another woman\'s data', 'The server uses only the ID inside her verified login token; the account ID is also bound into the encryption'],
    ['Someone copies the server address', 'Useless without a valid, Google-signed login token'],
    ['A fake or expired token', 'Signature and expiry checked; refused with 401'],
    ['Flooding the server', 'Rate limits per user and per address'],
    ['Bad or oversized data', 'Pydantic validation; records over 2 MB refused'],
    ['A lost or shared phone', 'Phone data encrypted; app lock; data restorable on a new phone'],
    ['Someone registers her email first', 'Accounts are only created after the email code is confirmed; any password they set is replaced'],
    ['She wants out', 'Switch off backup or delete her account; everything is deleted, with an audit entry'],
  ], [3600, 6038]));

  c.push(H2('S.7 Honest weak points'));
  c.push(table(['Weak point', 'What to say / plan'], [
    ['Our server holds the encryption key, so she has to trust Femora', 'Future: optional end-to-end encryption with a PIN only she knows'],
    ['The database accepts connections from any address (0.0.0.0/0)', 'Railway has no fixed address on our plan, so access relies on a strong password plus TLS; private networking is the paid upgrade'],
    ['The database user has admin rights, and its password was shared during setup', 'Create a limited read-write user and change the password (planned straight after the presentation)'],
    ['The free tier has no automatic database backups', 'Paid tiers have snapshots; the phone also keeps its own copy'],
    ['Both choices are on by default (opt-out)', 'Clear one-time notice with switches; for an international launch under GDPR, AI training would become opt-in'],
  ], [4300, 5338]));

  c.push(H2('S.8 Panel questions and answers'));
  c.push(...qa([
    ['Do you have a database? What is in it?', 'Yes, MongoDB Atlas. It stores her settings, an encrypted copy of her data, an anonymous summary if she allows it, and an audit log. Her name is never next to her health data.'],
    ['How is the data secure?', 'In layers: encrypted on the phone, login checked on every request, encrypted in transit, encrypted again on the server before it is stored, and the database needs a password. We also do not store what we do not need: no images, voice or location.'],
    ['If someone hacks the database, what do they get?', 'Scrambled text. The backup is encrypted with AES-256 before saving and the key is not in the database. The anonymous summaries have no names or dates.'],
    ['Can one user see another user\'s data?', 'No. The server takes her identity from her Google-signed login token, never from the request, and every database lookup uses it. Her account ID is even locked into the encryption.'],
    ['Why MongoDB and not SQL?', 'Her record is one JSON document per user, always read together, with fields that change as questionnaires evolve, which is what document databases are built for. We enforce structure with Pydantic on the server, and MongoDB supports ACID transactions.'],
    ['Why is her name not stored with her data?', 'That is pseudonymisation: records are linked to a random account ID. Because a random ID alone can sometimes be linked back, the sensitive content is encrypted as well.'],
    ['Menstrual and PCOS data is very sensitive. Why would women share it?', 'We agree. It is encrypted on the phone and again in the database, never stored with her name, never sold or shared, with no ads or tracking. She is told clearly after sign-in, can turn sharing off, and can delete everything.'],
    ['Why is backup on by default?', 'Losing months of cycle history harms her, since doctors need it, especially for PCOS. We tell her once after sign-in with switches to turn it off, and it is in Settings.'],
    ['Is the anonymous summary accurate enough to train on?', 'Yes. Medical numbers stay exact (cycle lengths, BMI, symptom counts, her 11 PCOS answers, results). Only identity is removed: no name, notes or dates, and age becomes a 5-year group (the PCOS model does not use age). Her answer to "Has a doctor confirmed PCOS?" is the label.'],
    ['Why not train on the encrypted backups instead?', 'The backup identifies her (name, dates, notes), and training does not need that. Keeping a separate anonymous summary means the AI never sees who she is, and she can switch backup and training on or off separately.'],
    ['What is the anonymous summary for?', 'To improve the models later: for example, retraining the PCOS model on Pakistani women. It contains patterns only (age band, cycle lengths, symptom counts, results), never identity.'],
    ['Does more data automatically make the AI smarter?', 'Only the cycle model learns automatically, from her own cycles on her phone. The PCOS and breast models are trained once; retraining needs labelled data, so the PCOS result asks "Has a doctor confirmed PCOS?" and the anonymous summary keeps her questionnaire answers with that answer.'],
    ['Can the Femora team read her data?', 'Only through our server, which holds the key; nobody can read it by browsing the database. End-to-end encryption with her own PIN is a future option.'],
    ['Where are the keys and passwords kept?', 'In Railway\'s secret environment variables, never in the code, the app or GitHub.'],
    ['What happens when she deletes her account?', 'Her backup, summary and settings are deleted from the database first, then her Firebase account, and the phone is wiped. An audit entry records it, with no health content.'],
    ['What if the database is down?', 'The app keeps working from the phone\'s own copy and backs up later. Nothing breaks.'],
    ['Is it GDPR compliant?', 'Pakistan\'s data-protection law is still a draft, so we followed GDPR principles: minimal data, encryption, clear notice, switches to turn things off, full deletion. One difference: sharing is on by default with a notice; strict GDPR would want AI training opt-in.'],
    ['Does Google (Gemini) see her data?', 'Only her chat question, without her name, and she is told this. For a real launch we would use Gemini\'s paid tier, where Google does not train on the data.'],
  ]));
  c.push(gap());
  c.push(box('One line to remember', [
    '"Encrypted on the phone, checked on every request, encrypted in transit, encrypted again before storage, and nothing stored that we do not need."',
  ]));
  c.push(PB());
};
