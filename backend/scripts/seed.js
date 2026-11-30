const { createHash } = require('node:crypto');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../src/models/user.model');
const Composition = require('../src/models/composition.model');

const DEMO_EMAIL = 'demo@melories.fr';
const DEMO_PASSWORD = 'Melories2026';

function generateMelodies(owner) {
  const examples = [
    {
      key: 'cour', title: 'Les ombres de la cour', description: 'Un soir d’été sous les arcades.',
      mood: 'nostalgie', tempo: 88, coverColor: '#702D3D', voices: [
        ['oud', ['C4', 'E4', 'G4', 'A4', 'G4', 'E4', 'D4', 'C4']],
        ['nay', ['G5', 'E5', 'C5', 'D5']],
      ],
    },
    {
      key: 'matin', title: 'Un matin à la fenêtre', description: 'La lumière traverse les rideaux.',
      mood: 'joie', tempo: 116, coverColor: '#E8A47C', voices: [
        ['piano', ['C4', 'G4', 'E4', 'C5', 'F4', 'A4', 'G4', 'E4']],
        ['guitare', ['C5', 'D5', 'G5', 'C5']],
      ],
    },
    {
      key: 'lettre', title: 'La lettre retrouvée', description: 'Quelques phrases au fond d’un tiroir.',
      mood: 'mélancolie', tempo: 76, coverColor: '#D9A5A9', voices: [
        ['violon', ['A4', 'E5', 'D5', 'C5', 'B4', 'C5', 'E4', 'A4']],
        ['piano', ['A4', 'F4', 'D4', 'E4']],
      ],
    },
    {
      key: 'quai', title: 'Après la pluie sur le quai', description: 'Les pas reprennent et le ciel s’ouvre.',
      mood: 'espoir', tempo: 104, coverColor: '#858B60', voices: [
        ['trompette', ['F4', 'G4', 'A4', 'C5', 'D5', 'C5', 'G4', 'F4']],
        ['guitare', ['F5', 'A5', 'G5', 'F5']],
      ],
    },
  ];

  return examples.map(({ key, voices, ...fields }) => ({
    ...fields,
    _id: new mongoose.Types.ObjectId(
      createHash('sha256').update(`melories:demo:${owner}:${key}`).digest('hex').slice(0, 24),
    ),
    owner,
    notes: voices.flatMap(([instrument, pitches], voice) => pitches.map((pitch, index) => ({
      instrument, pitch, step: index * (voice === 0 ? 4 : 8), duration: voice === 0 ? 4 : 8,
    }))),
  }));
}

async function seed() {
  if (!process.env.MONGODB_URI) require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI manquante');

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    const now = new Date();
    let user = await User.findOne({ email: DEMO_EMAIL });
    if (!user) {
      user = await User.findOneAndUpdate(
        { email: DEMO_EMAIL },
        { $setOnInsert: {
          firstName: 'Démo', lastName: 'Melories', password: await bcrypt.hash(DEMO_PASSWORD, 12),
          createdAt: now, updatedAt: now,
        } },
        { upsert: true, returnDocument: 'after', timestamps: false, runValidators: true },
      );
    }

    for (const { _id, owner, ...melody } of generateMelodies(user._id)) {
      await Composition.updateOne(
        { _id, owner },
        { $setOnInsert: { ...melody, createdAt: now, updatedAt: now } },
        { upsert: true, timestamps: false, runValidators: true },
      );
    }
    console.log('Compte de démonstration et quatre mélodies disponibles.');
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seed().catch((error) => {
    console.error(error.message === 'MONGODB_URI manquante'
      ? 'Renseignez MONGODB_URI dans la configuration du backend.'
      : 'Impossible d’initialiser les données de démonstration. Vérifiez la connexion MongoDB.');
    process.exitCode = 1;
  });
}

module.exports = { generateMelodies };
