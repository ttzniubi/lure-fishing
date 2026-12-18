export type Tool = "bait" | "net";
export type Phase =
  "swim" | "approach" | "ready" | "escape" | "fight" | "caught" | "safe";
export type Scene = {
  step: number;
  phase: Phase;
  target: number;
  tool: Tool;
  ward: boolean;
  tries: number;
};
export type Request = {
  step: number;
  cmd: "bait" | "net" | "pull";
  target: number;
};
export const initialScene = (): Scene => ({
  step: 0,
  phase: "swim",
  target: -1,
  tool: "bait",
  ward: true,
  tries: 3,
});
export function duration(s: Scene) {
  switch (s.phase) {
    case "approach":
      return s.tool === "bait" ? 4300 : 2100;
    case "ready":
      return s.tool === "bait" ? 6000 : 3600;
    case "escape":
      return 4800;
    default:
      return 0;
  }
}
export function snapshot(v: unknown, count: number): v is Scene {
  if (!v || typeof v !== "object") return false;
  const s = v as Scene;
  return (
    Number.isInteger(s.step) &&
    s.step >= 0 &&
    s.step < 30 &&
    ["swim", "approach", "ready", "escape", "fight", "caught", "safe"].includes(
      s.phase,
    ) &&
    (s.tool === "bait" || s.tool === "net") &&
    typeof s.ward === "boolean" &&
    Number.isInteger(s.tries) &&
    s.tries >= 0 &&
    s.tries <= 3 &&
    Number.isInteger(s.target) &&
    (s.phase === "swim" ? s.target === -1 : s.target >= 0 && s.target < count)
  );
}
export function active(s: Scene) {
  return duration(s) > 0;
}
// Only the aquarium owner advances the clock, chooses to defend, and confirms the catch.
export function transition(
  s: Scene,
  event: Request | "timeout" | "scatter" | "guard",
  count: number,
): Scene {
  const next = (phase: Phase, props: Partial<Scene> = {}): Scene => ({
    ...s,
    phase,
    step: s.step + 1,
    ...props,
  });
  if (typeof event === "object") {
    if (
      !event ||
      event.step !== s.step ||
      !Number.isInteger(event.target) ||
      event.target < 0 ||
      event.target >= count
    )
      return s;
    if (s.phase === "swim" && (event.cmd === "bait" || event.cmd === "net"))
      return next("approach", { target: event.target, tool: event.cmd });
    if (
      s.phase === "ready" &&
      event.cmd === "pull" &&
      s.target === event.target
    )
      return next("escape");
    return s;
  }
  if (!active(s)) return s;
  if (event === "guard") return next("fight");
  if (event === "scatter" && s.ward && s.phase !== "escape")
    return next("swim", { ward: false, target: -1 });
  if (event === "timeout") {
    if (s.phase === "approach") return next("ready");
    if (s.phase === "ready")
      return s.tries > 1
        ? next("swim", { target: -1, tries: s.tries - 1 })
        : next("safe", { tries: 0 });
    if (s.phase === "escape") return next("caught");
  }
  return s;
}
