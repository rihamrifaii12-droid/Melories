export interface SceneAudio {
  originalName: string;
  mimeType: string;
  size: number;
}

export interface Scene {
  _id: string;
  title: string;
  description: string;
  emotion: string;
  color: string;
  order: number;
  instruments?: string[];
  musicalNotes?: string;
  audio?: SceneAudio;
}

export type CompositionMood = 'nostalgie' | 'joie' | 'mélancolie' | 'espoir' | 'sérénité';
export type CompositionInstrument = 'piano' | 'guitare' | 'oud' | 'violon' | 'trompette' | 'nay';

export interface CompositionNote {
  instrument: CompositionInstrument;
  pitch: string;
  step: number;
  duration: 1 | 2 | 4 | 8;
}

export interface CompositionMusic {
  tempo?: number;
  mood?: CompositionMood;
  coverColor?: string;
  notes?: CompositionNote[];
}

export interface Composition extends CompositionMusic {
  _id: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  scenes: Scene[];
}

export interface CompositionPage {
  docs: Composition[];
  totalDocs: number;
  page: number;
  totalPages: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
}

export type UpdateComposition = Partial<CreateComposition>;

export interface CreateComposition extends CompositionMusic {
  title: string;
  description: string;
}

export interface CreateScene {
  title: string;
  description: string;
  emotion: string;
  color: string;
  instruments: string[];
  musicalNotes: string;
}

export type UpdateScene = Partial<CreateScene>;
