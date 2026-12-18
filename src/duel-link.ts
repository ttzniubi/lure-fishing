import { realtimeURL } from "./auth";
import { type Fighter } from "./combat";
import { speciesKeys, TRAITS } from "./data";
export function code() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) =>
    x.toString(16).padStart(2, "0"),
  )
    .join("")
    .toUpperCase();
}
// Ephemeral unranked play. Only publish bounded combat stats, a random seat and moves.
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
  return { species, trait, hp, attack, speed, defense };
}
export function link(
  room: string,
  host: boolean,
  me: Fighter,
  onStart: (foe: Fighter) => void,
  onMoves: (list: number[]) => void,
  info: (s: string) => void,
) {
  const ws = new WebSocket(realtimeURL),
    topic = "realtime:lure22-" + room,
    seat = code(),
    moves: number[] = [];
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
        payload: { seat, other, host, me, moves, bye },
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
  ws.onmessage = (e) => {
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
      !Array.isArray(p.moves) ||
      p.moves.length > 12 ||
      !p.moves.every((n: number) => Number.isInteger(n) && n >= 0 && n < 6)
    )
      return;
    if (p.bye) {
      if (paired) onMoves(p.moves);
      if (other) fail("好友已离开房间。");
      return;
    }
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
    if (paired) onMoves(p.moves);
  };
  return {
    play(n: number) {
      moves.push(n);
      send();
    },
    close,
  };
}
