require('dotenv').config();

const app = require('./app');
const connectDatabase = require('./config/database');

const port = process.env.PORT || 3000;

connectDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`API Melories à l’écoute sur le port ${port}`);
    });
  })
  .catch((error) => {
    const message =
      error.code === 'MONGODB_URI_MISSING'
        ? 'Unable to connect to MongoDB: MONGODB_URI is not configured.'
        : 'Unable to connect to MongoDB. Check the database availability and configuration.';
    console.error(message);
    process.exitCode = 1;
  });
