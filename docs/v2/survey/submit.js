export async function submitSurvey(payload) {
  const c = window.LURE_SURVEY_CONFIG;
  if (
    !c.enabled ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.url) ||
    !c.publishableKey
  )
    throw Error("收集后台尚未连接");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(c.url + "/rest/v1/rpc/submit_lure_survey", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: c.publishableKey },
      body: JSON.stringify({ p: payload }),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok)
      throw Error(
        response.status === 429
          ? "提交人数较多，请稍后重试"
          : result?.message || `保存服务暂时不可用（${response.status}）`,
      );
    return result;
  } catch (e) {
    if (e.name === "AbortError") throw Error("提交超时，尚未确认保存结果");
    throw e;
  } finally {
    clearTimeout(timeout);
  }
}
