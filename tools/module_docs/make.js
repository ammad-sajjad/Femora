const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, LevelFormat, Footer, Header, PageNumber, BorderStyle, PageBreak, TableOfContents,
} = require('docx');

const BERRY = '9B1B4E';
const PINK_BG = 'FBE9F0';
const GREY_BG = 'F3F3F3';
const W = 9638; // A4 text width with 2 cm margins (DXA)

// ---------- helpers ----------
function runs(text, base = {}) {
  // **bold** inside text
  const out = [];
  text.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (!part) return;
    if (part.startsWith('**')) out.push(new TextRun({ text: part.slice(2, -2), bold: true, ...base }));
    else out.push(new TextRun({ text: part, ...base }));
  });
  return out;
}
const P = (t, opts = {}) => new Paragraph({ children: runs(t), spacing: { after: 120, line: 288 }, ...opts });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (t, level = 0) => new Paragraph({ numbering: { reference: 'bullets', level }, children: runs(t), spacing: { after: 60, line: 276 } });
const N = (t, ref = 'steps') => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 60, line: 276 } });
const PB = () => new Paragraph({ children: [new PageBreak()] });

const border = { style: BorderStyle.SINGLE, size: 4, color: 'D9C3CC' };
const borders = { top: border, bottom: border, left: border, right: border };

function table(headers, rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (text, i, head) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA },
    borders,
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: BERRY } : undefined,
    margins: { top: 70, bottom: 70, left: 100, right: 100 },
    children: String(text).split('\n').map((line) => new Paragraph({
      children: runs(line, head ? { bold: true, color: 'FFFFFF', size: 19 } : { size: 19 }),
      spacing: { after: 40 },
    })),
  });
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, i, true)) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, i, false)) })),
    ],
  });
}
const gap = () => new Paragraph({ children: [], spacing: { after: 80 } });

function box(title, lines, fill = PINK_BG) {
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    rows: [new TableRow({ children: [new TableCell({
      width: { size: W, type: WidthType.DXA },
      borders: { top: { style: BorderStyle.SINGLE, size: 12, color: BERRY }, bottom: border, left: border, right: border },
      shading: { type: ShadingType.CLEAR, color: 'auto', fill },
      margins: { top: 120, bottom: 120, left: 160, right: 160 },
      children: [
        new Paragraph({ children: [new TextRun({ text: title, bold: true, color: BERRY })], spacing: { after: 80 } }),
        ...lines.map((l) => new Paragraph({ children: runs(l), spacing: { after: 60, line: 276 } })),
      ],
    })] })],
  });
}

function qa(list) {
  const out = [];
  list.forEach(([q, a], i) => {
    out.push(new Paragraph({ keepNext: true, spacing: { before: 140, after: 50 },
      children: [new TextRun({ text: `Q${i + 1}. `, bold: true, color: BERRY }), new TextRun({ text: q, bold: true })] }));
    (Array.isArray(a) ? a : [a]).forEach((line, j) => out.push(new Paragraph({
      spacing: { after: 50, line: 276 }, indent: { left: 360 },
      children: [...(j === 0 ? [new TextRun({ text: 'A: ', bold: true })] : []), ...runs(line)],
    })));
  });
  return out;
}

// ---------- content ----------
const c = [];

// Cover
c.push(new Paragraph({ spacing: { before: 2400, after: 200 }, alignment: AlignmentType.CENTER,
  children: [new TextRun({ text: 'Femora', bold: true, size: 72, color: BERRY })] }));
c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
  children: [new TextRun({ text: 'Module Details, Part A: Getting In', size: 36, bold: true })] }));
c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 },
  children: [new TextRun({ text: 'Module 1: Sign-in  |  Module 2: Onboarding and Profile  |  Database and Security', size: 24, color: '555555' })] }));
c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
  children: [new TextRun({ text: 'FYP presentation preparation notes', size: 22, color: '555555' })] }));
c.push(new Paragraph({ alignment: AlignmentType.CENTER,
  children: [new TextRun({ text: 'How each part works, why we chose it, alternatives, costs, risks, future work and likely panel questions', size: 20, italics: true, color: '777777' })] }));
c.push(PB());

c.push(new Paragraph({ children: [new TextRun({ text: 'Contents', bold: true, size: 32, color: BERRY })], spacing: { after: 200 } }));
c.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }));
c.push(P('(If the contents list looks empty, right-click it in Word and choose "Update Field".)', { children: runs('(If the contents list looks empty in Word, right-click it and choose "Update Field".)', { italics: true, color: '777777', size: 18 }) }));
c.push(PB());

// ===== Overview of Part A =====
c.push(H1('Part A at a glance'));
c.push(P('Part A covers everything that happens before a woman reaches her health features: proving who she is (Sign-in) and telling Femora about herself (Onboarding and Profile). Every other module depends on Part A, because all of her data on the phone is saved under her own account.'));
c.push(table(['Module', 'What it does', 'Main technology'], [
  ['1. Sign-in', 'Four ways in: email + password, Google, a 6-digit email code, and "Look around first" (guest). Also forgot password, sign-out and account checks.', 'Firebase Authentication, our FastAPI server, Brevo email API'],
  ['2. Onboarding and Profile', 'First-launch questions (name, age, height, weight, what matters to her, language, privacy choice) and the profile panel used to edit them later.', 'Flutter screens, data saved on the phone (shared_preferences)'],
], [2200, 4838, 2600]));
c.push(gap());
c.push(box('The one-line story for the panel', [
  '"The account proves who she is. Her data lives encrypted on her phone, with an encrypted backup in our database that only she can reach and can delete at any time."',
]));
c.push(PB());

