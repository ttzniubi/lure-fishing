let context: AudioContext | undefined;
export function playTone(
  enabled: boolean,
  kind: "click" | "catch" | "feed" | "hit" | "laser" = "click",
) {
  if (!enabled) return;
  try {
    context ??= new AudioContext();
    void context.resume();
    if (kind === "laser") {
      const osc = context.createOscillator(),
        gain = context.createGain(),
        now = context.currentTime;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(390, now);
      osc.frequency.exponentialRampToValueAtTime(1620, now + 0.31);
      osc.frequency.exponentialRampToValueAtTime(105, now + 0.61);
      gain.gain.setValueAtTime(0.004, now);
      gain.gain.linearRampToValueAtTime(0.052, now + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(now);
      osc.stop(now + 0.63);
      return;
    }
    const notes =
      kind === "catch"
        ? [523, 659, 784]
        : kind === "feed"
          ? [440, 660]
          : kind === "hit"
            ? [160, 90]
            : [350];
    notes.forEach((hz, i) => {
      const osc = context!.createOscillator(),
        gain = context!.createGain(),
        start = context!.currentTime + i * 0.085;
      osc.type = "square";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.025, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      osc.connect(gain);
      gain.connect(context!.destination);
      osc.start(start);
      osc.stop(start + 0.1);
    });
  } catch {
    /* Audio is optional; never blocks a save. */
  }
}
