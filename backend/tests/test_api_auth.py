import sys
import time
import types
from pathlib import Path

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from starlette.requests import Request

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import api_auth  # noqa: E402
import app as backend  # noqa: E402
import companion  # noqa: E402

client = TestClient(backend.app)
PCOS = {"age": 28, "weight_kg": 60, "height_cm": 160, "cycle_regular": True, "cycle_length_days": 28, "period_days": 5,
        "weight_gain": False, "hair_growth": False, "skin_darkening": False, "hair_loss": False, "pimples": False,
        "fast_food": False, "regular_exercise": True}


@pytest.fixture
def enforced(monkeypatch):
    """The check switched on, with a fake Firebase that knows one good token."""
    monkeypatch.setenv("FEMORA_REQUIRE_AUTH", "1")
    api_auth._cache.clear()
    deleted = []

    class NotFound(Exception):
        pass

    def verify(token, app=None, clock_skew_seconds=0, check_revoked=False):
        if token == "good-token":
            return {"uid": "u1", "exp": 4_000_000_000}
        raise ValueError("bad token")

    fake_auth = types.SimpleNamespace(verify_id_token=verify, delete_user=lambda uid, app=None: deleted.append(uid),
                                      UserNotFoundError=NotFound)
    monkeypatch.setitem(sys.modules, "firebase_admin", types.SimpleNamespace(auth=fake_auth))
    monkeypatch.setitem(sys.modules, "firebase_admin.auth", fake_auth)
    import email_otp
    monkeypatch.setattr(email_otp, "_firebase", lambda: None)
    return deleted


def test_features_refuse_a_request_without_a_signed_in_user(enforced):
    for method, path in [("post", "/predict/pcos"), ("post", "/chat"), ("post", "/voice/speak"), ("post", "/report/explain"),
                         ("get", "/places/nearby?kind=hospital&lat=31.5&lon=74.3"), ("get", "/doctors/photo?ref=x"),
                         ("post", "/predict/breast/scan"), ("get", "/companion/status")]:
        r = getattr(client, method)(path, json={} if method == "post" else None) if method == "post" else client.get(path)
        assert r.status_code == 401, path
        assert "sign in" in r.json()["detail"].lower()


def test_a_made_up_or_expired_token_is_refused(enforced):
    r = client.post("/predict/pcos", json=PCOS, headers={"Authorization": "Bearer forged.jwt.token"})
    assert r.status_code == 401
    assert client.post("/predict/pcos", json=PCOS, headers={"Authorization": "Basic abc"}).status_code == 401


def test_a_signed_in_user_gets_through(enforced):
    r = client.post("/predict/pcos", json=PCOS, headers={"Authorization": "Bearer good-token"})
    assert r.status_code != 401


def test_health_sign_in_and_webhooks_stay_open(enforced):
    assert client.get("/health").status_code == 200
    assert client.post("/auth/email/start", json={"email": "abc@gmail.com"}).status_code == 422  # reached, not 401
    assert client.post("/auth/email/brevo-events/wrong", json={}).status_code == 404  # its own secret check
    assert client.get("/whatsapp/webhook").status_code != 401


def test_the_check_can_be_switched_off_for_local_development(monkeypatch):
    monkeypatch.setenv("FEMORA_REQUIRE_AUTH", "0")
    assert client.post("/predict/pcos", json=PCOS).status_code != 401


def test_she_can_delete_her_own_account_and_only_her_own(enforced):
    assert client.post("/auth/account/delete").status_code == 401
    assert client.post("/auth/account/delete", headers={"Authorization": "Bearer forged"}).status_code == 401
    assert enforced == []
    r = client.post("/auth/account/delete", headers={"Authorization": "Bearer good-token"})
    assert r.status_code == 200 and r.json() == {"deleted": True}
    assert enforced == ["u1"]


def _request(headers: dict, host="100.64.0.7") -> Request:
    return Request({"type": "http", "headers": [(k.lower().encode(), v.encode()) for k, v in headers.items()],
                    "client": (host, 1234)})


def test_rate_limits_use_the_address_railway_saw_not_one_the_client_made_up():
    # Railway appends the real address last; whatever the client wrote before it is ignored.
    assert companion.client_id(_request({"x-forwarded-for": "1.2.3.4, 203.0.113.9"})) == "203.0.113.9"
    assert companion.client_id(_request({"x-forwarded-for": "203.0.113.9"})) == "203.0.113.9"
    assert companion.client_id(_request({"cf-connecting-ip": "1.2.3.4", "x-real-ip": "5.6.7.8",
                                         "x-forwarded-for": "203.0.113.9"})) == "203.0.113.9"
    assert companion.client_id(_request({})) == "100.64.0.7"


def test_verified_tokens_are_remembered_so_each_request_stays_fast(enforced, monkeypatch):
    calls = []
    real = sys.modules["firebase_admin"].auth.verify_id_token

    def counting(token, **kw):
        calls.append(token)
        return real(token, **kw)
    monkeypatch.setattr(sys.modules["firebase_admin"].auth, "verify_id_token", counting)
    assert api_auth._verify("good-token") == "u1"
    assert api_auth._verify("good-token") == "u1"
    assert calls == ["good-token"]


def test_a_deactivated_account_is_refused_even_with_a_token_it_already_had(enforced, monkeypatch):
    """The admin panel's "Deactivate" must bite at the API, not only in the app.

    Firebase's verify_id_token checks the signature, issuer and expiry but NOT whether the account is disabled
    or its sessions were revoked, so without check_revoked=True a deactivated woman kept full API access until
    her token expired (up to an hour). Measured against the live project before the fix: GET /me/record still
    returned her record. This asserts the check is actually asked for.
    """
    asked = {}

    class Revoked(Exception):
        pass

    def verify(token, app=None, clock_skew_seconds=0, check_revoked=False):
        asked["check_revoked"] = check_revoked
        if token != "good-token":
            raise ValueError("bad token")
        if check_revoked:  # what Firebase raises once the account is disabled or its sessions revoked
            raise Revoked("ID token has been revoked")
        return {"uid": "u1", "exp": 4_000_000_000}

    monkeypatch.setattr(sys.modules["firebase_admin"].auth, "verify_id_token", verify)
    api_auth._cache.clear()

    assert api_auth._verify("good-token") is None, "a revoked token must not verify"
    assert asked["check_revoked"] is True, "verify_id_token must be called with check_revoked=True"

    r = client.get("/me/record", headers={"Authorization": "Bearer good-token"})
    assert r.status_code == 401 and r.json()["detail"] == api_auth.SIGN_IN_NEEDED


def test_a_verified_token_is_not_cached_for_longer_than_the_revocation_window(enforced):
    """The cache must not outlive CACHE_SECONDS, or deactivation would still be ignored for that long."""
    api_auth._cache.clear()
    assert api_auth._verify("good-token") == "u1"
    (expires, uid), = api_auth._cache.values()
    assert uid == "u1"
    assert expires <= time.time() + api_auth.CACHE_SECONDS + 1, "cached far past the revocation window"
    assert api_auth.CACHE_SECONDS <= 600, "a long cache re-opens the deactivation hole"
