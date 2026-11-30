import { CompositionInstrument } from '../../models/composition.model';

export interface Voice {
  readonly endsAt: number;
  stop(): void;
}

export interface Instrument {
  readonly id: CompositionInstrument;
  readonly name: string;
  readonly color: string;
  readonly description: string;
  play(context: BaseAudioContext, destination: AudioNode, frequency: number, duration: number, when: number): Voice;
}

export function scheduleVoice(
  when: number,
  endsAt: number,
  sources: AudioScheduledSourceNode[],
  nodes: AudioNode[],
): Voice {
  let ended = false;
  const cleanup = () => {
    if (ended) return;
    ended = true;
    for (const node of [...sources, ...nodes]) node.disconnect();
  };

  sources[0].onended = cleanup;
  for (const source of sources) {
    source.start(when);
    source.stop(endsAt);
  }

  return {
    endsAt,
    stop() {
      if (ended) return;
      for (const source of sources) source.stop();
      cleanup();
    },
  };
}

export function oscillator(
  context: BaseAudioContext, type: OscillatorType, frequency: number, destination: AudioNode,
): OscillatorNode {
  const source = context.createOscillator();
  source.type = type;
  source.frequency.value = frequency;
  source.connect(destination);
  return source;
}

export function noiseBuffer(context: BaseAudioContext, frames: number): AudioBuffer {
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}
