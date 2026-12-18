import { describe, it, expect, vi } from "vitest";
import type { CatchRecord, State } from "../src/domain";
import { journalIndex, journalView } from "../src/journal";
vi.mock("../src/paths", () => ({ assetUrl: (path: string) => path }));
const catchAt = (
  id: string,
  source: CatchRecord["source"],
  at: number,
  map: CatchRecord["map"] = "reed",
): CatchRecord => ({
  id,
  source,
  at,
  map,
  added: false,
  note: "",
  species: "bass",
  length: 38,
  weight: 1.2,
  ...(source === "photo" ? { photoId: "photo1" } : {}),
});
const now = new Date(2026, 3, 4, 0, 0, 0).getTime();
const trip = [
  catchAt("a", "game", now - 1),
  catchAt("b", "photo", now),
  catchAt("c", "game", now + 1, "marsh"),
];
function render(records: CatchRecord[], tab: string) {
  return journalView(
    { activeMap: "reed", records } as State,
    tab,
    () => "1.2 kg",
    String,
  );
}
describe("journal views", () => {
  it("sorts on a copy, groups at local midnight and never counts photos as casts", () => {
    const data = journalIndex(trip);
    expect(data.all.map((r) => r.id)).toEqual(["c", "b", "a"]);
    expect(trip.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect([...data.days.values()].map((d) => d.length)).toEqual([2, 1]);
    expect(data.photo.map((r) => r.id)).toEqual(["b"]);
    expect(data.game.map((r) => r.id)).toEqual(["c", "a"]);
    expect(data.waters.get("reed")).toEqual([trip[0]]);
    expect(data.waters.get("marsh")).toEqual([trip[2]]);
  });
  it("keeps the timeline distinct from the map board with only game catches", () => {
    const records = [trip[0]];
    expect(render(records, "all")).toContain("jl-day");
    expect(render(records, "game")).toContain("jl-specimen");
    expect(render(records, "game")).not.toContain("jl-day");
    expect(render(records, "photo")).toContain("jl-focus");
  });
  it("renders the photo once in the gallery and excludes it from trophies", () => {
    expect(render(trip, "photo").match(/data-photo=/g)).toHaveLength(1);
    expect(render(trip, "game")).not.toContain("data-photo=");
    expect(render(trip, "all").match(/class="jl-row/g)).toHaveLength(3);
    expect(render([trip[1]], "game")).toContain("首钓挑战");
  });
  it("does not manufacture catches in any empty state", () => {
    for (const tab of ["all", "photo", "game"])
      expect(render([], tab)).not.toContain('data-action="record-detail"');
  });
});
