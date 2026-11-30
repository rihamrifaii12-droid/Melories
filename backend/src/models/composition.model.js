const mongoose = require('mongoose');
const aggregatePaginate = require('mongoose-aggregate-paginate-v2');
const {
  moods, instruments, durations, pitchPattern, coverColorPattern, tempo, coverColorDefault,
  maxNotes, maxStep,
} = require('./composition-fields');

const sceneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    emotion: { type: String, required: true, trim: true },
    color: { type: String, required: true, trim: true },
    order: { type: Number, required: true, min: 1 },
    instruments: { type: [String], default: [] },
    musicalNotes: { type: String, default: '', trim: true },
    audio: {
      type: new mongoose.Schema(
        {
          filename: { type: String, required: true },
          originalName: { type: String, required: true },
          mimeType: { type: String, required: true },
          size: { type: Number, required: true, min: 0 },
        },
        { _id: false },
      ),
      default: undefined,
    },
  },
  { timestamps: false },
);

const noteSchema = new mongoose.Schema(
  {
    instrument: { type: String, required: true, enum: instruments },
    pitch: { type: String, required: true, match: pitchPattern },
    step: { type: Number, required: true, min: 0, max: maxStep, validate: Number.isInteger },
    duration: { type: Number, required: true, enum: durations },
  },
  { _id: false },
);

const compositionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    scenes: { type: [sceneSchema], default: [] },
    tempo: { type: Number, required: true, ...tempo },
    mood: { type: String, enum: moods },
    coverColor: { type: String, required: true, match: coverColorPattern, default: coverColorDefault },
    notes: {
      type: [noteSchema],
      required: true,
      default: [],
      validate: (notes) => notes.length <= maxNotes && notes.every((note) => note != null),
    },
    deleting: { type: Boolean, select: false },
  },
  { timestamps: true },
);

// A scene loaded before deletion started must not save new audio metadata afterward.
compositionSchema.pre('save', function () {
  if (!this.isNew) this.$where = { deleting: { $ne: true } };
});

compositionSchema.plugin(aggregatePaginate);
compositionSchema.index({ owner: 1, updatedAt: -1, _id: -1 });

module.exports = mongoose.model('Composition', compositionSchema);
