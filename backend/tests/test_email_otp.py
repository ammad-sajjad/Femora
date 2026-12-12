import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app as backend  # noqa: E402
import email_otp  # noqa: E402

client = TestClient(backend.app)
REAL_SEND = email_otp._send_email
REAL_DELIVERY = email_otp._delivery_result
REAL_TOKEN = email_otp._custom_token


@pytest.fixture(autouse=True)
def fake_services(monkeypatch):
    sent = {}
    monkeypatch.setattr(email_otp, "_send_email", lambda to, code: sent.__setitem__(to, code))
    monkeypatch.setattr(email_otp, "_custom_token", lambda email: f"token-for-{email}")
    monkeypatch.setattr(email_otp, "_domain_takes_mail", lambda domain: domain != "nomail-domain.com")
    monkeypatch.setattr(email_otp, "_delivery_result", lambda to, mid: None)
    monkeypatch.setattr(email_otp, "_events", lambda to, mid: set())
    monkeypatch.setattr(email_otp, "_account_disabled", lambda email: False)
    monkeypatch.setattr(email_otp, "_has_confirmed_account", lambda email: False)
    for store in (email_otp._pending, email_otp._client_starts, email_otp._email_codes, email_otp._bounced,
                  email_otp._delivered):
        store.clear()
    email_otp._day_count.update(day="", count=0)
    return sent


def test_the_right_code_returns_a_sign_in_token(fake_services):
    assert client.post("/auth/email/start", json={"email": " Ayesha@Gmail.com "}).status_code == 200
    code = fake_services["ayesha@gmail.com"]
    assert len(code) == 6 and code.isdigit()
    r = client.post("/auth/email/verify", json={"email": "ayesha@gmail.com", "code": code})
    assert r.status_code == 200 and r.json()["token"] == "token-for-ayesha@gmail.com"
    # a code works only once
    assert client.post("/auth/email/verify", json={"email": "ayesha@gmail.com", "code": code}).status_code == 410


def test_a_wrong_code_is_refused_and_too_many_end_the_code(fake_services):
    client.post("/auth/email/start", json={"email": "a@b.co"})
    real = fake_services["a@b.co"]
    wrong = "000000" if real != "000000" else "111111"
    for _ in range(email_otp.MAX_ATTEMPTS):
        assert client.post("/auth/email/verify", json={"email": "a@b.co", "code": wrong}).status_code == 401
    assert client.post("/auth/email/verify", json={"email": "a@b.co", "code": real}).status_code == 429


def test_asking_again_within_a_minute_is_refused(fake_services):
    assert client.post("/auth/email/start", json={"email": "a@b.co"}).status_code == 200
    assert client.post("/auth/email/start", json={"email": "a@b.co"}).status_code == 429


def test_a_bad_email_is_refused():
    assert client.post("/auth/email/start", json={"email": "not-an-email"}).status_code == 422


def test_an_expired_code_is_refused(fake_services, monkeypatch):
    client.post("/auth/email/start", json={"email": "a@b.co"})
    code = fake_services["a@b.co"]
    monkeypatch.setattr(email_otp.time, "time", lambda: 10**12)
    assert client.post("/auth/email/verify", json={"email": "a@b.co", "code": code}).status_code == 410


@pytest.mark.parametrize("email, reason", [
    ("ayesha@g.com", "Did you mean ayesha@gmail.com?"),
    ("ayesha@gmial.com", "Did you mean ayesha@gmail.com?"),
    ("ammadsajjad055@gml.com", "Did you mean ammadsajjad055@gmail.com?"),
    ("ayesha@gmaail.com", "Did you mean ayesha@gmail.com?"),
    ("ayesha@gmail.cmo", "Did you mean ayesha@gmail.com?"),
    ("ayesha@hotmil.com", "Did you mean ayesha@hotmail.com?"),
    ("ayesha@yahho.com", "Did you mean ayesha@yahoo.com?"),
    ("ayesha@outlok.com", "Did you mean ayesha@outlook.com?"),
    ("x@mailinator.com", "Temporary"),
    ("x@example.com", "not a real"),
    ("x@site.test", "not a real"),
    ("x@nomail-domain.com", "No email can be delivered"),
    ("a@b.c", "does not look right"),
    ("ayesha..k@gmail.com", "does not look right"),
])
def test_fake_addresses_get_no_code(fake_services, email, reason):
    r = client.post("/auth/email/start", json={"email": email})
    assert r.status_code == 422 and reason in r.json()["detail"]
    assert not fake_services


