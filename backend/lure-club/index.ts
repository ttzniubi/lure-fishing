// Public reading, device-bound posting/deletion. Never send the service key or hashes to a browser.
const PUBLISHABLE = "sb_publishable_7ZyFvkPkBw6ILvN4Xverow_oGoPUIKI";
const url = Deno.env.get("SUPABASE_URL")! + "/rest/v1/lure_club_entries";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const digest = async (s: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
async function db(q: string, method = "GET", row?: any) {
  const r = await fetch(url + "?" + q, {
    method,
    headers: {
      apikey: service,
      Authorization: "Bearer " + service,
      Prefer: "return=representation",
      "Content-Type": "application/json",
    },
    body: row ? JSON.stringify(row) : undefined,
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw Error("club persistence");
  }
  return await r.json();
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const originOK =
    origin === "https://ttzniubi.github.io" ||
    /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/.test(origin);
  const headers = {
    "Access-Control-Allow-Origin": originOK
      ? origin
      : "https://ttzniubi.github.io",
    "Access-Control-Allow-Methods": "OPTIONS, POST",
    "Access-Control-Allow-Headers": "content-type, apikey",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const send = (data: unknown, status = 200) =>
    Response.json(data, { headers, status });
  const fail = (error: string, status = 400) => send({ error }, status);
  if (!originOK) return fail("仅支持钓友圈页面", 403);
  if (req.method === "OPTIONS")
    return new Response(null, { headers, status: 204 });
  if (req.method !== "POST" || req.headers.get("apikey") !== PUBLISHABLE)
    return fail("无法验证应用", 401);
  if (Number(req.headers.get("content-length")) > 324000)
    return fail("内容太大", 413);
  try {
    const input = await req.text();
    if (input.length > 320000) return fail("内容太大", 413);
    const { op, id, key, nickname, body, photo, before } = JSON.parse(input);
    if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))
      return fail("无效的设备标识", 401);
    const owner = await digest("angler:" + key);
    const fields = "id,parent_id,created_at,author_hash,nickname,body";
    const view = ({ author_hash, ...row }: any) => ({
      ...row,
      mine: author_hash === owner,
    });
    if (op === "list") {
      if (before && !Number.isFinite(Date.parse(before)))
        return fail("时间无效");
      const cursor = before
        ? "&created_at=lt." + encodeURIComponent(before)
        : "";
      const rows = await db(
        "select=" +
          fields +
          ",photo&parent_id=is.null&visible=eq.true&order=created_at.desc&limit=5" +
          cursor,
      );
      const posts = rows.slice(0, 4);
      const responses = posts.length
        ? await db(
            "select=parent_id&visible=eq.true&parent_id=in.(" +
              posts.map((p: any) => p.id).join(",") +
              ")",
          )
        : [];
      return send({
        items: posts.map((r: any) => ({
          ...view(r),
          count: responses.filter((c: any) => c.parent_id === r.id).length,
        })),
        more: rows.length > 4,
      });
    }
    if (op !== "post" && (typeof id !== "string" || !uuid.test(id)))
      return fail("无效的帖子");
    if (op === "delete") {
      const rows = await db(
        "select=id&id=eq." + id + "&author_hash=eq." + owner,
        "DELETE",
      );
      return rows.length
        ? send({ ok: true })
        : fail("只可删除本机发布的内容", 403);
    }
    if (op === "thread" || op === "reply") {
      const root = await db(
        "select=id&id=eq." + id + "&visible=eq.true&parent_id=is.null",
      );
      if (!root.length) return fail("帖子已下架或删除", 404);
      const comments = await db(
        "select=" +
          fields +
          "&parent_id=eq." +
          id +
          "&visible=eq.true&order=created_at.asc&limit=100",
      );
      if (op === "thread") return send({ items: comments.map(view) });
      if (comments.length >= 100) return fail("这条讨论已经有 100 条回复");
    } else if (op !== "post") return fail("不支持此操作");
    if (
      typeof nickname !== "string" ||
      !nickname.trim() ||
      nickname.length > 16 ||
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 500
    )
      return fail("请填写昵称和 1 至 500 字的内容");
    if (photo != null) {
      if (
        op !== "post" ||
        typeof photo !== "string" ||
        photo.length < 120 ||
        photo.length > 310000 ||
        !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(photo)
      )
        return fail("照片格式或大小不支持");
      const bytes = atob(photo.slice(23));
      if (!bytes.endsWith("\xff\xd9")) return fail("JPEG 照片不完整");
    }
    const ip = (req.headers.get("x-forwarded-for") || "unknown")
      .split(",")[0]
      .trim();
    const network = await digest(
      "club-v1:" +
        new Date().toISOString().slice(0, 10) +
        ":" +
        ip +
        ":" +
        service,
    );
    const recent =
      "select=id&created_at=gte." +
      encodeURIComponent(new Date(Date.now() - 60000).toISOString());
    const [own, net, all] = await Promise.all([
      db(recent + "&author_hash=eq." + owner + "&limit=6"),
      db(recent + "&client_hash=eq." + network + "&limit=25"),
      db(recent + "&limit=60"),
    ]);
    if (own.length >= 6 || net.length >= 25 || all.length >= 60)
      return fail("发布太频繁，请稍后再试", 429);
    const rows = await db("select=id", "POST", {
      author_hash: owner,
      client_hash: network,
      nickname: nickname.trim(),
      body: body.trim(),
      photo: photo ?? null,
      parent_id: op === "reply" ? id : null,
    });
    return send({ ok: true, id: rows[0].id });
  } catch {
    return fail("钓友圈暂时不可用，请稍后重试", 503);
  }
});
