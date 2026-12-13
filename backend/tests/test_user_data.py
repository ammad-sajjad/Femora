import base64
import sys
from pathlib import Path

import mongomock
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import api_auth  # noqa: E402
import app as backend  # noqa: E402
import user_data  # noqa: E402

client = TestClient(backend.app)
KEY = base64.b64encode(b"k" * 32).decode()

RECORD = {
    "profile": {"name": "Ayesha Khan", "age": 27, "heightCm": 160, "weightKg": 64, "concerns": ["pcos"], "language": "en"},
    "pcos": {"date": "2026-12-01T00:00:00", "percent": 68, "level": "high", "bmi": 25.0, "factors": ["irregular cycle"]},
    "periods": [{"start": "2026-09-01T00:00:00", "end": "2026-09-05T00:00:00"},
                {"start": "2026-10-04T00:00:00", "end": "2026-10-08T00:00:00"},
                {"start": "2026-11-09T00:00:00", "end": None}],
    "logs": [{"date": "2026-11-02T00:00:00", "symptoms": ["acne", "cramps"], "mood": "low", "notes": "fight with my sister"},
             {"date": "2026-11-03T00:00:00", "symptoms": ["acne"], "mood": "okay", "notes": ""}],
    "reports": [{"title": "CBC from Shaukat Khanum"}],
    "heart": [{"date": "2026-11-03T07:00:00", "bpm": 64, "resting": True}],
}


@pytest.fixture
def db(monkeypatch):
    """An in-memory MongoDB, the data key set, and tokens of the form 'token-<uid>'."""
    monkeypatch.setenv("FEMORA_DATA_KEY", KEY)
    monkeypatch.setenv("MONGODB_URI", "mongodb://in-memory")
    fake = mongomock.MongoClient()
    monkeypatch.setattr(user_data, "_client", fake)
    monkeypatch.setattr(user_data, "_indexed", True)
    monkeypatch.setattr(api_auth, "_verify", lambda token: token[6:] if token.startswith("token-") else None)
    return fake["femora"]


def as_user(uid):
    return {"Authorization": f"Bearer token-{uid}"}


def test_no_token_no_data(db):
    assert client.get("/me/record").status_code == 401
    assert client.put("/me/record", json={"record": RECORD}).status_code == 401
    assert client.get("/me/record", headers={"Authorization": "Bearer forged"}).status_code == 401


def test_both_choices_are_on_by_default_and_the_backup_is_encrypted(db):
    r = client.get("/me/record", headers=as_user("u1"))
    assert r.status_code == 200 and r.json()["record"] is None and r.json()["settings"] == {"backup": True, "improveAi": True}
    assert client.put("/me/record", json={"record": RECORD}, headers=as_user("u1")).status_code == 200

    stored = db.health_records.find_one({"_id": "u1"})
    raw = str(stored)
    for secret in ("Ayesha", "acne", "sister", "Shaukat", "irregular"):
        assert secret not in raw  # nothing readable in the database
    assert client.get("/me/record", headers=as_user("u1")).json()["record"] == RECORD  # but she gets it back whole
    assert db.users.find_one({"_id": "u1"}).keys() >= {"backup", "improveAi"}
    assert "email" not in db.users.find_one({"_id": "u1"}) and "name" not in db.users.find_one({"_id": "u1"})


def test_one_user_never_sees_another(db):
    client.put("/me/record", json={"record": RECORD}, headers=as_user("u1"))
    assert client.get("/me/record", headers=as_user("u2")).json()["record"] is None
    # A ciphertext moved into another user's document cannot be opened as hers: the uid is bound into the encryption.
    db.health_records.insert_one({"_id": "u2", **{k: v for k, v in db.health_records.find_one({"_id": "u1"}).items() if k != "_id"}})
    assert client.get("/me/record", headers=as_user("u2")).json()["record"] is None


def test_the_research_sample_is_anonymous(db):
    client.put("/me/record", json={"record": RECORD}, headers=as_user("u1"))
    (doc,) = list(db.research_samples.find())
    assert doc["_id"] != "u1" and "u1" not in str(doc)
    sample = doc["sample"]
    assert sample["ageBand"] == "25-29" and sample["bmi"] == 25.0
    assert sample["cycleLengths"] == [33, 36] and sample["periodLengths"] == [5, 5]
    assert sample["symptomCounts"] == {"acne": 2, "cramps": 1} and sample["daysLogged"] == 2
    assert sample["pcos"]["percent"] == 68 and sample["restingHeartRates"] == [64]
    text = str(sample)
    for identifying in ("Ayesha", "sister", "Shaukat", "2026"):
        assert identifying not in text


