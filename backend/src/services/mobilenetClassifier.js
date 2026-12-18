const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const tf = require('@tensorflow/tfjs');
const mobilenet = require('@tensorflow-models/mobilenet');
const { AppError } = require('../middleware/errorHandler');

const CACHE_DIR = path.resolve(__dirname, '../../.data/mobilenet_v2_cache');
const ARTIFACTS_JSON_PATH = path.join(CACHE_DIR, 'model-artifacts.json');
const WEIGHTS_BIN_PATH = path.join(CACHE_DIR, 'weights.bin');

const SUPPORTED_SHARP_FORMATS = new Set(['jpeg', 'jpg', 'png', 'webp']);
const UNCLEAR_IMAGE_MESSAGE =
  "We couldn't clearly identify the waste in this image. Please upload a clearer photograph.";

// Curated ImageNet -> 6 EcoLoop Waste Category taxonomy with friendly descriptors (never raw ImageNet taxonomy)
const CATEGORY_TAXONOMY = [
  {
    category: 'Plastic',
    patterns: [
      { match: 'water bottle', desc: 'Plastic water bottle' },
      { match: 'pop bottle', desc: 'Plastic beverage bottle' },
      { match: 'soda bottle', desc: 'Plastic soda bottle' },
      { match: 'pill bottle', desc: 'Plastic container or pill bottle' },
      { match: 'plastic bag', desc: 'Plastic bag or flexible film' },
      { match: 'soap dispenser', desc: 'Plastic pump bottle or dispenser' },
      { match: 'lotion', desc: 'Plastic toiletry bottle' },
      { match: 'sunscreen', desc: 'Plastic squeeze bottle' },
      { match: 'sunblock', desc: 'Plastic squeeze bottle' },
      { match: 'bucket', desc: 'Rigid plastic bucket' },
      { match: 'pail', desc: 'Plastic pail or container' },
      { match: 'water jug', desc: 'Plastic water jug' },
      { match: 'measuring cup', desc: 'Plastic cup or container' },
      { match: 'strainer', desc: 'Plastic household item' },
      { match: 'pencil box', desc: 'Plastic case or box' },
      { match: 'lighter', desc: 'Plastic disposable item' },
      { match: 'lens cap', desc: 'Hard plastic cap' },
      { match: 'bathing cap', desc: 'Synthetic flexible wrap' },
      { match: 'shower cap', desc: 'Synthetic film wrap' },
      { match: 'petri dish', desc: 'Clear plastic dish' },
      { match: 'syringe', desc: 'Plastic disposable item' },
      { match: 'tub', desc: 'Plastic tub or container' },
      { match: 'tray', desc: 'Packaging tray' },
    ],
  },
  {
    category: 'Paper',
    patterns: [
      { match: 'carton', desc: 'Cardboard carton or box' },
      { match: 'envelope', desc: 'Paper envelope or stationery' },
      { match: 'book jacket', desc: 'Printed paper or magazine cover' },
      { match: 'comic book', desc: 'Printed paper booklet' },
      { match: 'menu', desc: 'Printed paper sheet' },
      { match: 'paper towel', desc: 'Paper towel or tissue' },
      { match: 'toilet tissue', desc: 'Paper tissue roll' },
      { match: 'toilet paper', desc: 'Paper tissue roll' },
      { match: 'bathroom tissue', desc: 'Paper tissue roll' },
      { match: 'binder', desc: 'Paperboard folder or binder' },
      { match: 'ring-binder', desc: 'Paperboard binder' },
      { match: 'crossword puzzle', desc: 'Newsprint or printed paper' },
      { match: 'packet', desc: 'Paper or cardboard packet' },
      { match: 'matchstick', desc: 'Paperboard/wood packaging' },
      { match: 'crate', desc: 'Shipping box or crate' },
      { match: 'file, file cabinet', desc: 'Paper files or folders' },
    ],
  },
  {
    category: 'Glass',
    patterns: [
      { match: 'beer bottle', desc: 'Glass beverage bottle' },
      { match: 'wine bottle', desc: 'Glass bottle' },
      { match: 'beer glass', desc: 'Glassware item' },
      { match: 'goblet', desc: 'Glassware item' },
      { match: 'beaker', desc: 'Clear glass container' },
      { match: 'hourglass', desc: 'Glass object' },
      { match: 'loupe', desc: 'Optical glass item' },
      { match: 'perfume', desc: 'Glass perfume bottle' },
      { match: 'pitcher', desc: 'Glass pitcher or carafe' },
      { match: 'vase', desc: 'Glass vase or jar' },
      { match: 'whiskey jug', desc: 'Glass bottle or jug' },
      { match: 'cocktail shaker', desc: 'Beverage shaker/glass' },
      { match: 'red wine', desc: 'Glass bottle' },
    ],
  },
  {
    category: 'Metal',
    patterns: [
      { match: 'milk can', desc: 'Metal can or tin' },
      { match: 'steel drum', desc: 'Metal drum or container' },
      { match: 'can opener', desc: 'Metal tool or hardware' },
      { match: 'tin opener', desc: 'Metal utensil' },
      { match: 'bottlecap', desc: 'Metal bottle cap' },
      { match: 'corkscrew', desc: 'Metal tool' },
      { match: 'frying pan', desc: 'Metal cookware scrap' },
      { match: 'frypan', desc: 'Metal cookware scrap' },
      { match: 'skillet', desc: 'Cast or stamped metal pan' },
      { match: 'wok', desc: 'Metal pan' },
      { match: 'teapot', desc: 'Metal pot or kettle' },
      { match: 'coffeepot', desc: 'Metal pot' },
      { match: 'ladle', desc: 'Metal utensil' },
      { match: 'screw', desc: 'Metal hardware scrap' },
      { match: 'nail', desc: 'Metal hardware scrap' },
      { match: 'screwdriver', desc: 'Metal hand tool' },
      { match: 'hammer', desc: 'Metal tool' },
      { match: 'chain', desc: 'Metal chain scrap' },
      { match: 'padlock', desc: 'Metal lock' },
      { match: 'combination lock', desc: 'Metal lock' },
      { match: 'smoothing iron', desc: 'Metal appliance scrap' },
      { match: 'toaster', desc: 'Metal kitchen appliance' },
      { match: 'cleaver', desc: 'Metal blade scrap' },
      { match: 'letter opener', desc: 'Metal tool' },
      { match: 'paper knife', desc: 'Metal tool' },
      { match: 'spatula', desc: 'Metal utensil' },
    ],
  },
  {
    category: 'Organic',
    patterns: [
      { match: 'banana', desc: 'Fruit peels or organic food scraps' },
      { match: 'orange', desc: 'Citrus fruit waste' },
      { match: 'lemon', desc: 'Citrus scraps' },
      { match: 'fig', desc: 'Organic fruit waste' },
      { match: 'pineapple', desc: 'Fruit peelings and scraps' },
      { match: 'strawberry', desc: 'Organic fruit scraps' },
      { match: 'pomegranate', desc: 'Fruit rind and organic waste' },
      { match: 'jackfruit', desc: 'Organic fruit waste' },
      { match: 'custard apple', desc: 'Organic fruit waste' },
      { match: 'granny smith', desc: 'Apple or fruit scraps' },
      { match: 'broccoli', desc: 'Vegetable kitchen scraps' },
      { match: 'cauliflower', desc: 'Vegetable kitchen scraps' },
      { match: 'head cabbage', desc: 'Leafy vegetable scraps' },
      { match: 'cucumber', desc: 'Vegetable scraps' },
      { match: 'bell pepper', desc: 'Vegetable scraps' },
      { match: 'mushroom', desc: 'Compostable organic scraps' },
      { match: 'corn', desc: 'Organic husk or food scraps' },
      { match: 'squash', desc: 'Vegetable scraps' },
      { match: 'artichoke', desc: 'Vegetable trimmings' },
      { match: 'french loaf', desc: 'Bakery or bread food waste' },
      { match: 'bagel', desc: 'Food waste' },
      { match: 'pretzel', desc: 'Baked food leftovers' },
      { match: 'cheeseburger', desc: 'Prepared food leftovers' },
      { match: 'hotdog', desc: 'Prepared food leftovers' },
      { match: 'pizza', desc: 'Leftover food waste' },
      { match: 'potpie', desc: 'Food leftovers' },
      { match: 'mashed potato', desc: 'Food leftovers' },
      { match: 'guacamole', desc: 'Organic kitchen waste' },
      { match: 'espresso', desc: 'Coffee grounds or beverage waste' },
      { match: 'hay', desc: 'Dry garden/yard organic matter' },
      { match: 'ear, spike', desc: 'Dry plant or grain waste' },
      { match: 'sweet potato', desc: 'Vegetable peels and scraps' },
    ],
  },
  {
    category: 'Other',
    patterns: [
      { match: 'cellular telephone', desc: 'Electronic device or mobile waste' },
      { match: 'cellphone', desc: 'Electronic device or mobile waste' },
      { match: 'mobile phone', desc: 'Electronic device or mobile waste' },
      { match: 'laptop', desc: 'Electronic computer waste' },
      { match: 'monitor', desc: 'Electronic display waste' },
      { match: 'computer keyboard', desc: 'Electronic peripheral waste' },
      { match: 'computer mouse', desc: 'Electronic peripheral waste' },
      { match: 'remote control', desc: 'Electronic remote or battery item' },
      { match: 'printer', desc: 'Electronic office waste' },
      { match: 'reflex camera', desc: 'Electronic camera item' },
      { match: 'television', desc: 'Electronic appliance waste' },
      { match: 'radio', desc: 'Small electronic device' },
      { match: 'running shoe', desc: 'Discarded footwear or textile' },
      { match: 'cowboy boot', desc: 'Discarded footwear' },
      { match: 'loafer', desc: 'Discarded footwear' },
      { match: 'sock', desc: 'Textile or fabric waste' },
      { match: 'diaper', desc: 'Special-disposal sanitary waste' },
      { match: 'pillow', desc: 'Soft textile item' },
      { match: 'sleeping bag', desc: 'Bulky textile waste' },
      { match: 'blue jean', desc: 'Textile garment waste' },
      { match: 'jersey', desc: 'Textile clothing waste' },
      { match: 'sweatshirt', desc: 'Textile clothing waste' },
      { match: 'wallet', desc: 'Composite accessory waste' },
      { match: 'car wheel', desc: 'Rubber or automotive waste' },
      { match: 'coffee mug', desc: 'Ceramic cup or tableware' },
      { match: 'soup bowl', desc: 'Ceramic or composite bowl' },
      { match: 'flowerpot', desc: 'Ceramic or clay pot' },
      { match: 'candle', desc: 'Wax or composite waste' },
      { match: 'wooden spoon', desc: 'Disposable wooden item' },
      { match: 'ashcan', desc: 'Mixed household waste bin' },
      { match: 'trash can', desc: 'Mixed household waste bin' },
      { match: 'garbage can', desc: 'Mixed household waste bin' },
      { match: 'dustbin', desc: 'Mixed household waste bin' },
      { match: 'vacuum', desc: 'Electrical household appliance' },
      { match: 'stopwatch', desc: 'Small battery-powered item' },
      { match: 'digital watch', desc: 'Electronic wearable waste' },
      { match: 'wall clock', desc: 'Small household item' },
    ],
  },
];

