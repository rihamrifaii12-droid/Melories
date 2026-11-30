import { CompositionInstrument } from '../../models/composition.model';
import { guitare } from './guitare';
import { Instrument } from './instrument';
import { nay } from './nay';
import { oud } from './oud';
import { piano } from './piano';
import { SampleInstrument } from './sample-instrument';
import { trompette } from './trompette';
import { violon } from './violon';

const fluidNotes = ['C3', 'F3', 'A#3', 'D#4', 'G#4', 'C#5', 'F#5', 'C6'];

export const INSTRUMENTS = {
  piano: new SampleInstrument(piano, fluidNotes),
  guitare: new SampleInstrument(guitare, fluidNotes),
  oud: new SampleInstrument(oud, ['G2', 'A2', 'C3']),
  violon: new SampleInstrument(violon, fluidNotes, true),
  trompette: new SampleInstrument(trompette, fluidNotes, true),
  nay: new SampleInstrument(nay, fluidNotes, true),
} satisfies Record<CompositionInstrument, Instrument>;

export async function preloadInstrumentSamples(context: BaseAudioContext, ids: Iterable<CompositionInstrument>): Promise<void> {
  await Promise.all([...new Set(ids)].map((id) => INSTRUMENTS[id].preload(context)));
}
