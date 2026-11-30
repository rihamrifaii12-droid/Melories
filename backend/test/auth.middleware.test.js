const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { createAuthMiddleware } = require('../src/middleware/auth.middleware');

function responseRecorder() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('auth middleware rejects a missing bearer token', () => {
  const middleware = createAuthMiddleware({ verify() {} });
  const response = responseRecorder();
  middleware({ get: () => undefined }, response, () => assert.fail('next called'));
  assert.equal(response.statusCode, 401);
});

test('auth middleware verifies a real JWT and exposes its subject as userId', () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret';
  const middleware = createAuthMiddleware();
  const token = jwt.sign({ sub: 'user-a' }, process.env.JWT_SECRET);
  const request = { get: () => `Bearer ${token}` };
  let nextCalled = false;

  try {
    middleware(request, responseRecorder(), () => {
      nextCalled = true;
    });
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }

  assert.equal(nextCalled, true);
  assert.equal(request.userId, 'user-a');
});