// Explicit exclusion list for non-waste ImageNet classes (wildlife, scenery, screenshots, UI)
// so texture artifacts (e.g., "Dungeness crab, Cancer magister") are NEVER mistaken for waste.
const NON_WASTE_IMAGENET_PATTERNS = [
  'crab',
  'lobster',
  'crayfish',
  'shrimp',
  'fish',
  'shark',
  'whale',
  'turtle',
  'frog',
  'salamander',
  'lizard',
  'snake',
  'bird',
  'eagle',
  'owl',
  'duck',
  'goose',
  'chicken',
  'dog',
  'cat',
  'retriever',
  'terrier',
  'spaniel',
  'shepherd',
  'poodle',
  'tiger',
  'lion',
  'bear',
  'elephant',
  'monkey',
  'spider',
  'beetle',
  'butterfly',
  'web site',
  'website',
  'screen',
  'menu',
  'crossword',
  'scuba',
  'coral',
  'jellyfish',
  'starfish',
  'sea urchin',
  'sea cucumber',
  'mountain',
  'seashore',
  'lakeside',
  'valley',
  'volcano',
];

let cachedModelPromise = null;
let lastLoadError = null;

function matchCategoryEntry(className) {
  const lower = String(className || '').toLowerCase();
  for (const excluded of NON_WASTE_IMAGENET_PATTERNS) {
    if (lower.includes(excluded)) {
      return null;
    }
  }
  for (const entry of CATEGORY_TAXONOMY) {
    for (const pattern of entry.patterns) {
      if (lower.includes(pattern.match)) {
        return { category: entry.category, friendlyLabel: pattern.desc };
      }
    }
  }
  return null;
}

