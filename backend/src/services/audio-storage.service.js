const crypto = require('node:crypto');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');

const defaultUploadDirectory = path.resolve(__dirname, '../../data/uploads');

function createAudioStorage(uploadDirectory = defaultUploadDirectory) {
  function filePath(filename) {
    const safeName = path.basename(filename);
    if (safeName !== filename) throw new Error('Invalid stored filename.');
    return path.join(uploadDirectory, safeName);
  }

  return {
    async store(file) {
      await fsPromises.mkdir(uploadDirectory, { recursive: true });
      const extension = path.extname(file.originalname).toLowerCase();
      const filename = `${crypto.randomUUID()}${extension}`;
      await fsPromises.writeFile(filePath(filename), file.buffer, { flag: 'wx' });
      return {
        filename,
        originalName: path.basename(file.originalname),
        mimeType: file.mimetype,
        size: file.size,
      };
    },

    async open(filename) {
      const storedPath = filePath(filename);
      const stats = await fsPromises.stat(storedPath);
      return { stream: fs.createReadStream(storedPath), size: stats.size };
    },

    async remove(filename) {
      if (!filename) return;
      try {
        await fsPromises.unlink(filePath(filename));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },
  };
}

module.exports = createAudioStorage();
module.exports.createAudioStorage = createAudioStorage;