// ===== MODULE 1 =====
c.push(H1('Module 1: Sign-in'));
c.push(H2('1.1 What it is'));
c.push(P('Sign-in proves who the user is, so that each person\'s health data on the phone is kept separate. If two women use the same phone, each sees only her own results, logs and chats. There is an automated test that proves this.'));
c.push(table(['Way in', 'What the user does', 'What happens behind the scenes'], [
  ['Email + password', 'Enters name, email and password, then types a 6-digit code sent to her email.', 'Our server checks the address and emails a code through Brevo. Only after the right code is typed is the account created in Firebase, and her password and name saved on it.'],
  ['Continue with Google', 'Picks her Google account.', 'Google has already proved she owns the email. Firebase signs her in with Google\'s token.'],
  ['Email code (no password)', 'Types her email and then the 6-digit code into six boxes.', 'Our server creates the code, emails it, checks it, and gives the app a Firebase "custom token" to sign in with.'],
  ['Look around first (guest)', 'Taps once.', 'Firebase creates an anonymous account so she can try the app before trusting it with her details.'],
], [2000, 3300, 4338]));
c.push(gap());
c.push(P('Also part of this module: **Forgot password** (Firebase sends a reset link), **Sign out**, and an **account check** that signs a user out within seconds if an admin deactivates her account.'));

c.push(H2('1.2 How it works, step by step'));
c.push(H3('The email code (used for sign-in and for making a new account)'));
[
  '**Format check on the phone (instant).** The app checks the shape of the address, catches typos (gmial.com becomes "Did you mean gmail.com?"), blocks throwaway inboxes (mailinator, yopmail) and reserved domains (example.com, test.com), and applies each provider\'s username rules. A Gmail username must be 6 to 30 letters, numbers or dots, so abc@gmail.com is refused immediately.',
  '**The server repeats the same checks**, so nobody can bypass the phone by calling the server directly. It also looks up the domain\'s **MX record** to confirm the domain can receive email at all.',
  '**Rate limits.** One code per minute; at most 5 codes per hour per address; at most 8 attempts per 15 minutes per device; at most 250 codes per day in total. This stops anyone flooding an inbox or using up our email quota.',
  '**If she is making a new account** and the address already has a confirmed account, she is told "An account with this email already exists. Please sign in instead." No email is sent.',
  '**The code is generated** with Python\'s secrets.randbelow (a cryptographically secure random number from 000000 to 999999). The server stores only a **SHA-256 hash** of it, never the code itself. It expires in **10 minutes** and allows **5 wrong tries**.',
  '**Brevo sends the email.** If Brevo is briefly down, the server retries 3 times before telling her the email service is not responding.',
  '**Bounce check.** If the mailbox does not exist, Gmail rejects the email (error "550 5.1.1 no such user"). Brevo reports this to our server through a **webhook**. The server waits about 6 seconds for that answer, and the app keeps checking every 4 seconds while she is on the code screen. If a bounce arrives, she sees "This email address does not exist" and the code is cancelled.',
  '**She types the code.** The server compares hashes in constant time. If correct, it finds or creates her Firebase account and returns a **custom token**. The app signs in to Firebase with it.',
  '**New accounts only:** once she is signed in, the app adds her password and name to the account.',
].forEach((t) => c.push(N(t, 'steps')));
c.push(gap());
c.push(H3('How we know an email address is real (three layers plus a safety net)'));
c.push(table(['Layer', 'What it checks', 'Speed', 'Example it catches'], [
  ['1. Format and provider rules', 'Shape, typos, throwaway domains, Gmail\'s 6 to 30 character rule', 'Instant, on the phone', 'abc@gmail.com, ayesha@gmial.com'],
  ['2. MX lookup', 'Does this domain receive email at all?', 'About 0.1 s, on the server', 'ayesha@blahxyz123.com'],
  ['3. Bounce report', 'Does this exact mailbox exist? Only the mail provider knows.', 'Seconds, sometimes longer', 'asdaxaa@gmail.com'],
  ['Safety net: the code', 'Nobody can type a code sent to a mailbox that does not exist', 'Always', 'Every fake address'],
], [2100, 3300, 1800, 2438]));
c.push(gap());
c.push(P('Think of it like posting a letter. Layer 1 checks that the address is written correctly. Layer 2 checks that the city has a post office. Layer 3 is the post office returning the letter marked "addressee unknown". And the code means that even if the letter is never returned, nobody can get in without reading it.'));
c.push(H3('Email + password sign-in'));
c.push(P('Firebase checks the password. Accounts whose email was never confirmed are treated as signed out, and the app tells her to confirm the address with an email code. No confirmation link is sent, because Firebase would send it to any address, real or not.'));
c.push(H3('Google sign-in'));
c.push(P('The google_sign_in package shows Google\'s account picker and returns an ID token. Firebase verifies that token and signs her in. If the same email already has an account, she reaches the same account.'));
c.push(H3('Guest ("Look around first")'));
c.push(P('Firebase\'s anonymous sign-in gives the guest a temporary account ID, so the app works normally and her data is still kept separately. It is meant for trying the app, not for long-term use.'));

