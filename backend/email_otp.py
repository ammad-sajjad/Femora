"""Sign-in with a 6-digit code sent by email, in place of SMS codes (Firebase only sends SMS on its paid plan).

/auth/email/start  emails a code through Brevo's HTTP API (Railway blocks SMTP on its free plans).
/auth/email/verify checks the code and returns a Firebase custom token; the app signs in with it, so the
account is an ordinary Firebase user with a verified email.

Settings (environment): BREVO_API_KEY, OTP_SENDER_EMAIL (a sender verified in Brevo), and the Firebase
service account as FIREBASE_SERVICE_ACCOUNT (the JSON itself) or FIREBASE_SERVICE_ACCOUNT_FILE (a path).
"""

import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

router = APIRouter()

CODE_TTL_SECONDS = 10 * 60
RESEND_AFTER_SECONDS = 60
MAX_ATTEMPTS = 5
# Limits against someone using the form to flood inboxes or burn the Brevo quota (300 emails a day on the free plan)
CODES_PER_EMAIL_PER_HOUR = 5
STARTS_PER_CLIENT_PER_15_MIN = 8
CODES_PER_DAY = 250
# After Brevo accepts an email, how long to wait for the receiving server's answer (delivered, or "no such mailbox")
DELIVERY_WAIT_SECONDS = 6
EMAIL_RE = re.compile(r"^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*"
                      r"@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$")

# Same lists as the app (lib/models/email_check.dart), so calling the API directly cannot skip them.
TYPOS = {
    "gmial.com": "gmail.com", "gmal.com": "gmail.com", "gamil.com": "gmail.com", "gmai.com": "gmail.com",
    "gmil.com": "gmail.com", "gmaill.com": "gmail.com", "gnail.com": "gmail.com", "gmail.co": "gmail.com",
    "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmail.om": "gmail.com", "gmail.comm": "gmail.com",
    "gmail.pk": "gmail.com", "g.com": "gmail.com", "gm.com": "gmail.com",
    "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.co": "yahoo.com", "yahoo.con": "yahoo.com",
    "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.co": "hotmail.com", "hotmail.con": "hotmail.com",
    "outlok.com": "outlook.com", "outloo.com": "outlook.com", "outlook.co": "outlook.com", "outlook.con": "outlook.com",
    "iclod.com": "icloud.com", "icloud.co": "icloud.com",
}
DISPOSABLE = {
    "mailinator.com", "yopmail.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com",
    "tempmail.com", "temp-mail.org", "tempmail.net", "throwawaymail.com", "trashmail.com", "getnada.com", "nada.email",
    "dispostable.com", "fakeinbox.com", "maildrop.cc", "mintemail.com", "mohmal.com", "emailondeck.com", "tempr.email",
    "discard.email", "spamgourmet.com", "mailnesia.com", "mytemp.email", "tempinbox.com", "burnermail.io", "moakt.com",
}
RESERVED = {"example.com", "example.org", "example.net", "test.com", "fake.com", "fakemail.com", "domain.com",
            "abc.com", "xyz.com", "asdf.com", "qwerty.com", "localhost"}
RESERVED_TLDS = {"test", "example", "invalid", "localhost", "local"}
PROVIDERS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com"]
REAL_LOOKALIKES = {"mail.com", "email.com", "ymail.com", "gmx.com", "live.com", "msn.com", "aol.com", "me.com", "mac.com",
                   "proton.me", "protonmail.com", "pm.me", "zoho.com", "yandex.com", "rocketmail.com", "hey.com", "fastmail.com"}
COM_TYPOS = {"co", "con", "cm", "om", "comm", "cmo", "cpm", "vom", "xom", "cim", "coom", "c"}
_mx_cache: dict[str, tuple[float, bool | None]] = {}


