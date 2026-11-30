const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');

function publicUser(user) {
  if (typeof user.toPublicJSON === 'function') return user.toPublicJSON();
  return {
    _id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function createAuthService(userModel = User, passwordHasher = bcrypt, tokenManager = jwt) {
  function createToken(userId) {
    if (!process.env.JWT_SECRET) {
      const error = new Error('JWT configuration is missing.');
      error.code = 'JWT_SECRET_MISSING';
      throw error;
    }
    return tokenManager.sign({ sub: userId.toString() }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });
  }

  return {
    async register(data) {
      const email = data.email.trim().toLowerCase();
      if (await userModel.findOne({ email })) {
        return { conflict: true };
      }

      const password = await passwordHasher.hash(data.password, 12);
      const user = await userModel.create({
        firstName: data.firstName,
        lastName: data.lastName,
        email,
        password,
      });

      return {
        token: createToken(user._id),
        user: publicUser(user),
      };
    },

    async login(data) {
      const email = data.email.trim().toLowerCase();
      const query = userModel.findOne({ email });
      const user = typeof query.select === 'function' ? await query.select('+password') : await query;
      if (!user || !(await passwordHasher.compare(data.password, user.password))) {
        return null;
      }

      return {
        token: createToken(user._id),
        user: publicUser(user),
      };
    },

    async getCurrentUser(userId) {
      const user = await userModel.findById(userId);
      return user ? publicUser(user) : null;
    },
  };
}

module.exports = createAuthService();
module.exports.createAuthService = createAuthService;