c.push(H2('1.3 What we use and why'));
c.push(table(['Part', 'We use', 'Why we chose it'], [
  ['Accounts and logins', 'Firebase Authentication', 'Free for up to 50,000 monthly active users; maintained by Google; passwords are stored hashed with scrypt so neither we nor our server ever see them; handles tokens, Google sign-in and reset emails; excellent Flutter support.'],
  ['Password-free sign-in and email confirmation', 'Our own 6-digit email code on our FastAPI server', 'Works on any phone with no extra setup; easy to type; lets us run our own fake-address checks before any account exists.'],
  ['Sending the code', 'Brevo transactional email API', 'Free plan of 300 emails per day; simple HTTP API (Railway blocks SMTP); reports bounces through a webhook.'],
  ['Google sign-in', 'google_sign_in package + Firebase', 'Most Android users already have a Google account, so it is one tap.'],
  ['Server-side token creation', 'firebase-admin (Python)', 'Lets our server create a signed "custom token" after the code is correct, and mark the email as confirmed.'],
  ['Hosting the server', 'Railway (Docker container)', 'Simple deploys from the command line, HTTPS included, always on.'],
  ['Checking every request', 'Firebase ID token (a signed JWT, valid 1 hour), verified on the server', 'Every feature request (models, chat, voice, backup) must carry her token. The server checks Google\'s signature, so a copied server address alone is useless.'],
  ['Her backup', 'MongoDB Atlas (free M0 cluster, Mumbai)', 'Stores her encrypted backup and choices under her account ID; see section 1.7 and Module 2.'],
], [2300, 2500, 4838]));

c.push(H2('1.4 Alternatives and why we did not use them'));
c.push(table(['Alternative', 'What it is', 'Why not'], [
  ['Our own login system (database + bcrypt + JWT)', 'We store accounts and passwords ourselves.', 'We would be responsible for password storage, resets and token security. One mistake leaks passwords. Firebase does this professionally for free.'],
  ['Supabase Auth / Auth0 / Clerk', 'Other hosted login services.', 'All work, but Firebase has the most mature Flutter plugins and the most generous free tier. Auth0 and Clerk get expensive as users grow.'],
  ['SMS code (phone OTP)', 'Code sent by text message.', 'Each SMS costs money (roughly $0.01 to $0.46 depending on the country) and needs Firebase\'s paid Blaze plan. In Pakistan many women share a phone or SIM with family, so email is more private.'],
  ['Firebase email link ("magic link")', 'Firebase emails a sign-in link.', 'It relied on Firebase Dynamic Links, which Google shut down in August 2025. A code is also easier to use on one phone.'],
  ['Firebase\'s own confirmation link for new accounts', 'Firebase emails a "confirm your email" link.', 'It is sent to any address typed, real or fake, and the account already exists before confirmation. Our code-first flow creates the account only after the mailbox is proven.'],
  ['Gmail SMTP for sending', 'Send through a Gmail account.', 'Railway blocks outgoing SMTP. Gmail also limits sending and may flag it as spam.'],
  ['SendGrid / AWS SES / Resend', 'Other email services.', 'SendGrid ended its free plan; SES needs our own domain and approval to leave its sandbox; Resend is fine but Brevo\'s free daily quota was enough.'],
  ['Checking the mailbox directly (SMTP RCPT probe)', 'Ask Gmail\'s server "does this user exist?" without sending.', 'Railway blocks it; Gmail often does not answer honestly; doing it repeatedly gets the server blacklisted as a spammer.'],
  ['Paid email checker (ZeroBounce, Kickbox)', 'An API that says instantly whether a mailbox exists.', 'Accurate and instant, but costs money per check (ZeroBounce: about $39 for 2,000 checks) and needs a paid account. Listed as future work.'],
], [2400, 2600, 4638]));

c.push(H2('1.5 Costs'));
c.push(table(['Service', 'What we pay now', 'Free limit', 'Cost if Femora grows'], [
  ['Firebase Authentication', '$0', '50,000 monthly active users', 'A small fee per user per month beyond 50,000 (Google Identity Platform rates).'],
  ['Brevo email', '$0', '300 emails per day (we cap codes at 250 per day)', 'Starter plan from about $9 per month, which removes the daily cap.'],
  ['Railway server', 'Trial credit (ends around 9 January 2027)', 'One-time trial credit', 'Hobby plan $5 per month minimum, including $5 of usage.'],
  ['MongoDB Atlas (backup)', '$0', 'Free M0 cluster, 512 MB (each user needs only a few KB)', 'Dedicated clusters from roughly $10 to $60 per month when outgrown.'],
  ['Google sign-in', '$0', 'Unlimited', '$0'],
  ['SMS codes (not used)', 'Not used', 'About 10 SMS per day', 'Charged per SMS by country; needs the paid Blaze plan.'],
  ['Paid email checker (not used)', 'Not used', 'Small free trial', 'About $0.02 per check at small volumes (ZeroBounce).'],
], [2200, 2100, 2500, 2838]));
c.push(gap());
c.push(P('**Summary:** Sign-in currently costs nothing. For a launch with a few thousand users, the realistic monthly cost is about $5 (Railway) plus about $9 (Brevo) once more than 250 codes a day are needed.'));
c.push(P('Prices checked in December 2026 from the providers\' pricing pages and recent pricing guides; they change, so check before quoting exact figures.', { children: runs('Prices checked in December 2026 from the providers\' pricing pages and recent pricing guides. They change, so check before quoting exact figures.', { italics: true, size: 18, color: '777777' }) }));

