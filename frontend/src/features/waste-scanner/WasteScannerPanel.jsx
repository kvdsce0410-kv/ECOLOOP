import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  Cpu,
  FileText,
  HeartHandshake,
  Info,
  Layers,
  Leaf,
  Loader2,
  Package,
  Recycle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Wine,
  Wrench,
  XCircle,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { CATEGORY_MAP, WASTE_CATEGORIES } from '../../utils/constants';
import { extractErrorMessage } from '../../utils/formatters';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const CATEGORY_ICONS = {
  Plastic: Recycle,
  Paper: FileText,
  Glass: Wine,
  Metal: Wrench,
  Organic: Leaf,
  Other: Package,
  'E-Waste': Cpu,
};

const SCANNER_DEMO_CATEGORIES = WASTE_CATEGORIES.filter((c) =>
  ['Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Other'].includes(c.name)
);

const stripWeightMentions = (text) => {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\b\d+(\.\d+)?\s*(kilograms?|kg|grams?|gm|g)\b/gi, '')
    .replace(/pts\/kg/gi, 'pts')
    .replace(/per\s*kg/gi, 'per collection')
    .replace(/\s{2,}/g, ' ')
    .trim();
};

export default function WasteScannerPanel({ onSelectCategoryForPickup }) {
  const { isDemo } = useAuth();
  const { t, lang, translateCategory } = useLanguage();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [capturedFromCamera, setCapturedFromCamera] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [demoCategory, setDemoCategory] = useState('Plastic');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const nativeCameraInputRef = useRef(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !streamRef.current) return;
    const videoEl = videoRef.current;
    videoEl.srcObject = streamRef.current;
    const onLoaded = () => {
      setCameraReady(true);
      void videoEl.play().catch(() => {});
    };
    videoEl.addEventListener('loadedmetadata', onLoaded);
    if (videoEl.readyState >= 1) {
      onLoaded();
    }
    return () => videoEl.removeEventListener('loadedmetadata', onLoaded);
  }, [cameraActive]);

  const handleFileSelected = (selected, fromCamera = false) => {
    if (!selected) return;

    if (!ALLOWED_TYPES.includes(selected.type)) {
      setError(t('scanner.errFormat'));
      return;
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      setError(t('scanner.errSize'));
      return;
    }

    setError('');
    setResult(null);
    setCapturedFromCamera(fromCamera);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleFileInputChange = (e, fromCamera = false) => {
    const selected = e.target.files?.[0];
    if (selected) {
      stopCameraStream();
      handleFileSelected(selected, fromCamera);
    }
    e.target.value = '';
  };

  const clearSelectedImage = () => {
    setFile(null);
    setPreviewUrl('');
    setCapturedFromCamera(false);
    setResult(null);
    setError('');
  };

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t('scanner.errNoCamera'));
      return;
    }
    try {
      stopCameraStream();
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch (innerErr) {
        if (innerErr?.name === 'OverconstrainedError' || innerErr?.name === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        } else {
          throw innerErr;
        }
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      const errName = err?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setError(t('scanner.errPermissionDenied'));
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setError(t('scanner.errNoDevice'));
      } else {
        setError(t('scanner.errCameraAccess'));
      }
      stopCameraStream();
    }
  };

  const captureFromCamera = () => {
    if (!videoRef.current || !cameraReady) {
      setError(t('scanner.errCameraWarming'));
      return;
    }
    const videoEl = videoRef.current;
    const width = videoEl.videoWidth || 640;
    const height = videoEl.videoHeight || 480;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setError(t('scanner.errCaptureCanvas'));
      return;
    }
    ctx.drawImage(videoEl, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError(t('scanner.errCaptureFailed'));
          return;
        }
        const capturedFile = new File([blob], `camera-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        handleFileSelected(capturedFile, true);
        stopCameraStream();
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRetake = () => {
    clearSelectedImage();
    void startCamera();
  };

  const handleClassify = async () => {
    if (loading) return;
    if (!file) {
      setError(t('scanner.errNoFile'));
      return;
    }

    setError('');
    setLoading(true);
    setResult(null);

    try {
      if (isDemo) {
        const cat = CATEGORY_MAP[demoCategory] || SCANNER_DEMO_CATEGORIES[0];
        setResult({
          mode: 'demo_simulated',
          modelAvailable: false,
          recognized: true,
          category: cat.name,
          predictedCategory: cat.name,
          detectedCategories: [cat.name],
          mixedWaste: false,
          confidence: null,
          lowConfidence: false,
          isRecyclable: cat.isRecyclable,
          description: t(`categories.${cat.name}.description`),
          acknowledgement: t(`categories.${cat.name}.acknowledgement`),
          message: t('scanner.demoSimulationMsg'),
          ecoPointsRate: cat.pointsPerKg,
          recyclingInstructions: [t(`categories.${cat.name}.instructions`)],
          preparationTips: t(`categories.${cat.name}.tips`, { returnObjects: true }) || cat.tips,
          disposalRecommendations: t(`categories.${cat.name}.disposalRecommendations`),
          multiItemNote: t('scanner.demoNoteMsg'),
        });
        return;
      }

      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/ai/classify-waste', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const payload = res.data?.data;
      if (!payload) {
        setError(t('scanner.errInvalidResponse'));
        return;
      }
      setResult(payload);
    } catch (err) {
      setError(extractErrorMessage(err, t('scanner.errClassifyFailed')));
    } finally {
      setLoading(false);
    }
  };

  const detectedCategory = result?.category || result?.predictedCategory;
  const catDetails = detectedCategory ? CATEGORY_MAP[detectedCategory] : null;
  const CategoryIcon = (detectedCategory && CATEGORY_ICONS[detectedCategory]) || Package;
  const isLocalizedNonEnglish = lang !== 'en';

  const localizedTips = detectedCategory
    ? t(`categories.${detectedCategory}.tips`, { returnObjects: true })
    : null;
  const translatedTipsFallback = Array.isArray(localizedTips) ? localizedTips : catDetails?.tips || [];

  const instructionsList = (() => {
    if (isLocalizedNonEnglish && detectedCategory) {
      return [t(`categories.${detectedCategory}.instructions`)];
    }
    if (Array.isArray(result?.recyclingInstructions) && result.recyclingInstructions.length > 0) {
      return result.recyclingInstructions.map(stripWeightMentions).filter(Boolean);
    }
    if (typeof result?.recyclingInstructions === 'string' && result.recyclingInstructions.trim()) {
      return [stripWeightMentions(result.recyclingInstructions)];
    }
    return detectedCategory ? [t(`categories.${detectedCategory}.instructions`)] : [];
  })();

  const tipsList = (() => {
    if (isLocalizedNonEnglish && detectedCategory) {
      return translatedTipsFallback;
    }
    if (Array.isArray(result?.preparationTips) && result.preparationTips.length > 0) {
      return result.preparationTips.map(stripWeightMentions).filter(Boolean);
    }
    return translatedTipsFallback;
  })();

  const detectedCategoriesList = Array.isArray(result?.detectedCategories)
    ? result.detectedCategories.filter(Boolean)
    : detectedCategory
    ? [detectedCategory]
    : [];
  const isMixedWaste = Boolean(result?.mixedWaste || detectedCategoriesList.length > 1);
  const translatedCategoriesJoined = detectedCategoriesList.map(translateCategory).join(', ');
  const effectiveRate = result?.ecoPointsRate ?? result?.pointsPerKg ?? catDetails?.pointsPerKg ?? 0;

  const visibleDescription = (() => {
    if (isLocalizedNonEnglish && isMixedWaste && translatedCategoriesJoined) {
      return t('scanner.mixedDescription', { categories: translatedCategoriesJoined });
    }
    if (isLocalizedNonEnglish && detectedCategory) {
      return t(`categories.${detectedCategory}.description`);
    }
    return (
      stripWeightMentions(result?.description) ||
      (detectedCategory ? t(`categories.${detectedCategory}.description`) : '')
    );
  })();

  const visibleAcknowledgement = (() => {
    if (isLocalizedNonEnglish && isMixedWaste && translatedCategoriesJoined) {
      return t('scanner.mixedAcknowledgement', { categories: translatedCategoriesJoined });
    }
    if (isLocalizedNonEnglish && detectedCategory) {
      return t(`categories.${detectedCategory}.acknowledgement`);
    }
    return (
      stripWeightMentions(result?.acknowledgement) ||
      (detectedCategory ? t(`categories.${detectedCategory}.acknowledgement`) : '')
    );
  })();

  const visibleDisposal = (() => {
    if (isLocalizedNonEnglish && detectedCategory) {
      return t(`categories.${detectedCategory}.disposalRecommendations`);
    }
    return (
      stripWeightMentions(result?.disposalRecommendations) ||
      (detectedCategory ? t(`categories.${detectedCategory}.disposalRecommendations`) : '')
    );
  })();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
      <Card className="lg:col-span-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t('scanner.title')}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t('scanner.subtitle')}</p>
          </div>
          <Cpu className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        </div>

        {error && <Alert type="error">{error}</Alert>}

        {isDemo && (
          <Alert type="warning" title={t('scanner.demoTitle')}>
            <p>{t('scanner.demoDesc')}</p>
            <select
              value={demoCategory}
              onChange={(e) => setDemoCategory(e.target.value)}
              className="mt-2 w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-xs text-slate-800"
            >
              {SCANNER_DEMO_CATEGORIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {t('scanner.simulatePrefix')} {translateCategory(c.name)}
                </option>
              ))}
            </select>
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:flex sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3">
          <label className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-emerald-200 bg-mint-50 text-forest-800 text-sm font-semibold cursor-pointer hover:bg-emerald-100/70 transition-colors">
            <Upload className="h-4 w-4 shrink-0" />
            <span>{t('scanner.uploadPhoto')}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="hidden"
              disabled={loading}
              onChange={(e) => handleFileInputChange(e, false)}
            />
          </label>

          <label className="lg:hidden w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-emerald-200 bg-white text-forest-800 text-sm font-semibold cursor-pointer hover:bg-emerald-50 transition-colors">
            <Camera className="h-4 w-4 shrink-0" />
            <span>{t('scanner.nativeCamera')}</span>
            <input
              ref={nativeCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              disabled={loading}
              onChange={(e) => handleFileInputChange(e, true)}
            />
          </label>

          {!cameraActive ? (
            <Button
              type="button"
              variant="secondary"
              onClick={startCamera}
              disabled={loading}
              className="w-full sm:w-auto min-h-[44px]"
            >
              <Camera className="h-4 w-4 shrink-0" />
              {t('scanner.useCamera')}
            </Button>
          ) : (
            <Button
              type="button"
              variant="danger"
              onClick={stopCameraStream}
              className="w-full sm:w-auto min-h-[44px]"
            >
              <XCircle className="h-4 w-4 shrink-0" />
              {t('scanner.closeCamera')}
            </Button>
          )}
        </div>

        <p className="text-[11px] text-slate-400">{t('scanner.acceptedFormats')}</p>

        {cameraActive && (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-xl bg-slate-900 border border-slate-200">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                webkit-playsinline="true"
                muted
                className="w-full aspect-[4/3] sm:aspect-video max-h-72 object-cover"
              />
              {!cameraReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/70 text-white text-xs gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('scanner.startingCamera')}</span>
                </div>
              )}
            </div>
            <Button
              type="button"
              onClick={captureFromCamera}
              disabled={!cameraReady}
              className="w-full"
            >
              <Camera className="h-4 w-4" />
              {t('scanner.capturePhoto')}
            </Button>
          </div>
        )}

        {previewUrl && !cameraActive && (
          <div className="space-y-3">
            <div className="relative rounded-xl bg-slate-50 border border-slate-200 overflow-hidden">
              <img
                src={previewUrl}
                alt={t('scanner.selectedPreviewAlt')}
                className="w-full h-56 sm:h-64 object-contain"
              />
              {loading && (
                <div className="absolute inset-0 bg-forest-950/55 backdrop-blur-[1px] flex flex-col items-center justify-center text-white gap-2 px-4 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-emerald-300" />
                  <p className="text-sm font-semibold">{t('scanner.analyzingTitle')}</p>
                  <p className="text-xs text-emerald-100">{t('scanner.analyzingSub')}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={handleClassify}
                loading={loading}
                disabled={loading || !file}
                className="flex-1 min-w-[160px]"
              >
                <Cpu className="h-4 w-4" />
                {loading ? t('scanner.scanningBtn') : t('scanner.scanWasteBtn')}
              </Button>

              {capturedFromCamera && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleRetake}
                  disabled={loading}
                >
                  <RotateCcw className="h-4 w-4" />
                  {t('scanner.retakeBtn')}
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                onClick={clearSelectedImage}
                disabled={loading}
                title={t('scanner.removeBtn')}
              >
                <Trash2 className="h-4 w-4" />
                <span>{t('scanner.removeBtn')}</span>
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card className="lg:col-span-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">{t('scanner.resultTitle')}</h2>
          {result?.recognized && (
            <Button type="button" size="sm" variant="ghost" onClick={clearSelectedImage}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('scanner.scanAnotherBtn')}
            </Button>
          )}
        </div>

        {!result && !loading && (
          <div className="py-12 px-4 text-center text-sm text-slate-500 border border-dashed border-emerald-200 rounded-2xl bg-mint-50/40">
            {t('scanner.emptyResult')}
          </div>
        )}

        {loading && (
          <div className="py-12 px-4 text-center text-sm text-forest-800 border border-emerald-200 rounded-2xl bg-mint-50/60 space-y-2">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-600 mx-auto" />
            <p className="font-semibold">{t('scanner.runningClassification')}</p>
            <p className="text-xs text-slate-500">{t('scanner.preprocessingSub')}</p>
          </div>
        )}

        {result && result.mode === 'model_not_configured' && (
          <Alert type="warning" title={t('scanner.modelUnavailableTitle')}>
            <p>
              {isLocalizedNonEnglish
                ? t('scanner.modelUnavailableMsg')
                : result.message || t('scanner.modelUnavailableMsg')}
            </p>
          </Alert>
        )}

        {result && result.mode === 'unrecognized_waste' && (
          <div className="space-y-4">
            <Alert type="warning" title={t('scanner.unrecognizedTitle')}>
              <p>{isLocalizedNonEnglish ? t('scanner.unclearMessage') : result.message || t('scanner.unclearMessage')}</p>
            </Alert>
            <Button type="button" variant="secondary" onClick={clearSelectedImage} className="w-full">
              <RefreshCw className="h-4 w-4" />
              {t('scanner.scanAnotherBtn')}
            </Button>
          </div>
        )}

        {result && detectedCategory && result.recognized !== false && (
          <div className="space-y-4">
            {result.mode === 'demo_simulated' ? (
              <Alert type="warning">
                {t('scanner.modeLabelPrefix')} <strong>{t('scanner.demoSimulationLabel')}</strong> —{' '}
                {t('scanner.demoSimulationMsg')}
              </Alert>
            ) : result.lowConfidence ? (
              <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold uppercase tracking-wide">{t('scanner.lowConfidenceBanner')}</p>
                  <p className="mt-0.5">
                    {t('scanner.lowConfidenceHint', {
                      category: translateCategory(detectedCategory),
                    })}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  {isLocalizedNonEnglish
                    ? t('scanner.friendlyHeadline')
                    : result.friendlyHeadline || t('scanner.friendlyHeadline')}
                </span>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-mint-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={t('scanner.scannedItemAlt')}
                    className="h-16 w-16 rounded-xl object-cover border border-emerald-200 bg-white shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold uppercase text-slate-500">
                    <CategoryIcon className="h-3.5 w-3.5 text-emerald-700" />
                    <span>{t('scanner.detectedCategoryLabel')}</span>
                    {isMixedWaste && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 text-[10px] font-bold">
                        <Layers className="h-3 w-3" />
                        {t('scanner.mixedWasteBadge')}
                      </span>
                    )}
                  </div>
                  <p className="text-2xl font-extrabold text-forest-900 tracking-tight uppercase mt-0.5">
                    {translateCategory(detectedCategory)}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-1">
                    {result.confidence !== null && result.confidence !== undefined && (
                      <span>
                        {t('scanner.confidence')}:{' '}
                        <strong>{(Number(result.confidence) * 100).toFixed(1)}%</strong>
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        result.isRecyclable ?? catDetails?.isRecyclable
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {result.isRecyclable ?? catDetails?.isRecyclable
                        ? t('scanner.recyclableBadge')
                        : t('scanner.localDisposalBadge')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-emerald-200/80">
                <p className="text-xs text-slate-500 flex items-center sm:justify-end gap-1">
                  <Award className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t('scanner.potentialEcoPointsLabel')}</span>
                </p>
                <p className="text-base font-bold text-emerald-700 mt-0.5">
                  {t('scanner.earningRateTier', { points: effectiveRate })}
                </p>
                <p className="text-[11px] text-slate-500">{t('scanner.creditedOnCollection')}</p>
              </div>
            </div>

            {isMixedWaste && detectedCategoriesList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 px-3.5 py-2.5 rounded-xl bg-teal-50/70 border border-teal-200">
                <span className="text-xs font-semibold text-teal-900">
                  {t('scanner.detectedCategoriesLabel')}
                </span>
                {detectedCategoriesList.map((catName) => (
                  <span
                    key={catName}
                    className="px-2.5 py-0.5 rounded-lg bg-white border border-teal-200 text-xs font-semibold text-teal-800"
                  >
                    {translateCategory(catName)}
                  </span>
                ))}
              </div>
            )}

            {visibleDescription && (
              <div className="p-3.5 rounded-xl bg-white border border-emerald-100">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  {t('scanner.simpleDescLabel')}
                </p>
                <p className="text-sm text-slate-800">{visibleDescription}</p>
              </div>
            )}

            {visibleAcknowledgement && (
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <p className="text-xs font-bold uppercase tracking-wider text-forest-800 mb-1">
                  {t('scanner.aiAcknowledgementTitle')}
                </p>
                <p className="text-sm font-medium text-forest-950">{visibleAcknowledgement}</p>
              </div>
            )}

            {instructionsList.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  {t('scanner.instructions')}
                </h4>
                <ol className="space-y-1.5 list-decimal list-inside text-sm text-slate-700">
                  {instructionsList.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            )}

            {tipsList.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  {t('scanner.preparationDisposalTitle')}
                </h4>
                <ul className="space-y-1.5">
                  {tipsList.map((tip) => (
                    <li key={tip} className="flex items-start gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
                {visibleDisposal && (
                  <p className="mt-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    <strong>{t('scanner.disposalGuidelineLabel')}</strong> {visibleDisposal}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-forest-50 border border-emerald-200 text-forest-900 text-xs font-medium">
              <HeartHandshake className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>
                {isLocalizedNonEnglish
                  ? t('scanner.closingMessage')
                  : result.closingMessage || t('scanner.closingMessage')}
              </span>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-slate-500 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
              <Info className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <p>
                  {isLocalizedNonEnglish
                    ? t('scanner.multiItemDefault')
                    : stripWeightMentions(result.multiItemNote) || t('scanner.multiItemDefault')}
                </p>
                {result.modelUsed && (
                  <p className="mt-0.5 text-slate-400">
                    {t('scanner.modelLabel', { model: result.modelUsed })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {onSelectCategoryForPickup && (
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => onSelectCategoryForPickup(detectedCategory, result.scanId || null)}
                >
                  {t('scanner.scheduleFor', { category: translateCategory(detectedCategory) })}
                </Button>
              )}
              <Button type="button" variant="secondary" onClick={clearSelectedImage}>
                <RefreshCw className="h-4 w-4" />
                {t('scanner.scanAnotherBtn')}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
