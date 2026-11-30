import { noiseBuffer, scheduleVoice, Voice } from './instrument';

interface StringTimbre {
  cutoff: number;
  feedback: number;
  slideCents: number;
  level: number;
}

export function pluck(
  context: BaseAudioContext, destination: AudioNode, frequency: number,
  duration: number, when: number, timbre: StringTimbre,
): Voice {
  const end = when + duration + 0.1;
  const envelope = context.createGain();
  const lowpass = context.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = timbre.cutoff;
  // Low-pass Q is in dB. A Butterworth response avoids resonance in the feedback loop.
  lowpass.Q.value = -3.1;
  lowpass.connect(envelope);
  envelope.connect(destination);
  envelope.gain.setValueAtTime(0, when);
  envelope.gain.linearRampToValueAtTime(timbre.level, when + Math.min(0.004, duration / 2));
  envelope.gain.setValueAtTime(timbre.level, when + duration);
  envelope.gain.linearRampToValueAtTime(0, end);

  const source = context.createBufferSource();
  // Compensate for the low-pass phase delay in the feedback loop.
  const period = 1 / frequency;
  const feedbackPeriod = period - Math.SQRT2 / (2 * Math.PI * timbre.cutoff);
  const nodes: AudioNode[] = [lowpass, envelope];
  if (feedbackPeriod * context.sampleRate >= 128) {
    source.buffer = noiseBuffer(context, Math.ceil(period * context.sampleRate));
    source.loop = true;

    const burst = context.createGain();
    burst.gain.setValueAtTime(1, when);
    burst.gain.setValueAtTime(0, when + period);
    const delay = context.createDelay();
    const feedback = context.createGain();
    feedback.gain.value = timbre.feedback;
    delay.delayTime.setValueAtTime(feedbackPeriod * 2 ** (timbre.slideCents / 1200), when);
    if (timbre.slideCents) delay.delayTime.linearRampToValueAtTime(feedbackPeriod, when + 0.045);
    source.connect(burst);
    burst.connect(lowpass);
    lowpass.connect(feedback).connect(delay).connect(lowpass);
    nodes.push(burst, delay, feedback);
  } else {
    // Below one render quantum, synthesize the same filtered feedback sample by sample.
    source.buffer = shortPeriodString(context, frequency, duration + 0.1, timbre);
    source.connect(lowpass);
  }
  return scheduleVoice(when, end, [source], nodes);
}

function shortPeriodString(
  context: BaseAudioContext, frequency: number, duration: number, timbre: StringTimbre,
): AudioBuffer {
  const sampleRate = context.sampleRate;
  const samplesPerPeriod = sampleRate / frequency;
  const burstFrames = Math.ceil(samplesPerPeriod * 2 ** (timbre.slideCents / 1200));
  const frames = Math.ceil(duration * sampleRate);
  const buffer = context.createBuffer(1, frames, sampleRate);
  const samples = buffer.getChannelData(0);

  for (let i = 0; i < Math.min(frames, burstFrames); i++) samples[i] = Math.random() * 2 - 1;
  for (let i = burstFrames; i < frames; i++) {
    const slide = timbre.slideCents * Math.max(0, 1 - i / (0.045 * sampleRate));
    const readAt = i - (samplesPerPeriod * 2 ** (slide / 1200) - 0.5);
    const index = Math.max(0, Math.floor(readAt));
    const fraction = readAt - index;
    const start = (samples[index - 1] ?? samples[0]) * 0.5 + samples[index] * 0.5;
    const finish = samples[index] * 0.5 + samples[index + 1] * 0.5;
    samples[i] = timbre.feedback * (start + fraction * (finish - start));
  }
  return buffer;
}
