"""Seeds realistic Femora users into Firebase + MongoDB through the real API, for scale testing.

Every user is created with the Firebase Admin SDK, signed in for a real ID token, scored by the real PCOS
and breast-risk models, and backed up through PUT /me/record. So one run exercises: api_auth token
verification, both XGBoost models, AES-256-GCM sealing, the research anonymiser and Atlas writes.

The cohort is written to scripts/seeded_users.json so it can be removed in one command:
    ml/.venv/Scripts/python.exe scripts/seed_test_users.py --delete

Emails use example.com (RFC 2606 reserved) so no real mailbox is ever claimed. Names are realistic so the
admin panel reads naturally. Ages, BMIs and cycle histories deliberately include edge cases: single-cycle
users, 60-day PCOS-like cycles, ongoing periods with no end date, users with no logs at all.

    ml/.venv/Scripts/python.exe scripts/seed_test_users.py --count 95
"""
from __future__ import annotations

import argparse
import json
import os
import random
import sys
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

API = os.environ.get("FEMORA_API", "http://127.0.0.1:8000")
MANIFEST = ROOT / "scripts" / "seeded_users.json"
WEB_API_KEY = "AIzaSyDYZBXIqb7NB9U1qjby8pMhkiHViD2cu4M"  # lib/firebase_options.dart (public client key)

FIRST = ["Ayesha", "Fatima", "Zainab", "Maryam", "Hira", "Sana", "Iqra", "Noor", "Amna", "Rabia", "Sadia",
         "Aqsa", "Mehwish", "Komal", "Saba", "Areeba", "Bushra", "Nimra", "Kiran", "Laiba", "Mahnoor",
         "Anam", "Tooba", "Zoya", "Eman", "Haleema", "Sumaiya", "Warda", "Alishba", "Javeria"]
LAST = ["Khan", "Ahmed", "Malik", "Siddiqui", "Butt", "Shaikh", "Qureshi", "Raza", "Hussain", "Iqbal",
        "Javed", "Nawaz", "Farooq", "Mahmood", "Rashid", "Zafar", "Abbas", "Chaudhry", "Bhatti", "Sheikh"]
SYMPTOMS = ["cramps", "bloating", "headache", "fatigue", "acne", "backache", "nausea"]
MOODS = ["great", "good", "okay", "low", "bad"]
CONCERNS = ["pcos", "cycle", "breast", "fertility", "general"]


def post(path: str, body: dict, token: str | None = None, method: str = "POST") -> dict:
    data = json.dumps(body).encode()
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{API}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b"{}")


def id_token(uid: str) -> str:
    """A real Firebase ID token for this uid, the same kind the app sends."""
    from firebase_admin import auth
    import email_otp
    custom = auth.create_custom_token(uid, app=email_otp._firebase()).decode()
    body = json.dumps({"token": custom, "returnSecureToken": True}).encode()
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key={WEB_API_KEY}"
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())["idToken"]


# ---------------------------------------------------------------- one woman's history

def cycle_history(rng: random.Random, profile_kind: str) -> tuple[list[dict], list[dict]]:
    """6 to 12 months of periods and daily logs. profile_kind shapes how regular the cycles are."""
    if profile_kind == "single":                      # only one period logged: the cold-start case
        months, mean_len, spread = 1, 29, 0
    elif profile_kind == "pcos":                      # long, erratic cycles
        months, mean_len, spread = rng.randint(6, 12), rng.randint(42, 58), 14
    elif profile_kind == "irregular":
        months, mean_len, spread = rng.randint(6, 12), rng.randint(31, 38), 8
    elif profile_kind == "short":
        months, mean_len, spread = rng.randint(8, 12), rng.randint(21, 24), 2
    else:                                             # typical
        months, mean_len, spread = rng.randint(6, 12), rng.randint(27, 31), 3

    today = date.today()
    starts: list[date] = []
    cursor = today - timedelta(days=mean_len * months)
    for _ in range(months):
        starts.append(cursor)
        cursor = cursor + timedelta(days=max(15, int(rng.gauss(mean_len, spread))))
        if cursor > today:
            break

    periods = []
    for i, s in enumerate(starts):
        bleed = rng.randint(3, 7)
        ongoing = (i == len(starts) - 1) and rng.random() < 0.25   # a period still in progress
        periods.append({"start": datetime(s.year, s.month, s.day).isoformat(),
                        "end": None if ongoing else datetime(*(s + timedelta(days=bleed - 1)).timetuple()[:3]).isoformat()})

    logs = []
    n_logs = 0 if rng.random() < 0.12 else rng.randint(8, 60)      # some users log nothing at all
    chosen = rng.sample(range(0, 120), min(n_logs, 120))
    for offset in sorted(chosen):
        d = today - timedelta(days=offset)
        logs.append({
            "date": datetime(d.year, d.month, d.day).isoformat(),
            "symptoms": rng.sample(SYMPTOMS, rng.randint(0, 3)),
            "mood": rng.choice(MOODS) if rng.random() < 0.85 else None,
            "notes": "",
            "sleepHours": round(rng.uniform(4, 9.5) * 2) / 2 if rng.random() < 0.8 else None,
            "stress": rng.randint(1, 5) if rng.random() < 0.8 else None,
            "energy": rng.randint(1, 5) if rng.random() < 0.8 else None,
        })
    return periods, logs


