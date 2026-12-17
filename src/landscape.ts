import type { MapKey } from "./data";
import { assetUrl } from "./paths";
export const landscapeSrc = (map: MapKey, layer: "shore" | "depth" = "shore") =>
  assetUrl("assets/" + layer + "-" + map + "-g02.webp");
