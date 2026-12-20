import type { SpeciesKey, TraitKey } from "./data";

// Sprite coordinates in a common 80×40 cell, facing right. The knots describe
// the upper and lower silhouette at each x, including the jaw and peduncle.
// Tail and median fins are individually drawn behind the body, never stretched.
type Profile = {
  palette: string;
  body: [number, number, number][];
  eye: [number, number, number];
  gill: number[];
  lip: number[];
  tail: number[];
  fins: number[][];
  wing: number[];
};
// Ramps: deep, back, mid, light, flank, belly, underside, pattern, 3 fin tones, iris.
const speciesArt: Record<SpeciesKey, Profile> = {
  bass: {
    palette:
      "18374a 23635a 42965f 8dca62 d5e97c fff5c3 99b887 173d3d 265b56 66a45a cbe776 ffc446",
    body: [
      [14, 18, 22],
      [21, 16, 24],
      [31, 12, 27],
      [44, 10, 30],
      [53, 10, 30],
      [61, 12, 29],
      [68, 15, 27],
      [72, 17, 25],
      [76, 17, 21],
    ],
    eye: [64, 17, 3],
    gill: [57, 14, 55, 18, 55, 23, 59, 27, 62, 27],
    lip: [76, 18, 71, 19, 66, 22, 61, 23, 60, 21],
    tail: [17, 18, 10, 12, 4, 10, 3, 13, 6, 20, 3, 27, 5, 30, 11, 27, 17, 22],
    fins: [
      [22, 17, 21, 10, 23, 7, 28, 6, 33, 7, 36, 10, 39, 11, 39, 15],
      [36, 12, 34, 8, 39, 9, 39, 5, 44, 8, 45, 4, 49, 7, 51, 6, 55, 12],
      [23, 24, 22, 30, 26, 32, 31, 31, 37, 27],
      [43, 28, 40, 35, 46, 34, 53, 29],
    ],
    wing: [54, 21, 48, 21, 39, 25, 41, 28, 48, 28, 54, 24],
  },
  topmouth: {
    palette:
      "193969 32689b 439bc2 81dcf2 cbf6ff fffde4 79adc9 2a5e91 275180 559ae0 a2efff aefffa",
    body: [
      [17, 19, 22],
      [24, 18, 24],
      [37, 15, 26],
      [49, 13, 27],
      [58, 13, 26],
      [63, 14, 24],
      [68, 15, 22],
      [72, 15, 20],
      [75, 13, 18],
      [77, 12, 15],
    ],
    eye: [65, 16, 2],
    gill: [59, 15, 57, 18, 58, 21, 62, 23],
    lip: [77, 13, 74, 16, 71, 18, 68, 18],
    tail: [19, 19, 8, 10, 2, 8, 5, 13, 12, 21, 3, 32, 8, 30, 19, 22],
    fins: [
      [35, 16, 30, 6, 36, 7, 45, 15],
      [21, 23, 14, 31, 24, 29, 36, 30, 45, 25],
      [44, 25, 40, 31, 47, 28, 50, 25],
    ],
    wing: [57, 20, 38, 23, 44, 25, 50, 25, 56, 22],
  },
  mandarin: {
    palette:
      "512f47 905335 ce8435 f5bb40 ffe17a fff2bb dda763 49263c 8b3936 e97432 ffd25f ff653d",
    body: [
      [14, 18, 23],
      [21, 15, 26],
      [28, 11, 30],
      [37, 9, 32],
      [49, 9, 33],
      [56, 10, 32],
      [63, 14, 30],
      [68, 18, 28],
      [73, 19, 26],
      [76, 18, 22],
    ],
    eye: [63, 18, 3],
    gill: [55, 14, 53, 19, 53, 24, 56, 27, 61, 28],
    lip: [76, 20, 72, 21, 65, 24, 61, 24, 59, 22],
    tail: [17, 18, 11, 12, 6, 10, 3, 13, 2, 21, 3, 28, 6, 31, 11, 29, 17, 23],
    fins: [
      [
        19, 19, 16, 13, 18, 9, 24, 7, 28, 10, 29, 5, 34, 9, 35, 3, 39, 8, 41, 2,
        46, 8, 48, 3, 52, 9, 54, 5, 58, 12, 50, 16,
      ],
      [21, 24, 17, 30, 21, 33, 25, 31, 26, 35, 35, 29],
      [44, 30, 40, 37, 46, 35, 48, 37, 54, 31],
    ],
    wing: [52, 22, 46, 22, 37, 25, 37, 29, 41, 31, 46, 30, 52, 25],
  },
  snakehead: {
    palette:
      "20213f 34355b 555683 8586a0 c2b6a2 fde2ad 99819a 1b1b36 39233f 953f48 ee8656 ff553d",
    body: [
      [12, 18, 23],
      [22, 16, 25],
      [35, 15, 26],
      [49, 14, 27],
      [60, 14, 27],
      [69, 15, 25],
      [74, 16, 24],
      [77, 18, 21],
    ],
    eye: [68, 17, 2],
    gill: [60, 16, 58, 19, 57, 23, 60, 25],
    lip: [76, 19, 72, 20, 67, 21, 63, 20],
    tail: [15, 18, 9, 14, 5, 14, 2, 17, 2, 24, 5, 27, 9, 27, 15, 23],
    fins: [
      [14, 19, 12, 14, 15, 11, 23, 10, 31, 10, 41, 9, 51, 10, 56, 14, 56, 16],
      [15, 22, 14, 27, 18, 30, 26, 30, 34, 31, 45, 27],
      [51, 25, 48, 30, 55, 28, 57, 25],
    ],
    wing: [57, 20, 51, 19, 45, 22, 46, 25, 49, 27, 56, 24],
  },
  yellowcheek: {
    palette:
      "47304c 795044 b37428 eca638 ffd55e fff4c1 c38959 b55029 76313a d04a28 ffab32 ff8538",
    body: [
      [18, 19, 22],
      [26, 17, 24],
      [40, 14, 26],
      [52, 12, 27],
      [60, 13, 26],
      [69, 16, 23],
      [76, 19, 21],
      [77, 19, 20],
    ],
    eye: [64, 17, 2],
    gill: [57, 15, 56, 18, 57, 22, 61, 25],
    lip: [77, 20, 66, 21, 63, 20],
    tail: [20, 19, 11, 11, 2, 6, 7, 14, 12, 20, 3, 35, 13, 29, 20, 22],
    fins: [
      [28, 17, 21, 6, 29, 8, 39, 15],
      [24, 24, 17, 31, 27, 28, 36, 25],
      [43, 25, 36, 32, 44, 30, 49, 26],
    ],
    wing: [55, 21, 47, 21, 37, 28, 48, 26, 54, 23],
  },
  palechub: {
    palette:
      "392654 3c4794 218cbd 39ded3 94f2dd fff2cd d09ac1 24548c 942b55 e84a54 ffa94d 57fff2",
    body: [
      [16, 18, 22],
      [25, 16, 24],
      [36, 13, 27],
      [49, 12, 28],
      [57, 13, 27],
      [64, 15, 25],
      [70, 18, 22],
      [74, 17, 20],
    ],
    eye: [63, 18, 3],
    gill: [56, 15, 55, 19, 56, 23, 60, 25],
    lip: [74, 18, 69, 20, 67, 20],
    tail: [19, 19, 9, 11, 3, 10, 9, 20, 3, 31, 10, 29, 18, 22],
    fins: [
      [32, 16, 26, 5, 34, 7, 43, 14],
      [22, 23, 17, 34, 25, 31, 34, 26],
      [44, 26, 39, 33, 45, 32, 51, 26],
    ],
    wing: [54, 21, 48, 21, 38, 24, 44, 27, 51, 24],
  },
  perch: {
    palette:
      "273938 476234 839b36 bacc4c f9dc65 fff1b4 bda452 1e3739 98243c ed4327 ff9b33 ffcc4c",
    body: [
      [16, 18, 22],
      [24, 15, 26],
      [31, 11, 29],
      [42, 9, 31],
      [51, 10, 31],
      [58, 12, 30],
      [65, 16, 27],
      [72, 19, 24],
      [74, 20, 22],
    ],
    eye: [63, 18, 3],
    gill: [56, 15, 55, 18, 54, 23, 57, 26, 60, 27],
    lip: [74, 21, 68, 22, 65, 23],
    tail: [18, 18, 10, 11, 4, 9, 6, 16, 9, 20, 4, 31, 10, 29, 18, 22],
    fins: [
      [22, 17, 18, 10, 21, 7, 27, 7, 33, 11, 32, 14],
      [33, 12, 29, 6, 34, 7, 35, 3, 39, 6, 41, 2, 45, 6, 47, 3, 52, 7, 56, 12],
      [24, 25, 19, 33, 27, 32, 35, 28],
      [45, 29, 41, 37, 48, 36, 54, 30],
    ],
    wing: [53, 21, 46, 21, 39, 26, 40, 28, 46, 28, 53, 24],
  },
  trout: {
    palette:
      "23395c 316469 539a88 92c9ac ffc5ac fff4d1 b29eae 252c49 813750 d87071 ffa985 ffc964",
    body: [
      [14, 18, 23],
      [22, 16, 24],
      [36, 13, 27],
      [47, 12, 28],
      [58, 13, 27],
      [67, 15, 25],
      [74, 18, 23],
      [76, 18, 21],
    ],
    eye: [65, 17, 2],
    gill: [58, 15, 56, 18, 56, 22, 60, 25, 62, 25],
    lip: [76, 19, 72, 20, 66, 22, 63, 21],
    tail: [17, 18, 10, 12, 3, 10, 4, 15, 6, 20, 3, 30, 9, 29, 17, 23],
    fins: [
      [19, 17, 16, 12, 20, 12, 24, 16],
      [33, 14, 29, 6, 35, 6, 39, 8, 45, 14],
      [20, 23, 17, 30, 23, 29, 30, 25],
      [43, 26, 39, 32, 45, 31, 50, 27],
    ],
    wing: [55, 21, 50, 21, 43, 25, 44, 28, 49, 27, 55, 23],
  },
  pike: {
    palette:
      "183046 1c514e 337659 71a456 c3db70 fceed0 89af80 ffdd77 8f4539 dc7537 ffb64c ffc430",
    body: [
      [14, 19, 22],
      [23, 16, 24],
      [37, 15, 25],
      [51, 14, 26],
      [58, 14, 25],
      [64, 17, 24],
      [71, 19, 22],
      [76, 18, 22],
      [77, 18, 20],
    ],
    eye: [60, 16, 2],
    gill: [54, 15, 53, 19, 53, 22, 56, 24],
    lip: [77, 19, 73, 20, 67, 20, 60, 21, 58, 20],
    tail: [16, 18, 8, 11, 3, 11, 6, 20, 3, 30, 8, 29, 16, 22],
    fins: [
      [17, 19, 12, 11, 15, 8, 22, 9, 29, 17],
      [18, 22, 14, 29, 20, 31, 26, 29, 30, 24],
      [39, 24, 34, 30, 40, 29, 46, 25],
    ],
    wing: [52, 21, 47, 21, 43, 26, 45, 28, 52, 24],
  },
  zander: {
    palette:
      "1f2954 304e84 507cb2 83b8db c1e5f1 fffedb 90a6c4 243561 38468a 6583cd b9eff5 ffcb5b",
    body: [
      [16, 18, 22],
      [22, 17, 23],
      [34, 13, 27],
      [45, 11, 28],
      [55, 12, 28],
      [62, 14, 26],
      [69, 17, 24],
      [76, 18, 21],
    ],
    eye: [64, 17, 3],
    gill: [56, 14, 55, 18, 54, 21, 59, 26],
    lip: [76, 19, 69, 20, 65, 22, 62, 22],
    tail: [18, 18, 8, 11, 3, 10, 9, 20, 3, 31, 9, 29, 18, 22],
    fins: [
      [21, 18, 18, 10, 21, 8, 30, 7, 37, 12, 34, 15],
      [38, 13, 34, 5, 39, 8, 40, 3, 45, 7, 46, 2, 50, 7, 52, 4, 57, 13],
      [23, 23, 20, 30, 26, 30, 35, 26],
      [46, 27, 41, 33, 49, 31, 54, 27],
    ],
    wing: [54, 21, 48, 21, 39, 26, 45, 28, 52, 24],
  },
};

