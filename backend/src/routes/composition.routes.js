const express = require('express');
const compositionService = require('../services/composition.service');
const authMiddleware = require('../middleware/auth.middleware');
const audioStorage = require('../services/audio-storage.service');
const { pickCompositionFields, validationMessage } = require('../models/composition-fields');

function positiveInteger(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return parsed > 0 ? Math.min(parsed, max) : fallback;
}

function createCompositionRouter(
  service = compositionService,
  authenticate = authMiddleware,
  storage = audioStorage,
) {
  const router = express.Router();

  router.use(authenticate);

  router.get('/', async (request, response, next) => {
    try {
      const limit = positiveInteger(request.query.limit, 9, 30);
      const page = positiveInteger(request.query.page, 1, Math.floor(Number.MAX_SAFE_INTEGER / limit));
      response.json(await service.list(request.userId, { page, limit }));
    } catch (error) {
      next(error);
    }
  });

  router.post('/', async (request, response, next) => {
    try {
      const data = pickCompositionFields(request.body || {});
      const message = validationMessage(data, true);
      if (message) return response.status(400).json({ message });
      return response.status(201).json(await service.create(request.userId, data));
    } catch (error) {
      return next(error);
    }
  });

  router.get('/:id', async (request, response, next) => {
    try {
      const composition = await service.getById(request.userId, request.params.id);
      if (!composition) {
        return response.status(404).json({ message: 'Composition not found.' });
      }
      return response.json(composition);
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/:id', async (request, response, next) => {
    try {
      const data = pickCompositionFields(request.body || {});
      const message = validationMessage(data);
      if (message) {
        const composition = await service.getById(request.userId, request.params.id);
        if (!composition) return response.status(404).json({ message: 'Composition introuvable.' });
        return response.status(400).json({ message });
      }
      const composition = await service.update(request.userId, request.params.id, data);
      if (!composition) {
        return response.status(404).json({ message: 'Composition introuvable.' });
      }
      return response.json(composition);
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', async (request, response, next) => {
    try {
      const deleted = await service.delete(request.userId, request.params.id, storage);
      if (!deleted) {
        return response.status(404).json({ message: 'Composition introuvable.' });
      }
      return response.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  router.post('/:id/scenes', async (request, response, next) => {
    try {
      const data = request.body || {};
      const { title, emotion, color } = data;
      if (!title?.trim() || !emotion?.trim() || !color?.trim()) {
        return response
          .status(400)
          .json({ message: 'Title, emotion and color are required.' });
      }
      const composition = await service.addScene(
        request.userId,
        request.params.id,
        data,
      );
      if (!composition) {
        return response.status(404).json({ message: 'Composition not found.' });
      }
      return response.status(201).json(composition);
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/:id/scenes/:sceneId', async (request, response, next) => {
    try {
      const data = request.body || {};
      for (const field of ['title', 'emotion', 'color']) {
        if (data[field] !== undefined && !String(data[field]).trim()) {
          return response.status(400).json({ message: `${field} cannot be empty.` });
        }
      }
      if (data.instruments !== undefined && !Array.isArray(data.instruments)) {
        return response.status(400).json({ message: 'Instruments must be an array.' });
      }
      const composition = await service.updateScene(
        request.userId,
        request.params.id,
        request.params.sceneId,
        data,
      );
      if (!composition) {
        return response.status(404).json({ message: 'Scene not found.' });
      }
      return response.json(composition);
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id/scenes/:sceneId', async (request, response, next) => {
    try {
      const result = await service.deleteScene(
        request.userId,
        request.params.id,
        request.params.sceneId,
      );
      if (!result) {
        return response.status(404).json({ message: 'Scene not found.' });
      }
      if (result.audio?.filename) await storage.remove(result.audio.filename);
      return response.json(result.composition);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createCompositionRouter();
module.exports.createCompositionRouter = createCompositionRouter;
