const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createAuthRouter } = require('../src/routes/auth.routes');

async function withApi(service, authenticate, callback) {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter(service, authenticate));
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await callback(`http://127.0.0.1:${server.address().port}/api/auth`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('registration returns a token and public user', async () => {
  const service = {
    register: async () => ({
      token: 'token',
      user: { _id: 'user-a', email: 'riham@example.com' },
    }),
  };
  await withApi(service, (_req, _res, next) => next(), async (url) => {
    const response = await fetch(`${url}/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Riham',
        lastName: 'Rifai',
        email: 'Riham@Example.com',
        password: 'password1',
      }),
    });
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.token, 'token');
    assert.equal(body.user.password, undefined);
  });
});

test('registration returns 409 for an existing email', async () => {
  const service = { register: async () => ({ conflict: true }) };
  await withApi(service, (_req, _res, next) => next(), async (url) => {
    const response = await fetch(`${url}/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Riham',
        lastName: 'Rifai',
        email: 'riham@example.com',
        password: 'password1',
      }),
    });
    assert.equal(response.status, 409);
  });
});

test('login succeeds with valid credentials', async () => {
  const service = {
    login: async () => ({ token: 'token', user: { _id: 'user-a' } }),
  };
  await withApi(service, (_req, _res, next) => next(), async (url) => {
    const response = await fetch(`${url}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'riham@example.com', password: 'password' }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).token, 'token');
  });
});

test('login hides whether the email or password is incorrect', async () => {
  const service = { login: async () => null };
  await withApi(service, (_req, _res, next) => next(), async (url) => {
    const response = await fetch(`${url}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'riham@example.com', password: 'wrongpass' }),
    });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { message: 'Invalid email or password.' });
  });
});

test('/auth/me returns 401 without a token', async () => {
  const authenticate = (_request, response) =>
    response.status(401).json({ message: 'Authentication required.' });
  await withApi({}, authenticate, async (url) => {
    const response = await fetch(`${url}/me`);
    assert.equal(response.status, 401);
  });
});

test('/auth/me returns the current user with a valid token', async () => {
  const service = {
    getCurrentUser: async (id) => ({ _id: id, firstName: 'Riham' }),
  };
  const authenticate = (request, _response, next) => {
    request.userId = 'user-a';
    next();
  };
  await withApi(service, authenticate, async (url) => {
    const response = await fetch(`${url}/me`, {
      headers: { authorization: 'Bearer valid-token' },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).user._id, 'user-a');
  });
});

test('registration rejects weak passwords before calling the service', async () => {
  const service = { register: () => assert.fail('Unexpected account creation') };
  const cases = [
    ['court1', 'Le mot de passe doit contenir au moins 8 caractères.'],
    ['abcdefgh', 'Le mot de passe doit contenir au moins une lettre et un chiffre.'],
    ['12345678', 'Le mot de passe doit contenir au moins une lettre et un chiffre.'],
  ];

  await withApi(service, (_req, _res, next) => next(), async (url) => {
    for (const [password, message] of cases) {
      const response = await fetch(`${url}/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ firstName: 'Riham', lastName: 'Rifai', email: 'riham@example.com', password }),
      });
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), { message });
    }
  });
});
