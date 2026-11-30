const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createAudioStorage } = require('../src/services/audio-storage.service');
const { createCompositionService } = require('../src/services/composition.service');
const { createCompositionRouter } = require('../src/routes/composition.routes');

const authenticate = (request, _response, next) => {
  request.userId = request.get('x-test-user') || 'user-a';
  next();
};

async function withApi(service, callback, storage) {
  const app = express();
  app.use(express.json());
  app.use('/api/compositions', createCompositionRouter(service, authenticate, storage));
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/compositions`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('creation uses the authenticated user as owner', async () => {
  let owner;
  const service = {
    create: async (userId, data) => {
      owner = userId;
      return { _id: 'composition-a', ...data, owner: userId, scenes: [] };
    },
  };
  await withApi(service, async (url) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-test-user': 'user-a' },
      body: JSON.stringify({ title: 'Falling', owner: 'user-b', _id: 'forged', scenes: [], tempo: 120 }),
    });
    assert.equal(response.status, 201);
    assert.equal(owner, 'user-a');
    assert.deepEqual(await response.json(), {
      _id: 'composition-a', title: 'Falling', owner: 'user-a', scenes: [], tempo: 120,
    });
  });
});

test('each user receives only their filtered list', async () => {
  const service = {
    list: async (userId, { page, limit }) => ({ docs: [{ _id: `composition-${userId}`, owner: userId }], page, limit }),
  };
  await withApi(service, async (url) => {
    const responseA = await fetch(url, { headers: { 'x-test-user': 'user-a' } });
    const responseB = await fetch(url, { headers: { 'x-test-user': 'user-b' } });
    assert.equal((await responseA.json()).docs[0].owner, 'user-a');
    assert.equal((await responseB.json()).docs[0].owner, 'user-b');
  });
});

test('another user receives 404 when opening a private composition', async () => {
  const service = { getById: async () => null };
  await withApi(service, async (url) => {
    const response = await fetch(`${url}/composition-a`, {
      headers: { 'x-test-user': 'user-b' },
    });
    assert.equal(response.status, 404);
  });
});

test('another user receives 404 when adding a scene', async () => {
  const service = { addScene: async () => null };
  await withApi(service, async (url) => {
    const response = await fetch(`${url}/composition-a/scenes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-test-user': 'user-b' },
      body: JSON.stringify({ title: 'Intro', emotion: 'Calm', color: '#fff' }),
    });
    assert.equal(response.status, 404);
  });
});

test('PATCH updates a scene for its owner', async () => {
  let update;
  const service = {
    updateScene: async (userId, compositionId, sceneId, data) => {
      update = { userId, compositionId, sceneId, data };
      return { _id: compositionId, scenes: [{ _id: sceneId, ...data, order: 1 }] };
    },
  };
  await withApi(service, async (url) => {
    const response = await fetch(`${url}/composition-a/scenes/scene-a`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', 'x-test-user': 'user-a' },
      body: JSON.stringify({ instruments: ['Piano'], musicalNotes: 'Arpège doux.', order: 8 }),
    });
    assert.equal(response.status, 200);
    assert.equal(update.userId, 'user-a');
    assert.deepEqual(update.data.instruments, ['Piano']);
  });
});

test('DELETE removes a scene and returns the reordered composition', async () => {
  const service = {
    deleteScene: async () => ({
      composition: { scenes: [{ _id: 'scene-b', order: 1 }] },
      audio: null,
    }),
  };
  await withApi(service, async (url) => {
    const response = await fetch(`${url}/composition-a/scenes/scene-a`, {
      method: 'DELETE',
      headers: { 'x-test-user': 'user-a' },
    });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).scenes.map((scene) => scene.order), [1]);
  });
});

test('another user receives 404 when updating or deleting a scene', async () => {
  const service = { updateScene: async () => null, deleteScene: async () => null };
  await withApi(service, async (url) => {
    const update = await fetch(`${url}/composition-a/scenes/scene-a`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', 'x-test-user': 'user-b' },
      body: JSON.stringify({ title: 'Intrusion' }),
    });
    const deletion = await fetch(`${url}/composition-a/scenes/scene-a`, {
      method: 'DELETE',
      headers: { 'x-test-user': 'user-b' },
    });
    assert.equal(update.status, 404);
    assert.equal(deletion.status, 404);
  });
});

const note = { instrument: 'oud', pitch: 'D#4', step: 0, duration: 2 };

