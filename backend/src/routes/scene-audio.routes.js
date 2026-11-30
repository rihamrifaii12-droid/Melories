const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const audioUpload = require('../middleware/audio-upload.middleware');
const compositionService = require('../services/composition.service');
const audioStorage = require('../services/audio-storage.service');

function createSceneAudioRouter(
  service = compositionService,
  authenticate = authMiddleware,
  upload = audioUpload,
  storage = audioStorage,
) {
  const router = express.Router();
  router.use(authenticate);

  async function ensureSceneAccess(request, response, next) {
    try {
      const context = await service.getSceneContext(
        request.userId,
        request.params.id,
        request.params.sceneId,
      );
      if (!context) return response.status(404).json({ message: 'Scene not found.' });
      request.sceneContext = context;
      return next();
    } catch (error) {
      return next(error);
    }
  }

  router.post(
    '/:id/scenes/:sceneId/audio',
    ensureSceneAccess,
    upload.single('audio'),
    async (request, response, next) => {
      let storedAudio;
      let audioCommitted = false;
      try {
        if (!request.file) {
          return response.status(400).json({ message: 'An audio file is required.' });
        }
        storedAudio = await storage.store(request.file);
        const result = await service.setSceneAudio(
          request.userId,
          request.params.id,
          request.params.sceneId,
          storedAudio,
        );
        if (!result) {
          await storage.remove(storedAudio.filename);
          return response.status(404).json({ message: 'Scene not found.' });
        }
        audioCommitted = true;
        if (result.previousAudio?.filename) {
          try {
            await storage.remove(result.previousAudio.filename);
          } catch (error) {
            try {
              await service.setSceneAudio(
                request.userId,
                request.params.id,
                request.params.sceneId,
                result.previousAudio,
              );
              audioCommitted = false;
              await storage.remove(storedAudio.filename);
              storedAudio = undefined;
            } catch {
              console.error('Unable to roll back an audio replacement.');
            }
            throw error;
          }
        }
        return response.status(201).json(result.composition);
      } catch (error) {
        if (storedAudio?.filename && !audioCommitted) {
          await storage.remove(storedAudio.filename);
        }
        return next(error);
      }
    },
  );

  router.get('/:id/scenes/:sceneId/audio', ensureSceneAccess, async (request, response, next) => {
    try {
      const { audio } = request.sceneContext.scene;
      if (!audio) return response.status(404).json({ message: 'Audio not found.' });
      const stored = await storage.open(audio.filename);
      response.set({
        'Content-Type': audio.mimeType,
        'Content-Length': stored.size,
        'Cache-Control': 'private, no-store',
      });
      stored.stream.on('error', next);
      return stored.stream.pipe(response);
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id/scenes/:sceneId/audio', ensureSceneAccess, async (request, response, next) => {
    try {
      const result = await service.clearSceneAudio(
        request.userId,
        request.params.id,
        request.params.sceneId,
      );
      if (!result) return response.status(404).json({ message: 'Audio not found.' });
      try {
        await storage.remove(result.audio.filename);
      } catch (error) {
        await service.setSceneAudio(
          request.userId,
          request.params.id,
          request.params.sceneId,
          result.audio,
        );
        throw error;
      }
      return response.json(result.composition);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createSceneAudioRouter();
module.exports.createSceneAudioRouter = createSceneAudioRouter;
