const mongoose = require('mongoose');

function createDatabaseConnector(mongooseClient = mongoose, logger = console) {
  return async function connectDatabase() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      const error = new Error('MONGODB_URI is required.');
      error.code = 'MONGODB_URI_MISSING';
      throw error;
    }

    await mongooseClient.connect(uri);
    logger.log('MongoDB connection established.');
  };
}

module.exports = createDatabaseConnector();
module.exports.createDatabaseConnector = createDatabaseConnector;
