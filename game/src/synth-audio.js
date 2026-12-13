export class ArchiveAudio {
  constructor() {
    this.context = null;
    this.enabled = true;
  }

  initialize() {
    if (!this.enabled) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') this.context.resume();
  }

  play(kind = 'step') {
    if (!this.enabled) return;
    this.initialize();
    if (!this.context) return;
    const tones = {
      step: [174, 0.035, 'sine'],
      memory: [587.33, 0.17, 'sine'],
      key: [440, 0.14, 'triangle'],
      unlock: [293.66, 0.3, 'triangle'],
      fold: [392, 0.17, 'sine'],
      sonar: [219.96, 0.38, 'sine'],
      tide: [92.5, 0.28, 'triangle'],
      win: [783.99, 0.42, 'sine'],
    };
    const [frequency, duration, wave] = tones[kind] || tones.step;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const volume = this.context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (kind === 'sonar') oscillator.frequency.exponentialRampToValueAtTime(660, now + duration * .68);
    volume.gain.setValueAtTime(.0001, now);
    volume.gain.exponentialRampToValueAtTime(kind === 'step' ? .025 : .085, now + .016);
    volume.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(volume);
    volume.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + .02);
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.initialize();
    return this.enabled;
  }
}
