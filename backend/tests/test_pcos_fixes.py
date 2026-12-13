"""Part D fixes of 13 Dec 2026: fast food removed from the model, the Rotterdam two-signs rule, and the rate limit."""
import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app as backend  # noqa: E402
import companion  # noqa: E402

client = TestClient(backend.app)

HEALTHY = {"age": 25, "height_cm": 160, "weight_kg": 55, "irregular_cycle": False, "period_days": 5, "weight_gain": False,
           "hair_growth": False, "skin_darkening": False, "hair_loss": False, "pimples": False, "regular_exercise": True}


def predict(**changes):
    return client.post("/predict/pcos", json={**HEALTHY, **changes}).json()


def test_fast_food_is_no_longer_a_model_input_and_older_apps_that_send_it_still_work():
    assert "fast_food" not in backend.pcos_meta["features"]
    without = predict()
    assert predict(fast_food=True)["probability"] == without["probability"] == predict(fast_food=False)["probability"]
    assert without["risk_level"] == "low" and without["raised_by_rule"] is False


def test_irregular_cycles_alone_stay_low():
    r = predict(irregular_cycle=True)
    assert r["risk_level"] == "low" and r["raised_by_rule"] is False


def test_irregular_cycles_with_an_androgen_sign_are_never_shown_as_low():
    for sign in ("hair_growth", "pimples", "hair_loss"):
        r = predict(irregular_cycle=True, **{sign: True})
        assert r["risk_level"] in ("medium", "high"), sign
        if r["probability"] < 0.30:
            assert r["raised_by_rule"] is True and r["risk_level"] == "medium"
            assert any(g["key"] == "monitor" for g in r["guidance"])


def test_an_androgen_sign_with_regular_cycles_is_not_raised():
    assert predict(pimples=True)["raised_by_rule"] is False


def test_whatif_uses_the_same_rule_as_the_result():
    answers = {**HEALTHY, "irregular_cycle": True, "pimples": True}
    normal = predict(irregular_cycle=True, pimples=True)
    r = client.post("/predict/pcos/whatif", json={"answers": answers, "scenarios": [{"label": "same"}]}).json()
    assert r["baseline_risk_level"] == normal["risk_level"] == r["outcomes"][0]["risk_level"]


def test_one_client_cannot_flood_the_pcos_checks(monkeypatch):
    monkeypatch.setattr(backend, "PCOS_PER_MINUTE", 3)
    codes = [client.post("/predict/pcos", json=HEALTHY).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]
    whatif = client.post("/predict/pcos/whatif", json={"answers": HEALTHY, "scenarios": [{"label": "x"}]})
    assert whatif.status_code == 429


def test_the_pcos_limit_is_separate_from_the_chat_limit(monkeypatch):
    monkeypatch.setattr(companion, "PER_MINUTE", 1)
    assert [client.post("/predict/pcos", json=HEALTHY).status_code for _ in range(3)] == [200, 200, 200]