def test_turning_choices_off_removes_what_they_stored(db):
    client.put("/me/record", json={"record": RECORD}, headers=as_user("u1"))
    r = client.put("/me/record", json={"record": RECORD, "backup": False, "improveAi": False}, headers=as_user("u1"))
    assert r.status_code == 200
    assert db.health_records.count_documents({}) == 0 and db.research_samples.count_documents({}) == 0
    assert client.get("/me/record", headers=as_user("u1")).json()["settings"] == {"backup": False, "improveAi": False}
    actions = sorted(a["action"] for a in db.audit_log.find())
    assert actions == ["backup_off", "improveAi_off"]
    assert "u1" not in str(list(db.audit_log.find()))


def test_improving_femora_works_without_a_backup(db):
    client.put("/me/record", json={"record": RECORD, "backup": False, "improveAi": True}, headers=as_user("u1"))
    assert db.health_records.count_documents({}) == 0 and db.research_samples.count_documents({}) == 1


def test_deleting_the_account_erases_her_cloud_data(db, monkeypatch):
    import types
    deleted = []
    fake_auth = types.SimpleNamespace(delete_user=lambda uid, app=None: deleted.append(uid), UserNotFoundError=KeyError)
    monkeypatch.setitem(sys.modules, "firebase_admin", types.SimpleNamespace(auth=fake_auth))
    monkeypatch.setitem(sys.modules, "firebase_admin.auth", fake_auth)
    import email_otp
    monkeypatch.setattr(email_otp, "_firebase", lambda: None)
    client.put("/me/record", json={"record": RECORD}, headers=as_user("u1"))
    client.put("/me/record", json={"record": RECORD}, headers=as_user("u2"))

    assert client.post("/auth/account/delete", headers=as_user("u1")).status_code == 200
    assert deleted == ["u1"]
    assert db.users.find_one({"_id": "u1"}) is None and db.health_records.find_one({"_id": "u1"}) is None
    assert db.research_samples.count_documents({}) == 1  # only u2's is left
    assert db.health_records.find_one({"_id": "u2"}) is not None
    assert "account_deleted" in [a["action"] for a in db.audit_log.find()]


def test_without_a_database_the_app_is_told_calmly(monkeypatch):
    monkeypatch.delenv("MONGODB_URI", raising=False)
    monkeypatch.setattr(user_data, "_client", None)
    monkeypatch.setattr(api_auth, "_verify", lambda token: "u1")
    r = client.get("/me/record", headers=as_user("u1"))
    assert r.status_code == 503 and "safe on your phone" in r.json()["detail"]


def test_a_huge_record_is_refused(db, monkeypatch):
    monkeypatch.setattr(user_data, "MAX_RECORD_BYTES", 100)
    assert client.put("/me/record", json={"record": RECORD}, headers=as_user("u1")).status_code == 413


def test_the_health_check_reports_the_database(db, monkeypatch):
    monkeypatch.setattr(user_data, "_status_cache", {"at": 0.0, "value": ""})
    assert client.get("/health").json()["database"] == "connected"
    monkeypatch.delenv("MONGODB_URI")
    assert client.get("/health").json()["database"] == "not set up"


def test_the_anonymous_pcos_sample_is_a_labelled_training_example():
    sample = user_data.anonymise({
        "profile": {"name": "Ayesha", "age": 27, "heightCm": 160, "weightKg": 66},
        "pcos": {"percent": 68, "level": "high", "bmi": 25.8, "factors": ["Irregular cycle"], "doctorConfirmed": "yes",
                 "answers": {"age": 27, "height_cm": 160, "weight_kg": 66, "waist_in": 34, "hip_in": 40,
                             "irregular_cycle": True, "period_days": 9, "weight_gain": True, "hair_growth": True,
                             "skin_darkening": False, "hair_loss": False, "pimples": True, "fast_food": True,
                             "regular_exercise": False}},
    })
    pcos = sample["pcos"]
    assert pcos["doctorConfirmed"] == "yes"
    assert pcos["answers"]["hair_growth"] is True and pcos["answers"]["period_days"] == 9
    assert pcos["answers"]["waist_hip_ratio"] == 0.85
    # exact age, height and weight never leave the backup
    assert not {"age", "height_cm", "weight_kg", "waist_in", "hip_in"} & set(pcos["answers"])
    assert "Ayesha" not in str(sample) and sample["ageBand"] == "25-29"


def test_flow_is_counted_in_the_anonymous_sample():
    sample = user_data.anonymise({"logs": [{"date": "2026-12-01", "flow": "heavy"}, {"date": "2026-12-02", "flow": "heavy"},
                                           {"date": "2026-12-03", "flow": "light"}, {"date": "2026-12-04", "flow": "bogus"}]})
    assert sample["flowCounts"] == {"heavy": 2, "light": 1}
