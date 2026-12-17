const { classifyWasteImage } = require('../services/aiService');
const { sendSuccess } = require('../utils/apiResponse');

async function classify(req, res, next) {
  try {
    const result = await classifyWasteImage({
      file: req.file,
      citizenId: req.user._id,
    });

    return sendSuccess(res, {
      message:
        result.mode === 'model_not_configured'
          ? 'AI model is not configured on the classification service'
          : 'Waste image classified successfully',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { classify };
