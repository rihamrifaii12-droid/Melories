const test = require('node:test');
const assert = require('node:assert/strict');
const { createAuthService } = require('../src/services/auth.service');

test('register normalizes email, hashes password and never returns the hash', async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret';
  let createdData;
  const model = {
    findOne: async () => null,
    create: async (data) => {
      createdData = data;
      return {
        _id: 'user-a',
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
      };
    },
  };
  const hasher = {
    hash: async () => 'secure-hash',
    compare: async () => true,
  };
  const tokens = { sign: () => 'jwt-token' };
  const service = createAuthService(model, hasher, tokens);

  try {
    const result = await service.register({
      firstName: 'Riham',
      lastName: 'Rifai',
      email: 'RIHAM@EXAMPLE.COM',
      password: 'password',
    });
    assert.equal(createdData.email, 'riham@example.com');
    assert.equal(createdData.password, 'secure-hash');
    assert.equal(result.user.password, undefined);
    assert.equal(result.token, 'jwt-token');
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test('login verifies the password and returns no password field', async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'test-secret';
  const user = {
    _id: 'user-a',
    firstName: 'Riham',
    lastName: 'Rifai',
    email: 'riham@example.com',
    password: 'hash',
  };
  const model = {
    findOne: () => ({ select: async () => user }),
  };
  let compared;
  const hasher = {
    compare: async (password, hash) => {
      compared = { password, hash };
      return true;
    },
  };
  const service = createAuthService(model, hasher, { sign: () => 'jwt-token' });

  try {
    const result = await service.login({
      email: 'riham@example.com',
      password: 'password',
    });
    assert.deepEqual(compared, { password: 'password', hash: 'hash' });
    assert.equal(result.user.password, undefined);
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});
