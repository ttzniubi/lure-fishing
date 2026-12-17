import type { FoodKey } from "./data";

// A single pixel grid supplies the inventory icon and the matching Phaser sprite.
// Palette entries go from darkest shade to highlight. The two last colors are accents.
export const FOOD_SIZE = 14;
const tiles: Record<FoodKey, { colors: string; rows: string[] }> = {
  growth: {
    colors: "7e382a c46524 f7ad39 ffdf74 fff5c5 a84a28 7fe475",
    rows: [
      "..............",
      "......111.....",
      "....114431....",
      "...14554331...",
      "..1544333321..",
      "..1443323321..",
      "..1433322231..",
      "..1333222321..",
      "..1232222221..",
      "...12212121...",
      "....111111....",
      "..............",
      "..............",
      "..............",
    ],
  },
  shrimp: {
    colors: "94213f e9413d ff8051 ffd092 fff4c9 190e2c 5fe7e2",
    rows: [
      "...444........",
      "..3...4.333...",
      ".3..4433...3..",
      "..344554334...",
      ".34564344334..",
      "..34333232334.",
      "...2221223243.",
      ".......122233.",
      ".......33223..",
      "..32..23432...",
      "..23323222....",
      "...23211......",
      "..44132.......",
      "..............",
    ],
  },
  shell: {
    colors: "783c5e b46172 ef9982 ffd8a6 fff7e2 fdb958 ae6899",
    rows: [
      ".....454......",
      "...54454454...",
      "..5434543454..",
      ".543434343435.",
      ".434343434343.",
      ".343433433432.",
      ".233232323232.",
      "..2323443232..",
      "...22155412...",
      "....213341....",
      "....421124....",
      "...43322334...",
      "..............",
      "..............",
    ],
  },
  fly: {
    colors: "20283e 857240 e8a632 b4ee99 fffbd3 68daca ffc955",
    rows: [
      "..............",
      ".55.......55..",
      ".545.....545..",
      ".5446...6445..",
      "..4466.6644...",
      "...6611166....",
      "....15111.....",
      "..44.333.44...",
      ".46..111..64..",
      ".....777......",
      ".....131......",
      "......1.......",
      "..............",
      "..............",
    ],
  },
  algae: {
    colors: "065347 148551 72ce45 f4ff64 fffdcf ffc52b 49f2a7",
    rows: [
      ".......5......",
      "...7..545.3...",
      "...37.54.73...",
      "..277545332...",
      ".27354423371..",
      ".23554444532..",
      "..1555444232..",
      ".17324543271..",
      ".23234432321..",
      "..123542211...",
      "...1254221....",
      "....542.......",
      "....5.........",
      "..............",
    ],
  },
  ice: {
    colors: "24448f 317ecc 39cdfe 94fbff f6ffff 8e93ff c3dfff",
    rows: [
      ".....4..4.....",
      "......54......",
      "...4..54..4...",
      "...45455454...",
      "....354432....",
      ".445453345544.",
      "...25432331...",
      "...23533261...",
      "....135376....",
      ".....1361.....",
      "....4.12.4....",
      "...4..4...4...",
      "......5.......",
      "..............",
    ],
  },
  star: {
    colors: "8c489a ed7b92 ffc245 ffec77 fffff1 af6dfd f89df5",
    rows: [
      "......5.......",
      "......54......",
      ".....554......",
      ".....5443.....",
      ".555544443444.",
      "..5444554433..",
      "...24455432...",
      "....343333....",
      "...34433233...",
      "...432..223...",
      "..32..77..23..",
      ".....76.7.....",
      "....6....6....",
      "..............",
    ],
  },
  prism: {
    colors: "594dca 9961ee f978bc 7cffff fffcee ffd069 58cdff",
    rows: [
      "..............",
      ".....45554....",
      "...45555554...",
      "..4554477774..",
      "..4554477724..",
      "..4447722224..",
      "..4777223334..",
      ".477223333664.",
      ".422333366664.",
      ".423336666663.",
      ".533666622232.",
      "..2111221111..",
      "..............",
      "..............",
    ],
  },
};
export const FOOD_EFFECTS: Record<
  FoodKey,
  { caption: string; accent: number; shine: number; size: number }
> = {
  growth: {
    caption: "轻溅水珠，缓缓下沉",
    accent: 0xffae45,
    shine: 0xfff4a2,
    size: 24,
  },
  shrimp: {
    caption: "溅起火星，卷尾游动",
    accent: 0xff593d,
    shine: 0xffcb6a,
    size: 34,
  },
  shell: {
    caption: "双圈水纹，快速沉底",
    accent: 0xffb095,
    shine: 0xfff1bd,
    size: 30,
  },
  fly: {
    caption: "振翅掠水，连跳两次",
    accent: 0x94f081,
    shine: 0xffffc3,
    size: 33,
  },
  algae: {
    caption: "放出闪电，左右漂移",
    accent: 0xbaff36,
    shine: 0xffef54,
    size: 31,
  },
  ice: {
    caption: "绽开冰花，悬停慢沉",
    accent: 0x4bdafa,
    shine: 0xdeffff,
    size: 35,
  },
  star: {
    caption: "星光闪烁，摇曳飘落",
    accent: 0xeb91ff,
    shine: 0xffea74,
    size: 32,
  },
  prism: {
    caption: "彩虹涟漪，弹跳入水",
    accent: 0xff81b9,
    shine: 0x6cffff,
    size: 31,
  },
};
export type FoodPixel = [x: number, y: number, color: string];
export function foodPixels(food: FoodKey, flap = false) {
  const tile = tiles[food];
  const palette = tile.colors.split(" ");
  const grid = Array.from({ length: FOOD_SIZE }, () =>
    Array<string>(FOOD_SIZE).fill(""),
  );
  tile.rows.forEach((line, row) =>
    [...line].forEach((v, x) => {
      let y = row;
      if (v === ".") return;
      // Fold only the fly's wings and the shrimp's tail, keeping the bodies anchored.
      if (flap && food === "fly" && y <= 5) x = Math.round(6 + (x - 6) * 0.58);
      if (flap && food === "shrimp" && y >= 9 && x <= 5) y -= 2;
      grid[y][x] = "#" + palette[Number(v) - 1];
    }),
  );
  const pixels: FoodPixel[] = [];
  for (let y = 0; y < FOOD_SIZE; y++)
    for (let x = 0; x < FOOD_SIZE; x++) {
      const c = grid[y][x];
      if (c) pixels.push([x, y, c]);
      else if (
        grid[y - 1]?.[x] ||
        grid[y + 1]?.[x] ||
        grid[y][x - 1] ||
        grid[y][x + 1]
      )
        pixels.push([x, y, "#0c162f"]);
    }
  return pixels;
}
const sprites = new Map<FoodKey, string>();
export function foodSrc(k: FoodKey) {
  const cached = sprites.get(k);
  if (cached) return cached;
  const groups = new Map<string, string>();
  for (const [x, y, c] of foodPixels(k))
    groups.set(c, (groups.get(c) ?? "") + "M" + x + " " + y + "h1v1h-1Z");
  const art = [...groups.entries()]
    .map(([c, path]) => '<path fill="' + c + '" d="' + path + '"/>')
    .join("");
  const src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" shape-rendering="crispEdges">' +
        art +
        "</svg>",
    );
  sprites.set(k, src);
  return src;
}