c.push(H2('1.6 What if we did not have sign-in?'));
[
  '**Two people on one phone would see each other\'s data.** A sister, mother or husband opening the app would see her periods, PCOS result and breast scan.',
  '**No way to keep data apart per person**, because everything on the phone is saved under the account\'s ID.',
  '**No protection for the server** in future: sign-in is the basis for checking that requests come from real Femora users.',
  '**No path to cloud backup or moving to a new phone**, which both need an identity to attach data to.',
  '**Less trust**: a health app with no account feels less secure to users and to a panel.',
  '**What we would gain**: one less screen and no dependency on Firebase. That is why "Look around first" exists: she can try the app without an account.',
].forEach((t) => c.push(B(t)));

c.push(H2('1.7 Security and privacy features (points to highlight)'));
[
  'Passwords are never seen or stored by us: Firebase stores them hashed with scrypt.',
  'Email codes are random (secrets module), stored only as SHA-256 hashes, expire in 10 minutes, allow 5 tries, and are compared in constant time.',
  'Rate limits per address, per device and per day stop inbox flooding and guessing.',
  'A made-up address can never become an account: the account is created only after the code is typed.',
  'An account created by someone else with your email, but never confirmed, cannot be used against you: when you prove the address with a code, any password they set is replaced with a random one.',
  'Deactivated accounts are refused a code and a token, and are signed out of the app within seconds.',
  'The Brevo webhook URL contains a long secret, checked in constant time; anyone without it gets "not found".',
  'Error messages are written in plain words and never show technical details.',
  'Every request to the server carries her Firebase ID token, checked against Google\'s signature; requests without one are refused (401).',
  'Her data on the phone is encrypted (AES-256-GCM, key kept in the Android Keystore), and an optional app lock asks for her fingerprint, face or PIN.',
  'Her cloud backup is encrypted by the server before it is stored (AES-256-GCM, key kept only in the server\'s settings, never in the database), and is stored under a random account ID, never with her name.',
  'She can delete her account from the profile panel: her cloud data is erased first, then her Firebase account.',
].forEach((t) => c.push(B(t)));

c.push(H2('1.8 Known limitations, defects and their status'));
c.push(P('Be honest about these if asked. Panels respect a team that knows its weaknesses and has a plan.'));
c.push(table(['#', 'Issue', 'Risk', 'Status / plan'], [
  ['1', 'Making an account sent Firebase\'s confirmation link to fake addresses, and the account existed before confirmation.', 'High', 'FIXED: accounts are now made only after the email code is confirmed.'],
  ['2', 'Account pre-takeover: someone registers your email with their password, you later confirm by code, and their password would still work.', 'High', 'FIXED: confirming by code replaces any old password with a random one.'],
  ['3', 'A correctly formatted fake Gmail (e.g. asdaxaa@gmail.com) reaches the code screen until the bounce arrives, which can take seconds or occasionally minutes.', 'Low', 'Known limitation. Safe because no code means no account. Instant detection needs a paid checker.'],
  ['4', 'The per-device rate limit trusted the first X-Forwarded-For value, which a client can fake.', 'Medium', 'FIXED: the address added by Railway\'s proxy (the last entry) is used.'],
  ['5', 'The server\'s features (chat, PCOS, scan, voice) did not check that the request came from a signed-in user.', 'Medium-high', 'FIXED: every feature request must carry a valid Firebase ID token.'],
  ['6', 'There was no "delete my account" option.', 'Medium', 'FIXED: "Delete my account" erases her cloud data and her Firebase account.'],
  ['7', 'A "Server address" setting let anyone point the app at another server.', 'Medium', 'FIXED: it exists only in debug builds; release builds ignore it.'],
  ['8', 'Pending codes and rate limits live in server memory, so a restart erases them and we cannot run two servers.', 'Low', 'Future: Redis or a database.'],
  ['9', 'Phone data needed encryption and the app needed a lock for shared phones.', 'Medium', 'DONE: data encrypted with AES-256-GCM (Android Keystore key); optional fingerprint/face/PIN app lock.'],
  ['10', 'Guest data was left behind when a guest signed in properly.', 'Low', 'FIXED: a guest can keep her data, and it moves to the first account she signs in with (if that account has none).'],
  ['11', 'Brevo\'s free plan limits us to 250 codes per day; codes may land in spam because the sender is not on our own domain.', 'Low', 'Future: paid plan and our own domain with SPF/DKIM.'],
  ['12', 'The "deactivated account" message reveals that an account exists for that email.', 'Very low', 'Future: neutral message.'],
  ['13', 'No privacy policy or terms in the app.', 'Low', 'FIXED: "Privacy policy and terms" in the profile panel.'],
  ['14', 'No two-step verification.', 'Low', 'Normal for an app of this size; future work.'],
], [500, 4300, 1200, 3638]));

c.push(H2('1.9 Future improvements'));
[
  'Optional end-to-end encryption mode, where the backup key is derived from a PIN only she knows (so not even Femora can read it).',
  'Instant fake-email detection with a paid checker, or our own sending domain for better delivery.',
  'Move codes and rate limits to Redis so the server can restart or scale without losing them.',
  'Let guests upgrade to a real account without losing what they logged.',
  'SIM-based phone verification (Firebase Phone Number Verification) if phone sign-in is ever wanted.',
].forEach((t) => c.push(B(t)));