function mapImageNetLabelToCategory(className) {
  const matched = matchCategoryEntry(className);
  return matched ? matched.category : null;
}

function createDiskCacheIOHandler() {
  return {
    async load() {
      const meta = JSON.parse(fs.readFileSync(ARTIFACTS_JSON_PATH, 'utf-8'));
      const bin = fs.readFileSync(WEIGHTS_BIN_PATH);
      const weightData = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
      return {
        modelTopology: meta.modelTopology,
        format: meta.format,
        generatedBy: meta.generatedBy,
        convertedBy: meta.convertedBy,
        weightSpecs: meta.weightSpecs,
        weightData,
      };
    },
  };
}

function saveModelArtifactsToDisk(modelInstance) {
  try {
    const graphModel = modelInstance?.model;
    if (!graphModel || typeof graphModel.save !== 'function') return;
    Promise.resolve(
      graphModel.save({
        async save(artifacts) {
          fs.mkdirSync(CACHE_DIR, { recursive: true });
          const { weightData, ...rest } = artifacts;
          fs.writeFileSync(ARTIFACTS_JSON_PATH, JSON.stringify(rest), 'utf-8');
          if (weightData) {
            const buf = Buffer.from(
              weightData instanceof ArrayBuffer ? weightData : weightData.buffer || weightData
            );
            fs.writeFileSync(WEIGHTS_BIN_PATH, buf);
          }
          return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'GraphModel' } };
        },
      })
    ).catch(() => {});
  } catch {
    // Non-fatal: model stays loaded in memory
  }
}

