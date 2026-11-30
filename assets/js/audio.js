// Sound, with a mute. Silent by default: nothing is created until the visitor presses the button.
// Synthesised in the browser (looped filtered noise + a faint mains hum), so there are no audio files.

export function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let noiseGain = null;
  let humGain = null;
  let enabled = false;

  function build() {
    ctx = new AC();
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1800;
    band.Q.value = 0.6;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 55;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    const master = ctx.createGain();
    master.gain.value = 0.6; // keep it gentle: the loudest static is still quiet
    src.connect(band).connect(noiseGain).connect(master);
    hum.connect(humGain).connect(master);
    master.connect(ctx.destination);
    src.start();
    hum.start();
  }

  return {
    get supported() {
      return Boolean(AC);
    },
    get enabled() {
      return enabled;
    },
    async setEnabled(on) {
      if (!AC) return false;
      if (on) {
        if (!ctx) build();
        await ctx.resume();
      } else if (ctx) {
        await ctx.suspend();
      }
      enabled = on;
      return enabled;
    },
    /** q: signal quality 0..1; locked: whether we are on the station. */
    setSignal(q, locked) {
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      noiseGain.gain.setTargetAtTime(0.1 * Math.pow(1 - q, 1.5), t, 0.08);
      humGain.gain.setTargetAtTime(locked ? 0.03 : 0, t, 0.2);
    },
  };
}