def pcos_answers(rng: random.Random, kind: str, age: int, h: float, w: float) -> dict:
    heavy = kind == "pcos"
    return {
        "age": age, "height_cm": h, "weight_kg": w,
        "waist_in": round(rng.uniform(26, 44), 1), "hip_in": round(rng.uniform(32, 50), 1),
        "irregular_cycle": heavy or rng.random() < 0.3,
        "period_days": rng.randint(2, 8),
        "weight_gain": heavy or rng.random() < 0.35,
        "hair_growth": heavy and rng.random() < 0.8 or rng.random() < 0.2,
        "skin_darkening": heavy and rng.random() < 0.7 or rng.random() < 0.15,
        "hair_loss": rng.random() < 0.3,
        "pimples": rng.random() < 0.45,
        "fast_food": rng.random() < 0.5,
        "regular_exercise": rng.random() < 0.3,
    }


def breast_answers(rng: random.Random, age: int, h: float, w: float) -> dict:
    post_meno = age >= 50
    return {
        "age": age, "height_cm": h, "weight_kg": w,
        "menopause": "post" if post_meno else "pre",
        "hormone_therapy": rng.random() < 0.1 if post_meno else None,
        "surgical_menopause": rng.random() < 0.08 if post_meno else None,
        "first_birth": rng.choice(["under_30", "30_or_older", "never", "unknown"]),
        "relatives_with_breast_cancer": rng.choice([None, 0, 0, 0, 1, 2]),
        "breast_biopsy": rng.random() < 0.12,
        "breast_density": rng.choice([None, None, None, "a", "b", "c", "d"]),
        "last_mammogram": rng.choice([None, None, "normal", "false_positive"]),
        "symptoms": [],
    }


def build(rng: random.Random, name: str, kind: str, token: str) -> tuple[dict, list[str]]:
    """One user's full record, with the PCOS and breast-risk results coming from the real models."""
    problems: list[str] = []
    age = rng.choice([18, 19, 22, 24, 26, 28, 31, 34, 37, 41, 45, 52])
    h = round(rng.uniform(145, 175), 1)
    bmi_target = rng.choice([17.5, 19, 22, 25, 28, 32, 36, 41])
    w = round(bmi_target * (h / 100) ** 2, 1)
    w = min(max(w, 25.0), 200.0)

    periods, logs = cycle_history(rng, kind)

    pa = pcos_answers(rng, kind, age, h, w)
    pcos = None
    try:
        r = post("/predict/pcos", pa, token)
        pcos = {"date": datetime.now(timezone.utc).isoformat(), "percent": round(r["probability"] * 100),
                "level": r["risk_level"], "bmi": r["bmi"],
                "factors": [f["label"] for f in r.get("factors", [])],
                "answers": pa, "doctorConfirmed": rng.choice([None, True, False])}
    except urllib.error.HTTPError as e:
        problems.append(f"/predict/pcos HTTP {e.code}: {e.read()[:200]!r} for {json.dumps(pa)}")

    ba = breast_answers(rng, age, h, w)
    breast = None
    try:
        r = post("/predict/breast/risk", ba, token)
        breast = {"date": datetime.now(timezone.utc).isoformat(), "probability": r["probability"],
                  "average": r["average_probability"], "relativeRisk": r["relative_risk"],
                  "level": r["risk_level"], "ageGroup": r["age_group"],
                  "factors": [f["label"] for f in r.get("factors", [])],
                  "redFlags": [f["label"] for f in r.get("red_flags", [])]}
    except urllib.error.HTTPError as e:
        problems.append(f"/predict/breast/risk HTTP {e.code}: {e.read()[:200]!r} for {json.dumps(ba)}")

    record = {
        "profile": {"name": name, "age": age, "heightCm": h, "weightKg": w,
                    "concerns": rng.sample(CONCERNS, rng.randint(1, 3)),
                    "language": rng.choice(["en", "en", "en", "ur"]), "personalize": True, "onboarded": True,
                    "reportReaderConsent": rng.random() < 0.5, "cloudBackup": True, "improveAi": True,
                    "privacyNoticeSeen": True},
        "pcos": pcos, "breastRisk": breast, "scan": None,
        "logs": logs, "periods": periods, "reports": [], "heart": [],
    }
    return record, problems


