from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.classifier import TF_AVAILABLE, WASTE_CLASSES, WasteClassifier
from app.preprocessing import ImageValidationError, validate_and_preprocess_image
from app.schemas import HealthResponse, PredictionResponse

app = FastAPI(
    title="EcoLoop AI Waste Classification Service",
    description="Standalone MobileNetV2 6-class waste image preprocessing and inference microservice.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

classifier = WasteClassifier()


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    mode = "live_model" if classifier.is_model_ready else "model_not_configured"
    return HealthResponse(
        service="ecoloop-ai-service",
        status="ok",
        model_available=classifier.is_model_ready,
        tensorflow_available=TF_AVAILABLE,
        mode=mode,
        classes=classifier.classes if classifier.is_model_ready else WASTE_CLASSES,
    )


@app.post("/predict", response_model=PredictionResponse)
async def predict_waste(file: UploadFile = File(...)) -> PredictionResponse:
    raw_bytes = await file.read()
    try:
        preprocessed_batch = validate_and_preprocess_image(raw_bytes, file.content_type)
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    result = classifier.predict(preprocessed_batch)
    return PredictionResponse(**result)