export const CELL_W = 80,
  CELL_H = 40;
type Run = [number, number, number, string];
const mutations: Record<Exclude<TraitKey, "normal">, string> = {
  flame:
    "63264a a82e46 de4631 ff813d ffce53 fff9b8 e9896b 5d2132 a8243c ff5b27 ffc03c fff6a4",
  frost:
    "233568 2d5894 308ec9 5cd6f3 9afafa f5feff 86b8ed 273579 254790 54cefc ddffff 8efffc",
  armor:
    "463753 735864 ab7856 ddac64 ffe091 fff3c4 d8af7a 4b3646 7c4953 c4864b fcdc82 ff855c",
  thunder:
    "331e58 4b3380 7957ae b695e0 ffc43b fff7a0 d89b67 32235f b25a38 ffa72d ffff71 fffc97",
  haste:
    "0a3c4d 206468 1ba875 57e891 c4f884 fffed4 76d89d 175362 00706e 3cedb6 d8ff82 dfff56",
  star: "251c5b 493387 8f4cc6 c587eb ffa8dd fff0cc 9980d1 352069 572889 ad68fb f6b7f1 ffeb73",
};
const cache = new Map<string, Run[]>();
// Five independently rasterized poses; the spine stays still while caudal,
// pectoral and pelvic fins articulate around their attachment points.
export function fishRuns(
  species: SpeciesKey,
  frame = 0,
  trait: TraitKey = "normal",mod=0,dye=0,
): Run[] {
  const key = species + "-" + trait+"."+mod+"."+dye + "-" + frame;
  const prior = cache.get(key);
  if (prior) return prior;
  const d = speciesArt[species],
    dir = [0, 1, 2, -1, -2][frame] ?? 0;
  const ink = "#101429",
    pearl = "#fffce1";
  const [
    deep,
    back,
    mid,
    shine,
    side,
    belly,
    shade,
    mark,
    finD,
    finM,
    finL,
    iris,
  ] = (trait === "normal" ? d.palette : mutations[trait])
    .split(" ")
    .map((c) => "#" + c);
  const board = Array.from({ length: CELL_H }, () =>
    Array<string>(CELL_W).fill(""),
  );
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < CELL_W && y >= 0 && y < CELL_H) board[y][x] = c;
  };
  const line = (c: string, ...path: number[]) => {
    for (let i = 2; i < path.length; i += 2) {
      const [a, b, x, y] = path.slice(i - 2, i + 2),
        dx = x - a,
        dy = y - b,
        n = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let j = 0; j <= n; j++)
        put(a + Math.round((j * dx) / n), b + Math.round((j * dy) / n), c);
    }
  };
  function polygon(path: number[], tone: (x: number, y: number) => string) {
    for (let y = 0; y < CELL_H; y++) {
      const cuts: number[] = [];
      for (let i = 0; i < path.length; i += 2) {
        const j = (i + 2) % path.length,
          a = path[i + 1],
          b = path[j + 1];
        if ((a <= y && b > y) || (b <= y && a > y))
          cuts.push(path[i] + ((y - a) * (path[j] - path[i])) / (b - a));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i < cuts.length; i += 2)
        for (let x = Math.round(cuts[i]); x <= Math.round(cuts[i + 1]); x++)
          put(x, y, tone(x, y));
    }
  }
  const shape = (path: number[], c: string) => {
    polygon(path, () => c);
    line(c, ...path, path[0], path[1]);
  };
  const isNative = trait === "normal";
  const tail = d.tail.map((v, i) =>
    i % 2 === 0
      ? v + Math.round(Math.max(0, 15 - v) * Math.abs(dir) * 0.12)
      : v + Math.round(Math.max(0, 15 - d.tail[i - 1]) * dir * 0.13),
  );
  polygon(tail, (x, y) => {
    const t = (y - 20 - dir) / (18 - x + 0.5);
    return Math.abs(t) > 0.8
      ? finL
      : Math.abs(Math.round(t * 6)) % 3 === 1
        ? finD
        : finM;
  });
  line(ink, ...tail, tail[0], tail[1]);
  line(finL, ...tail.slice(0, 6));
  line(finL, ...tail.slice(-6));
  for (const [i, fin] of d.fins.entries()) {
    const alt =
      isNative &&
      fin[1] < 21 &&
      ["perch", "trout", "palechub", "pike"].includes(species);
    const ramp = alt ? [deep, mid, shine] : [finD, finM, finL];
    const [dark, base, lit] = ramp;
    polygon(fin, (x, y) =>
      (x - Math.floor(y / 2)) % 4 === 0 ? dark : y < 9 || y > 31 ? lit : base,
    );
    line(ink, ...fin, fin[0], fin[1]);
    line(lit, ...fin.slice(2, -2));
    for (let k = 2; k < fin.length - 2; k += 2) {
      const x = fin[k],
        y = fin[k + 1];
      if (y < 8 && y < fin[k - 1] && y < fin[k + 3])
        line(dark, x, y + 1, x + 2, y + 6);
    }
    if (alt && species === "perch" && i === 1)
      shape([35, 8, 38, 8, 38, 11, 35, 11], mark);
  }
  // Independent lateral markings. Shading follows each column, spots stay
  // aligned across frames so the body does not shimmer during motion.
  const hash = (x: number, y: number) =>
    (Math.imul(x + 13, 17927) ^
      Math.imul(y + 7, 23101) ^
      Math.imul(x * y + 13, 31091)) >>>
    0;
  for (let i = 1; i < d.body.length; i++) {
    const [a, top, bottom] = d.body[i - 1],
      [b, t2, b2] = d.body[i];
    for (let x = a; x <= b; x++) {
      const k = (x - a) / (b - a),
        t = Math.round(top + (t2 - top) * k),
        btm = Math.round(bottom + (b2 - bottom) * k);
      for (let y = t; y <= btm; y++) {
        const f = (y - t) / (btm - t),
          r = hash(x, y),
          gill = d.gill[0],
          flank = x < gill;
        let c =
          f < 0.1
            ? deep
            : f < 0.24
              ? back
              : f < 0.42
                ? mid
                : f < 0.59
                  ? shine
                  : f < 0.76
                    ? side
                    : f < 0.91
                      ? belly
                      : shade;
        if (f > 0.18 && f < 0.64 && flank && r % 10 < 2)
          c = f < 0.32 ? mid : f < 0.5 ? shine : side;
        if (f > 0.26 && f < 0.55 && flank && x % 5 === y % 3 && y % 3 === 0)
          c = side;
        if (flank) {
          switch (species) {
            case "bass": {
              const z = y - 20 + Math.round(Math.sin(x * 0.33));
              if (
                Math.abs(z) <= 1 + (Math.floor(x / 4) % 3 === 1 ? 1 : 0) &&
                r % 9
              )
                c = mark;
              else if (Math.abs(z) <= 3 && r % 4 === 1) c = back;
              if (y === 23 && x % 6 < 3) c = belly;
              break;
            }
            case "topmouth":
              if (f > 0.38 && f < 0.58) c = pearl;
              if (f > 0.59 && f < 0.69) c = mid;
              if (f < 0.24 && x % 7 < 2) c = shine;
              break;
            case "mandarin": {
              const blob =
                Math.sin(x * 0.78 + y * 0.38) +
                Math.cos(y * 1.07 - x * 0.35) +
                Math.sin(x * 0.32 - y * 0.61);
              if (blob > 0.85 && f < 0.86) c = mark;
              if (blob < -1.6) c = finM;
              if ((x === 30 || x === 48) && y % 7 < 3) c = mark;
              break;
            }
            case "snakehead": {
              const blot =
                Math.abs(((x + Math.round(y * 0.72)) % 11) - 5) +
                Math.abs(y - 20) * 0.73;
              if (blot < 3.5) c = mark;
              else if (blot < 4.5) c = shade;
              if (y === 16 && x % 6 < 4) c = shade;
              if (y === 24 && x % 9 < 4) c = deep;
              break;
            }
            case "yellowcheek":
              if (f > 0.33 && f < 0.45) c = side;
              if (f > 0.48 && f < 0.63) c = mid;
              if (f > 0.64 && f < 0.74) c = pearl;
              break;
            case "palechub":
              if (f > 0.29 && f < 0.79) c = finM;
              if ((x + Math.floor(y / 3)) % 7 < 4 && f > 0.19 && f < 0.72)
                c = f < 0.55 ? mark : mid;
              if (f > 0.33 && f < 0.74 && (x + Math.floor(y / 3)) % 7 === 3)
                c = shine;
              break;
            case "perch":
              if (
                f < 0.67 &&
                Math.abs(((x - Math.floor(y / 5) + 80) % 8) - 4) <
                  (1 - f) * 2.95
              )
                c = mark;
              break;
            case "trout":
              if (f > 0.34 && f < 0.65)
                c = isNative
                  ? f > 0.42 && f < 0.57
                    ? "#ef537d"
                    : "#ff99a0"
                  : finM;
              if (f < 0.69 && r % 10 === 0) c = mark;
              break;
            case "pike":
              if (
                y >= 17 &&
                y <= 23 &&
                (y - 17) % 4 < 2 &&
                (x + Math.floor((y - 17) / 4) * 4) % 8 < 3
              )
                c = isNative ? mark : side;
              break;
            case "zander":
              if (f < 0.55 && (x + Math.floor(y / 4)) % 6 < 2 && r % 5)
                c = mark;
              if (f > 0.56 && f < 0.66) c = pearl;
              break;
          }
        } else {
          if (f < 0.4) c = back;
          if (f >= 0.4 && f < 0.68) c = mid;
          if (x < gill + 4 && f > 0.3 && f < 0.71) c = shine;
          if (f > 0.6 && x > gill + 2 && x < gill + 7) c = side;
          if (species === "yellowcheek" && x < 65 && y > 18 && y < 23) c = finL;
          if (species === "trout" && y >= 19 && y <= 21 && x < 64) c = finM;
          if (species === "mandarin" && x < 65 && Math.abs(x + y - 80) < 2)
            c = mark;
          if (species === "snakehead" && y === 19) c = mark;
        }
        if (y === t) c = x % 11 < 8 ? shine : mid;
        if (y === btm) c = shade;
        if (y === btm - 1 && x % 13 > 3 && x < 65) c = pearl;
        put(x, y, c);
      }
    }
  }
  line(side, ...d.gill.map((v, i) => (i % 2 ? v : v + 1)));
  line(deep, ...d.gill);
  line(belly, ...d.lip.map((v, i) => (i % 2 ? v + 1 : v)));
  line(ink, ...d.lip);
  const wing = d.wing.map((v, i) =>
    i % 2 ? v + Math.round((d.wing[0] - d.wing[i - 1]) * 0.09 * dir) : v,
  );
  polygon(wing, (x, y) => ((x + 2 * y) % 5 === 0 ? finD : finM));
  line(deep, ...wing, wing[0], wing[1]);
  line(finL, ...wing.slice(0, 6));
  const [cx, cy, rad] = d.eye;
  for (let x = -rad; x <= rad; x++)
    for (let y = -rad; y <= rad; y++) {
      const l = Math.hypot(x, y);
      if (l <= rad + 0.3)
        put(cx + x, cy + y, l > rad - 0.55 ? ink : l > rad - 1.55 ? iris : ink);
    }
  for (let ex = 0; ex <= 1; ex++)
    for (let ey = 0; ey <= 1; ey++) put(cx + ex, cy + ey, "#090d20");
  put(cx - 1, cy - 1, "#ffffff");
  if (rad === 3) put(cx, cy - 1, pearl);
  if (rad === 3) put(cx + 1, cy + 2, iris);
  if (species === "pike" || species === "zander")
    line(deep, cx - 4, cy - rad - 1, cx + 2, cy - rad, cx + 3, cy - rad + 1);
  if (species === "bass" || species === "mandarin")
    line(side, cx - 4, cy - 3, cx - 2, cy - 4, cx + 1, cy - 4);
  if (trait !== "normal") {
    const spark = (x: number, y: number) => {
      line(finL, x - 1, y, x + 1, y);
      line(side, x, y - 2, x, y + 2);
      put(x, y, pearl);
    };
    // Distinct secondary fins and crests change the silhouette, even at card size.
    const blade = (path: number[], ridge: number[]) => {
      shape(path, finD);
      line(finL, ...ridge);
      line(pearl, ...ridge.slice(0, 4));
    };
    switch (trait) {
      case "star":
        blade(
          [30, 13, 22, 3, 32, 6, 39, 1, 44, 9, 48, 13],
          [24, 4, 34, 9, 39, 3, 42, 10],
        );
        shape([37, 8, 39, 5, 41, 8, 39, 11], side);
        spark(39, 8);
        spark(23, 17);
        spark(39, 19);
        spark(48, 13);
        break;
      case "thunder":
        blade(
          [26, 13, 15, 3, 32, 8, 29, 2, 48, 11, 43, 14],
          [18, 5, 36, 11, 32, 5, 46, 11],
        );
        blade(
          [36, 25, 25, 35, 33, 33, 30, 38, 48, 25],
          [38, 27, 30, 33, 40, 29],
        );
        line(pearl, 17, 20, 30, 18, 28, 21, 42, 17, 39, 21, 52, 18);
        break;
      case "armor":
        for (let x = 22; x <= 48; x += 8) {
          blade(
            [x - 3, 13, x - 3, 8, x, 5, x + 5, 8, x + 6, 13, x + 2, 16],
            [x - 2, 9, x, 6, x + 4, 8],
          );
          line(mark, x, 12, x + 3, 10);
        }
        for (let x = 26; x < 53; x += 7) {
          line(deep, x, 16, x - 3, 20, x, 24);
          line(side, x + 1, 16, x - 2, 20, x + 1, 24);
        }
        break;
      case "flame":
        blade(
          [20, 15, 10, 5, 20, 9, 19, 2, 30, 11, 33, 4, 43, 10, 46, 3, 55, 14],
          [14, 7, 23, 12, 21, 5, 31, 12, 34, 7, 43, 12, 47, 6, 53, 13],
        );
        for (let i = 0; i < 3; i++) {
          const x = 22 + i * 10;
          shape(
            [x, 15, x - 2, 11, x, 12, x - 1, 6, x + 4, 12, x + 4, 14],
            finM,
          );
          line(finL, x + 1, 11, x + 3, 14);
        }
        break;
      case "frost":
        for (const x of [28, 39, 50]) {
          blade([x - 4, 13, x, 1, x + 4, 13], [x - 3, 11, x, 2, x, 11]);
          blade([x - 3, 25, x - 2, 34, x + 3, 26], [x - 2, 26, x - 2, 32]);
        }
        for (const x of [23, 34, 45]) {
          shape([x - 2, 14, x - 4, 6, x + 2, 12, x + 2, 15], finM);
          line(pearl, x - 4, 6, x + 1, 12);
        }
        break;
      case "haste":
        blade([35, 21, 11, 32, 5, 38, 28, 33, 44, 23], [42, 23, 24, 31, 9, 36]);
        blade([22, 13, 6, 2, 24, 5, 41, 14], [10, 4, 24, 7, 37, 13]);
        for (let i = 0; i < 3; i++)
          line(finL, 9 + 3 * i, 15 + i * 4, 26 + 4 * i, 17 + i * 3);
        break;
    }
  }
  if(dye){
    const row=[[],['#772641','#d63c49','#fc7954','#ffc681'],['#193576','#266ac1','#40c2ef','#9efffa'],['#45247b','#793cc2','#c786ff','#ffcbf2'],['#824119','#dc8126','#f2bf3d','#ffef97']][dye]
    for(let y=0;y<CELL_H;y++)for(let x=0;x<55;x++){
      const c=board[y][x];if(!c||c===ink||c===pearl)continue
      const l=(parseInt(c.slice(1,3),16)+parseInt(c.slice(3,5),16)*2+parseInt(c.slice(5),16))/4
      board[y][x]=row[Math.min(3,Math.floor(l/58))]
    }
  }
  if(mod===1){
    for(const x of [20,30,40]){
      shape([x+2,17,x-7,3+dir,x+6,9,x+11,17],"#b02547")
      line("#ff9953",x-5,5+dir,x+6,10,x+10,16)
      line(pearl,x+1,9,x+5,12)
    }
    line('#ffcb73',22,21,32,18,34,21,43,18)
  }else if(mod===2){
    for(const x of [21,30,39]){
      shape([x,14,x+5,11,x+10,14,x+8,22,x+3,25,x,21],'#25457f')
      line('#6fbbef',x,15,x+5,12,x+9,15,x+7,20,x+4,23)
      line(pearl,x+3,15,x+6,14)
    }
  }else if(mod===3){
    for(const t of [-1,1]){
      shape([34,20,11,20+t*(15+dir),23,20+t*14,42,20+t*2],'#9258e9')
      line('#fcd0ff',14,20+t*(14+dir),23,20+t*14,41,20+t*2)
      line('#f8abfe',23,20+t*10,33,20+t*3)
    }
  }else if(mod===4){
    shape([41,12,39,4,45,8,49,1,53,8,59,4,57,12],'#ffbb35')
    line('#fff599',40,4,45,8,49,1,53,8,58,5)
    line('#c4792d',41,12,57,12)
    shape([47,9,49,6,51,9,49,11],'#ef4160')
  }else if(mod>=5 && mod<=8){
    // Three layers of braced steel fitted behind the gill. Leave the snout and lateral line visible.
    const plate="#20334c",steel="#536e90",tin="#a1bed3",edge="#edfffa",shadow="#0c162c";
    const paint=["#f48126","#f34346","#1cc8de","#c94afc"][mod-5],hot=["#ffcd4a","#ff9871","#96fffb","#ffa9ff"][mod-5]
    const box=(x:number,y:number,w:number,h:number,c:string)=>{for(let i=0;i<h;i++)for(let j=0;j<w;j++)put(x+j,y+i,c)}
    function vent(x:number,y:number,n:number){
      for(let i=0;i<n;i++){const u=x+i*3;line(shadow,u,y,u-1,y+3);line(tin,u+1,y,u,y+3)}
    }
    function jet(x:number,y:number,z:number){
      // Each pose changes the pixel flame at the exhaust.
      const w=9+dir*z
      shape([x,y-3,x-w+1,y-2,x-w+4,y-1,x-w-4,y,x-w+3,y+1,x-w,y+2,x,y+3],"#1065ee")
      shape([x,y-2,x-w+3,y-1,x-w,y,x-4,y+1,x,y+2],"#1be4fc")
      line(edge,x,y-1,x-6,y,x,y+1)
      shape([x,y-4,x+10,y-3,x+15,y,x+11,y+4,x,y+4],shadow)
      box(x+1,y-3,4,7,steel);box(x+2,y-3,1,7,hot);box(x+5,y-2,6,5,plate)
      line(edge,x+3,y-3,x+11,y-2)
      line(paint,x+5,y+3,x+10,y+3,x+13,y)
    }
    if(mod===7){
      for(const sign of [-1,1]){
        const y=20+sign*11
        shape([42,18,32,y,18,y-3*sign,24,y+2*sign,36,y+3*sign,49,21],plate)
        line(paint,42,21,34,y,23,y)
        jet(19,y,sign)
      }
    }
    shape([18,18,24,14,37,13,47,15,52,21,45,25,36,23,27,25,19,22],shadow)
    shape([19,18,27,14,39,14,45,18,37,21,25,23,19,21],steel)
    line(edge,21,17,28,14,39,14)
    line(plate,19,20,33,20,40,16)
    line(paint,19,21,26,23,35,21)
    vent(25,16,3)
    shape([34,14,43,12,54,15,57,19,49,25,42,26,34,22],plate)
    line(tin,34,15,43,12,53,15,56,18)
    shape([38,16,44,13,52,16,49,19,43,20,40,23],steel)
    line(edge,43,14,52,16)
    line(paint,42,24,48,23,54,18)
    box(36,17,7,6,shadow);box(37,16,5,8,shadow);box(37,18,5,4,paint);box(38,17,3,6,paint)
    box(38,18,3,4,hot);box(39,18,2,2,edge)
    line(hot,52,14,57,13,61,14)
    if(mod===5){
      // Recoil cradle, striped ammunition box, paired barrels and muzzle sleeve.
      shape([25,13,28,7,42,6,48,12,48,15,39,16],shadow)
      box(29,7,12,7,steel);box(31,6,9,2,tin)
      box(40,8,7,5,paint);box(41,8,6,1,hot)
      box(46,7,21,7,shadow);box(47,8,21,2,steel);box(47,11,21,2,steel)
      box(48,8,19,1,edge);box(48,11,19,1,tin)
      for(const x of [48,57,65]){box(x,6,3,9,plate);box(x+1,7,1,6,steel);box(x,6,2,1,tin)}
      box(66,8,2,2,hot);box(66,11,2,2,hot)
      box(23,8,13,7,plate);box(24,8,10,2,paint)
      for(let j=0;j<4;j++)box(25+j*2,11,1,3,hot)
      line(tin,25,7,34,7)
      box(32,23,7,3,shadow);box(33,23,5,2,paint)
    }else if(mod===6){
      for(const y of [4,10]){
        const x=y===4?23:29
        shape([x,y,x+22,y,x+29,y+2,x+23,y+5,x,y+5,x+3,y+2],shadow)
        box(x+3,y+1,16,4,tin);box(x+4,y+3,16,2,steel)
        box(x+2,y,4,5,paint);box(x+6,y+1,2,4,plate);box(x+13,y+1,2,4,plate)
        shape([x+20,y,x+24,y,x+28,y+2,x+24,y+4,x+20,y+4],paint)
        line(edge,x+8,y+1,x+18,y+1);line(hot,x+21,y+1,x+24,y+1)
      }
      box(28,24,11,3,plate);line(paint,28,25,34,25)
      for(const x of [45,49])box(x,18,2,2,hot)
    }else if(mod===8){
      // Prismatic rail, three capacitors and a floating split lens.
      const core=frame===2||frame===4?edge:"#73faff"
      shape([14,15,20,9,29,12,32,15,23,18],plate)
      line(paint,14,15,22,10,28,12)
      line(hot,16,15,24,13,26,14)
      shape([19,27,29,22,40,23,34,28,26,31,29,27],plate)
      line(paint,21,27,32,24,37,24,29,29)
      line(edge,32,25,34,25)
      for(const x of [24,30,36]){
        const y=x===30?1:4
        shape([x,14,x-4,y,x+2,y+2,x+6,13],shadow)
        shape([x+1,12,x-2,y+2,x+1,y+3,x+4,12],paint)
        line(hot,x,y+3,x+2,10)
      }
      shape([30,13,38,6,54,6,60,9,55,14,41,16],shadow)
      box(37,8,20,5,steel);box(41,7,15,2,tin)
      box(41,9,21,3,shadow);box(43,10,22,1,core)
      for(const x of [42,46,50]){box(x,7,2,2,paint);box(x,12,2,2,hot)}
      shape([31,11,37,5,42,10,37,15],plate)
      shape([32,11,37,6,41,10,37,14],paint)
      shape([34,11,37,7,39,10,37,13],core);box(36,9,2,2,edge)
      box(55,5,4,10,plate);box(56,6,2,8,tin);box(57,8,2,5,hot)
      line(paint,59,6,64,5,67,7);line(paint,59,14,64,14,67,12)
      shape([60,10,64,7,68,10,64,13],paint);line(core,62,10,64,8,66,10,64,12,62,10)
      box(63,9,2,3,edge);line(core,45,19,50,18,53,16)
    }else{
      jet(15,20+dir,1)
      line(hot,45,18,51,17,55,18)
      line(edge,25,21,32,20)
    }
  }
  // One-pixel keyline for readability against both the lit shallows and deep water.
  for (let y = 0; y < CELL_H; y++)
    for (let x = 0; x < CELL_W; x++) {
      if (!board[y][x] || board[y][x] === ink) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (!board[y + dy]?.[x + dx]) put(x + dx, y + dy, ink);
    }
  const result: Run[] = [];
  board.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x];
      let j = x + 1;
      while (j < row.length && row[j] === c) j++;
      if (c) result.push([x, y, j - x, c]);
      x = j;
    }
  });
  cache.set(key, result);
  return result;
}
const svgCache = new Map<string, string>();
export function fishSrc(species: SpeciesKey, trait: TraitKey = "normal",mod=0,dye=0,frame=0) {
  const key = species + "-" + trait+"."+mod+"."+dye+"."+frame;
  const prev = svgCache.get(key);
  if (prev) return prev;
  const groups = new Map<string, string>();
  for (const [x, y, w, c] of fishRuns(species, frame, trait,mod,dye))
    groups.set(
      c,
      (groups.get(c) ?? "") + "M" + x + " " + y + "h" + w + "v1h-" + w + "Z",
    );
  const paths = Array.from(
    groups,
    ([c, path]) => '<path fill="' + c + '" d="' + path + '"/>',
  ).join("");
  const src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40" shape-rendering="crispEdges">' +
        paths +
        "</svg>",
    );
  svgCache.set(key, src);
  return src;
}
