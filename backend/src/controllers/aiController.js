const { classifyWasteImage } = require('../services/aiService');
const { sendSuccess } = require('../utils/apiResponse');

async function classify(req, res, next) {
  try {
    const result = await classifyWasteImage({
      file: req.file,
      citizenId: req.user._id,
    });

    let message = 'Waste image classified successfully';
    if (result.mode === 'model_not_configured') {
      message = 'AI model is not configured on the classification service';
    } else if (result.mode === 'unrecognized_waste') {
      message = 'No recognizable waste material detected in the image';
    }

    return sendSuccess(res, {
      message,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { classify };
