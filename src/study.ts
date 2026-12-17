import { initialState, addToTank, type CatchRecord } from "./domain";
export const IS_STUDY = new URLSearchParams(location.search).has("study");
export const STUDY_PHOTO = "study-bass-photo";
export const STUDY_RECORD = "study-bass-record";
export const STUDY_VERSION = "WEBV2.0";
export const STUDY_CLIENT_BUILD = "WEBV2.0-G05-Q02";
export function taskState(task: number, participant: string) {
  const state = initialState(participant || "P01", "bass");
  state.settings.sound = false;
  const record: CatchRecord = {
    id: STUDY_RECORD,
    species: "bass",
    length: 38.5,
    weight: 1.2,
    at: Date.now(),
    source: "photo",
    photoId: STUDY_PHOTO,
    note: "湖岸路亚 · 测试示例鱼获",
    added: false,
    map: "reed",
  };
  if (task === 2 || task === 3) state.records.push(record);
  if (task === 3) {
    const p = addToTank(state, record.id);
    p.growth = 70; // Show why the original measurement differs from the grown fish.
  }
  return state;
}
