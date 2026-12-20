import {styles} from "./styles-fish";
import { realtimeURL } from "./auth";
import { type Fighter, type Fry } from "./combat";
import { speciesKeys, TRAITS, mapKeys } from "./data";
export function code() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) =>
    x.toString(16).padStart(2, "0"),
  )
    .join("")
    .toUpperCase();
}
// Ephemeral unranked play. Only publish bounded combat stats, a random seat and moves.
async function commit(seat: string, round: number, n: number, salt: string) {
  const bytes = new TextEncoder().encode([seat, round, n, salt].join("/"));
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
}
function specimen(f: Fry) {
  if (
    !f ||
    !speciesKeys.includes(f.species) ||
    !Object.hasOwn(TRAITS, f.trait) ||
    ![f.mod ?? 0, f.dye ?? 0].every(
      (n, i) => Number.isInteger(n) && n >= 0 && n <= (i === 0 ? styles.length - 1 : 4),
    )
  )
    return;
  return {
    species: f.species,
    trait: f.trait,
    mod: f.mod ?? 0,
    dye: f.dye ?? 0,
  };
}
function opponent(f: Fighter): Fighter | undefined {
  if (!f || !speciesKeys.includes(f.species) || !Object.hasOwn(TRAITS, f.trait))
    return;
  const { species, trait, hp, attack, speed, defense } = f;
  if (
    ![hp, attack, speed, defense].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 500,
    ) ||
    hp < 50
  )
    return;
  const look = specimen(f);
  if (!look || !f.habitat || !mapKeys.includes(f.habitat)) return;
  const stock = Array.isArray(f.stock)
    ? (f.stock.slice(0, 6).map(specimen).filter(Boolean) as Fry[])
    : [];
  return { ...look, hp, attack, speed, defense, stock, habitat: f.habitat };
}
export function link(
  room: string,
  host: boolean,
  me: Fighter,
  onStart: (foe: Fighter) => void,
  onMoves: (list: number[]) => void,
  info: (s: string) => void,
  onVisit?: (v: unknown) => void,
) {
  const ws = new WebSocket(realtimeURL),
    topic = "realtime:lure232-" + (me.stock?.length ? "raid-" : "duel-") + room,
    seat = code(),
    moves: number[] = [],
    salts: string[] = [],
    hashes: string[] = [],
    theirHashes: string[] = [],
    verified: number[] = [];
  let visit: unknown;
  let verifying = false;
  let other = "",
    paired = false,
    ready = false,
    closed = false,
    ref = 0,
    seen = Date.now(),
    heartbeat = seen;
  const push = (event: string, payload: unknown, t = topic) => {
    if (ws.readyState === 1)
      ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref) }));
  };
  const send = (bye = false) => {
    if (ready)
      push("broadcast", {
        type: "broadcast",
        event: "match",
        payload: {
          seat,
          other,
          host,
          me,
          visit,
          hashes,
          moves: moves.slice(0, theirHashes.length),
          salts: salts.slice(0, theirHashes.length),
          bye,
        },
      });
  };
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    send(true);
    ws.close();
  }
  function fail(s: string) {
    if (!closed) {
      info(s);
      close();
    }
  }
  const timer = setInterval(() => {
    const now = Date.now();
    if (now - seen > (paired ? 20000 : ready ? 180000 : 16000)) {
      fail(
        paired ? "好友已掉线，请重新约战。" : "连接超时，请检查网络或房间码。",
      );
      return;
    }
    if (now - heartbeat > 18000) {
      push("heartbeat", {}, "phoenix");
      heartbeat = now;
    }
    send();
  }, 2000);
  ws.onopen = () =>
    push("phx_join", {
      config: {
        broadcast: { self: false, ack: false },
        presence: { enabled: false, key: "" },
        postgres_changes: [],
        private: false,
      },
    });
  ws.onclose = () => fail("连接断开，请返回后重试。");
  ws.onerror = () => fail("暂时无法联网，可返回挑战水域守卫。");
  ws.onmessage = async (e) => {
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (closed || m?.topic !== topic) return;
    if (m.event === "phx_reply") {
      if (m.payload?.status !== "ok") {
        fail("房间连接失败，请稍后再试。");
        return;
      }
      ready = true;
      seen = Date.now();
      info(
        host
          ? "房间已就绪 · 等待好友输入房间码"
          : "正在寻找房主，请核对房间码…",
      );
      send();
      return;
    }
    if (m.event !== "broadcast" || m.payload?.event !== "match") return;
    const p = m.payload.payload;
    if (
      !p ||
      p.host !== !host ||
      typeof p.seat !== "string" ||
      !/^[A-F0-9]{10}$/.test(p.seat) ||
      (other && p.seat !== other) ||
      (p.other && p.other !== seat)
    )
      return;
    const foe = opponent(p.me);
    if (
      !foe ||
      !!me.stock?.length !== !!foe.stock?.length ||
      !Array.isArray(p.salts) ||
      !Array.isArray(p.hashes) ||
      p.hashes.length > 12 ||
      !p.hashes.every(
        (v: unknown) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v),
      ) ||
      !Array.isArray(p.moves) ||
      p.moves.length > 12 ||
      !p.moves.every((n: number) => Number.isInteger(n) && n >= 0 && n < 6)
    )
      return;
    if (p.bye && !paired) return;
    seen = Date.now();
    if (!other) {
      other = p.seat;
      send();
    }
    if (!paired && p.other === seat) {
      paired = true;
      onStart(foe);
      send();
    }
    if (!paired) return;
    if (onVisit && p.visit && !p.bye) onVisit(p.visit);
    if (theirHashes.length < p.hashes.length) {
      theirHashes.push(...p.hashes.slice(theirHashes.length));
      send();
    }
    if (!verifying && p.moves.length > verified.length) {
      verifying = true;
      try {
        while (
          verified.length <
          Math.min(p.moves.length, hashes.length, theirHashes.length)
        ) {
          const r = verified.length,
            salt = p.salts[r];
          if (
            typeof salt !== "string" ||
            salt.length !== 30 ||
            (await commit(other, r, p.moves[r], salt)) !== theirHashes[r]
          ) {
            fail("招式校验失败，请重新开房。");
            return;
          }
          verified.push(p.moves[r]);
        }
        if (!closed) onMoves([...verified]);
      } finally {
        verifying = false;
      }
    }
    if (p.bye && !verifying) fail("好友已离开房间。");
  };
  return {
    visit(value: unknown) {
      if (!closed && paired) {
        visit = value;
        send();
      }
    },
    async play(n: number) {
      try {
        const salt = code() + code() + code();
        const h = await commit(seat, moves.length, n, salt);
        moves.push(n);
        salts.push(salt);
        hashes.push(h);
        send();
      } catch {
        fail("请使用支持安全连接的浏览器。");
      }
    },
    close,
  };
}