async function getMobileNetModel() {
  if (cachedModelPromise) return cachedModelPromise;

  cachedModelPromise = (async () => {
    try {
      if (fs.existsSync(ARTIFACTS_JSON_PATH) && fs.existsSync(WEIGHTS_BIN_PATH)) {
        try {
          const model = await mobilenet.load({
            version: 2,
            alpha: 1.0,
            modelUrl: createDiskCacheIOHandler(),
            inputRange: [0, 1],
          });
          lastLoadError = null;
          return model;
        } catch {
          // Cache corrupt/stale; fall through cleanly to fresh load
        }
      }

      const model = await mobilenet.load({ version: 2, alpha: 1.0 });
      saveModelArtifactsToDisk(model);
      lastLoadError = null;
      return model;
    } catch (err) {
      cachedModelPromise = null;
      lastLoadError = err?.message || 'Failed to load MobileNetV2 model';
      throw err;
    }
  })();

  return cachedModelPromise;
}

async function validateAndPreprocessImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('Uploaded image file is empty.', 400);
  }

  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new AppError(
      'Invalid or corrupted image file. Please upload a valid JPEG, PNG, or WEBP image.',
      400
    );
  }

  const fmt = String(metadata?.format || '').toLowerCase();
  if (!SUPPORTED_SHARP_FORMATS.has(fmt)) {
    throw new AppError(
      'Unsupported image format. Please upload a valid JPEG, PNG, or WEBP image.',
      400
    );
  }

  if (!metadata.width || !metadata.height || metadata.width < 16 || metadata.height < 16) {
    throw new AppError('Image resolution is too small (minimum 16x16 pixels).', 400);
  }

  const basePipeline = sharp(buffer)
    .rotate()
    .toColorspace('srgb')
    .removeAlpha()
    .normalise({ lower: 1, upper: 99 });

  const [rgbBuffer, containRgbBuffer, stats] = await Promise.all([
    basePipeline
      .clone()
      .resize(224, 224, { fit: 'cover' })
      .raw()
      .toBuffer(),
    basePipeline
      .clone()
      .resize(224, 224, {
        fit: 'contain',
        background: { r: 245, g: 245, b: 245 },
      })
      .raw()
      .toBuffer(),
    sharp(buffer).rotate().stats(),
  ]);

  const maxStdev = Math.max(
    ...(stats.channels || []).map((c) => Number(c.stdev || 0)),
    0
  );

  return {
    rgbBuffer,
    containRgbBuffer,
    width: metadata.width,
    height: metadata.height,
    format: fmt,
    isFlatOrBlank: maxStdev < 6,
  };
}

