const express = require('express');
const healthRouter = require('./routes/health.routes');
const authRouter = require('./routes/auth.routes');
const compositionRouter = require('./routes/composition.routes');
const sceneAudioRouter = require('./routes/scene-audio.routes');
const errorMiddleware = require('./middleware/error.middleware');

const app = express();

app.use(express.json());
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/compositions', sceneAudioRouter);
app.use('/api/compositions', compositionRouter);
app.use(errorMiddleware);

module.exports = app;