# ---------------------------------------------------------------- run

def seed(count: int) -> None:
    import companion  # loads backend/.env
    import email_otp
    from firebase_admin import auth

    rng = random.Random(20261213)
    kinds = (["typical"] * 10 + ["irregular"] * 5 + ["pcos"] * 5 + ["short"] * 2 + ["single"] * 2)
    made, problems = [], []

    for i in range(count):
        first, last = rng.choice(FIRST), rng.choice(LAST)
        name = f"{first} {last}"
        email = f"{first.lower()}.{last.lower()}{i + 1:03d}@example.com"
        kind = kinds[i % len(kinds)]
        try:
            user = auth.create_user(email=email, display_name=name, email_verified=True,
                                    app=email_otp._firebase())
        except Exception as e:
            problems.append(f"create_user {email}: {type(e).__name__}: {e}")
            continue
        try:
            token = id_token(user.uid)
            record, probs = build(rng, name, kind, token)
            problems += probs
            res = post("/me/record", {"record": record, "backup": True, "improveAi": True}, token, method="PUT")
            made.append({"uid": user.uid, "email": email, "name": name, "kind": kind,
                         "periods": len(record["periods"]), "logs": len(record["logs"]),
                         "pcos": (record["pcos"] or {}).get("level"),
                         "breast": (record["breastRisk"] or {}).get("level"),
                         "saved": res.get("saved", False)})
        except urllib.error.HTTPError as e:
            problems.append(f"seed {email}: HTTP {e.code}: {e.read()[:300]!r}")
        except Exception as e:
            problems.append(f"seed {email}: {type(e).__name__}: {e}")
        if (i + 1) % 10 == 0:
            print(f"  {i + 1}/{count} ... {len(problems)} problems so far", flush=True)

    MANIFEST.write_text(json.dumps({"created": datetime.now(timezone.utc).isoformat(),
                                    "users": made, "problems": problems}, indent=1), encoding="utf-8")
    print(f"\nseeded {len(made)}/{count} users -> {MANIFEST.name}")
    if problems:
        print(f"\n{len(problems)} PROBLEMS:")
        for p in problems[:40]:
            print("  -", p)


def delete() -> None:
    import companion
    import email_otp
    from firebase_admin import auth
    import user_data

    if not MANIFEST.exists():
        print("no manifest; nothing to delete")
        return
    users = json.loads(MANIFEST.read_text(encoding="utf-8"))["users"]
    gone = 0
    for u in users:
        try:
            user_data.erase(u["uid"])
        except Exception as e:
            print(f"  cloud erase {u['email']}: {e}")
        try:
            auth.delete_user(u["uid"], app=email_otp._firebase())
            gone += 1
        except Exception as e:
            print(f"  auth delete {u['email']}: {e}")
    print(f"deleted {gone}/{len(users)} seeded users")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=95)
    ap.add_argument("--delete", action="store_true")
    a = ap.parse_args()
    delete() if a.delete else seed(a.count)
