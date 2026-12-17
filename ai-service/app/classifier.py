import json
import os
from pathlib import Path
from typing import Any, Dict, Optional

import numpy as np

WASTE_CLASSES = ["Plastic", "Paper", "Metal", "Glass", "E-Waste", "Organic"]

try:
    import tensorflow as tf  # type: ignore

    TF_AVAILABLE = True
except ImportError:
    tf = None
    TF_AVAILABLE = False


class WasteClassifier:
    """
    Six-class MobileNetV2 waste classifier.

    If TensorFlow or a trained six-class Keras model artifact is unavailable,
    this classifier explicitly reports `model_not_configured` rather than
    fabricating random scores or misusing unadapted ImageNet weights.
    """

    def __init__(
        self,
        model_path: Optional[str] = None,
        confidence_threshold: float = 0.55,
    ) -> None:
        base_dir = Path(__file__).resolve().parent.parent
        self.model_path = Path(
            model_path or os.getenv("MODEL_PATH", str(base_dir / "models" / "ecoloop_mobilenetv2.keras"))
        )
        self.class_map_path = self.model_path.with_suffix(".classes.json")
        self.confidence_threshold = float(
            os.getenv("CONFIDENCE_THRESHOLD", str(confidence_threshold))
        )
        self.classes = list(WASTE_CLASSES)
        self.model: Any = None
        self.load_error: Optional[str] = None
        self._load_model()

    def _load_model(self) -> None:
        if not TF_AVAILABLE:
            self.load_error = (
                "TensorFlow runtime is not installed in this Python environment "
                "(requires Python 3.10-3.12 with requirements-ml.txt)."
            )
            return

        if not self.model_path.exists():
            self.load_error = (
                f"Trained six-class MobileNetV2 model not found at '{self.model_path}'. "
                "Run train_mobilenetv2.py to produce the fine-tuned model artifact."
            )
            return

        try:
            self.model = tf.keras.models.load_model(str(self.model_path))
            if self.class_map_path.exists():
                with open(self.class_map_path, "r", encoding="utf-8") as fh:
                    loaded_classes = json.load(fh)
                    if isinstance(loaded_classes, list) and len(loaded_classes) == 6:
                        self.classes = loaded_classes
            self.load_error = None
        except Exception as exc:  # pragma: no cover
            self.model = None
            self.load_error = f"Failed to load MobileNetV2 model: {exc}"

    @property
    def is_model_ready(self) -> bool:
        return self.model is not None

    def predict(self, preprocessed_batch: np.ndarray) -> Dict[str, Any]:
        if not self.is_model_ready:
            return {
                "mode": "model_not_configured",
                "model_available": False,
                "predicted_category": None,
                "confidence": None,
                "low_confidence": True,
                "probabilities": {},
                "message": self.load_error
                or "Trained six-class MobileNetV2 model is not configured.",
            }

        raw_preds = self.model.predict(preprocessed_batch, verbose=0)[0]
        probs = np.asarray(raw_preds, dtype=np.float64)
        # Ensure valid probability distribution if logits were exported without softmax
        if not np.isclose(np.sum(probs), 1.0, atol=1e-2) or np.any(probs < 0):
            exp = np.exp(probs - np.max(probs))
            probs = exp / np.sum(exp)

        top_idx = int(np.argmax(probs))
        confidence = float(probs[top_idx])
        predicted_category = self.classes[top_idx]
        low_confidence = confidence < self.confidence_threshold

        prob_dict = {
            cls_name: round(float(probs[idx]), 4) for idx, cls_name in enumerate(self.classes)
        }

        message = (
            f"Low confidence prediction ({confidence:.1%}). Please confirm category manually."
            if low_confidence
            else f"Classified as {predicted_category} ({confidence:.1%} confidence)."
        )

        return {
            "mode": "live_model",
            "model_available": True,
            "predicted_category": predicted_category,
            "confidence": round(confidence, 4),
            "low_confidence": low_confidence,
            "probabilities": prob_dict,
            "message": message,
        }
