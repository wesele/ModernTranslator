/**
 * Smart thinking-disable / thinking-minimization helpers for OpenAI-compatible
 * LLM endpoints across providers (OpenAI, Google Gemini, DeepSeek, Qwen/DashScope,
 * Zhipu GLM, Volcengine Doubao, Moonshot Kimi, Anthropic, xAI Grok, Inception
 * Mercury, OpenRouter, SiliconFlow, Ollama, and aggregation proxies like New-API).
 */

const CACHE_MAX_ENTRIES = 200;

/**
 * In-memory cache mapping `${normalizedEndpoint}::${model}` to the winning
 * parameter object `{ ... }` (or `{}` when no thinking parameter is supported).
 */
const resolvedThinkingParamsCache = new Map();

const NON_REASONING_OPENAI_MODEL_RE =
  /^(?:openai\/)?(?:gpt-3\.5|gpt-4(?:\b|-|o|\.1|\.5)|chatgpt-4o)/i;
const O_SERIES_MODEL_RE = /(?:^|\/)(?:o1|o3|o4)(?:\b|-)/i;
const BASE_GPT5_MODEL_RE =
  /(?:^|\/)gpt-5(?:-(?:mini|nano|chat))?(?:-\d{4}-\d{2}-\d{2})?$/i;
const GPT5_PRO_MODEL_RE = /(?:^|\/)gpt-5(?:\.\d+)?-pro/i;
const GEMINI_ALWAYS_THINKING_RE =
  /(?:^|\/)(?:gemini-(?:2\.5|3(?:\.\d+)?)-pro|gemini-4(?:\b|-)(?!.*(?:flash|lite)))/i;
const GROK_REASONING_RE =
  /(?:^|\/)(?:grok-3-mini|grok-4(?!.*non-reasoning)(?:\b|\.|-|$))/i;

const NON_PARAM_ERROR_RE =
  /(?:model[_\s-]*not[_\s-]*found|model .* does not exist|invalid[_\s-]*api[_\s-]*key|incorrect api key|authentication|unauthorized|insufficient[_\s-]*quota|exceeded your current quota|context[_\s-]*length|maximum context|too many tokens|content[_\s-]*(?:filter|policy|moderation)|safety|billing|rate[_\s-]*limit|too many requests)/i;

const THINK_BLOCK_RE = /<think>[\s\S]*?<\/think>/gi;

/**
 * Strip `<think>...</think>` blocks that some reasoning models emit inside
 * `message.content` when thinking cannot be suppressed upstream.
 */
export function stripThinkingTags(text) {
  if (typeof text !== "string" || !text) return "";
  return text.replace(THINK_BLOCK_RE, "").trim();
}

/**
 * Detect provider family from an OpenAI-compatible chat completions endpoint.
 */
export function detectLlmProvider(endpoint) {
  let host = "";
  let port = "";
  try {
    const parsed = new URL(String(endpoint || "").trim());
    host = parsed.hostname.toLowerCase();
    port = parsed.port || "";
  } catch {
    return "generic";
  }

  if (
    host === "api.openai.com" ||
    host.endsWith(".openai.azure.com") ||
    host.endsWith(".cognitiveservices.azure.com")
  ) {
    return "openai";
  }
  if (host === "openrouter.ai" || host.endsWith(".openrouter.ai")) {
    return "openrouter";
  }
  if (host === "api.deepseek.com") {
    return "deepseek";
  }
  if (
    host === "dashscope.aliyuncs.com" ||
    host === "dashscope-intl.aliyuncs.com" ||
    host === "dashscope-us.aliyuncs.com"
  ) {
    return "dashscope";
  }
  if (host === "open.bigmodel.cn" || host === "api.z.ai") {
    return "zhipu";
  }
  if (host.endsWith(".volces.com") || host.endsWith(".bytepluses.com")) {
    return "volcengine";
  }
  if (host === "api.moonshot.cn" || host === "api.moonshot.ai") {
    return "moonshot";
  }
  if (host === "api.siliconflow.cn" || host === "api.siliconflow.com") {
    return "siliconflow";
  }
  if (host === "api.hunyuan.cloud.tencent.com") {
    return "hunyuan";
  }
  if (host === "qianfan.baidubce.com") {
    return "qianfan";
  }
  if (
    host === "generativelanguage.googleapis.com" ||
    host.endsWith(".aiplatform.googleapis.com") ||
    host === "aiplatform.googleapis.com"
  ) {
    return "google";
  }
  if (host === "api.anthropic.com") {
    return "anthropic";
  }
  if (host === "api.x.ai") {
    return "xai";
  }
  if (host === "api.inceptionlabs.ai") {
    return "inception";
  }
  if (port === "11434" || host === "ollama" || host.endsWith(".ollama")) {
    return "ollama";
  }
  return "generic";
}

