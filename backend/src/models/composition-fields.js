const moods = ['nostalgie', 'joie', 'mélancolie', 'espoir', 'sérénité'];
const instruments = ['piano', 'guitare', 'oud', 'violon', 'trompette', 'nay'];
const durations = [1, 2, 4, 8];
const pitchPattern = /^[A-G]#?[0-9]$/;
const coverColorPattern = /^#[0-9a-fA-F]{6}$/;
const tempo = { min: 40, max: 200, default: 96 };
const coverColorDefault = '#702D3D';
const maxNotes = 512;
const maxStep = 63;

function pickCompositionFields(data) {
  return Object.fromEntries(['title', 'description', 'mood', 'tempo', 'coverColor', 'notes']
    .filter((field) => Object.hasOwn(data, field))
    .map((field) => [field, data[field]]));
}

function validationMessage(data, requireTitle = false) {
  if (requireTitle || 'title' in data) {
    if (typeof data.title !== 'string' || !data.title.trim()) return 'Le titre est obligatoire.';
  }
  if ('description' in data && typeof data.description !== 'string') {
    return 'La description doit être un texte.';
  }
  if ('mood' in data && !moods.includes(data.mood)) {
    return 'L’ambiance doit être nostalgie, joie, mélancolie, espoir ou sérénité.';
  }
  if ('tempo' in data && (!Number.isFinite(data.tempo) || data.tempo < tempo.min || data.tempo > tempo.max)) {
    return 'Le tempo doit être un nombre entre 40 et 200.';
  }
  if ('coverColor' in data && (typeof data.coverColor !== 'string' || !coverColorPattern.test(data.coverColor))) {
    return 'La couleur de couverture doit être au format #RRGGBB.';
  }
  if (!('notes' in data)) return null;
  if (!Array.isArray(data.notes) || data.notes.length > maxNotes) {
    return 'Les notes doivent être un tableau de 512 éléments au maximum.';
  }
  for (const [index, note] of data.notes.entries()) {
    const prefix = `Note ${index + 1}`;
    if (!note || !instruments.includes(note.instrument)) {
      return `${prefix} : instrument invalide.`;
    }
    if (typeof note.pitch !== 'string' || !pitchPattern.test(note.pitch)) {
      return `${prefix} : la hauteur doit suivre le format C4 ou D#4.`;
    }
    if (!Number.isInteger(note.step) || note.step < 0 || note.step > maxStep) {
      return `${prefix} : le pas doit être un entier entre 0 et 63.`;
    }
    if (!durations.includes(note.duration)) {
      return `${prefix} : la durée doit être 1, 2, 4 ou 8.`;
    }
  }
  return null;
}

module.exports = {
  moods, instruments, durations, pitchPattern, coverColorPattern, tempo, coverColorDefault,
  maxNotes, maxStep, pickCompositionFields, validationMessage,
};
