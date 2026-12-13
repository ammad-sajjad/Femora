"""The breast ultrasound endpoint: the gate, the classification, and the rate limit.

This endpoint had no functional backend test - the only reference to it in the suite was an auth check that
returns 401 before the handler ever runs. It is the most expensive and most safety-critical route in the app
(the gate, ResNet50 and the U-Net all run per request, measured at ~0.68 s of CPU), so it is worth covering
the things a user would notice if they broke: that a real scan is still classified, that a photo is refused
rather than given a cancer probability, and that one client cannot saturate the server.
"""
import io
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app as A  # noqa: E402
import companion  # noqa: E402

client = TestClient(A.app)
SAMPLES = Path(__file__).resolve().parent.parent.parent / "assets" / "images"


def scan(data: bytes, name: str = "scan.png"):
    return client.post("/predict/breast/scan", files={"image": (name, data, "image/png")})


@pytest.fixture(autouse=True)
def _fresh_limits():
    companion.reset_rate_limits()
    yield
    companion.reset_rate_limits()


def png(colour, size=(400, 400)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, colour).save(buf, "PNG")
    return buf.getvalue()


@pytest.mark.parametrize("sample,expected", [("breast_sample_benign.png", "benign"),
                                             ("breast_sample_malignant.png", "malignant")])
def test_the_held_out_sample_scans_are_still_classified_the_same_way(sample, expected):
    """These two come from BrEaST's held-out test split, so the answer should not drift with a model swap."""
    path = SAMPLES / sample
    if not path.exists():
        pytest.skip(f"{sample} is not in the checkout")
    r = scan(path.read_bytes(), sample)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["prediction"] == expected
    assert 0.0 <= body["confidence"] <= 1.0
    assert abs(sum(p["probability"] for p in body["probabilities"]) - 1.0) < 0.01, "probabilities must sum to 1"
    assert body["summary"].strip()
    assert body["disclaimer"].strip(), "a result must never be shown without its disclaimer"


def test_a_colour_photo_is_refused_rather_than_given_a_cancer_probability():
    r = scan(png((210, 120, 60)))
    assert r.status_code == 422
    assert "grayscale" in r.json()["detail"].lower() or "colour" in r.json()["detail"].lower()


def test_a_file_that_is_not_an_image_is_refused_politely():
    r = scan(b"this is not a PNG")
    assert r.status_code in (400, 422), r.text
    assert r.json()["detail"]


def test_an_upload_over_ten_megabytes_is_refused():
    r = scan(b"\x89PNG\r\n\x1a\n" + b"\0" * (A.MAX_UPLOAD_BYTES + 10))
    assert r.status_code == 413
    assert "10 MB" in r.json()["detail"]


def test_one_client_cannot_saturate_the_server_with_scans():
    """Every other costly endpoint rate-limits; this one did not, and a guest token takes seconds to get."""
    path = SAMPLES / "breast_sample_benign.png"
    if not path.exists():
        pytest.skip("sample scan is not in the checkout")
    data = path.read_bytes()
    codes = [scan(data).status_code for _ in range(companion.PER_MINUTE + 2)]
    assert codes[0] == 200, "the first scan must still work"
    assert 429 in codes, "the scan endpoint must be rate-limited like chat, voice and the report reader"
    assert codes.index(429) <= companion.PER_MINUTE + 1