async function classifyWithMobileNet(buffer, confidenceThreshold = 0.45) {
  const { rgbBuffer, containRgbBuffer, isFlatOrBlank } = await validateAndPreprocessImage(buffer);

  if (isFlatOrBlank) {
    return {
      mode: 'unrecognized_waste',
      modelAvailable: true,
      recognized: false,
      predictedCategory: null,
      detectedCategories: [],
      mixedWaste: false,
      confidence: 0,
      lowConfidence: true,
      detectedLabel: '',
      description: '',
      rawPredictions: [],
      probabilities: {},
      modelUsed: 'MobileNetV2 (Waste Category Classifier)',
      modelLimitations:
        'Requires a clear, well-lit photograph showing the waste item against a distinguishable background.',
      message: UNCLEAR_IMAGE_MESSAGE,
    };
  }

  const model = await getMobileNetModel();

  let coverTensor = null;
  let containTensor = null;
  let coverPreds = [];
  let containPreds = [];

  try {
    coverTensor = tf.tensor3d(new Uint8Array(rgbBuffer), [224, 224, 3], 'int32');
    containTensor = tf.tensor3d(new Uint8Array(containRgbBuffer), [224, 224, 3], 'int32');
    [coverPreds, containPreds] = await Promise.all([
      model.classify(coverTensor, 10),
      model.classify(containTensor, 10),
    ]);
  } finally {
    if (coverTensor) coverTensor.dispose();
    if (containTensor) containTensor.dispose();
  }

  // Merge dual-view predictions without exposing non-waste ImageNet class names to the user
  const categoryScores = {
    Plastic: 0,
    Paper: 0,
    Glass: 0,
    Metal: 0,
    Organic: 0,
    Other: 0,
  };

  const matchedDetails = [];
  let nonWasteDominantScore = 0;

  const accumulate = (preds, weight) => {
    for (let i = 0; i < preds.length; i++) {
      const pred = preds[i];
      const prob = Number(pred.probability || 0) * weight;
      const lower = String(pred.className || '').toLowerCase();
      const matched = matchCategoryEntry(pred.className);
      if (matched) {
        categoryScores[matched.category] += prob;
        matchedDetails.push({
          category: matched.category,
          friendlyLabel: matched.friendlyLabel,
          probability: prob,
        });
      } else if (i === 0 && NON_WASTE_IMAGENET_PATTERNS.some((ex) => lower.includes(ex))) {
        nonWasteDominantScore += prob;
      }
    }
  };

  accumulate(coverPreds, 0.55);
  accumulate(containPreds, 0.45);

  const matchedMass = Object.values(categoryScores).reduce((sum, v) => sum + v, 0);
  const sortedCategories = Object.entries(categoryScores).sort((a, b) => b[1] - a[1]);
  const [topCategory, topScore] = sortedCategories[0];

  // If image clearly looks like non-waste (animal, screenshot, scenery) or matched waste signal is too weak
  if (matchedMass < 0.2 || topScore < 0.14 || nonWasteDominantScore > matchedMass) {
    return {
      mode: 'unrecognized_waste',
      modelAvailable: true,
      recognized: false,
      predictedCategory: null,
      detectedCategories: [],
      mixedWaste: false,
      confidence: 0,
      lowConfidence: true,
      detectedLabel: '',
      description: '',
      rawPredictions: [],
      probabilities: Object.fromEntries(
        Object.entries(categoryScores).map(([k, v]) => [k, Number(v.toFixed(4))])
      ),
      modelUsed: 'MobileNetV2 (6-Class Waste Material Classifier)',
      modelLimitations:
        'Analyzes physical material appearance across Plastic, Paper, Glass, Metal, Organic, and Other categories.',
      message: UNCLEAR_IMAGE_MESSAGE,
    };
  }

  const share = matchedMass > 0 ? topScore / matchedMass : 0;
  const calibratedConfidence = Math.min(
    0.96,
    Math.max(topScore, share * Math.min(1, matchedMass * 1.25))
  );
  const lowConfidence = calibratedConfidence < confidenceThreshold;

  const probabilities = {};
  for (const [cat, score] of Object.entries(categoryScores)) {
    probabilities[cat] = Number((matchedMass > 0 ? score / matchedMass : 0).toFixed(4));
  }

  // Detect mixed waste if secondary categories also hold substantial evidence
  const detectedCategories = sortedCategories
    .filter(([, score], idx) => idx === 0 || (score >= 0.14 && score >= topScore * 0.35))
    .slice(0, 3)
    .map(([cat]) => cat);

  const mixedWaste = detectedCategories.length > 1;
  const topFriendly =
    matchedDetails
      .filter((m) => m.category === topCategory)
      .sort((a, b) => b.probability - a.probability)[0]?.friendlyLabel ||
    `${topCategory} waste material`;

  const description = mixedWaste
    ? `Mixed waste materials including visible ${detectedCategories.join(' and ').toLowerCase()} items.`
    : `${topFriendly} detected in the uploaded image.`;

  return {
    mode: 'live_model',
    modelAvailable: true,
    recognized: true,
    predictedCategory: topCategory,
    detectedCategories,
    mixedWaste,
    multipleItemsDetected: mixedWaste,
    confidence: Number(calibratedConfidence.toFixed(4)),
    lowConfidence,
    detectedLabel: topFriendly,
    description,
    rawPredictions: detectedCategories.map((cat) => ({
      label: cat,
      probability: probabilities[cat] || 0,
    })),
    probabilities,
    modelUsed: 'MobileNetV2 (6-Class Waste Material Classifier)',
    modelLimitations:
      'Focuses on dominant visible waste materials across Plastic, Paper, Glass, Metal, Organic, and Other.',
    message: lowConfidence
      ? `Low confidence (${(calibratedConfidence * 100).toFixed(
          1
        )}%). The material looks closest to ${topCategory} — please review before scheduling pickup.`
      : mixedWaste
      ? `We detected mixed waste in your image, including visible ${detectedCategories.join(' and ')} materials.`
      : `We detected ${topCategory} waste in your image.`,
  };
}

function getMobileNetStatus() {
  return {
    ready: Boolean(cachedModelPromise && !lastLoadError),
    cachedOnDisk: fs.existsSync(ARTIFACTS_JSON_PATH) && fs.existsSync(WEIGHTS_BIN_PATH),
    lastLoadError,
  };
}

module.exports = {
  classifyWithMobileNet,
  getMobileNetModel,
  getMobileNetStatus,
  validateAndPreprocessImage,
  mapImageNetLabelToCategory,
};
