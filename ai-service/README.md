# EcoLoop AI Waste Classification Microservice

Standalone **Python + FastAPI + TensorFlow/Keras MobileNetV2** inference microservice supporting 6 waste categories:

`Plastic` · `Paper` · `Metal` · `Glass` · `E-Waste` · `Organic`

## Why Transfer Learning / Fine-Tuning Is Required
Default ImageNet-pretrained MobileNetV2 outputs 1,000 ImageNet object classes (e.g., *water bottle*, *carton*, *banana*) and **does not** reliably classify waste into EcoLoop's 6 recycling streams without fine-tuning. Therefore:
1. `train_mobilenetv2.py` freezes ImageNet MobileNetV2 base weights, trains a 6-class GlobalAveragePooling + Dropout + Softmax classification head, and then fine-tunes the top 30 layers with a low learning rate (`1e-4`).
2. Recommended training dataset composition:
   - **TrashNet** (Plastic, Paper, Metal, Glass + cardboard merged into Paper)
   - **RealWaste / Garbage Classification (Kaggle)** for **Organic** and **E-Waste** samples (~400–600 images per class minimum).
3. Expected validation accuracy on a balanced 6-class split (80/20): ~85–92% depending on lighting/background diversity; mixed-material or occluded waste may yield low confidence (`< 55%`), which the API flags via `low_confidence: true`.
4. If no trained model file (`models/ecoloop_mobilenetv2.keras`) is present, `/predict` explicitly returns `mode: "model_not_configured"` and **never** generates fake or random scores.

## Running Locally
```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
# On Python 3.10-3.12, also install TensorFlow for live model inference/training:
pip install -r requirements-ml.txt

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Training a 6-Class Model
```bash
python train_mobilenetv2.py --data_dir ./dataset --epochs 15 --output models/ecoloop_mobilenetv2.keras
```

## Running Tests
```bash
pytest -v
```
