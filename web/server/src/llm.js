// OpenAI-compatible chat completions client (JSON output, optional image).
let reasoningNone = true; // remembered: flips to false if the API rejects reasoning_effort

export function parseJsonLoose(s) {
  if (typeof s !== 'string') return null;
  const t = s.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(t); } catch { /* fall through */ }
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch { /* ignore */ } }
  return null;
}

/**
 * chatJson(cfg, messages, {timeoutMs}) -> parsed JSON object. Throws on failure.
 * One HTTP request per call (plus a single retry without reasoning_effort if the param is rejected).
 */
export async function chatJson(cfg, messages, { timeoutMs = 12000 } = {}) {
  const attempt = async (withReasoning) => {
    const body = { model: cfg.llmModel, response_format: { type: 'json_object' }, messages };
    if (withReasoning) body.reasoning_effort = 'none';
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetch(cfg.llmUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(cfg.llmKey ? { Authorization: `Bearer ${cfg.llmKey}` } : {}) },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        const err = new Error(`LLM HTTP ${res.status}: ${text.slice(0, 300)}`);
        err.status = res.status;
        err.body = text;
        throw err;
      }
      const data = JSON.parse(text);
      const content = data?.choices?.[0]?.message?.content;
      const parsed = parseJsonLoose(content);
      if (!parsed) throw new Error('LLM returned non-JSON content');
      return parsed;
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    return await attempt(reasoningNone);
  } catch (e) {
    if (reasoningNone && e.status === 400 && /reasoning_effort|unknown parameter|unsupported/i.test(e.body || '')) {
      console.warn('[llm] reasoning_effort rejected; retrying without it and remembering');
      reasoningNone = false;
      return attempt(false);
    }
    throw e;
  }
}

export const llmState = () => ({ reasoningNone });
