import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Cpu, RefreshCw, Upload, XCircle } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { CATEGORY_MAP, WASTE_CATEGORIES } from '../../utils/constants';
import { extractErrorMessage } from '../../utils/formatters';

export default function WasteScannerPanel({ onSelectCategoryForPickup }) {
  const { isDemo } = useAuth();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [demoCategory, setDemoCategory] = useState('Plastic');

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [previewUrl]);

  const handleFileSelected = (selected) => {
    if (!selected) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(selected.type)) {
      setError('Unsupported file format. Please upload a JPEG, PNG, or WEBP image.');
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.');
      return;
    }
    setError('');
    setResult(null);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera capture is not supported in this browser. Please upload an image.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setError('Camera permission denied or device unavailable. Please upload a photo instead.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) {
        const capturedFile = new File([blob], `camera-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        handleFileSelected(capturedFile);
        stopCamera();
      }
    }, 'image/jpeg', 0.9);
  };

  const handleClassify = async () => {
    if (!file) {
      setError('Please upload or capture a waste image first.');
      return;
    }
    setError('');
    setLoading(true);
    setResult(null);

    try {
      if (isDemo) {
        const cat = CATEGORY_MAP[demoCategory] || WASTE_CATEGORIES[0];
        setResult({
          mode: 'demo_simulated',
          modelAvailable: false,
          predictedCategory: cat.name,
          confidence: null,
          lowConfidence: false,
          message:
            'DEMO MODE SIMULATION: No live MobileNetV2 neural network was invoked. Showing selected category guidelines for workflow demonstration.',
          pointsPerKg: cat.pointsPerKg,
          carbonFactorPerKg: cat.carbonFactorPerKg,
          recyclingInstructions: cat.instructions,
          preparationTips: cat.tips,
        });
        return;
      }

      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/ai/classify', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data?.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to classify waste image.'));
    } finally {
      setLoading(false);
    }
  };

  const catDetails = result?.predictedCategory ? CATEGORY_MAP[result.predictedCategory] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">AI Waste Image Scanner</h2>
            <p className="text-xs text-slate-500">
              Upload or capture a waste photo for MobileNetV2 6-class identification.
            </p>
          </div>
          <Cpu className="h-5 w-5 text-emerald-600" />
        </div>

        {error && <Alert type="error">{error}</Alert>}

        {isDemo && (
          <Alert type="warning" title="Demo AI Simulation">
            In Demo Mode, choose a sample category below to preview the classification &amp; pickup
            handoff without a live FastAPI model.
            <select
              value={demoCategory}
              onChange={(e) => setDemoCategory(e.target.value)}
              className="mt-2 w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs text-slate-800"
            >
              {WASTE_CATEGORIES.map((c) => (
                <option key={c.name} value={c.name}>
                  Simulate: {c.name}
                </option>
              ))}
            </select>
          </Alert>
        )}

        <div className="flex flex-wrap gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-mint-50 text-forest-800 text-sm font-semibold cursor-pointer hover:bg-emerald-100/70">
            <Upload className="h-4 w-4" />
            <span>Upload Photo</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
          </label>

          {!cameraActive ? (
            <Button variant="secondary" onClick={startCamera}>
              <Camera className="h-4 w-4" />
              Use Camera
            </Button>
          ) : (
            <Button variant="danger" onClick={stopCamera}>
              <XCircle className="h-4 w-4" />
              Close Camera
            </Button>
          )}
        </div>

        {cameraActive && (
          <div className="space-y-2">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-60 object-cover rounded-xl bg-slate-900"
            />
            <Button onClick={captureFromCamera} className="w-full">
              Capture Frame
            </Button>
          </div>
        )}

        {previewUrl && !cameraActive && (
          <div className="space-y-3">
            <img
              src={previewUrl}
              alt="Waste preview"
              className="w-full h-64 object-contain rounded-xl bg-slate-50 border border-slate-200"
            />
            <div className="flex gap-2">
              <Button onClick={handleClassify} loading={loading} className="flex-1">
                <Cpu className="h-4 w-4" />
                Classify Waste Material
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setFile(null);
                  setPreviewUrl('');
                  setResult(null);
                }}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card className="lg:col-span-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Classification Result</h2>

        {!result && (
          <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-emerald-200 rounded-2xl bg-mint-50/40">
            Upload an image and run classification to inspect predicted category, confidence score,
            preparation tips, and Eco-Points rate.
          </div>
        )}

        {result && result.mode === 'model_not_configured' && (
          <Alert type="warning" title="Trained AI Model Not Configured">
            <p>{result.message}</p>
            <p className="mt-2 text-xs">
              Place your trained 6-class MobileNetV2 model at{' '}
              <code>ai-service/models/ecoloop_mobilenetv2.keras</code> or select the waste category
              manually when booking a pickup.
            </p>
          </Alert>
        )}

        {result && result.predictedCategory && (
          <div className="space-y-4">
            {result.mode !== 'live_model' && (
              <Alert type="warning">
                Mode: <strong>{result.mode}</strong> — {result.message}
              </Alert>
            )}

            <div className="p-4 rounded-2xl bg-mint-50 border border-emerald-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">Predicted Stream</p>
                <p className="text-2xl font-bold text-forest-900">{result.predictedCategory}</p>
                {result.confidence !== null && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Confidence: <strong>{(result.confidence * 100).toFixed(1)}%</strong>
                    {result.lowConfidence && ' (Low confidence — please verify manually)'}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Reward Rate</p>
                <p className="text-lg font-bold text-emerald-700">
                  {result.pointsPerKg ?? catDetails?.pointsPerKg} pts/kg
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                Recycling Instructions
              </h4>
              <p className="text-sm text-slate-700">
                {result.recyclingInstructions || catDetails?.instructions}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Preparation Tips
              </h4>
              <ul className="space-y-1.5">
                {(result.preparationTips?.length ? result.preparationTips : catDetails?.tips || []).map(
                  (tip) => (
                    <li key={tip} className="flex items-center gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{tip}</span>
                    </li>
                  )
                )}
              </ul>
            </div>

            {onSelectCategoryForPickup && (
              <Button
                className="w-full"
                onClick={() =>
                  onSelectCategoryForPickup(result.predictedCategory, result.scanId || null)
                }
              >
                Schedule Pickup for {result.predictedCategory}
              </Button>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
