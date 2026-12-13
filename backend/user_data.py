"""Her Femora data in the cloud (MongoDB Atlas): an encrypted backup, and an anonymous copy that helps improve Femora.

What is stored, per signed-in user (found only through the uid in her verified Firebase token, never one the app sends):
  users            {_id: uid, backup, improveAi, createdAt, updatedAt}: her two choices. No name, no email.
  health_records   {_id: uid, payload: <AES-256-GCM ciphertext>, updatedAt, bytes}: the whole on-phone record (profile,
                   periods, logs, results), encrypted with a key that lives only in the server's environment
                   (FEMORA_DATA_KEY), never in the database. The uid is bound into the encryption, so one user's
                   ciphertext cannot be swapped into another's document. A stolen database dump is unreadable.
  research_samples {_id: HMAC(uid), sample, updatedAt}: only if "Help improve Femora" is on. An anonymous summary
                   (age band, BMI, cycle lengths, symptom counts, results) with no name, no notes, no dates, and an id
                   that cannot be traced back to her without the server's key. This is what future retraining can use.
  audit_log        {who: HMAC(uid), action, at}: consent changes and deletions, with no health content.

Never stored anywhere: scan images and heatmaps, voice, report photos, location, her name with her health data.
Both choices are on by default; she is told once after signing in and can switch either off there or in Settings.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import threading
import time
from collections import Counter
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

import api_auth

router = APIRouter()
MAX_RECORD_BYTES = 2_000_000
NOT_SET_UP = "Cloud backup is not available right now. Your data is safe on your phone."
DB_DOWN = "Cloud backup could not be reached. Your data is safe on your phone and will be backed up later."

_client = None
_client_lock = threading.Lock()
_indexed = False


# ---------------------------------------------------------------- database and key

def _db():
    """The femora database, or 503 when MONGODB_URI is missing. Tests replace _client with an in-memory one."""
    global _client, _indexed
    with _client_lock:
        if _client is None:
            uri = os.environ.get("MONGODB_URI", "").strip()
            if not uri:
                raise HTTPException(503, NOT_SET_UP)
            import pymongo
            _client = pymongo.MongoClient(uri, serverSelectionTimeoutMS=6000, connectTimeoutMS=6000, appname="femora-api")
        db = _client[os.environ.get("MONGODB_DB", "femora")]
        if not _indexed:
            try:
                db.audit_log.create_index("at")
                db.audit_log.create_index("who")
                _indexed = True
            except Exception as e:  # the database is unreachable: answered as 503 by the caller's first query
                print(f"[user_data] index setup failed: {e}")
        return db


def _key() -> bytes:
    raw = os.environ.get("FEMORA_DATA_KEY", "").strip()
    try:
        key = base64.b64decode(raw)
    except Exception:
        key = b""
    if len(key) != 32:
        raise HTTPException(503, NOT_SET_UP)
    return key


def _seal(uid: str, record: dict) -> dict:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    nonce = os.urandom(12)
    data = json.dumps(record, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    sealed = AESGCM(_key()).encrypt(nonce, data, uid.encode("utf-8"))
    return {"v": 1, "n": base64.b64encode(nonce).decode(), "c": base64.b64encode(sealed).decode()}


def _open(uid: str, payload: dict) -> dict:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    data = AESGCM(_key()).decrypt(base64.b64decode(payload["n"]), base64.b64decode(payload["c"]), uid.encode("utf-8"))
    return json.loads(data)


def pseudonym(uid: str) -> str:
    """A stable id for her anonymous sample and audit entries that cannot be turned back into her uid without the key."""
    return hmac.new(_key(), b"femora-research:" + uid.encode("utf-8"), hashlib.sha256).hexdigest()[:32]


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------- the anonymous research sample

def _age_band(age) -> str | None:
    if not isinstance(age, (int, float)) or age <= 0:
        return None
    low = int(age) // 5 * 5
    return f"{low}-{low + 4}"


def _date(value):
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).date()
    except Exception:
        return None


PCOS_YES_NO = ("irregular_cycle", "weight_gain", "hair_growth", "skin_darkening", "hair_loss", "pimples", "fast_food", "regular_exercise")


def _pcos_sample(pcos: dict) -> dict:
    """The PCOS result with the model's inputs and her doctor's verdict: one labelled training example.
    Exact age, height and weight are left out (the age band and BMI are already in the sample)."""
    out = {k: pcos.get(k) for k in ("percent", "level", "bmi", "factors", "doctorConfirmed")}
    a = pcos.get("answers")
    if isinstance(a, dict):
        answers = {k: bool(a[k]) for k in PCOS_YES_NO if isinstance(a.get(k), bool)}
        if isinstance(a.get("period_days"), (int, float)):
            answers["period_days"] = a["period_days"]
        waist, hip = a.get("waist_in"), a.get("hip_in")
        if isinstance(waist, (int, float)) and isinstance(hip, (int, float)) and hip > 0:
            answers["waist_hip_ratio"] = round(waist / hip, 2)
        out["answers"] = answers
    return out


def anonymise(record: dict) -> dict:
    """What "Help improve Femora" shares: patterns, never identity. No name, notes, report text, exact dates or photos."""
    profile = record.get("profile") or {}
    height, weight = profile.get("heightCm"), profile.get("weightKg")
    bmi = round(weight / (height / 100) ** 2, 1) if isinstance(height, (int, float)) and isinstance(weight, (int, float)) and height > 0 else None

    starts = sorted(d for d in (_date(p.get("start")) for p in record.get("periods") or []) if d)
    cycle_lengths = [(b - a).days for a, b in zip(starts, starts[1:]) if 10 <= (b - a).days <= 120]
    period_lengths = []
    for p in record.get("periods") or []:
        s, e = _date(p.get("start")), _date(p.get("end"))
        if s and e and 0 <= (e - s).days <= 20:
            period_lengths.append((e - s).days + 1)

    logs = record.get("logs") or []
    symptoms = Counter(s for log in logs for s in (log.get("symptoms") or []) if isinstance(s, str))
    moods = Counter(log.get("mood") for log in logs if isinstance(log.get("mood"), str))
    flows = Counter(log.get("flow") for log in logs if log.get("flow") in ("spotting", "light", "medium", "heavy"))

    pcos = record.get("pcos") or None
    breast = record.get("breastRisk") or None
    scan = record.get("scan") or None
    heart = [h.get("bpm") for h in record.get("heart") or [] if isinstance(h.get("bpm"), (int, float)) and h.get("resting")]
    return {
        "ageBand": _age_band(profile.get("age")),
        "bmi": bmi,
        "interests": sorted(profile.get("concerns") or []),
        "cycleLengths": cycle_lengths,
        "periodLengths": period_lengths,
        "daysLogged": len(logs),
        "symptomCounts": dict(symptoms),
        "moodCounts": dict(moods),
        "flowCounts": dict(flows),
        "pcos": None if not pcos else _pcos_sample(pcos),
        "breastRisk": None if not breast else {k: breast.get(k) for k in ("probability", "relativeRisk", "level", "ageGroup")},
        "scan": None if not scan else {k: scan.get(k) for k in ("prediction", "confidence")},
        "restingHeartRates": heart[-30:],
    }


# ---------------------------------------------------------------- endpoints

class RecordIn(BaseModel):
    record: dict | None = None
    backup: bool = True
    improveAi: bool = True


def _audit(db, uid: str, action: str) -> None:
    try:
        db.audit_log.insert_one({"who": pseudonym(uid), "action": action, "at": _now()})
    except Exception as e:
        print(f"[user_data] audit write failed: {e}")


def _settings(doc: dict | None) -> dict:
    doc = doc or {}
    return {"backup": doc.get("backup", True), "improveAi": doc.get("improveAi", True)}


def _call(fn):
    """Runs a database operation, turning an unreachable database into a calm 503."""
    try:
        return fn()
    except HTTPException:
        raise
    except Exception as e:
        print(f"[user_data] database error: {type(e).__name__}: {e}")
        raise HTTPException(503, DB_DOWN)


@router.get("/me/record")
async def get_record(request: Request):
    """Her backed-up record (to restore on a new phone) and her two choices."""
    uid = await api_auth.user_id(request)

    def work():
        db = _db()
        user = db.users.find_one({"_id": uid})
        doc = db.health_records.find_one({"_id": uid})
        record = None
        if doc:
            try:
                record = _open(uid, doc["payload"])
            except HTTPException:
                raise
            except Exception:
                print("[user_data] a backup could not be decrypted (wrong key?)")
        return {"record": record, "settings": _settings(user), "exists": user is not None,
                "updatedAt": doc["updatedAt"].isoformat() if doc else None}
    return await run_in_threadpool(_call, work)


@router.put("/me/record")
async def put_record(body: RecordIn, request: Request):
    """Saves her choices, her encrypted backup (if backup is on) and her anonymous sample (if improving Femora is on).
    Turning a choice off removes what it had stored."""
    uid = await api_auth.user_id(request)
    if body.record is not None and len(json.dumps(body.record)) > MAX_RECORD_BYTES:
        raise HTTPException(413, "Your data is too large to back up in one go.")

    def work():
        db = _db()
        now = _now()
        before = _settings(db.users.find_one({"_id": uid}))
        db.users.update_one({"_id": uid}, {"$set": {"backup": body.backup, "improveAi": body.improveAi, "updatedAt": now},
                                           "$setOnInsert": {"createdAt": now}}, upsert=True)
        if body.backup and body.record is not None:
            db.health_records.replace_one({"_id": uid}, {"payload": _seal(uid, body.record), "updatedAt": now,
                                                         "bytes": len(json.dumps(body.record))}, upsert=True)
        elif not body.backup:
            db.health_records.delete_one({"_id": uid})
        if body.improveAi and body.record is not None:
            db.research_samples.replace_one({"_id": pseudonym(uid)}, {"sample": anonymise(body.record), "updatedAt": now},
                                            upsert=True)
        elif not body.improveAi:
            db.research_samples.delete_one({"_id": pseudonym(uid)})
        for name in ("backup", "improveAi"):
            if before[name] != getattr(body, name):
                _audit(db, uid, f"{name}_{'on' if getattr(body, name) else 'off'}")
        return {"saved": True, "backup": body.backup, "improveAi": body.improveAi, "updatedAt": now.isoformat()}
    return await run_in_threadpool(_call, work)


def erase(uid: str) -> None:
    """Removes everything stored for this user (account deletion). Raises if the database cannot be reached."""
    db = _db()
    db.health_records.delete_one({"_id": uid})
    db.users.delete_one({"_id": uid})
    db.research_samples.delete_one({"_id": pseudonym(uid)})
    _audit(db, uid, "account_deleted")


_status_cache = {"at": 0.0, "value": ""}


def status() -> str:
    """For the health check: "connected", "unreachable" or "not set up". Pinged at most once a minute."""
    if not configured():
        return "not set up"
    now = time.time()
    if now - _status_cache["at"] < 60:
        return _status_cache["value"]
    try:
        _db().client.admin.command("ping")
        value = "connected"
    except Exception:
        value = "unreachable"
    _status_cache.update(at=now, value=value)
    return value


def configured() -> bool:
    return bool(os.environ.get("MONGODB_URI", "").strip())
