const test = require('node:test');
const assert = require('node:assert/strict');
const { Types } = require('mongoose');
const Composition = require('../src/models/composition.model');
const { createCompositionService } = require('../src/services/composition.service');

test('creates a composition owned by the authenticated user', async () => {
  let createdData;
  const service = createCompositionService({
    create(data) {
      createdData = data;
      return Promise.resolve(data);
    },
  });
  await service.create('user-a', { title: 'Falling', description: 'Demo' });
  assert.deepEqual(createdData, {
    title: 'Falling',
    description: 'Demo',
    owner: 'user-a',
  });
});

test('lists two pages of the owner’s compositions through the aggregate plugin', async (t) => {
  const owner = new Types.ObjectId();
  const otherOwner = new Types.ObjectId();
  const docs = [
    { _id: new Types.ObjectId(), owner, title: 'Ancienne', updatedAt: new Date('2026-01-01') },
    { _id: new Types.ObjectId(), owner, title: 'Récente', updatedAt: new Date('2026-02-01') },
    { _id: new Types.ObjectId(), owner: otherOwner, title: 'Privée', updatedAt: new Date('2026-03-01') },
    { _id: new Types.ObjectId(), owner, deleting: true, title: 'Masquée' },
  ];
  t.mock.method(Composition.collection, 'aggregate', (pipeline) => {
    const [match, sort, facet] = pipeline;
    assert.deepEqual(match, { $match: { owner, deleting: { $ne: true } } });
    assert.deepEqual(sort, { $sort: { updatedAt: -1, _id: -1 } });
    assert.deepEqual(facet.$facet.count, [{ $count: 'count' }]);
    const [skip, limit] = facet.$facet.docs;
    const visible = docs
      .filter((doc) => match.$match.owner.equals(doc.owner) && doc.deleting !== true)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return { toArray: async () => [{
      docs: visible.slice(skip.$skip, skip.$skip + limit.$limit),
      count: [{ count: visible.length }],
    }] };
  });

  const service = createCompositionService();
  const first = await service.list(owner.toHexString(), { page: 1, limit: 1 });
  const second = await service.list(owner.toHexString(), { page: 2, limit: 1 });
  assert.deepEqual(first.docs.map((doc) => doc.title), ['Récente']);
  assert.deepEqual(second.docs.map((doc) => doc.title), ['Ancienne']);
  assert.deepEqual({ ...first, docs: [] }, {
    docs: [], totalDocs: 2, page: 1, totalPages: 2, hasPrevPage: false, hasNextPage: true,
  });
  assert.deepEqual({ ...second, docs: [] }, {
    docs: [], totalDocs: 2, page: 2, totalPages: 2, hasPrevPage: true, hasNextPage: false,
  });
  assert.equal(second.docs[0].tempo, 96);
  assert.equal(second.docs[0].coverColor, '#702D3D');
  assert.deepEqual(second.docs[0].notes, []);
});

test('gets a composition using both id and owner', async () => {
  let filter;
  const service = createCompositionService({
    findOne(criteria) {
      filter = criteria;
      return Promise.resolve({ scenes: [] });
    },
  });
  await service.getById('user-b', 'composition-a');
  assert.deepEqual(filter, { _id: 'composition-a', owner: 'user-b', deleting: { $ne: true } });
});

test('assigns order 1 then order 2 to the first two scenes', async () => {
  const composition = { scenes: [], async save() {} };
  const service = createCompositionService({
    findOne: async () => composition,
  });
  await service.addScene('user-a', 'composition-a', {
    title: 'Intro', emotion: 'Calm', color: '#ffffff',
  });
  const result = await service.addScene('user-a', 'composition-a', {
    title: 'Tension', emotion: 'Anxious', color: '#ff0000',
  });
  assert.deepEqual(result.scenes.map((scene) => scene.order), [1, 2]);
});