c.push(H2('1.10 Panel questions and answers'));
c.push(...qa([
  ['Why do you need sign-in?', 'Phones are often shared in Pakistani families. Sign-in keeps each woman\'s data under her own account, so a sister or husband on the same phone cannot see it. Her login token also protects every server request and her cloud backup, which only she can reach.'],
  ['Why three sign-in methods? Isn\'t that too many?', 'Different users have different needs: Google is one tap, a password suits people without Google, and the email code suits people who forget passwords. All of them lead to the same account for the same email.'],
  ['Why Firebase instead of building your own login?', 'Security. Storing passwords, resetting them and issuing tokens safely is hard. Firebase stores passwords hashed with scrypt, is maintained by Google, is free up to 50,000 monthly users and has excellent Flutter support.'],
  ['Where are the passwords stored?', 'In Firebase, hashed with scrypt. Neither our code nor our server ever sees or stores a password.'],
  ['Why not SMS OTP like banks use?', 'SMS costs money for every message and needs Firebase\'s paid plan. Also, many women in Pakistan share a phone or SIM with family, so email is more private for health matters.'],
  ['How do you know an email address is real?', ['In three layers: format and provider rules on the phone, an MX lookup on the server to check the domain receives email, and the bounce report from the real mail server through Brevo.', 'The safety net is the code itself: the account is only created after the code is typed, and nobody can type a code sent to a mailbox that does not exist.']],
  ['Why does a fake Gmail sometimes still reach the code screen?', 'Only Gmail knows which mailboxes exist, and it tells us by bouncing the email. Gmail answers in about a second, but Brevo can take a few seconds or occasionally minutes to pass that on. Even then, the fake address can never become an account.'],
  ['Why not check the mailbox before sending?', 'Directly asking Gmail (an SMTP RCPT check) is blocked on Railway, Gmail often does not answer honestly, and doing it repeatedly gets a server blacklisted. Paid checkers do it properly; they are on our future list.'],
  ['Can someone guess the 6-digit code?', 'There are 1,000,000 possible codes, only 5 tries per code and at most 5 codes per hour, so about 25 guesses an hour: roughly a 1 in 40,000 chance per hour. The code also expires after 10 minutes.'],
  ['How is the code stored?', 'Only as a SHA-256 hash, in the server\'s memory, for 10 minutes. The plain code exists only in her email.'],
  ['Why is the code random enough?', 'It is generated with Python\'s secrets module, which uses the operating system\'s cryptographically secure random generator, not the ordinary random module.'],
  ['What is a custom token?', 'A signed pass our server creates with the Firebase Admin key after the code is correct. It says "this person proved they own this email". The app gives it to Firebase, which signs her in.'],
  ['What stops someone from flooding a person\'s inbox with codes?', 'Rate limits: one code per minute, 5 per hour per address, 8 attempts per 15 minutes per device and 250 per day in total.'],
  ['What if someone registers an account using my email before I do?', 'Their account stays unconfirmed and cannot be used. When you prove the address with a code, the server replaces their password with a random one, so they are locked out of your account.'],
  ['Why did you replace Firebase\'s confirmation link with your own code?', 'Firebase\'s link is sent to any address typed, real or not, and the account exists before it is confirmed. With our code, the address is checked first and the account only exists after she proves she owns it.'],
  ['What does the server store about users?', 'Accounts are in Firebase. In MongoDB we keep her two privacy choices, her encrypted backup (unreadable without a key held only in the server\'s settings) and, if she allows it, an anonymous summary with no name or dates. Scans, voice, photos and location are never stored. Email codes live in memory, hashed, for 10 minutes.'],
  ['What happens if your server restarts while someone is waiting for a code?', 'The waiting code is lost and she simply asks for a new one. This is acceptable for a project; for production we would keep codes in Redis.'],
  ['What happens if Brevo is down?', 'The server retries three times. If it still fails, she sees a clear message and can sign in with Google or her password instead.'],
  ['What if the internet is down?', 'Signing in needs the internet. Someone already signed in stays signed in, and all her data is on the phone, so most features that do not need the server keep working.'],
  ['Is your API protected? Can anyone call your server?', 'Every feature request must carry her Firebase ID token, a signed JWT that expires after an hour. The server verifies Google\'s signature and refuses anything else with 401. Only sign-in itself and the health check are open, plus rate limits on top.'],
  ['Can an admin block a user?', 'Yes. A deactivated account is refused codes and tokens, and the app checks the account regularly and signs her out within seconds.'],
  ['What is guest mode for, and what are its limits?', 'It lets her try the app before trusting it with her details, using a Firebase anonymous account. Guests are never backed up to the cloud; if she later signs in, she can bring her guest data with her.'],
  ['How do you handle a forgotten password?', 'Firebase sends a reset link. Our message is neutral ("If this email has a Femora password account, a link was sent"), so it does not reveal whether an account exists.'],
  ['Is two-factor authentication supported?', 'Not yet. For a personal health app of this size, email confirmation plus Google sign-in is a reasonable level; two-step verification is future work.'],
  ['Can a user delete her account?', 'Yes. "Delete my account" in the profile panel erases her cloud backup, anonymous summary and choices from the database first, then deletes her Firebase account, and the app erases her data on the phone. The deletion is recorded in an audit log without any health content.'],
  ['What happens if two people use the same phone?', 'Each signs in with her own account and sees only her own data, because data is saved under the account ID. We have an automated test proving that two accounts never see each other\'s results.'],
  ['How did you test sign-in?', 'Automated tests on the server (code generation, expiry, wrong codes, rate limits, bounces, webhook secret, existing accounts, password replacement) and widget tests in the app (all sign-in paths, six code boxes, bounce message, registration by code), plus live tests against the real server.'],
  ['Why Brevo instead of sending from Gmail?', 'Railway blocks outgoing SMTP, Gmail limits and may block automated sending, and Brevo gives us a free API with bounce reports.'],
  ['What would it cost to run sign-in for real users?', 'Firebase sign-in is free up to 50,000 monthly users. Brevo is free up to 300 emails a day, then from about $9 per month. Railway is about $5 per month.'],
  ['What is the biggest weakness of your sign-in?', 'A correctly formatted fake address is only caught when the mail server\'s bounce arrives, which can take seconds or occasionally minutes. It can never become an account, though. And because we hold the backup key on the server, she has to trust Femora; an end-to-end mode with her own PIN is future work.'],
]));
c.push(PB());

