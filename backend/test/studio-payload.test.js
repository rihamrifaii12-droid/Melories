const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { Types } = require('mongoose');
const Composition = require('../src/models/composition.model');
const { createCompositionService } = require('../src/services/composition.service');
const { createCompositionRouter } = require('../src/routes/composition.routes');
const errorMiddleware = require('../src/middleware/error.middleware');
const { buildStudioPayload } = require('../../frontend/src/app/pages/studio/studio-payload.ts');

test('POST and PATCH accept the real studio payload through the routes and composition schema', async (t) => {
  const owner = new Types.ObjectId();
  let stored;
  const service = createCompositionService({
    async create(data) {
      stored = new Composition(data);
      await stored.validate();
      return stored;
    },
    async findOneAndUpdate(filter, update, options) {
      assert.equal(String(filter._id), String(stored._id));
      assert.equal(String(filter.owner), String(owner));
      assert.deepEqual(filter.deleting, { $ne: true });
      assert.equal(options.runValidators, true);
      stored.set(update.$set);
      await stored.validate();
      return stored;
    },
  });
  const app = express();
  app.use(express.json());
  app.use('/api/compositions', createCompositionRouter(service, (request, _response, next) => {
    request.userId = owner;
    next();
  }));
  app.use(errorMiddleware);
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

  const url = `http://127.0.0.1:${server.address().port}/api/compositions`;
  const notes = [
    { instrument: 'piano', pitch: 'C4', step: 0, duration: 1 },
    { instrument: 'guitare', pitch: 'D#4', step: 4, duration: 2 },
    { instrument: 'oud', pitch: 'G4', step: 8, duration: 4 },
    { instrument: 'violon', pitch: 'A4', step: 16, duration: 8 },
    { instrument: 'trompette', pitch: 'C5', step: 32, duration: 2 },
    { instrument: 'nay', pitch: 'C6', step: 63, duration: 1 },
  ];
  const draft = { title: ' Jardin ', description: 'Un souvenir', tempo: 40, mood: 'mélancolie', coverColor: '#D9A5A9', notes };
  async function send(method, target, payload) {
    return fetch(target, {
      method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    });
  }

  const created = await send('POST', url, buildStudioPayload(draft));
  assert.equal(created.status, 201);
  const composition = await created.json();
  assert.equal(composition.title, 'Jardin');
  assert.equal(composition.mood, 'mélancolie');
  assert.equal(composition.owner, String(owner));
  assert.deepEqual(composition.notes, notes);

  const changedTitle = 'Jardin au soir';
  const patched = await send('PATCH', `${url}/${composition._id}`, buildStudioPayload({
    ...draft, title: changedTitle, tempo: 200, mood: 'sérénité', coverColor: '#858B60',
  }));
  assert.equal(patched.status, 200);
  const updated = await patched.json();
  assert.equal(updated._id, composition._id);
  assert.equal(updated.title, changedTitle);
  assert.equal(updated.tempo, 200);
  assert.equal(updated.mood, 'sérénité');
  assert.equal(updated.coverColor, '#858B60');
  assert.deepEqual(updated.notes, notes);
});
