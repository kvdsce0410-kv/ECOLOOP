import io
import numpy as np
from PIL import Image, UnidentifiedImageError

TARGET_SIZE = (224, 224)
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails format, size, or decoding checks."""


def validate_and_preprocess_image(raw_bytes: bytes, content_type: str | None) -> np.ndarray:
    """
    Validate raw image bytes & MIME type, resize to 224x224 RGB, and apply
    MobileNetV2 normalization (scaling pixel intensities from [0, 255] to [-1, 1]).
    """
    if content_type and content_type.lower() not in ALLOWED_CONTENT_TYPES:
        raise ImageValidationError(
            f"Unsupported image format '{content_type}'. Allowed formats: JPEG, PNG, WEBP."
        )

    if not raw_bytes:
        raise ImageValidationError("Uploaded image file is empty.")

    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise ImageValidationError("Uploaded image exceeds maximum allowed size of 5 MB.")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            rgb_img = img.convert("RGB")
            resized = rgb_img.resize(TARGET_SIZE, Image.Resampling.BILINEAR)
            arr = np.asarray(resized, dtype=np.float32)
    except (UnidentifiedImageError, OSError) as exc:
        raise ImageValidationError("Invalid or corrupted image file.") from exc

    # Equivalent to tf.keras.applications.mobilenet_v2.preprocess_input: (x / 127.5) - 1.0
    normalized = (arr / 127.5) - 1.0
    return np.expand_dims(normalized, axis=0)
