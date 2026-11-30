function errorMiddleware(error, _request, response, _next) {
  if (error.code === 'LIMIT_FILE_SIZE') {
    return response.status(413).json({ message: 'Audio file is too large.' });
  }
  if (
    error.code === 'INVALID_AUDIO_TYPE' ||
    error.code === 'LIMIT_UNEXPECTED_FILE' ||
    error.code === 'LIMIT_FILE_COUNT'
  ) {
    return response.status(400).json({ message: 'Invalid audio file.' });
  }
  if (error.code === 'ENOENT') {
    return response.status(404).json({ message: 'Audio not found.' });
  }
  if (error.code === 11000) {
    return response.status(409).json({ message: 'This value is already in use.' });
  }
  if (error.name === 'CastError') {
    return response.status(400).json({ message: 'Invalid identifier.' });
  }
  if (error.name === 'ValidationError') {
    return response.status(400).json({ message: error.message });
  }
  console.error(error);
  return response.status(500).json({ message: 'Internal server error.' });
}

module.exports = errorMiddleware;
