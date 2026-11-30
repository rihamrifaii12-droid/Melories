const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const express = require('express');
const errorMiddleware = require('../src/middleware/error.middleware');
const { createSceneAudioRouter } = require('../src/routes/scene-audio.routes');
const { isAllowedAudio } = require('../src/middleware/audio-upload.middleware');

const authenticate = (request, response, next) => {
  const user = request.get('x-test-user');
  if (!user) return response.status(401).json({ message: 'Authentication required.' });
  request.userId = user;
  return next();
};

function uploadMiddleware(fileOrError) {
  return {
    single() {
      return (request, _response, next) => {
        if (fileOrError instanceof Error) return next(fileOrError);
        request.file = fileOrError;
        return next();
      };
    },
  };
}

async function withAudioApi({ service, upload, storage, auth = authenticate }, callback) {
  const app = express();
  app.use('/api/compositions', createSceneAudioRouter(service, auth, upload, storage));
  app.use(errorMiddleware);
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/compositions`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function sceneContext(audio) {
  return { composition: {}, scene: { audio } };
}

test('audio validation accepts supported formats and rejects non-audio files', () => {
  assert.equal(isAllowedAudio({ originalname: 'demo.mp3', mimetype: 'audio/mpeg' }), true);
  assert.equal(isAllowedAudio({ originalname: 'cover.png', mimetype: 'image/png' }), false);
});

test('uploads a valid audio file and stores only metadata', async () => {
  const file = { originalname: 'demo.mp3', mimetype: 'audio/mpeg', size: 4, buffer: Buffer.from('demo') };
  let storedMetadata;
  const service = {
    getSceneContext: async () => sceneContext(),
    setSceneAudio: async (_user, _composition, _scene, metadata) => {
      storedMetadata = metadata;
      return { composition: { scenes: [{ audio: metadata }] }, previousAudio: null };
    },
  };
  const storage = {
    store: async () => ({ filename: 'generated.mp3', originalName: 'demo.mp3', mimeType: 'audio/mpeg', size: 4 }),
    remove: async () => {},
  };
  await withAudioApi({ service, upload: uploadMiddleware(file), storage }, async (url) => {
    const response = await fetch(`${url}/composition-a/scenes/scene-a/audio`, {
      method: 'POST', headers: { 'x-test-user': 'user-a' },
    });
    assert.equal(response.status, 201);
    assert.equal(storedMetadata.filename, 'generated.mp3');
    assert.equal(JSON.stringify(await response.json()).includes('C:\\'), false);
  });
});

test('rejects invalid audio and oversized files with coherent statuses', async () => {
  const service = { getSceneContext: async () => sceneContext() };
  const storage = {};
  const invalid = Object.assign(new Error('invalid'), { code: 'INVALID_AUDIO_TYPE' });
  const tooLarge = Object.assign(new Error('large'), { code: 'LIMIT_FILE_SIZE' });
  for (const [error, expected] of [[invalid, 400], [tooLarge, 413]]) {
    await withAudioApi({ service, upload: uploadMiddleware(error), storage }, async (url) => {
      const response = await fetch(`${url}/composition-a/scenes/scene-a/audio`, {
        method: 'POST', headers: { 'x-test-user': 'user-a' },
      });
      assert.equal(response.status, expected);
    });
  }
});

test('returns protected audio and refuses requests without token or from another user', async () => {
  const service = {
    getSceneContext: async (user) => user === 'user-a'
      ? sceneContext({ filename: 'draft.mp3', mimeType: 'audio/mpeg' })
      : null,
  };
  const storage = {
    open: async () => ({ stream: Readable.from(Buffer.from('audio-data')), size: 10 }),
  };
  await withAudioApi({ service, upload: uploadMiddleware(null), storage }, async (url) => {
    const missingToken = await fetch(`${url}/composition-a/scenes/scene-a/audio`);
    const otherUser = await fetch(`${url}/composition-a/scenes/scene-a/audio`, {
      headers: { 'x-test-user': 'user-b' },
    });
    const owner = await fetch(`${url}/composition-a/scenes/scene-a/audio`, {
      headers: { 'x-test-user': 'user-a' },
    });
    assert.equal(missingToken.status, 401);
    assert.equal(otherUser.status, 404);
    assert.equal(owner.status, 200);
    assert.equal(await owner.text(), 'audio-data');
  });
});

test('deletes audio metadata and its stored file', async () => {
  let removed;
  const service = {
    getSceneContext: async () => sceneContext({ filename: 'draft.mp3' }),
    clearSceneAudio: async () => ({ composition: { scenes: [{}] }, audio: { filename: 'draft.mp3' } }),
  };
  const storage = { remove: async (filename) => { removed = filename; } };
  await withAudioApi({ service, upload: uploadMiddleware(null), storage }, async (url) => {
    const response = await fetch(`${url}/composition-a/scenes/scene-a/audio`, {
      method: 'DELETE', headers: { 'x-test-user': 'user-a' },
    });
    assert.equal(response.status, 200);
    assert.equal(removed, 'draft.mp3');
  });
});

test('replacing audio removes the previous stored file', async () => {
  const removed = [];
  const service = {
    getSceneContext: async () => sceneContext({ filename: 'old.mp3' }),
    setSceneAudio: async () => ({ composition: { scenes: [] }, previousAudio: { filename: 'old.mp3' } }),
  };
  const storage = {
    store: async () => ({ filename: 'new.ogg', originalName: 'new.ogg', mimeType: 'audio/ogg', size: 3 }),
    remove: async (filename) => removed.push(filename),
  };
  const file = { originalname: 'new.ogg', mimetype: 'audio/ogg', size: 3, buffer: Buffer.from('new') };
  await withAudioApi({ service, upload: uploadMiddleware(file), storage }, async (url) => {
    const response = await fetch(`${url}/composition-a/scenes/scene-a/audio`, {
      method: 'POST', headers: { 'x-test-user': 'user-a' },
    });
    assert.equal(response.status, 201);
    assert.deepEqual(removed, ['old.mp3']);
  });
});
