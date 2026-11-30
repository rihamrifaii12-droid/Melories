const test = require('node:test');
const assert = require('node:assert/strict');
const { Types } = require('mongoose');
const Composition = require('../src/models/composition.model');
const { generateMelodies } = require('../scripts/seed');

test('generates four valid, repeatable demo melodies for the given owner', async () => {
  const owner = new Types.ObjectId();
  const melodies = generateMelodies(owner);
  assert.equal(melodies.length, 4);
  assert.deepEqual(melodies, generateMelodies(owner));
  assert.equal(new Set(melodies.map(({ _id }) => String(_id))).size, 4);
  assert.equal(new Set(melodies.map(({ mood }) => mood)).size, 4);
  assert.equal(new Set(melodies.map(({ coverColor }) => coverColor)).size, 4);
  assert.ok(melodies.every((melody) => melody.owner === owner));
  assert.ok(melodies.some(({ notes }) =>
    notes.some(({ instrument }) => instrument === 'oud') &&
    notes.some(({ instrument }) => instrument === 'nay')));
  for (const melody of melodies) await new Composition(melody).validate();
});
