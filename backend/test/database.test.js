const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createDatabaseConnector,
} = require('../src/config/database');

test('connects with MONGODB_URI and logs success without exposing the URI', async () => {
  const previousUri = process.env.MONGODB_URI;
  const testUri = 'mongodb://example.invalid:27017/test';
  let receivedUri;
  const messages = [];

  process.env.MONGODB_URI = testUri;
  const connectDatabase = createDatabaseConnector(
    {
      async connect(uri) {
        receivedUri = uri;
      },
    },
    {
      log(message) {
        messages.push(message);
      },
    },
  );

  try {
    await connectDatabase();
  } finally {
    if (previousUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = previousUri;
  }

  assert.equal(receivedUri, testUri);
  assert.deepEqual(messages, ['MongoDB connection established.']);
  assert.equal(messages.some((message) => message.includes(testUri)), false);
});

test('rejects startup when MONGODB_URI is missing', async () => {
  const previousUri = process.env.MONGODB_URI;
  delete process.env.MONGODB_URI;
  const connectDatabase = createDatabaseConnector({
    async connect() {
      assert.fail('connect must not be called without MONGODB_URI');
    },
  });

  try {
    await assert.rejects(connectDatabase(), {
      code: 'MONGODB_URI_MISSING',
      message: 'MONGODB_URI is required.',
    });
  } finally {
    if (previousUri !== undefined) process.env.MONGODB_URI = previousUri;
  }
});
