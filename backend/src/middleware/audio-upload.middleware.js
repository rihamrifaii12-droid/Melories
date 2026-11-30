const multer = require('multer');
const path = require('node:path');

const MAX_AUDIO_SIZE = 25 * 1024 * 1024;
const AUDIO_TYPES = new Map([
  ['.mp3', new Set(['audio/mpeg', 'audio/mp3'])],
  ['.wav', new Set(['audio/wav', 'audio/x-wav', 'audio/wave'])],
  ['.m4a', new Set(['audio/mp4', 'audio/x-m4a'])],
  ['.ogg', new Set(['audio/ogg'])],
]);

function isAllowedAudio(file) {
  const extension = path.extname(file.originalname || '').toLowerCase();
  return AUDIO_TYPES.get(extension)?.has(file.mimetype) === true;
}

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AUDIO_SIZE, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!isAllowedAudio(file)) {
      const error = new Error('Unsupported audio format.');
      error.code = 'INVALID_AUDIO_TYPE';
      return callback(error);
    }
    return callback(null, true);
  },
});

module.exports = audioUpload;
module.exports.AUDIO_TYPES = AUDIO_TYPES;
module.exports.MAX_AUDIO_SIZE = MAX_AUDIO_SIZE;
module.exports.isAllowedAudio = isAllowedAudio;
