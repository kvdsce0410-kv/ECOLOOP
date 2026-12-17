from typing import Dict, Optional
from pydantic import BaseModel


class HealthResponse(BaseModel):
    service: str
    status: str
    model_available: bool
    tensorflow_available: bool
    mode: str
    classes: list[str]


class PredictionResponse(BaseModel):
    mode: str
    model_available: bool
    predicted_category: Optional[str] = None
    confidence: Optional[float] = None
    low_confidence: bool = False
    probabilities: Dict[str, float] = {}
    message: str
