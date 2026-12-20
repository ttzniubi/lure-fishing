import { playTone } from "./sound";
export const kits = [
  "原生",
  "焰刃",
  "潮甲",
  "星翼",
  "金冠",
  "机炮",
  "火箭",
  "推进器",
  "激光",
];
export const testFire = [
  "",
  "",
  "",
  "",
  "",
  "试射机炮",
  "发射火箭",
  "喷射加速",
  "试射激光",
];
export function machineEffect(
  stage: HTMLElement,
  sprite: HTMLElement,
  mod: number,
  opposite: boolean,
  preview: boolean,
  sound: boolean,
  motion: boolean,
) {
  const d = opposite ? -1 : 1,
    area = stage.getBoundingClientRect(),
    bounds = sprite.getBoundingClientRect();
  const width = bounds.width,
    height = Math.min(bounds.height, width / 2);
  const cx = bounds.left - area.left + bounds.width / 2,
    cy = bounds.top - area.top + bounds.height / 2;
  const target = preview
      ? area.width * 0.92
      : area.width * (opposite ? 0.2 : 0.8),
    endY = preview ? area.height * 0.53 : area.height * 0.57;
  if (!motion) {
    playTone(sound, "click");
    return;
  }
  if (mod === 8) playTone(sound, "laser");
  else if (preview)
    playTone(sound, mod === 5 ? "catch" : mod === 6 ? "hit" : "feed");
  function part(
    kind: string,
    x: number,
    y: number,
    frames: Keyframe[],
    duration: number,
    delay = 0,
  ) {
    const tag = document.createElement("i");
    tag.className = "m-particle " + kind;
    Object.assign(tag.style, { left: x + "px", top: y + "px" });
    stage.append(tag);
    const a = tag.animate(frames, {
      duration,
      delay,
      easing: "linear",
      fill: "both",
    });
    a.onfinish = () => tag.remove();
    return tag;
  }
  const ring = (x: number, y: number, delay: number, color: string) => {
    part(
      "m-ring",
      x,
      y,
      [
        { opacity: 0, transform: "scale(.1)" },
        { opacity: 1, offset: 0.2 },
        { transform: "scale(1.7)", opacity: 0 },
      ],
      340,
      delay,
    ).style.color = color;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        l = 17 + 9 * (i % 2);
      part(
        "m-chip",
        x,
        y,
        [
          { opacity: 0 },
          { opacity: 1, offset: 0.12 },
          {
            opacity: 0,
            transform: `translate(${Math.cos(a) * l}px,${Math.sin(a) * l}px) rotate(110deg)`,
          },
        ],
        290,
        delay,
      ).style.background = i % 2 ? color : "#fff8ca";
    }
  };
  if (mod === 8) {
    const x = cx + d * width * 0.31,
      y = cy - height * 0.25,
      dx = target - x,
      dy = endY - y;
    const angle = Math.atan2(dy, dx),
      len = Math.hypot(dx, dy);
    const flash = part(
      "m-prism",
      x,
      y,
      [
        { opacity: 0, transform: "scale(0.15)" },
        { opacity: 1, transform: "scale(1.25)", offset: 0.62 },
        { opacity: 1, transform: "scale(.62)", offset: 0.75 },
        { opacity: 0, transform: "scale(.18)" },
      ],
      545,
    );
    flash.style.color = "#efa5ff";
    for (let n = 0; n < 9; n++) {
      const a = (n * Math.PI * 2) / 9;
      part(
        "m-chip",
        x,
        y,
        [
          {
            opacity: 0,
            transform: `translate(${Math.sin(a) * 29}px,${Math.cos(a) * 29}px)`,
          },
          { opacity: 1, offset: 0.4 },
          { opacity: 0.3, transform: "translate(0,0)" },
        ],
        258,
        n * 8,
      ).style.background = n % 2 ? "#ffd9ff" : "#74f7ff";
    }
    const beam = part(
      "m-ray",
      x,
      y,
      [
        { opacity: 0, transform: `rotate(${angle}rad) scale(0,.2)` },
        {
          opacity: 1,
          offset: 0.1,
          transform: `rotate(${angle}rad) scale(1,1.2)`,
        },
        {
          opacity: 1,
          offset: 0.63,
          transform: `rotate(${angle}rad) scale(1,.8)`,
        },
        { opacity: 0, transform: `rotate(${angle}rad) scale(1,0)` },
      ],
      434,
      305,
    );
    beam.style.width = len + "px";
    ring(target, endY, 355, "#ed71ff");
    ring(target, endY, 495, "#78fbff");
    return;
  }
  if (mod === 7) {
    for (const n of [-1, 0, 1]) {
      const x = cx - d * width * 0.27,
        y = cy + n * height * 0.273;
      for (let i = 0; i < 6; i++)
        part(
          "m-jet",
          x,
          y,
          [
            { transform: "scaleX(.2)", opacity: 0 },
            { opacity: 1, offset: 0.2 },
            {
              transform: `translateX(${-d * width * 0.4}px) scaleX(1.5)`,
              opacity: 0,
            },
          ],
          260,
          i * 53,
        );
    }
    if (preview)
      sprite.animate(
        [
          { translate: "0" },
          { translate: `${area.width * 0.18}px -8px`, offset: 0.42 },
          { translate: "0" },
        ],
        740,
      );
    else ring(target, endY, 300, "#61edff");
    return;
  }
  const gun = mod === 5,
    dist = gun ? 0.33 : 0.21;
  for (let n = 0; n < (gun ? 3 : 2); n++) {
    const x = cx + width * dist * d,
      y = cy - height * (gun ? 0.24 : n ? 0.18 : 0.335),
      dx = target - x,
      dy = endY - y + (n - 1) * 7;
    const start = n * (gun ? 90 : 155),
      flight = gun ? 210 : 386;
    part(
      "m-flash",
      x,
      y,
      [
        { opacity: 0, scale: ".1" },
        { opacity: 1, scale: "1.3", offset: 0.3 },
        { opacity: 0, scale: ".35" },
      ],
      120,
      start,
    );
    part(
      gun ? "m-round" : "m-missile",
      x,
      y,
      [
        { transform: `scaleX(${d})`, opacity: 0 },
        { opacity: 1, offset: 0.08 },
        {
          transform: `translate(${dx * 0.5}px,${gun ? dy * 0.5 : -17 + n * 22}px) scaleX(${d}) rotate(${gun ? 0 : 10}deg)`,
          offset: 0.5,
        },
        { opacity: 1, offset: 0.9 },
        {
          transform: `translate(${dx}px,${dy}px) scaleX(${d}) rotate(${gun ? 0 : 32}deg)`,
          opacity: 0,
        },
      ],
      flight,
      start,
    );
    ring(target, y + dy, start + flight - 20, gun ? "#ffcc47" : "#ff7350");
  }
  if (preview)
    sprite.animate(
      [
        { translate: "0" },
        { translate: "-6px 1px", offset: 0.22 },
        { translate: "0" },
      ],
      { duration: 165, iterations: gun ? 3 : 2 },
    );
}