// ===== MODULE 2 =====
c.push(H1('Module 2: Onboarding and Profile'));
c.push(H2('2.1 What it is'));
c.push(P('After her first sign-in, Femora asks a few questions so that its features can be personalised. The same screen is reused later to edit the profile, which is opened from the profile panel (the side panel with her initials).'));
c.push(table(['Question', 'Required?', 'Allowed range', 'Used for'], [
  ['Name', 'Optional', 'Free text', 'Shown on her PDF report and the doctor QR summary. Never sent to the AI companion.'],
  ['Age', 'Optional', '12 to 100 years', 'PCOS risk, breast risk and context for the companion.'],
  ['Height', 'Optional', '120 to 210 cm', 'BMI (body mass index), used by the PCOS model and the "what if" weight advice.'],
  ['Weight', 'Optional', '25 to 200 kg', 'BMI.'],
  ['What matters to you?', 'Optional, any number', 'PCOS or irregular periods; tracking my cycle; pregnancy; breast health', 'Shown as "Interests" on the report and doctor QR.'],
  ['Language', 'Yes', 'English or Urdu', 'The app\'s language. The companion understands Urdu and Roman Urdu either way.'],
  ['Personalise the AI companion', 'Switch (on by default)', 'On / off', 'Lets the companion use a short, name-free summary of her results and logs to answer about her.'],
  ['Back up my data (shown once after sign-in, and in Settings)', 'Switch (on by default)', 'On / off', 'Keeps an encrypted copy in our database so nothing is lost with her phone.'],
  ['Help improve Femora (shown once after sign-in, and in Settings)', 'Switch (on by default)', 'On / off', 'Shares an anonymous summary (no name, notes or dates) that can be used to retrain the models later.'],
], [2100, 1500, 2700, 3338]));
c.push(gap());
c.push(P('She can also **skip** onboarding: only the language and privacy choice are kept, and the other answers can be filled in later.'));
c.push(H3('The profile panel'));
c.push(P('Slides in from the left in English and from the right in Urdu. It shows her initials (never a stock photo), her name, age and how she is signed in, and contains:'));
[
  '**Edit profile** (reopens the onboarding screen).',
  '**Language switch** between English and Urdu.',
  '**My health shortcuts**: health dashboard, show my doctor (QR), health report (PDF), explain a medical report, morning heart check, find a doctor, nearby care, reminders.',
  '**Privacy**: "Personalise the companion", **"Back up my data"**, **"Help improve Femora"**, **"Delete all my data on this phone"** and **"Delete my account"** (both ask for confirmation).',
  '**App**: app lock (fingerprint, face or PIN), privacy policy and terms, About Femora and Sign out.',
].forEach((t) => c.push(B(t)));

c.push(H2('2.2 How it works'));
[
  'After sign-in, the app checks whether her profile on this phone is marked as "onboarded". If not, it shows the onboarding screen.',
  'Each field is validated as she types (for example, age must be a whole number from 12 to 100).',
  'On "Get started", the answers are saved as JSON, encrypted with AES-256-GCM (key in the Android Keystore), in the phone\'s private storage under a key that includes her account ID, so each account has its own profile.',
  'A few seconds after every save, the app sends her record to our server with her login token. The server encrypts it and stores it in MongoDB (if backup is on), and stores an anonymous summary (if "Help improve Femora" is on).',
  'On a new phone, when she signs in and the phone has nothing yet, her backup is brought back before the welcome questions would be asked again.',
  'BMI is calculated on the phone: weight in kg divided by height in metres squared.',
  'Other modules read the profile: PCOS uses age and BMI, the report shows her name and interests, and the companion receives a name-free summary only if personalisation is on.',
  'Changing the language rebuilds the app in Urdu (right-to-left) or English immediately.',
].forEach((t) => c.push(N(t, 'steps2')));

c.push(H2('2.3 What we use and why'));
c.push(table(['Part', 'We use', 'Why'], [
  ['Screens', 'Flutter (Dart)', 'One codebase for Android (and iOS later), fast to build, good form widgets.'],
  ['Saving the profile on the phone', 'shared_preferences, keyed by account ID, encrypted with AES-256-GCM', 'Simple, works offline and fast; the key lives in the Android Keystore.'],
  ['Cloud backup', 'MongoDB Atlas through our FastAPI server', 'Her data is a JSON document read as a whole per user, which suits a document database; flexible fields as questionnaires change; free tier; the app never touches the database directly.'],
  ['Sharing state between screens', 'provider package (HealthStore)', 'When the profile changes, every screen that uses it updates automatically.'],
  ['Bilingual text', 'Our own t(language, English, Urdu) helper', 'Lightweight; Urdu text sits next to the English it translates; supports right-to-left layout.'],
], [2300, 3000, 4338]));