def test_a_real_address_gets_a_code(fake_services):
    assert client.post("/auth/email/start", json={"email": "Ayesha.Khan@Gmail.com"}).status_code == 200
    assert "ayesha.khan@gmail.com" in fake_services


@pytest.mark.parametrize("email", ["a@mail.com", "ayesha@ymail.com", "a@live.com", "a@students.au.edu.pk", "a@hotmail.co.uk",
                                   "a@gmx.com", "a@aol.com", "a@yahoo.co.uk"])
def test_real_providers_near_big_names_are_not_corrected(fake_services, email):
    assert client.post("/auth/email/start", json={"email": email}).status_code == 200


@pytest.mark.parametrize("email", ["abc@gmail.com", "ab.c@gmail.com", "a_b_c_d_e@gmail.com", "x" * 31 + "@gmail.com",
                                   "12@yahoo.com", "_x@hotmail.com"])
def test_usernames_the_provider_never_gives_out_get_no_code(fake_services, email):
    r = client.post("/auth/email/start", json={"email": email})
    assert r.status_code == 422 and "not a real" in r.json()["detail"]
    assert not fake_services


def test_a_mailbox_the_receiving_server_rejects_gets_no_usable_code(fake_services, monkeypatch):
    def bounce(to, mid):
        email_otp._bounced[to] = 1.0
        return False
    monkeypatch.setattr(email_otp, "_delivery_result", bounce)
    r = client.post("/auth/email/start", json={"email": "nobody.here.123456@gmail.com"})
    assert r.status_code == 422 and "does not exist" in r.json()["detail"]
    code = fake_services["nobody.here.123456@gmail.com"]
    assert client.post("/auth/email/verify", json={"email": "nobody.here.123456@gmail.com", "code": code}).status_code == 410


def test_brevo_outage_is_retried_then_explained(monkeypatch):
    import urllib.error
    calls = []

    def down(req, timeout):
        calls.append(1)
        raise urllib.error.HTTPError(req.full_url, 503, "overflow", {}, None)

    monkeypatch.setenv("BREVO_API_KEY", "k")
    monkeypatch.setenv("OTP_SENDER_EMAIL", "s@x.com")
    monkeypatch.setattr(email_otp.urllib.request, "urlopen", down)
    monkeypatch.setattr(email_otp.time, "sleep", lambda s: None)
    with pytest.raises(email_otp.HTTPException) as e:
        REAL_SEND("ayesha@gmail.com", "123456")
    assert e.value.status_code == 503 and "not responding" in e.value.detail and len(calls) == 3


def test_a_deactivated_account_gets_no_code_and_the_screen_does_not_reveal_it(fake_services, monkeypatch):
    """The answer looks like any other send, so the form cannot tell a stranger which addresses have accounts; only the
    mailbox itself is told the account is deactivated, and no code exists to sign in with."""
    notices = []
    monkeypatch.setattr(email_otp, "_account_disabled", lambda email: True)
    monkeypatch.setattr(email_otp, "_send_deactivated_notice", notices.append)
    r = client.post("/auth/email/start", json={"email": "ayesha.khan@gmail.com"})
    assert r.status_code == 200 and r.json()["sent"] is True
    assert notices == ["ayesha.khan@gmail.com"] and not fake_services
    r = client.post("/auth/email/verify", json={"email": "ayesha.khan@gmail.com", "code": "123456"})
    assert r.status_code == 410 and "deactivated" not in r.json()["detail"]