function dedupeCandidates(candidates) {
  const seen = new Set();
  const out = [];
  for (const item of candidates) {
    const obj = item && typeof item === "object" ? item : {};
    const key = JSON.stringify(obj);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(obj);
    }
  }
  if (!seen.has("{}")) {
    out.push({});
  }
  return out;
}

/**
 * Build an ordered list of parameter patches to disable (or minimize) model
 * thinking, tailored to the detected provider and model name, always ending
 * with `{}` as a safe fallback.
 */
export function getThinkingDisableCandidates(endpoint, model) {
  const provider = detectLlmProvider(endpoint);
  const m = String(model || "").trim();

  if (NON_REASONING_OPENAI_MODEL_RE.test(m)) {
    return [{}];
  }

  switch (provider) {
    case "openai":
      if (GPT5_PRO_MODEL_RE.test(m)) {
        return [{}];
      }
      if (O_SERIES_MODEL_RE.test(m)) {
        return dedupeCandidates([{ reasoning_effort: "low" }, {}]);
      }
      if (BASE_GPT5_MODEL_RE.test(m)) {
        return dedupeCandidates([
          { reasoning_effort: "minimal" },
          { reasoning_effort: "low" },
          {},
        ]);
      }
      return dedupeCandidates([
        { reasoning_effort: "none" },
        { reasoning_effort: "minimal" },
        { reasoning_effort: "low" },
        {},
      ]);

    case "openrouter":
      if (
        O_SERIES_MODEL_RE.test(m) ||
        GEMINI_ALWAYS_THINKING_RE.test(m) ||
        GROK_REASONING_RE.test(m)
      ) {
        return dedupeCandidates([
          { reasoning: { effort: "low" } },
          { reasoning: { effort: "minimal" } },
          { reasoning: { enabled: false } },
          {},
        ]);
      }
      return dedupeCandidates([
        { reasoning: { enabled: false } },
        { reasoning: { effort: "none" } },
        { reasoning: { effort: "minimal" } },
        { reasoning: { effort: "low" } },
        {},
      ]);

    case "deepseek":
    case "zhipu":
    case "volcengine":
    case "moonshot":
    case "anthropic":
      return dedupeCandidates([
        { thinking: { type: "disabled" } },
        { reasoning_effort: "none" },
        {},
      ]);

    case "dashscope":
    case "hunyuan":
    case "qianfan":
      return dedupeCandidates([
        { enable_thinking: false },
        { reasoning_effort: "none" },
        {},
      ]);

    case "siliconflow":
      return dedupeCandidates([
        { enable_thinking: false },
        { thinking: { type: "disabled" } },
        { reasoning_effort: "none" },
        {},
      ]);

    case "google":
      if (GEMINI_ALWAYS_THINKING_RE.test(m)) {
        return dedupeCandidates([
          { reasoning_effort: "low" },
          { reasoning_effort: "minimal" },
          {},
        ]);
      }
      return dedupeCandidates([
        { reasoning_effort: "none" },
        { reasoning_effort: "minimal" },
        { reasoning_effort: "low" },
        {},
      ]);

    case "xai":
      if (GROK_REASONING_RE.test(m)) {
        return dedupeCandidates([{ reasoning_effort: "low" }, {}]);
      }
      return dedupeCandidates([
        { reasoning_effort: "none" },
        { reasoning_effort: "low" },
        {},
      ]);

    case "inception":
      return dedupeCandidates([
        { reasoning_effort: "instant" },
        { reasoning_effort: "none" },
        { reasoning_effort: "minimal" },
        {},
      ]);

    case "ollama":
      return dedupeCandidates([
        { think: false },
        { reasoning_effort: "none" },
        {},
      ]);

    case "generic":
    default:
      if (O_SERIES_MODEL_RE.test(m)) {
        return dedupeCandidates([
          { reasoning_effort: "low" },
          { reasoning_effort: "minimal" },
          {},
        ]);
      }
      if (BASE_GPT5_MODEL_RE.test(m)) {
        return dedupeCandidates([
          { reasoning_effort: "minimal" },
          { reasoning_effort: "none" },
          { reasoning_effort: "low" },
          {},
        ]);
      }
      if (GEMINI_ALWAYS_THINKING_RE.test(m) || GROK_REASONING_RE.test(m)) {
        return dedupeCandidates([
          { reasoning_effort: "low" },
          { reasoning_effort: "minimal" },
          { reasoning_effort: "none" },
          {},
        ]);
      }
      return dedupeCandidates([
        { reasoning_effort: "none" },
        { thinking: { type: "disabled" } },
        { enable_thinking: false },
        { reasoning: { enabled: false } },
        { reasoning_effort: "minimal" },
        { reasoning_effort: "low" },
        { think: false },
        {},
      ]);
  }
}

function getCacheKey(endpoint, model) {
  return `${String(endpoint || "").trim()}::${String(model || "").trim()}`;
}