def _distance(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def lookalike_of(domain: str) -> str | None:
    """The big provider a domain misspells (gml.com, gmaail.com, hotmil.com, gmail.cmo), or None.
    Such domains are often registered by others with working mail servers, so the DNS check alone misses them."""
    if domain in PROVIDERS or domain in REAL_LOOKALIKES or "." not in domain:
        return None
    name, tld = domain.rsplit(".", 1)
    for provider in PROVIDERS:
        p_name = provider.split(".")[0]
        if name == p_name and tld in COM_TYPOS:
            return provider
        if len(name) >= 3 and name != p_name and _distance(name, p_name) <= 2 and (tld == "com" or tld in COM_TYPOS):
            return provider
        if domain != provider and _distance(domain, provider) <= 2:
            return provider
    return None

_lock = threading.Lock()
_pending: dict[str, dict] = {}  # email -> {"hash", "expires", "sent", "attempts"}
_firebase_app = None


class EmailStart(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    # "register" when she is making a new account: an address that already has a confirmed account is told to sign in.
    purpose: str = Field(default="signin", pattern="^(signin|register)$")


class EmailVerify(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    code: str = Field(min_length=4, max_length=10)


class EmailToken(BaseModel):
    token: str


def _normalise(email: str) -> str:
    email = email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(422, "That email address does not look right.")
    return email


def _domain_takes_mail(domain: str) -> bool | None:
    """True/False from a DNS MX lookup (over HTTPS), or None when it could not be checked; then the code decides."""
    now = time.time()
    hit = _mx_cache.get(domain)
    if hit and now - hit[0] < 3600:
        return hit[1]
    result = None
    try:
        url = "https://dns.google/resolve?" + urllib.parse.urlencode({"name": domain, "type": "MX"})
        with urllib.request.urlopen(url, timeout=5) as r:
            data = json.loads(r.read())
        if data.get("Status") == 3:  # the domain does not exist
            result = False
        elif data.get("Status") == 0:
            result = any(a.get("type") == 15 and a.get("data", "").strip() != "0 ." for a in data.get("Answer", []))
    except Exception:  # no network or DNS trouble: do not block sign-in over it
        result = None
    if result is not None:
        _mx_cache[domain] = (now, result)
    return result


GMAIL_DOMAINS = {"gmail.com", "googlemail.com"}
YAHOO_DOMAINS = {"yahoo.com", "ymail.com", "rocketmail.com"}
OUTLOOK_DOMAINS = {"outlook.com", "hotmail.com", "live.com", "msn.com"}


def provider_problem(local: str, domain: str) -> str | None:
    """Usernames the big providers never hand out, so the address cannot exist (abc@gmail.com: Gmail needs 6+ characters)."""
    base = local.split("+", 1)[0]
    if domain in GMAIL_DOMAINS:
        letters = base.replace(".", "")
        if not re.fullmatch(r"[a-z0-9.]+", base) or not 6 <= len(letters) <= 30 or base[0] == "." or base[-1] == ".":
            return (f"{local}@{domain} is not a real Gmail address. Gmail usernames have 6 to 30 letters, "
                    "numbers or dots. Please check it.")
    elif domain in YAHOO_DOMAINS:
        if not re.fullmatch(r"[a-z][a-z0-9._]{3,31}", base):
            return f"{local}@{domain} is not a real Yahoo address. Please check it."
    elif domain in OUTLOOK_DOMAINS:
        if not re.fullmatch(r"[a-z][a-z0-9._-]{0,63}", base):
            return f"{local}@{domain} is not a real Outlook or Hotmail address. Please check it."
    return None


def _check_real(email: str) -> None:
    """Refuses typos of big providers, throwaway inboxes, made-up domains and domains that cannot receive mail."""
    local, domain = email.rsplit("@", 1)
    fix = TYPOS.get(domain) or lookalike_of(domain)
    if fix:
        raise HTTPException(422, f"Did you mean {local}@{fix}?")
    problem = provider_problem(local, domain)
    if problem:
        raise HTTPException(422, problem)
    if domain in DISPOSABLE:
        raise HTTPException(422, "Temporary email addresses cannot be used. Please use your own email.")
    if domain in RESERVED or domain.rsplit(".", 1)[-1] in RESERVED_TLDS:
        raise HTTPException(422, "That is not a real email address. Please use your own email.")
    if _domain_takes_mail(domain) is False:
        raise HTTPException(422, f"No email can be delivered to @{domain}. Please check the address.")


def _hash(email: str, code: str) -> str:
    return hashlib.sha256(f"{email}:{code}".encode("utf-8")).hexdigest()


def configured() -> bool:
    return bool(os.environ.get("BREVO_API_KEY") and os.environ.get("OTP_SENDER_EMAIL")
                and (os.environ.get("FIREBASE_SERVICE_ACCOUNT") or os.environ.get("FIREBASE_SERVICE_ACCOUNT_FILE")))


EMAIL_SERVICE_DOWN = ("Our email service is not responding right now, so the code could not be sent. "
                      "Please try again in a few minutes, or sign in with Google or your password.")
NO_SUCH_MAILBOX = "This email address does not exist. Please check it and try again."


def _send_email(to: str, code: str) -> str | None:
    """Sends the code through Brevo and returns Brevo's message id. Retries Brevo's own short outages (5xx, timeouts)."""
    html = (f"<p>Your Femora sign-in code is:</p><p style='font-size:28px;font-weight:bold;letter-spacing:6px'>{code}</p>"
            "<p>It expires in 10 minutes. If you did not ask for it, you can ignore this email.</p>")
    return _brevo_send(to, f"Your Femora code: {code}", html,
                       f"Your Femora sign-in code is {code}. It expires in 10 minutes.")


DEACTIVATED_NOTICE = ("Someone asked for a Femora sign-in code for this address, but this Femora account has been "
                      "deactivated, so no code was sent. If that was you and you think this is a mistake, please reply "
                      "to this email. If it was not you, you can ignore this email.")


def _send_deactivated_notice(to: str) -> None:
    """A deactivated account is told so in its own mailbox, never on screen (the screen would reveal it exists)."""
    try:
        _brevo_send(to, "Your Femora account", f"<p>{DEACTIVATED_NOTICE}</p>", DEACTIVATED_NOTICE)
    except HTTPException:
        pass  # the screen says "code sent" either way


def _brevo_send(to: str, subject: str, html: str, text: str) -> str | None:
    key, sender = os.environ.get("BREVO_API_KEY"), os.environ.get("OTP_SENDER_EMAIL")
    if not key or not sender:
        raise HTTPException(503, "Email codes are not set up on the server yet.")
    body = {"sender": {"name": "Femora", "email": sender}, "to": [{"email": to}],
            "subject": subject, "htmlContent": html, "textContent": text}
    data = json.dumps(body).encode("utf-8")
    for attempt, pause in enumerate((1.5, 3.0, None), 1):
        req = urllib.request.Request("https://api.brevo.com/v3/smtp/email", data=data,
                                     headers={"api-key": key, "Content-Type": "application/json", "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return json.loads(r.read() or b"{}").get("messageId")
        except urllib.error.HTTPError as e:
            detail = e.read()[:300]
            print(f"[email_otp] Brevo refused the email (attempt {attempt}): HTTP {e.code} {detail!r}")
            if e.code == 400 and b"email" in detail.lower():
                raise HTTPException(422, NO_SUCH_MAILBOX)
            if e.code < 500 and e.code != 429:
                raise HTTPException(502, "We could not send the email. Please try again in a minute.")
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            print(f"[email_otp] Brevo unreachable (attempt {attempt}): {e}")
        if pause is None:
            raise HTTPException(503, EMAIL_SERVICE_DOWN)
        time.sleep(pause)


_bounced: dict[str, float] = {}  # addresses a mail server said do not exist -> when; refused for a day without sending
BOUNCE_EVENTS = {"hardBounces", "invalid", "blocked"}


def _events(to: str, message_id: str) -> set[str] | None:
    """Brevo's delivery events for one email, or None if Brevo could not be asked (busy, down)."""
    key = os.environ.get("BREVO_API_KEY")
    query = urllib.parse.urlencode({"email": to, "messageId": message_id, "days": 1, "limit": 50})
    req = urllib.request.Request(f"https://api.brevo.com/v3/smtp/statistics/events?{query}",
                                 headers={"api-key": key or "", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=6) as r:
            return {e.get("event") for e in json.loads(r.read() or b"{}").get("events", [])}
    except Exception as e:
        print(f"[email_otp] delivery check failed: {e}")
        return None


_delivered: dict[str, float] = {}  # address -> when a mail server last accepted a code for it (from the webhook)
WEBHOOK_BOUNCES = {"hard_bounce", "invalid_email", "blocked", "hardBounces", "invalid"}


def _webhook_on() -> bool:
    return bool(os.environ.get("BREVO_WEBHOOK_SECRET"))


def _record(to: str, events: set[str] | None) -> bool | None:
    """Stores what Brevo's delivery report says: False bounced, True delivered, None not known yet."""
    if not events:
        return None
    with _lock:
        if events & BOUNCE_EVENTS:
            _bounced[to] = time.time()
            return False
        if "delivered" in events:
            _delivered[to] = time.time()
            return True
    return None


def _wait_for_webhook(to: str, since: float, wait: float, message_id: str | None = None) -> bool | None:
    """Watches the webhook's reports (instant, no rate limit) and, as a backup, reads Brevo's delivery report
    a few times. False bounced, True delivered, None not known in time."""
    start = time.time()
    api_checks = [3.0, 5.5]  # Brevo allows few report reads; the webhook is the main signal
    while time.time() - start < wait:
        with _lock:
            if _bounced.get(to, 0) >= since:
                print(f"[email_otp] webhook said bounced after {time.time() - start:.1f}s")
                return False
            if _delivered.get(to, 0) >= since:
                print(f"[email_otp] webhook said delivered after {time.time() - start:.1f}s")
                return True
        if message_id and api_checks and time.time() - start >= api_checks[0]:
            api_checks.pop(0)
            result = _record(to, _events(to, message_id))
            if result is not None:
                print(f"[email_otp] report said {'delivered' if result else 'bounced'} after {time.time() - start:.1f}s")
                return result
        time.sleep(0.2)
    print(f"[email_otp] no answer from the mail server within {wait:.0f}s")
    return None


def _delivery_result(to: str, message_id: str | None, wait: float = DELIVERY_WAIT_SECONDS) -> bool | None:
    """Asks Brevo what the receiving mail server said: False if the mailbox does not exist (hard bounce, invalid,
    blocked after an earlier bounce), True once delivered, None if neither is known yet. Gmail, Outlook and Yahoo
    refuse unknown mailboxes within a second or two, which is how a made-up but well-formed address gets caught.
    Brevo limits how often its statistics can be read, so it is asked only a few times, spaced out."""
    if not os.environ.get("BREVO_API_KEY") or not message_id:
        return None
    if _webhook_on():
        return _wait_for_webhook(to, time.time() - 2, wait, message_id)
    start = time.time()
    for at in (2.5, 5.5, 9.0, wait):
        if at > wait:
            break
        delay = start + at - time.time()
        if delay > 0:
            time.sleep(delay)
        events = _events(to, message_id)
        if events is None:
            continue
        if events & BOUNCE_EVENTS:
            with _lock:
                _bounced[to] = time.time()
            return False
        if "delivered" in events:
            return True
    return None


def _firebase():
    global _firebase_app
    if _firebase_app is None:
        import firebase_admin  # imported on first use so the models start without it
        from firebase_admin import credentials
        raw, path = os.environ.get("FIREBASE_SERVICE_ACCOUNT"), os.environ.get("FIREBASE_SERVICE_ACCOUNT_FILE")
        if raw:
            cred = credentials.Certificate(json.loads(raw))
        elif path:
            cred = credentials.Certificate(path)
        else:
            raise HTTPException(503, "Email codes are not set up on the server yet.")
        _firebase_app = firebase_admin.initialize_app(cred, name="email-otp")
    return _firebase_app


ALREADY_REGISTERED = ("An account with this email already exists. Please sign in instead, or use "
                      "\"Forgot password?\" if you do not remember your password.")
DEACTIVATED = "This account has been deactivated. Please contact Femora support if you think this is a mistake."


def _account_disabled(email: str) -> bool:
    """True if an admin deactivated this account (admin panel). Unknown accounts and lookup failures count as not disabled."""
    try:
        from firebase_admin import auth
        return bool(auth.get_user_by_email(email, app=_firebase()).disabled)
    except Exception:
        return False


def _has_confirmed_account(email: str) -> bool:
    """True if a confirmed account already uses this address. An unconfirmed one (an address nobody proved) does not count."""
    try:
        from firebase_admin import auth
        return bool(auth.get_user_by_email(email, app=_firebase()).email_verified)
    except Exception:
        return False


def _custom_token(email: str) -> str:
    from firebase_admin import auth
    app = _firebase()
    try:
        user = auth.get_user_by_email(email, app=app)
        if user.disabled:
            raise HTTPException(403, DEACTIVATED)
        if not user.email_verified:
            # Someone made this account without ever proving the address. Now that its owner has, any password they set
            # is replaced with a random one, so it cannot be used to get into her account.
            auth.update_user(user.uid, email_verified=True, password=secrets.token_urlsafe(32), app=app)
            auth.revoke_refresh_tokens(user.uid, app=app)  # and whoever registered it is signed out everywhere
    except auth.UserNotFoundError:
        user = auth.create_user(email=email, email_verified=True, display_name=email.split("@")[0], app=app)
    token = auth.create_custom_token(user.uid, app=app)
    return token.decode("utf-8") if isinstance(token, bytes) else token


_client_starts: dict[str, list[float]] = {}
_email_codes: dict[str, list[float]] = {}
_day_count = {"day": "", "count": 0}


def _check_limits(client: str, email: str, now: float) -> None:
    """Per visitor, per address and per day, so the form cannot be used to flood someone's inbox. Caller holds _lock."""
    starts = [t for t in _client_starts.get(client, []) if now - t < 15 * 60]
    codes = [t for t in _email_codes.get(email, []) if now - t < 3600]
    _client_starts[client], _email_codes[email] = starts, codes
    if len(starts) >= STARTS_PER_CLIENT_PER_15_MIN:
        raise HTTPException(429, "Too many code requests from this device. Please wait 15 minutes and try again.")
    if len(codes) >= CODES_PER_EMAIL_PER_HOUR:
        raise HTTPException(429, "Too many codes were sent to this email in the last hour. Please try again later.")
    today = time.strftime("%Y-%m-%d", time.gmtime(now))
    if _day_count["day"] != today:
        _day_count.update(day=today, count=0)
    if _day_count["count"] >= CODES_PER_DAY:
        raise HTTPException(503, "Email codes are paused for today. Please sign in with Google or your password.")
    starts.append(now)


@router.post("/auth/email/start")
def start(req: EmailStart, request: Request):
    email = _normalise(req.email)
    _check_real(email)
    from companion import client_id
    now = time.time()
    with _lock:
        prev = _pending.get(email)
        if prev and now - prev["sent"] < RESEND_AFTER_SECONDS:
            wait = int(RESEND_AFTER_SECONDS - (now - prev["sent"])) + 1
            raise HTTPException(429, f"A code was just sent. Please wait {wait} seconds before asking again.")
        _check_limits(client_id(request), email, now)
    with _lock:
        if email in _bounced and now - _bounced[email] < 24 * 3600:
            raise HTTPException(422, NO_SUCH_MAILBOX)
    if _account_disabled(email):
        # Same answer as a real send, so the form cannot be used to find out which addresses have accounts.
        _send_deactivated_notice(email)
        with _lock:
            _email_codes.setdefault(email, []).append(now)
            _day_count["count"] += 1
        return {"sent": True, "confirmed": False}
    if req.purpose == "register" and _has_confirmed_account(email):
        raise HTTPException(409, ALREADY_REGISTERED)
    code = f"{secrets.randbelow(1_000_000):06d}"
    message_id = _send_email(email, code)
    # Only a real mailbox gets a usable code: if the receiving server says it does not exist, the code is dropped.
    result = _delivery_result(email, message_id)
    if result is False:
        raise HTTPException(422, NO_SUCH_MAILBOX)
    with _lock:
        _pending[email] = {"hash": _hash(email, code), "expires": now + CODE_TTL_SECONDS, "sent": now, "attempts": 0,
                           "message_id": message_id}
        _email_codes.setdefault(email, []).append(now)
        _day_count["count"] += 1
    return {"sent": True, "confirmed": result is True}


@router.post("/auth/email/verify", response_model=EmailToken)
def verify(req: EmailVerify):
    email, code = _normalise(req.email), re.sub(r"\D", "", req.code)
    with _lock:
        entry = _pending.get(email)
        if entry is None:
            raise HTTPException(410, "No code is waiting for this email. Please ask for a new one.")
        if time.time() > entry["expires"]:
            _pending.pop(email, None)
            raise HTTPException(410, "This code has expired. Please ask for a new one.")
        entry["attempts"] += 1
        if entry["attempts"] > MAX_ATTEMPTS:
            _pending.pop(email, None)
            raise HTTPException(429, "Too many wrong codes. Please ask for a new one.")
        if len(code) != 6 or not hmac.compare_digest(entry["hash"], _hash(email, code)):
            left = MAX_ATTEMPTS - entry["attempts"]
            raise HTTPException(401, "That code is not correct. " + (f"{left} tries left." if left else "Please ask for a new one."))
        message_id, sent = entry.get("message_id"), entry.get("sent", 0.0)
    # A bounce that arrived after "code sent" still counts: such an address never gets an account. The webhook is the
    # main signal, but it only reaches us if Brevo can see this server, so whenever nothing is known about this send
    # yet the delivery report is read once more here. Asking again is pointless once either answer has arrived.
    if (message_id and _bounced.get(email) is None and _delivered.get(email, 0.0) < sent - 2
            and BOUNCE_EVENTS & (_events(email, message_id) or set())):
        with _lock:
            _bounced[email] = time.time()
    with _lock:
        if email in _bounced:
            _pending.pop(email, None)
            raise HTTPException(422, NO_SUCH_MAILBOX)
        _pending.pop(email, None)
    return EmailToken(token=_custom_token(email))


class EmailStatus(BaseModel):
    email: str = Field(min_length=3, max_length=254)


@router.post("/auth/email/status")
def status(req: EmailStatus):
    """What the mail server said about the code just sent: the app asks this while she waits, so a made-up
    address is told it does not exist within seconds. Answers only for an address that has a code waiting."""
    email = _normalise(req.email)
    with _lock:
        entry = _pending.get(email)
        if entry is None:
            return {"state": "bounced" if email in _bounced else "none"}
        if _bounced.get(email, 0) >= entry["sent"] - 2:
            _pending.pop(email, None)
            return {"state": "bounced", "detail": NO_SUCH_MAILBOX}
        if _delivered.get(email, 0) >= entry["sent"] - 2:
            return {"state": "delivered"}
        message_id = entry.get("message_id")
        ask_api = message_id and time.time() - entry.get("api_checked", 0) >= 10
        if ask_api:
            entry["api_checked"] = time.time()
    # Backup for a late or missing webhook: Brevo's own delivery report, at most once every 6 seconds per address.
    if ask_api and _record(email, _events(email, message_id)) is False:
        with _lock:
            _pending.pop(email, None)
        return {"state": "bounced", "detail": NO_SUCH_MAILBOX}
    return {"state": "pending"}


@router.post("/auth/email/brevo-events/{secret}")
async def brevo_events(secret: str, request: Request):
    """Brevo's transactional webhook (hard bounce, invalid, blocked, delivered). The secret in the path is
    BREVO_WEBHOOK_SECRET, so nobody else can mark addresses as bounced."""
    expected = os.environ.get("BREVO_WEBHOOK_SECRET", "")
    if not expected or not hmac.compare_digest(secret, expected):
        raise HTTPException(404, "Not Found")
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(400, "Bad payload")
    items = payload if isinstance(payload, list) else [payload]
    now = time.time()
    with _lock:
        for item in items:
            if not isinstance(item, dict):
                continue
            email, event = str(item.get("email", "")).strip().lower(), item.get("event")
            if not email:
                continue
            if event in WEBHOOK_BOUNCES:
                _bounced[email] = now
                print(f"[email_otp] webhook: {event} for an address")
            elif event == "delivered":
                _delivered[email] = now
    return {"ok": True}