def test_one_address_cannot_be_flooded(fake_services, monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr(email_otp.time, "time", lambda: clock[0])
    for _ in range(email_otp.CODES_PER_EMAIL_PER_HOUR):
        assert client.post("/auth/email/start", json={"email": "ayesha.khan@gmail.com"},
                           headers={"x-forwarded-for": f"10.0.0.{_}"}).status_code == 200
        clock[0] += 61
    r = client.post("/auth/email/start", json={"email": "ayesha.khan@gmail.com"}, headers={"x-forwarded-for": "10.0.1.1"})
    assert r.status_code == 429


def test_one_device_cannot_spray_many_addresses(fake_services):
    for i in range(email_otp.STARTS_PER_CLIENT_PER_15_MIN):
        assert client.post("/auth/email/start", json={"email": f"ayesha.khan{i}@gmail.com"},
                           headers={"x-forwarded-for": "10.9.9.9"}).status_code == 200
    r = client.post("/auth/email/start", json={"email": "ayesha.khan99@gmail.com"}, headers={"x-forwarded-for": "10.9.9.9"})
    assert r.status_code == 429


def test_wrong_code_says_how_many_tries_are_left(fake_services):
    client.post("/auth/email/start", json={"email": "a@b.co"})
    real = fake_services["a@b.co"]
    r = client.post("/auth/email/verify", json={"email": "a@b.co", "code": "000000" if real != "000000" else "111111"})
    assert r.status_code == 401 and "4 tries left" in r.json()["detail"]
    # spaces or dashes typed in the code are ignored
    spaced = real[:3] + " " + real[3:]
    assert client.post("/auth/email/verify", json={"email": "a@b.co", "code": spaced}).status_code == 200


def test_a_bounce_seen_only_at_verify_time_still_refuses(fake_services, monkeypatch):
    monkeypatch.setattr(email_otp, "_send_email", lambda to, code: fake_services.__setitem__(to, code) or "<m1>")
    assert client.post("/auth/email/start", json={"email": "xzcdasdcxde@gmail.com"}).status_code == 200
    monkeypatch.setattr(email_otp, "_events", lambda to, mid: {"requests", "hardBounces"})
    r = client.post("/auth/email/verify", json={"email": "xzcdasdcxde@gmail.com", "code": fake_services["xzcdasdcxde@gmail.com"]})
    assert r.status_code == 422 and "does not exist" in r.json()["detail"]
    # and asking again is refused straight away, without sending another email
    fake_services.clear()
    r = client.post("/auth/email/start", json={"email": "xzcdasdcxde@gmail.com"})
    assert r.status_code == 422 and not fake_services


def test_delivery_check_reads_bounces_and_survives_brevo_busy(monkeypatch):
    monkeypatch.setenv("BREVO_API_KEY", "k")
    monkeypatch.setattr(email_otp.time, "sleep", lambda s: None)
    answers = iter([None, {"requests", "hardBounces"}])
    monkeypatch.setattr(email_otp, "_events", lambda to, mid: next(answers))
    email_otp._bounced.clear()
    assert REAL_DELIVERY("x@gmail.com", "<m>") is False and "x@gmail.com" in email_otp._bounced
    monkeypatch.setattr(email_otp, "_events", lambda to, mid: {"requests", "delivered"})
    assert REAL_DELIVERY("y@gmail.com", "<m>") is True


def test_webhook_needs_the_secret(monkeypatch):
    monkeypatch.setenv("BREVO_WEBHOOK_SECRET", "s3cret")
    assert client.post("/auth/email/brevo-events/wrong", json={"event": "hard_bounce", "email": "a@b.co"}).status_code == 404
    assert "a@b.co" not in email_otp._bounced
    monkeypatch.delenv("BREVO_WEBHOOK_SECRET")
    assert client.post("/auth/email/brevo-events/s3cret", json={"event": "hard_bounce", "email": "a@b.co"}).status_code == 404


def test_a_webhook_bounce_shows_up_while_she_waits(fake_services, monkeypatch):
    monkeypatch.setenv("BREVO_WEBHOOK_SECRET", "s3cret")
    assert client.post("/auth/email/start", json={"email": "qzvxkwmtr123@gmail.com"}).status_code == 200
    assert client.post("/auth/email/status", json={"email": "qzvxkwmtr123@gmail.com"}).json()["state"] == "pending"
    r = client.post("/auth/email/brevo-events/s3cret",
                    json={"event": "hard_bounce", "email": "QZVXKWMTR123@gmail.com", "message-id": "<m>"})
    assert r.status_code == 200
    st = client.post("/auth/email/status", json={"email": "qzvxkwmtr123@gmail.com"}).json()
    assert st["state"] == "bounced" and "does not exist" in st["detail"]
    code = fake_services["qzvxkwmtr123@gmail.com"]
    assert client.post("/auth/email/verify", json={"email": "qzvxkwmtr123@gmail.com", "code": code}).status_code != 200
    assert client.post("/auth/email/start", json={"email": "qzvxkwmtr123@gmail.com"}).status_code == 422


def test_a_delivered_code_is_reported(fake_services, monkeypatch):
    monkeypatch.setenv("BREVO_WEBHOOK_SECRET", "s3cret")
    client.post("/auth/email/start", json={"email": "ayesha.khan@gmail.com"})
    client.post("/auth/email/brevo-events/s3cret", json={"event": "delivered", "email": "ayesha.khan@gmail.com"})
    assert client.post("/auth/email/status", json={"email": "ayesha.khan@gmail.com"}).json()["state"] == "delivered"


def test_start_waits_for_the_webhook_and_refuses_a_bounce(monkeypatch):
    monkeypatch.setenv("BREVO_WEBHOOK_SECRET", "s3cret")
    monkeypatch.setenv("BREVO_API_KEY", "k")
    email_otp._bounced["gone.user1@gmail.com"] = email_otp.time.time()
    assert REAL_DELIVERY("gone.user1@gmail.com", "<m>", wait=1) is False
    email_otp._delivered["here.user1@gmail.com"] = email_otp.time.time()
    assert REAL_DELIVERY("here.user1@gmail.com", "<m>", wait=1) is True
    assert REAL_DELIVERY("quiet.user1@gmail.com", "<m>", wait=0.5) is None


def test_status_falls_back_to_brevos_report_when_the_webhook_is_late(fake_services, monkeypatch):
    monkeypatch.setenv("BREVO_WEBHOOK_SECRET", "s3cret")
    monkeypatch.setattr(email_otp, "_send_email", lambda to, code: fake_services.__setitem__(to, code) or "<m2>")
    assert client.post("/auth/email/start", json={"email": "late.hook123@gmail.com"}).status_code == 200
    monkeypatch.setattr(email_otp, "_events", lambda to, mid: {"requests", "hardBounces"})
    st = client.post("/auth/email/status", json={"email": "late.hook123@gmail.com"}).json()
    assert st["state"] == "bounced"


def test_registering_with_an_address_that_already_has_an_account_is_told_to_sign_in(fake_services, monkeypatch):
    monkeypatch.setattr(email_otp, "_has_confirmed_account", lambda email: email == "ayesha.khan@gmail.com")
    r = client.post("/auth/email/start", json={"email": "ayesha.khan@gmail.com", "purpose": "register"})
    assert r.status_code == 409 and "already exists" in r.json()["detail"]
    assert not fake_services  # no email sent
    # signing in with a code still works for that address, and a new address can register
    assert client.post("/auth/email/start", json={"email": "ayesha.khan@gmail.com"}).status_code == 200
    assert client.post("/auth/email/start", json={"email": "sana.malik@gmail.com", "purpose": "register"}).status_code == 200


def test_an_unknown_purpose_is_refused():
    assert client.post("/auth/email/start", json={"email": "sana.malik@gmail.com", "purpose": "admin"}).status_code == 422


def test_a_code_replaces_the_password_of_an_account_made_without_proving_the_address(monkeypatch):
    """Someone registered her address with their own password and never confirmed it. When she proves the address
    with a code, that password must stop working."""
    import types
    updates = []

    class NotFound(Exception):
        pass

    fake_auth = types.SimpleNamespace(
        UserNotFoundError=NotFound,
        get_user_by_email=lambda email, app=None: types.SimpleNamespace(uid="u1", disabled=False, email_verified=False),
        update_user=lambda uid, app=None, **kw: updates.append((uid, kw)),
        revoke_refresh_tokens=lambda uid, app=None: updates.append((uid, "revoked")),
        create_custom_token=lambda uid, app=None: b"tok",
    )
    monkeypatch.setitem(sys.modules, "firebase_admin", types.SimpleNamespace(auth=fake_auth))
    monkeypatch.setitem(sys.modules, "firebase_admin.auth", fake_auth)
    monkeypatch.setattr(email_otp, "_firebase", lambda: None)
    assert REAL_TOKEN("ayesha.khan@gmail.com") == "tok"
    (uid, kw), revoked = updates
    assert uid == "u1" and kw["email_verified"] is True and len(kw["password"]) >= 32
    assert revoked == ("u1", "revoked")  # and whoever registered it is signed out
