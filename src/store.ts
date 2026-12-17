import { validateState, finishMeal, type State } from "./domain";
export const SAVE_KEY = new URLSearchParams(location.search).has("study")
  ? "lure-fishing-study-v2-g01"
  : "lure-fishing-save-v2";
export class SaveStore {
  state: State | null = null;
  error = "";
  lastRaw: string | null = null;
  constructor() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      this.lastRaw = raw;
      if (raw) this.state = validateState(JSON.parse(raw));
      else if (!new URLSearchParams(location.search).has("study")) {
        const legacy = localStorage.getItem("lure-fishing-save-v1");
        if (legacy) this.replace(validateState(JSON.parse(legacy)));
      }
      if (this.state?.meal) {
        const next =
          typeof structuredClone === "function"
            ? structuredClone(this.state)
            : JSON.parse(JSON.stringify(this.state));
        finishMeal(next, next.meal!.id);
        this.replace(next);
      }
    } catch {
      this.error =
        "存档读取失败。原数据已保留，请先导出原始存档，或导入之前的备份。";
    }
  }
  replace(next: State) {
    const clean = validateState(next);
    if (localStorage.getItem(SAVE_KEY) !== this.lastRaw)
      throw Error("另一个标签页更新了存档，请刷新后继续");
    const raw = JSON.stringify(clean);
    try {
      localStorage.setItem(SAVE_KEY, raw);
    } catch {
      throw Error("设备存储空间不足，存档没有写入。请导出备份并清理空间。");
    }
    this.lastRaw = raw;
    this.state = clean;
    this.error = "";
    return clean;
  }
  update<T>(fn: (s: State) => T): T {
    if (!this.state) throw Error("请先创建角色");
    const next: State =
      typeof structuredClone === "function"
        ? structuredClone(this.state)
        : JSON.parse(JSON.stringify(this.state));
    const value = fn(next);
    this.replace(next);
    return value;
  }
  raw() {
    return localStorage.getItem(SAVE_KEY) ?? "";
  }
}
let dbPromise: Promise<IDBDatabase> | undefined;
function database() {
  return (dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    let settled = false;
    const fail = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(
        Error("设备未能打开照片存储，请在系统浏览器打开，并允许网站保存数据。"),
      );
    };
    const timeout = setTimeout(fail, 10000);
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open("lure-fishing-photos-v2", 1);
    } catch {
      fail();
      return;
    }
    request.onupgradeneeded = () => request.result.createObjectStore("photos");
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      clearTimeout(timeout);
      resolve(request.result);
    };
    request.onerror = fail;
    request.onblocked = fail;
  }).catch((error) => {
    dbPromise = undefined;
    throw error;
  }));
}
export async function savePhoto(key: string, blob: Blob) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("photos", "readwrite");
    tx.objectStore("photos").put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(Error("照片保存失败，设备空间可能不足"));
  });
}
export async function getPhoto(key: string) {
  const db = await database();
  const photo = await new Promise<Blob | undefined>((resolve, reject) => {
    const r = db.transaction("photos").objectStore("photos").get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(Error("照片读取失败"));
  });
  if (photo) return photo;
  // Lazy copy a referenced V1 photo. Deleting or replacing it in V2 never
  // touches the old database, even when both versions share an origin.
  const legacy = await new Promise<Blob | undefined>((resolve) => {
    const request = indexedDB.open("lure-fishing-photos", 1);
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onerror = () => resolve(undefined);
    request.onsuccess = () => {
      const old = request.result;
      if (!old.objectStoreNames.contains("photos")) {
        old.close();
        resolve(undefined);
        return;
      }
      const r = old.transaction("photos").objectStore("photos").get(key);
      r.onsuccess = () => {
        old.close();
        resolve(r.result);
      };
      r.onerror = () => {
        old.close();
        resolve(undefined);
      };
    };
  });
  if (legacy) await savePhoto(key, legacy);
  return legacy;
}
export async function deletePhoto(key: string) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("photos", "readwrite");
    tx.objectStore("photos").delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(Error("照片删除失败"));
  });
}
export async function optimizePhoto(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(file.type))
    throw Error("请上传相机照片或 JPG、PNG、WebP 图片");
  if (file.size > 25 * 1024 * 1024) throw Error("照片不能超过 25 MB");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw Error("浏览器无法解码这张照片，请先转成 JPG 或 PNG");
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("照片转换失败"))),
      "image/jpeg",
      0.85,
    ),
  );
}
const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(Error("照片导出失败"));
    r.readAsDataURL(blob);
  });
export async function createBackup(state: State) {
  const photos: Record<string, string> = {};
  for (const r of state.records)
    if (r.photoId) {
      const b = await getPhoto(r.photoId);
      if (!b)
        throw Error(
          "有一张照片无法读取，备份未导出。请先恢复或删除对应鱼获记录。",
        );
      photos[r.photoId] = await dataUrl(b);
    }
  return {
    format: "LURE-FISHING-BACKUP",
    version: 1,
    exportedAt: new Date().toISOString(),
    state,
    photos,
  };
}
export async function restoreBackup(input: unknown, store: SaveStore) {
  const b = input as any;
  if (!b || b.format !== "LURE-FISHING-BACKUP" || b.version !== 1)
    throw Error("请选择 LURE FISHING 导出的备份文件");
  const s = validateState(b.state);
  const photos: Record<string, Blob> = {};
  for (const r of s.records)
    if (r.photoId) {
      const data = b.photos?.[r.photoId];
      if (
        typeof data !== "string" ||
        data.length > 8e6 ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data)
      )
        throw Error("备份中的照片不完整或格式错误");
      const [head, base] = data.split(",");
      let bytes: Uint8Array;
      try {
        bytes = Uint8Array.from(atob(base), (c) => c.charCodeAt(0));
      } catch {
        throw Error("备份照片数据损坏");
      }
      photos[r.photoId] = new Blob([bytes.buffer as ArrayBuffer], {
        type: head.slice(5, head.indexOf(";")),
      });
    }
  // Validate all data before any write. Photos are upserted; existing save remains until all photos succeed.
  const photoIds = new Map<string, string>();
  const written: string[] = [];
  try {
    for (const [k, blob] of Object.entries(photos)) {
      const nextId = globalThis.crypto.randomUUID();
      await savePhoto(nextId, blob);
      written.push(nextId);
      photoIds.set(k, nextId);
    }
    for (const record of s.records)
      if (record.photoId) record.photoId = photoIds.get(record.photoId)!;
    store.replace(s);
  } catch (error) {
    await Promise.allSettled(written.map((k) => deletePhoto(k)));
    throw error;
  }
}
export function downloadJson(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
