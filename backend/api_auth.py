"""Only the Femora app's signed-in users may use the server's features.

Every request to a feature (models, companion, voice, report reader, maps) must carry the Firebase ID token of the
person signed in to the app: `Authorization: Bearer <token>`. Guests ("Look around first") have one too, from Firebase's
anonymous sign-in. The token is a short-lived (1 hour) JWT signed by Google; the server checks its signature, expiry
and that it was issued for our Firebase project, so a copied server address alone is useless.

Left open: the health check, sign-in itself (/auth/email/start|verify|status, which happen before there is a token),
and the webhooks of Brevo and WhatsApp, which prove themselves in their own way (a secret / Meta's verify token).

FEMORA_REQUIRE_AUTH=0 turns the check off (local development and the test suite).
"""
from __future__ import annotations

import hashlib
import os
import threading
import time

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

PROTECTED_PREFIXES = ("/me", "/predict", "/chat", "/voice", "/report", "/places", "/doctors", "/companion")
SIGN_IN_NEEDED = "Please sign in to Femora again to use this."

_cache: dict[str, tuple[float, str]] = {}  # sha256(token) -> (expires at, uid)
_lock = threading.Lock()

# How long a verified token may be served from the cache. A deactivated account keeps a usable ID token until
# this expires, so it bounds how long "Deactivate" in the admin panel takes to bite at the API. Firebase ID
# tokens live an hour; caching for the whole hour meant deactivation did nothing server-side for that long.
CACHE_SECONDS = 300


def required() -> bool:
    return os.environ.get("FEMORA_REQUIRE_AUTH", "1").strip().lower() not in ("0", "false", "no", "off")


def protected(path: str) -> bool:
    return any(path == p or path.startswith(p + "/") for p in PROTECTED_PREFIXES)


def _bearer(request: Request) -> str | None:
    header = request.headers.get("authorization", "")
    if header[:7].lower() == "bearer " and header[7:].strip():
        return header[7:].strip()
    return None


def _verify(token: str) -> str | None:
    """The uid the token belongs to, or None if it is not a valid, current token for our Firebase project."""
    key = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = time.time()
    with _lock:
        hit = _cache.get(key)
        if hit and hit[0] > now:
            return hit[1]
    try:
        from firebase_admin import auth
        import email_otp
        # check_revoked also refuses a disabled account and one whose sessions the admin panel revoked.
        # Without it verify_id_token only checks the signature, issuer and expiry, so a deactivated user kept
        # full API access until her token expired - the admin panel's "Deactivate" was cosmetic server-side.
        claims = auth.verify_id_token(token, app=email_otp._firebase(), clock_skew_seconds=10,
                                      check_revoked=True)
    except HTTPException:
        raise  # the server has no Firebase key: a set-up problem, not the user's
    except Exception:
        return None
    uid = claims.get("uid") or claims.get("sub")
    if not uid:
        return None
    with _lock:
        if len(_cache) > 5000:
            _cache.clear()
        _cache[key] = (min(float(claims.get("exp", now + CACHE_SECONDS)), now + CACHE_SECONDS), uid)
    return uid


async def user_id(request: Request) -> str:
    """The signed-in user's uid from the request's token, or 401."""
    token = _bearer(request)
    uid = await run_in_threadpool(_verify, token) if token else None
    if not uid:
        raise HTTPException(401, SIGN_IN_NEEDED)
    return uid


async def middleware(request: Request, call_next):
    if request.method != "OPTIONS" and required() and protected(request.url.path):
        try:
            request.state.uid = await user_id(request)
        except HTTPException as e:
            return JSONResponse({"detail": e.detail}, status_code=e.status_code)
    return await call_next(request)


router = APIRouter()


@router.post("/auth/account/delete")
async def delete_account(request: Request):
    """Deletes the signed-in user's Femora account: her cloud backup, anonymous sample and choices (MongoDB), then her
    Firebase account. The app erases what is on her phone."""
    uid = await user_id(request)

    # Her cloud data goes first: an account is never deleted while anything of hers is still stored.
    import user_data
    if user_data.configured():
        try:
            await run_in_threadpool(user_data.erase, uid)
        except HTTPException:
            raise
        except Exception as e:
            print(f"[api_auth] cloud data erase failed: {e}")
            raise HTTPException(503, "Your account could not be deleted right now. Please try again in a minute.")

    def _delete():
        from firebase_admin import auth
        import email_otp
        try:
            auth.delete_user(uid, app=email_otp._firebase())
        except auth.UserNotFoundError:
            pass  # already gone: the result she wanted
    try:
        await run_in_threadpool(_delete)
    except HTTPException:
        raise
    except Exception as e:
        print(f"[api_auth] account delete failed: {e}")
        raise HTTPException(503, "Your account could not be deleted right now. Please try again in a minute.")
    with _lock:
        for k in [k for k, (_, u) in _cache.items() if u == uid]:
            _cache.pop(k, None)
    print("[api_auth] an account was deleted at its owner's request")
    return {"deleted": True}