test('validates composition and note fields before creating', async () => {
  const service = { create: () => assert.fail('Invalid input persisted') };
  const cases = [
    [{ notes: [{ ...note, instrument: 'flûte' }] }, /instrument invalide/],
    [{ notes: [{ ...note, step: 64 }] }, /entier entre 0 et 63/],
    [{ notes: [{ ...note, step: 1.5 }] }, /entier entre 0 et 63/],
    [{ notes: [{ ...note, pitch: 'H4' }] }, /format C4 ou D#4/],
    [{ notes: [{ ...note, duration: 3 }] }, /durée doit être 1, 2, 4 ou 8/],
    [{ notes: Array.from({ length: 513 }, () => note) }, /512 éléments/],
    [{ tempo: 39 }, /nombre entre 40 et 200/],
    [{ tempo: 201 }, /nombre entre 40 et 200/],
    [{ tempo: '96' }, /nombre entre 40 et 200/],
    [{ coverColor: '#123' }, /#RRGGBB/],
    [{ mood: 'inconnue' }, /L’ambiance doit/],
  ];
  await withApi(service, async (url) => {
    for (const [input, message] of cases) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'Souvenir', ...input }),
      });
      assert.equal(response.status, 400);
      assert.match((await response.json()).message, message);
    }
  });
});

test('PATCH restricts musical changes to the owner and protects the identifier and scenes', async () => {
  const composition = { _id: 'composition-a', owner: 'user-a', scenes: [{ title: 'Intro' }] };
  const service = createCompositionService({
    findOne: async (filter) => filter.owner === composition.owner ? composition : null,
    findOneAndUpdate: async (filter, update, options) => {
      assert.deepEqual(filter, { _id: 'composition-a', owner: filter.owner, deleting: { $ne: true } });
      assert.deepEqual(options, { new: true, runValidators: true });
      if (filter.owner !== composition.owner) return null;
      assert.deepEqual(update, { $set: { notes: [note] } });
      return Object.assign(composition, update.$set);
    },
  });
  await withApi(service, async (url) => {
    async function patch(owner, data) {
      return fetch(`${url}/composition-a`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'x-test-user': owner },
        body: JSON.stringify(data),
      });
    }

    assert.equal((await patch('user-b', { notes: [note] })).status, 404);
    assert.equal((await patch('user-b', { tempo: 201 })).status, 404);
    const invalid = await patch('user-a', { tempo: 201 });
    assert.equal(invalid.status, 400);
    assert.match((await invalid.json()).message, /nombre entre 40 et 200/);
    const updated = await patch('user-a', { notes: [note], owner: 'user-b', _id: 'forged', scenes: [] });
    assert.equal(updated.status, 200);
    assert.deepEqual(await updated.json(), {
      _id: 'composition-a', owner: 'user-a', scenes: [{ title: 'Intro' }], notes: [note],
    });
  });
});

test('DELETE isolates owners and removes stored scene audio before returning 204', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'melories-audio-'));
  const storage = createAudioStorage(directory);
  const buffer = Buffer.from('audio-test');
  const audio = await storage.store({ originalname: 'draft.mp3', mimetype: 'audio/mpeg', size: buffer.length, buffer });
  t.after(async () => {
    await storage.remove(audio.filename);
    await fs.rmdir(directory);
  });
  const composition = { _id: 'composition-a', owner: 'user-a', scenes: [{ audio }, {}] };
  let exists = true;
  const service = createCompositionService({
    findOneAndUpdate: async (filter, update) => {
      assert.equal(filter._id, composition._id);
      if (!exists || filter.owner !== composition.owner) return null;
      assert.deepEqual(update, { $set: { deleting: true } });
      return composition;
    },
    deleteOne: async (filter) => {
      assert.deepEqual(filter, { _id: composition._id, owner: composition.owner, deleting: true });
      exists = false;
    },
  });

  await withApi(service, async (url) => {
    const target = `${url}/composition-a`;
    const foreign = await fetch(target, { method: 'DELETE', headers: { 'x-test-user': 'user-b' } });
    assert.equal(foreign.status, 404);
    assert.equal(exists, true);
    await fs.stat(path.join(directory, audio.filename));

    const deleted = await fetch(target, { method: 'DELETE' });
    assert.equal(deleted.status, 204);
    assert.equal(exists, false);
    await assert.rejects(fs.stat(path.join(directory, audio.filename)), { code: 'ENOENT' });
    assert.equal((await fetch(target, { method: 'DELETE' })).status, 404);
  }, storage);
});

test('GET normalizes pagination and caps the requested page size', async () => {
  await withApi({ list: async (_owner, options) => options }, async (url) => {
    assert.deepEqual(await (await fetch(url)).json(), { page: 1, limit: 9 });
    assert.deepEqual(await (await fetch(url + '?page=2&limit=100')).json(), { page: 2, limit: 30 });
    assert.deepEqual(await (await fetch(url + '?page=-1&limit=2.5')).json(), { page: 1, limit: 9 });
  });
});
