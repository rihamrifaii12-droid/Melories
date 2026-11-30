const jwt = require('jsonwebtoken');

function createAuthMiddleware(tokenManager = jwt) {
  return function authMiddleware(request, response, next) {
    const authorization = request.get('authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return response.status(401).json({ message: 'Authentication required.' });
    }

    const token = authorization.slice(7).trim();
    if (!token || !process.env.JWT_SECRET) {
      return response.status(401).json({ message: 'Invalid authentication token.' });
    }

    try {
      const payload = tokenManager.verify(token, process.env.JWT_SECRET);
      if (!payload.sub) {
        return response.status(401).json({ message: 'Invalid authentication token.' });
      }
      request.userId = payload.sub;
      return next();
    } catch {
      return response.status(401).json({ message: 'Invalid authentication token.' });
    }
  };
}

module.exports = createAuthMiddleware();
module.exports.createAuthMiddleware = createAuthMiddleware;