c.push(H2('2.4 Alternatives and why we did not use them'));
c.push(table(['Alternative', 'Why not'], [
  ['Phone only, no database', 'Most private, but a lost or broken phone loses months of cycle history that her doctor needs. So we added an encrypted backup she can switch off.'],
  ['PostgreSQL (e.g. Neon)', 'Also a good choice. Our record is one JSON document per user with fields that change as questionnaires evolve, so MongoDB fits more naturally; Postgres\'s JSONB would also work.'],
  ['Firebase Firestore', 'Would tie the app directly to the database. With MongoDB behind our own server, every request is checked and encrypted on the server first.'],
  ['SQLite / Hive on the phone', 'More powerful, but our data is small and simple. shared_preferences with JSON is enough and has fewer moving parts.'],
  ['Asking everything at once (long medical form)', 'Long forms make people quit. We ask only a few optional questions and collect the rest when a feature needs it (for example, the PCOS questionnaire).'],
  ['Flutter\'s official localisation (ARB files, intl)', 'The standard approach for large apps; our inline helper was faster for two languages. Moving to ARB files is a reasonable future step.'],
  ['Requiring all fields', 'Some women may not want to share weight or age. Optional fields respect that; features ask again when they truly need a value.'],
], [3300, 6338]));

c.push(H2('2.5 Costs'));
c.push(P('**This module costs nothing to run.** The profile is saved on the phone, and the backup uses MongoDB Atlas\'s free M0 cluster (512 MB; each user needs only a few KB). A paid cluster would only be needed for many thousands of users.'));

c.push(H2('2.6 What if we did not have onboarding and a profile?'));
[
  'The PCOS model would have to ask for height, weight and age every time, and BMI could not be filled in automatically.',
  'Reports and the doctor QR would have no name, age or interests, making them less useful to a doctor.',
  'The companion could not tailor answers to her situation.',
  'There would be no single place for language, privacy choices, data deletion and sign-out.',
  'What we would gain: one fewer screen at first launch. That is why skipping is allowed.',
].forEach((t) => c.push(B(t)));

c.push(H2('2.7 Privacy features (points to highlight)'));
[
  'Profile data is encrypted on the phone, and the cloud backup is encrypted again on the server, stored under a random ID without her name.',
  'Both cloud choices are explained once after sign-in, with switches she can turn off right there or later in Settings.',
  'Her name is used only on her own report; the AI companion receives a name-free summary, and only if she allows it.',
  'She can turn personalisation off at any time from the profile panel.',
  'She can delete all her data, or her whole account including the cloud copy, with one button (with a confirmation step).',
  'Initials instead of a photo, so nothing personal is shown on screen.',
  'Every field except language is optional.',
].forEach((t) => c.push(B(t)));

c.push(H2('2.8 Known limitations, defects and their status'));
c.push(table(['#', 'Issue', 'Risk', 'Plan'], [
  ['1', '"Personalise the AI companion" is ON by default. Good privacy practice asks for consent first (opt-in), not opt-out.', 'Medium (a privacy-focused panel may notice)', 'Turn it off by default, or explain clearly on the screen.'],
  ['2', '"Pregnancy" can be chosen as an interest, but Femora has no pregnancy features. Interests only appear on the report and QR; they do not change the app.', 'Medium (easy to spot)', 'Remove "Pregnancy" or use interests to order the home screen.'],
  ['3', 'Users from age 12 are allowed, but there is no parental-consent step for minors.', 'Medium', 'Add a note or a guardian consent step for under-18s.'],
  ['4', 'The last period date and cycle length are not asked during onboarding; they are entered in the Cycle tab.', 'Low', 'Optionally add them to onboarding so predictions start immediately.'],
  ['5', 'Weight and height are optional, so BMI may be missing; the PCOS questionnaire then asks again.', 'Low', 'Acceptable by design; could pre-fill from the profile once given.'],
  ['6', 'Profile data used to be lost when the phone was changed.', 'Medium', 'FIXED: encrypted cloud backup, restored on sign-in.'],
  ['7', '"Backup" and "Help improve Femora" are on by default (opt-out). Strict GDPR practice asks for opt-in consent for AI training.', 'Medium', 'Deliberate: she is told once after sign-in and can switch off there or in Settings. For an international launch, switch AI training to opt-in.'],
  ['8', 'Urdu translation is partial: some dashboard cards and clinical wording remain in English, pending review by a native speaker.', 'Low', 'Complete translation with a reviewer.'],
  ['9', 'The research summary had no labels (we did not know which women a doctor actually diagnosed), so it could not retrain the PCOS model.', 'Low', 'FIXED: the PCOS result now asks "Has a doctor confirmed PCOS? Yes / No / Not checked yet" (optional), and all her questionnaire answers are saved. With "Help improve Femora" on, the anonymous summary holds the answers plus this label: a complete training example.'],
  ['10', 'Height range 120 to 210 cm and weight 25 to 200 kg exclude a few real users at the extremes.', 'Very low', 'Widen the ranges slightly.'],
], [500, 4600, 1900, 2638]));

c.push(H2('2.9 Future improvements'));
[
  'Make personalisation opt-in, with a clear explanation of what is shared.',
  'Use her interests to arrange the home screen (for example, PCOS first for someone who chose PCOS).',
  'Add last period and cycle length to onboarding.',
  'Guardian consent for users under 18.',
  'Retrain the PCOS model on the anonymous, doctor-confirmed Pakistani cases once enough are collected (the question and saved answers are already in the app).',
  'Complete Urdu translation and move to Flutter\'s standard localisation files.',
].forEach((t) => c.push(B(t)));