test('returns null when another user tries to access a composition', async () => {
  const service = createCompositionService({ findOne: async () => null });
  assert.equal(await service.getById('user-b', 'composition-a'), null);
  assert.equal(
    await service.addScene('user-b', 'composition-a', {
      title: 'Intro', emotion: 'Calm', color: '#ffffff',
    }),
    null,
  );
});

test('updates scene instruments and musical notes without changing order', async () => {
  const scene = {
    _id: 'scene-a',
    title: 'Intro',
    emotion: 'Calme',
    color: '#ffffff',
    order: 2,
    instruments: [],
    musicalNotes: '',
  };
  const composition = { scenes: [scene], async save() {} };
  const service = createCompositionService({ findOne: async () => composition });

  const result = await service.updateScene('user-a', 'composition-a', 'scene-a', {
    title: 'Ouverture',
    instruments: ['Piano', 'Cordes', 'Piano'],
    musicalNotes: 'Entrée des cordes après huit mesures.',
    order: 99,
  });

  assert.equal(result.scenes[0].title, 'Ouverture');
  assert.deepEqual(result.scenes[0].instruments, ['Piano', 'Cordes']);
  assert.equal(result.scenes[0].musicalNotes, 'Entrée des cordes après huit mesures.');
  assert.equal(result.scenes[0].order, 2);
});

test('deletes a scene and reorganizes all remaining orders', async () => {
  const scenes = [
    { _id: 'scene-a', order: 1 },
    { _id: 'scene-b', order: 2, audio: { filename: 'draft.mp3' } },
    { _id: 'scene-c', order: 3 },
  ];
  const composition = { scenes, async save() {} };
  const service = createCompositionService({ findOne: async () => composition });

  const result = await service.deleteScene('user-a', 'composition-a', 'scene-b');

  assert.deepEqual(result.composition.scenes.map((scene) => scene.order), [1, 2]);
  assert.equal(result.audio.filename, 'draft.mp3');
});

test('another user cannot update or delete a private scene', async () => {
  const service = createCompositionService({ findOne: async () => null });
  assert.equal(await service.updateScene('user-b', 'composition-a', 'scene-a', {}), null);
  assert.equal(await service.deleteScene('user-b', 'composition-a', 'scene-a'), null);
});

test('validates musical notes in the model without assigning note identifiers', async () => {
  const composition = new Composition({
    title: 'Souvenir',
    owner: new Types.ObjectId(),
    notes: [{ instrument: 'nay', pitch: 'D#4', step: 63, duration: 8 }],
  });
  await composition.validate();
  assert.equal(composition.notes[0]._id, undefined);
  composition.notes[0].instrument = 'flûte';
  composition.notes[0].step = 64;
  composition.tempo = 201;
  await assert.rejects(composition.validate(), (error) => {
    assert.deepEqual(Object.keys(error.errors).sort(), ['notes.0.instrument', 'notes.0.step', 'tempo']);
    return true;
  });
});

test('prevents a save that started before the composition was marked for removal', async (t) => {
  const document = Composition.hydrate({ _id: new Types.ObjectId(), owner: new Types.ObjectId(), title: 'Souvenir' });
  document.title = 'Modification tardive';
  t.mock.method(Composition.collection, 'updateOne', async (filter) => {
    assert.deepEqual(filter.deleting, { $ne: true });
    return { matchedCount: 0 };
  });
  await assert.rejects(document.save(), { name: 'VersionError' });
});

test('audio cleanup can be retried before permanently deleting a composition', async () => {
  let completed = false;
  let attempts = 0;
  const service = createCompositionService({
    findOneAndUpdate: async () => ({ scenes: [{ audio: { filename: 'draft.mp3' } }] }),
    deleteOne: async () => { completed = true; },
  });
  const storage = {
    remove: async () => {
      if (++attempts === 1) throw new Error('Temporary unlink failure');
    },
  };
  await assert.rejects(service.delete('user-a', 'composition-a', storage), /Temporary unlink failure/);
  assert.equal(completed, false);
  assert.equal(await service.delete('user-a', 'composition-a', storage), true);
  assert.equal(completed, true);
});
