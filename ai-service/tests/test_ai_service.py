import io
import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from app.classifier import WasteClassifier
from app.main import app


def make_test_image_bytes(fmt: str = "PNG") -> bytes:
    img = Image.new("RGB", (120, 120), color=(34, 139, 34))
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def test_health_endpoint():
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["service"] == "ecoloop-ai-service"
    assert len(body["classes"]) == 6


def test_predict_missing_model_honest_response():
    client = TestClient(app)
    img_bytes = make_test_image_bytes("PNG")
    res = client.post(
        "/predict",
        files={"file": ("bottle.png", img_bytes, "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    if not body["model_available"]:
        assert body["mode"] == "model_not_configured"
        assert body["predicted_category"] is None
        assert body["confidence"] is None


def test_predict_rejects_invalid_image_format():
    client = TestClient(app)
    res = client.post(
        "/predict",
        files={"file": ("notes.txt", b"not-an-image", "text/plain")},
    )
    assert res.status_code == 400
    assert "Unsupported image format" in res.json()["detail"]


def test_predict_rejects_corrupted_image_bytes():
    client = TestClient(app)
    res = client.post(
        "/predict",
        files={"file": ("corrupt.jpg", b"invalid-jpeg-bytes", "image/jpeg")},
    )
    assert res.status_code == 400
    assert "Invalid or corrupted" in res.json()["detail"]


class _StubModel:
    def __init__(self, probs):
        self._probs = np.array([probs], dtype=np.float32)

    def predict(self, _batch, verbose=0):
        return self._probs


def test_low_confidence_detection_with_model():
    clf = WasteClassifier(model_path="models/nonexistent.keras", confidence_threshold=0.55)
    # Attach a deterministic stub model to verify post-processing & low-confidence flag
    clf.model = _StubModel([0.40, 0.25, 0.15, 0.10, 0.05, 0.05])
    batch = np.zeros((1, 224, 224, 3), dtype=np.float32)
    out = clf.predict(batch)
    assert out["mode"] == "live_model"
    assert out["predicted_category"] == "Plastic"
    assert out["confidence"] == 0.4
    assert out["low_confidence"] is True