c.push(H2('2.10 Panel questions and answers'));
c.push(...qa([
  ['Why do you ask for height and weight?', 'To calculate BMI, which is one of the strongest inputs to the PCOS model and is needed for safe "what if" weight advice. Both are optional.'],
  ['Where is the profile saved?', 'Encrypted on her phone under her account ID, and, if backup is on, as an encrypted copy in MongoDB under a random account ID without her name.'],
  ['Menstrual and PCOS data is very sensitive. Why would a woman share it?', 'We agree it is highly sensitive, especially in Pakistan. So it is encrypted on the phone and again in the database, never stored with her name, never sold or shared, with no ads or tracking libraries. She is told clearly after sign-in, can switch backup and research sharing off, and can delete everything at any time.'],
  ['Why is backup on by default?', 'Because losing her cycle history harms her: doctors need months of data, especially for PCOS. We tell her once after sign-in, with switches she can turn off there, and in Settings at any time.'],
  ['Does saving more data make your models smarter?', 'Only the cycle model learns automatically, from her own cycles on her phone. The PCOS and breast models are trained once; the anonymous summaries collect her PCOS answers together with her answer to "Has a doctor confirmed PCOS?", so each one is a labelled example for retraining on Pakistani women.'],
  ['Does the AI see her name?', 'No. If she allows personalisation, the companion receives a short summary of her results and logs without her name.'],
  ['Why is personalisation on by default?', 'So the companion is useful from the first question. We accept that opt-in consent is better practice and plan to switch it off by default with a clear explanation.'],
  ['What happens if she skips onboarding?', 'She can use the app straight away. Features that need a value, such as PCOS, ask for it when needed, and she can fill in her profile later.'],
  ['Why is "Pregnancy" an option when there are no pregnancy features?', 'Interests currently only appear on her report and doctor summary. We recognise it is misleading and plan either to remove it or use interests to personalise the home screen.'],
  ['Why allow users as young as 12?', 'Periods can start from around age 12, and cycle tracking is useful for teenagers. We acknowledge that guardian consent for minors should be added.'],
  ['What if she changes phone or uninstalls the app?', 'With backup on, she signs in on the new phone and her data comes back automatically. With backup off, it is lost; she was told that when switching it off.'],
  ['How does the Urdu version work?', 'Each piece of text has an English and Urdu version, and the layout switches to right-to-left. Some clinical wording is still English while a native speaker reviews it.'],
  ['Can she delete her data?', 'Yes: "Delete all my data on this phone" empties the phone and her backup; "Delete my account" also erases her account and anonymous summary.'],
  ['How do you validate the inputs?', 'Each field has a range (age 12 to 100, height 120 to 210 cm, weight 25 to 200 kg), checked as she types, with a message in her language.'],
  ['Why MongoDB and not SQL?', 'Her record is one JSON document per user, always read together, with fields that change as questionnaires evolve, which is what document databases are built for. We still enforce structure with Pydantic models on the server.'],
]));
c.push(PB());

// ===== database and security =====
require('./section_db.js')(c, { P, H1, H2, H3, B, N, PB, table, gap, box, qa });

// ===== cheat sheet =====
c.push(H1('Quick revision sheet'));
c.push(table(['Fact', 'Value'], [
  ['Sign-in methods', 'Email + password, Google, 6-digit email code, guest'],
  ['Account service', 'Firebase Authentication (passwords hashed with scrypt)'],
  ['Email service', 'Brevo (free: 300 per day; our cap 250)'],
  ['Code', '6 digits, secrets module, SHA-256 hash, 10 minutes, 5 tries'],
  ['Rate limits', '1 per minute; 5 per hour per address; 8 per 15 minutes per device; 250 per day'],
  ['Fake email layers', 'Format and provider rules, MX lookup, bounce webhook, plus the code itself'],
  ['Gmail username rule', '6 to 30 letters, numbers or dots'],
  ['Server', 'FastAPI on Railway (Docker)'],
  ['Where health data lives', 'Encrypted on the phone per account, plus an encrypted backup in MongoDB Atlas (Mumbai) under a random ID'],
  ['Default privacy choices', 'Backup ON and Help improve Femora ON, told once after sign-in, switchable there and in Settings'],
  ['Profile fields', 'Name, age (12 to 100), height (120 to 210 cm), weight (25 to 200 kg), interests, language, personalisation'],
  ['Monthly cost now', '$0 (Railway trial until about 9 January 2027)'],
  ['Database', 'MongoDB Atlas (Mumbai): users, health_records (encrypted), research_samples (anonymous), audit_log'],
  ['Security layers', 'Phone encryption + app lock, Firebase login, token check on every request, TLS, server-side AES-256-GCM, database password'],
  ['Biggest open items', 'Opt-in AI training for international launch, doctor-confirmed labels, end-to-end encryption mode, guardian consent for under-18s'],
], [3000, 6638]));

// ---------- document ----------
const doc = new Document({
  creator: 'Femora team',
  title: 'Femora Module Details: Part A',
  styles: {
    default: { document: { run: { font: 'Arial', size: 21 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 34, bold: true, color: BERRY },
        paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 26, bold: true, color: '333333' },
        paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 22, bold: true, color: BERRY },
        paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'bullets', levels: [
        { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
        { level: 1, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1080, hanging: 270 } } } },
      ] },
      { reference: 'steps', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] },
      { reference: 'steps2', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] },
    ],
  },
  features: { updateFields: true },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: 'Femora | Module Details, Part A: Getting In', size: 16, color: '999999' })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: 'Page ', size: 16, color: '999999' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '999999' })] })] }) },
    children: c,
  }],
});

const out = process.argv[2];
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(out, buf); console.log('wrote', out); });