function setCachedParams(key, params) {
  if (resolvedThinkingParamsCache.has(key)) {
    resolvedThinkingParamsCache.delete(key);
  }
  resolvedThinkingParamsCache.set(key, params);
  if (resolvedThinkingParamsCache.size > CACHE_MAX_ENTRIES) {
    const oldestKey = resolvedThinkingParamsCache.keys().next().value;
    if (oldestKey !== undefined) {
      resolvedThinkingParamsCache.delete(oldestKey);
    }
  }
}

export function clearThinkingParamsCache() {
  resolvedThinkingParamsCache.clear();
}

function isRetryableParamRejection(status, errorText, currentParams) {
  if (status !== 400 && status !== 422) return false;
  if (!currentParams || Object.keys(currentParams).length === 0) return false;
  if (!errorText) return true;
  if (NON_PARAM_ERROR_RE.test(errorText)) return false;
  return true;
}

function isTemperatureUnsupportedError(errorText) {
  return (
    typeof errorText === "string" &&
    /\btemperature\b/i.test(errorText) &&
    /(?:unsupported|not supported|does not support|invalid|unexpected|only 1|default \(1\))/i.test(
      errorText
    )
  );
}

/**
 * Extract valid `reasoning_effort` levels if an upstream error explicitly lists
 * them (e.g. `valid levels: low, medium, high`), so we can skip invalid levels.
 */
function filterCandidatesByErrorHint(candidates, startIdx, errorText) {
  if (!errorText) return null;
  const match = errorText.match(
    /(?:valid levels|supported (?:values|types|levels) are)\s*[:：]?\s*([^\n.;}]+)/i
  );
  if (!match) return null;
  const allowedText = match[1].toLowerCase();
  const knownLevels = ["none", "minimal", "instant", "low", "medium", "high", "xhigh", "max"];
  const allowedLevels = new Set(
    knownLevels.filter((lvl) => new RegExp(`\\b${lvl}\\b`).test(allowedText))
  );
  if (allowedLevels.size === 0) return null;

  const remaining = candidates.slice(startIdx);
  const matchingEffort = [];
  const others = [];
  for (const cand of remaining) {
    const effort = cand?.reasoning_effort ?? cand?.reasoning?.effort;
    if (!effort) {
      others.push(cand);
    } else if (allowedLevels.has(String(effort).toLowerCase())) {
      matchingEffort.push(cand);
    }
  }
  return [...matchingEffort, ...others];
}

/**
 * Send an OpenAI-compatible `/chat/completions` POST request with thinking
 * disabled (or minimized). If the endpoint rejects a thinking parameter with
 * HTTP 400/422, automatically falls back across compatible parameter formats
 * and caches the winning configuration per `(endpoint, model)`.
 *
 * Returns `{ response, appliedParams }` where `response` has an unread body
 * (reconstructed via `new Response(...)` if an error body was inspected).
 */
export async function fetchOpenAIChatWithNoThinking({
  endpoint,
  headers,
  body,
  signal,
  fetchImpl = fetch,
}) {
  const model = body?.model || "";
  const cacheKey = getCacheKey(endpoint, model);
  const baseCandidates = getThinkingDisableCandidates(endpoint, model);

  let candidates = baseCandidates;
  if (resolvedThinkingParamsCache.has(cacheKey)) {
    const cached = resolvedThinkingParamsCache.get(cacheKey);
    candidates = dedupeCandidates([cached, ...baseCandidates]);
  }

  let omitTemperature = false;

  for (let i = 0; i < candidates.length; i += 1) {
    const params = candidates[i];
    const reqBody = {
      ...body,
      ...params,
    };
    if (omitTemperature && "temperature" in reqBody) {
      delete reqBody.temperature;
    }

    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(reqBody),
      signal,
    });

    if (res.ok) {
      setCachedParams(cacheKey, params);
      return { response: res, appliedParams: params };
    }

    const canTryMore = i < candidates.length - 1;
    if (!canTryMore && !(!omitTemperature && "temperature" in reqBody && (res.status === 400 || res.status === 422))) {
      return { response: res, appliedParams: params };
    }

    const errorText = await res.text().catch(() => "");

    if (!omitTemperature && "temperature" in reqBody && isTemperatureUnsupportedError(errorText)) {
      omitTemperature = true;
      i -= 1;
      continue;
    }

    if (canTryMore && isRetryableParamRejection(res.status, errorText, params)) {
      const narrowed = filterCandidatesByErrorHint(candidates, i + 1, errorText);
      if (narrowed && narrowed.length > 0) {
        candidates = narrowed;
        i = -1;
      }
      continue;
    }

    const recreated = new Response(errorText, {
      status: res.status,
      statusText: res.statusText,
      headers: {
        "content-type": res.headers.get("content-type") || "application/json",
      },
    });
    return { response: recreated, appliedParams: params };
  }

  // Unreachable because candidates always ends with `{}`
  const res = await fetchImpl(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal,
  });
  return { response: res, appliedParams: {} };
}
