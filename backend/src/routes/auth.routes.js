const express = require('express');
const authService = require('../services/auth.service');
const authMiddleware = require('../middleware/auth.middleware');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createAuthRouter(service = authService, authenticate = authMiddleware) {
  const router = express.Router();

  router.post('/register', async (request, response, next) => {
    try {
      const data = request.body || {};
      if (typeof data.firstName !== 'string' || !data.firstName.trim() ||
          typeof data.lastName !== 'string' || !data.lastName.trim()) {
        return response.status(400).json({ message: 'Le prénom et le nom sont obligatoires.' });
      }
      if (typeof data.email !== 'string' || !data.email.trim()) {
        return response.status(400).json({ message: 'Veuillez saisir votre adresse e-mail.' });
      }
      if (!emailPattern.test(data.email)) {
        return response.status(400).json({ message: "Cette adresse e-mail n'est pas valide." });
      }
      if (typeof data.password !== 'string' || data.password.length < 8) {
        return response.status(400).json({
          message: 'Le mot de passe doit contenir au moins 8 caractères.',
        });
      }
      if (!/\p{L}/u.test(data.password) || !/[0-9]/.test(data.password)) {
        return response.status(400).json({
          message: 'Le mot de passe doit contenir au moins une lettre et un chiffre.',
        });
      }

      const result = await service.register(data);
      if (result.conflict) {
        return response.status(409).json({ message: 'An account already uses this email.' });
      }
      return response.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  });

  router.post('/login', async (request, response, next) => {
    try {
      const data = request.body || {};
      if (typeof data.email !== 'string' || !data.email.trim()) {
        return response.status(400).json({ message: 'Veuillez saisir votre adresse e-mail.' });
      }
      if (!emailPattern.test(data.email)) {
        return response.status(400).json({ message: "Cette adresse e-mail n'est pas valide." });
      }
      if (typeof data.password !== 'string' || !data.password) {
        return response.status(400).json({ message: 'Veuillez saisir votre mot de passe.' });
      }

      const result = await service.login(data);
      if (!result) {
        return response.status(401).json({ message: 'Invalid email or password.' });
      }
      return response.json(result);
    } catch (error) {
      return next(error);
    }
  });

  router.get('/me', authenticate, async (request, response, next) => {
    try {
      const user = await service.getCurrentUser(request.userId);
      if (!user) {
        return response.status(401).json({ message: 'User account not found.' });
      }
      return response.json({ user });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createAuthRouter();
module.exports.createAuthRouter = createAuthRouter;
