const { Types } = require('mongoose');
const Composition = require('../models/composition.model');
const { pickCompositionFields } = require('../models/composition-fields');

function activeComposition(owner, id) {
  return { _id: id, owner, deleting: { $ne: true } };
}

function findScene(composition, sceneId) {
  if (typeof composition.scenes.id === 'function') {
    return composition.scenes.id(sceneId);
  }
  return composition.scenes.find((scene) => String(scene._id) === String(sceneId));
}

function normalizeInstruments(instruments) {
  if (!Array.isArray(instruments)) return [];
  return [...new Set(instruments.map((instrument) => String(instrument).trim()).filter(Boolean))];
}

function audioMetadata(audio) {
  if (!audio) return null;
  const value = typeof audio.toObject === 'function' ? audio.toObject() : audio;
  return { ...value };
}

function createCompositionService(model = Composition) {
  return {
    create(ownerId, data) {
      return model.create({ ...pickCompositionFields(data), owner: ownerId });
    },

    async list(ownerId, { page, limit } = { page: 1, limit: 9 }) {
      const pipeline = [
        { $match: { owner: new Types.ObjectId(ownerId), deleting: { $ne: true } } },
        { $sort: { updatedAt: -1, _id: -1 } },
        '__PREPAGINATE__',
      ];
      const result = await model.aggregatePaginate(pipeline, { page, limit });
      return {
        docs: result.docs.map((doc) => model.hydrate(doc).toObject()),
        totalDocs: result.totalDocs,
        page: result.page,
        totalPages: result.totalPages,
        hasPrevPage: result.hasPrevPage,
        hasNextPage: result.hasNextPage,
      };
    },

    update(ownerId, id, data) {
      return model.findOneAndUpdate(
        activeComposition(ownerId, id),
        { $set: pickCompositionFields(data) },
        { new: true, runValidators: true },
      );
    },

    async delete(ownerId, id, storage) {
      const ownerFilter = { _id: id, owner: ownerId };
      const composition = await model.findOneAndUpdate(
        ownerFilter,
        { $set: { deleting: true } },
        { new: true, timestamps: false },
      );
      if (!composition) return false;

      // Keep the hidden document until every unlink succeeds so DELETE can be retried.
      for (const scene of composition.scenes) {
        if (scene.audio?.filename) await storage.remove(scene.audio.filename);
      }
      await model.deleteOne({ ...ownerFilter, deleting: true });
      return true;
    },

    async getById(ownerId, id) {
      const composition = await model.findOne(activeComposition(ownerId, id));
      if (composition) composition.scenes.sort((a, b) => a.order - b.order);
      return composition;
    },

    async addScene(ownerId, id, data) {
      const composition = await model.findOne(activeComposition(ownerId, id));
      if (!composition) return null;

      const nextOrder =
        composition.scenes.reduce((maximum, scene) => Math.max(maximum, scene.order), 0) + 1;

      composition.scenes.push({
        title: data.title,
        description: data.description || '',
        emotion: data.emotion,
        color: data.color,
        order: nextOrder,
        instruments: normalizeInstruments(data.instruments),
        musicalNotes: data.musicalNotes || '',
      });
      await composition.save();
      composition.scenes.sort((a, b) => a.order - b.order);
      return composition;
    },

    async getSceneContext(ownerId, compositionId, sceneId) {
      const composition = await model.findOne(activeComposition(ownerId, compositionId));
      if (!composition) return null;
      const scene = findScene(composition, sceneId);
      return scene ? { composition, scene } : null;
    },

    async updateScene(ownerId, compositionId, sceneId, data) {
      const context = await this.getSceneContext(ownerId, compositionId, sceneId);
      if (!context) return null;

      for (const field of ['title', 'description', 'emotion', 'color', 'musicalNotes']) {
        if (data[field] !== undefined) context.scene[field] = data[field];
      }
      if (data.instruments !== undefined) {
        context.scene.instruments = normalizeInstruments(data.instruments);
      }
      await context.composition.save();
      context.composition.scenes.sort((a, b) => a.order - b.order);
      return context.composition;
    },

    async deleteScene(ownerId, compositionId, sceneId) {
      const context = await this.getSceneContext(ownerId, compositionId, sceneId);
      if (!context) return null;
      const audio = audioMetadata(context.scene.audio);
      const index = context.composition.scenes.indexOf(context.scene);
      context.composition.scenes.splice(index, 1);
      context.composition.scenes.forEach((scene, sceneIndex) => {
        scene.order = sceneIndex + 1;
      });
      await context.composition.save();
      return { composition: context.composition, audio };
    },

    async setSceneAudio(ownerId, compositionId, sceneId, audio) {
      const context = await this.getSceneContext(ownerId, compositionId, sceneId);
      if (!context) return null;
      const previousAudio = audioMetadata(context.scene.audio);
      context.scene.audio = audio;
      await context.composition.save();
      return { composition: context.composition, previousAudio };
    },

    async clearSceneAudio(ownerId, compositionId, sceneId) {
      const context = await this.getSceneContext(ownerId, compositionId, sceneId);
      if (!context || !context.scene.audio) return null;
      const audio = audioMetadata(context.scene.audio);
      context.scene.audio = undefined;
      await context.composition.save();
      return { composition: context.composition, audio };
    },
  };
}

module.exports = createCompositionService();
module.exports.createCompositionService = createCompositionService;
