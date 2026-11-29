import { VI as ServiceId } from "../shared/constants/services.js";
import { g2 as defaultOptions } from "../shared/constants/defaults.js";
import {
  DEFAULT_CUSTOM_LLM_MAX_CONCURRENCY,
  DEFAULT_OFFICIAL_LLM_MAX_CONCURRENCY,
  OFFICIAL_LLM_BASE_URL,
  isCustomOpenAIServiceId,
  normalizeLlmConcurrency,
  resolveChatCompletionsUrl,
} from "../shared/openaiUtils.js";
import { runWithLlmConcurrency } from "./llmConcurrency.js";
import { extractApiErrorMessage, isRateLimitOrOverload } from "../shared/llmErrorUtils.js";
import {
  fetchOpenAIChatWithNoThinking,
  stripThinkingTags,
} from "../shared/llmThinkingConfig.js";
import {
  getLocalizedLanguageName,
  getServiceDisplayName,
  ensureLocaleReady,
  t,
} from "../shared/i18n/index.js";
import { mapSubtitleLangToTtsSource } from "../shared/wordbook.js";
import { formatSubtitleTime } from "../shared/subtitleTimeline.js";
import { hasArabicScript, normalizeTextForMatch } from "../shared/textScript.js";
import {
  cleanSubtitleCues,
  computeSectionVocabTarget,
  estimateUniqueLexicalUnits,
  normalizeClassroomBatchMaxChars,
  normalizeClassroomBatchMaxCues,
  splitSectionIntoBatches,
} from "../shared/classroomSections.js";

const CLASSROOM_CACHE_LIMIT = 64;
const classroomCache = new Map();
const QUIZ_CACHE_LIMIT = 32;
const quizCache = new Map();
const QUIZ_QUESTION_COUNT = 10;
const VALID_QUIZ_TYPES = new Set([
  "context_meaning",
  "fill_blank",
  "true_false",
  "comprehension",
]);

function safePost(port, msg) {
  try {
    port.postMessage(msg);
  } catch {
    // Port disconnected
  }
}

function buildBatchPrompt({
  transcript,
  videoTitle,
  platform = "bilibili",
  trackLabel,
  trackLang,
  targetLanguage,
  ratio,
  minCount,
  maxCount,
  sectionTitle = "",
  sectionTimeRange = "",
  excludeTerms = [],
  needSummary = true,
}) {
  const platformName = platform === "youtube" ? "YouTube" : "B 站";
  const sectionLine = sectionTitle
    ? `当前小节：${sectionTitle}${sectionTimeRange ? `（${sectionTimeRange}）` : ""}\n`
    : "";
  const excludeLine =
    excludeTerms.length > 0
      ? `6. 以下词条在本小节前一批中已提取，请勿重复挑选：${excludeTerms.slice(0, 40).join("、")}\n`
      : "";
  const isArabicTrack =
    hasArabicScript(transcript) ||
    /(?:^|[-_\s])(ar|ara)(?:$|[-_\s])|阿拉伯|arabic|العربية|عربي/i.test(
      `${trackLang || ""} ${trackLabel || ""}`
    );
  const arabicNote = isArabicTrack
    ? `\n- 阿拉伯语特别说明：term 可保留完整标音（Tashkeel/Harakat）便于学习发音，并在 phonetic 中提供拉丁转写或 IPA 读音；surfaceForm 与 videoQuote 请尽量直接摘录下方字幕原样拼写（不要改写词形）；detectedLanguage 请填写「阿拉伯语」。`
    : "";

  const targetEn = getLocalizedLanguageName(targetLanguage || "中文(简体)", "en");
  const targetDesc =
    targetEn && targetEn !== targetLanguage
      ? `${targetLanguage || "中文(简体)"} (${targetEn})`
      : targetLanguage || "中文(简体)";

  return `你是一位经验丰富的外语教学专家。用户即将在 ${platformName} 观看一部外语学习视频，希望在观看前通过「语言课堂」提前预习视频字幕中最难的词汇和短语。

视频标题：${videoTitle || "未命名视频"}
${sectionLine}字幕轨道：${trackLabel || trackLang || "未知语言"}
释义与讲解目标语言：${targetDesc}

任务要求：
1. 仔细通读下方字幕片段，按**最难的约 ${ratio}%** 的标准，挑选出 ${minCount} 到 ${maxCount} 个最值得课前预习的高价值**难词**与**实用短语/固定搭配/习语**。
2. 既要包含进阶单词（type: "word"），也要包含字幕中出现的高价值短语、动词搭配、习语或地道表达（type: "phrase"）。
3. 剔除过于基础的常见词、纯数字、无意义语气词；优先挑选对理解这段内容最关键、最容易卡壳的词汇和短语。
4. 按学习难度与重要程度从高到低排序。
5. 严格只输出合法的 JSON 对象，不要输出任何额外说明文字或 Markdown 注释。
${excludeLine}JSON 结构如下：
{
  "detectedLanguage": "字幕语言名称（如 阿拉伯语 / 法语 / 西班牙语 / 英语 / 日语 等）",
  "summary": "${needSummary ? `用 ${targetDesc} 一句话概括本段主题与词汇难度特点` : ""}",
  "items": [
    {
      "term": "单词原型或标准短语表达",
      "surfaceForm": "字幕中实际出现的形态（如动词变位或原样，没有变化可与 term 相同）",
      "type": "word 或 phrase",
      "phonetic": "国际音标、拉丁转写读音、假名读音或拼音（不适用可留空字符串）",
      "pos": "词性简写（如 v. / n. / adj. / adv. / phrase / idiom）",
      "level": "难度等级标签（如 B2 / C1 / C2 / N1 / 高级）",
      "difficulty": 4,
      "translation": "精准简洁的 ${targetDesc} 核心释义（结合视频语境）",
      "explanation": "用 ${targetDesc} 写1句简明用法提示、语感辨析或语法要点",
      "videoQuote": "该词在字幕中出现的原句（直接摘自下方字幕，不要带时间戳）",
      "videoQuoteTranslation": "上述 videoQuote 字幕原句对应的地道 ${targetDesc} 译文",
      "examples": [
        {
          "sentence": "1条地道自然的原语例句",
          "translation": "对应的 ${targetDesc} 译文"
        },
        {
          "sentence": "第2条不同场景的实用例句",
          "translation": "对应的 ${targetDesc} 译文"
        }
      ]
    }
  ]
}

注意：
- difficulty 取值 1-5 的整数（4=较难，5=高难）。
- 每个词条提供 1-2 条高质量例句，例句简洁实用。
- 必须确保 JSON 语法完全合法（字符串内双引号正确转义）。${arabicNote}

以下是本段字幕内容：
${transcript}`;
}

function stripThinkAndFences(rawText) {
  let text = stripThinkingTags(String(rawText || ""));
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }
  return text;
}

function salvageArrayObjects(text, fieldName = "items", isValidObj = (obj) => Boolean(obj?.term)) {
  const fieldStart = text.indexOf(`"${fieldName}"`);
  const arrayStart = fieldStart >= 0 ? text.indexOf("[", fieldStart) : text.indexOf("[");
  if (arrayStart < 0) return [];

  const results = [];
  let inString = false;
  let escape = false;
  let depth = 0;
  let objStart = -1;

  for (let i = arrayStart + 1; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") {
      if (depth === 0) objStart = i;
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0 && objStart >= 0) {
        const snippet = text.slice(objStart, i + 1);
        try {
          const parsed = JSON.parse(snippet);
          if (parsed && isValidObj(parsed)) {
            results.push(parsed);
          }
        } catch {
          // ignore broken snippet
        }
        objStart = -1;
      }
    }
  }
  return results;
}

function salvageTruncatedItems(text) {
  return salvageArrayObjects(text, "items", (obj) => Boolean(obj?.term));
}

function parseClassroomJson(rawContent) {
  const cleaned = stripThinkAndFences(rawContent);
  if (!cleaned) {
    throw new Error(t("classroom.errEmptyLlmResponse"));
  }

  const tryDirect = (candidate) => {
    try {
      return JSON.parse(candidate);
    } catch {
      return null;
    }
  };

  let parsed = tryDirect(cleaned);
  if (!parsed) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      parsed = tryDirect(cleaned.slice(firstBrace, lastBrace + 1));
    }
  }
  if (!parsed) {
    const firstBracket = cleaned.indexOf("[");
    const lastBracket = cleaned.lastIndexOf("]");
    if (firstBracket >= 0 && lastBracket > firstBracket) {
      const arr = tryDirect(cleaned.slice(firstBracket, lastBracket + 1));
      if (Array.isArray(arr)) {
        parsed = { items: arr };
      }
    }
  }

  if (parsed && Array.isArray(parsed)) {
    parsed = { items: parsed };
  }

  if (!parsed || !Array.isArray(parsed.items)) {
    const salvaged = salvageTruncatedItems(cleaned);
    if (salvaged.length > 0) {
      const summaryMatch = cleaned.match(/"summary"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      const langMatch = cleaned.match(/"detectedLanguage"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      parsed = {
        detectedLanguage: langMatch ? langMatch[1] : "",
        summary: summaryMatch ? summaryMatch[1] : "",
        items: salvaged,
      };
    }
  }

  if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error(t("classroom.errParseFailed"));
  }

  return parsed;
}

function findMatchingCueWithIndex(cues, item) {
  if (!Array.isArray(cues) || cues.length === 0) return null;
  const candidates = [
    String(item?.videoQuote || "").trim(),
    String(item?.surfaceForm || "").trim(),
    String(item?.term || "").trim(),
  ].filter(Boolean);

  for (const needle of candidates) {
    const lowerNeedle = needle.toLowerCase();
    if (lowerNeedle.length < 2) continue;
    const idx = cues.findIndex((c) => String(c.content || "").toLowerCase().includes(lowerNeedle));
    if (idx >= 0) return { cue: cues[idx], index: idx };
  }

  // Normalized pass: tolerates Arabic harakat/tashkeel, tatweel, Alif/Ya/Ta-Marbuta variants & Arabic punctuation
  const normalizedCues = cues.map((c) => normalizeTextForMatch(c.content || ""));
  for (const needle of candidates) {
    const normNeedle = normalizeTextForMatch(needle);
    if (normNeedle.length < 2) continue;
    const idx = normalizedCues.findIndex((nc) => nc.includes(normNeedle));
    if (idx >= 0) return { cue: cues[idx], index: idx };
  }

  const fallbackSource = normalizeTextForMatch(
    item?.surfaceForm || item?.term || item?.videoQuote || ""
  );
  const fallbackWords = fallbackSource
    .split(/[\s,.;:!?'"()،؛؟«»\-—–/\\[\]{}]+/)
    .filter((w) => (hasArabicScript(w) ? w.length >= 3 : w.length >= 4))
    .sort((a, b) => b.length - a.length);

  for (const word of fallbackWords) {
    const idx = normalizedCues.findIndex((nc) => nc.includes(word));
    if (idx >= 0) return { cue: cues[idx], index: idx };
  }

  return null;
}

function normalizeVocabularyItems(rawItems, cleanedCues) {
  const seen = new Set();
  const normalized = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;
    const term = String(raw.term || raw.word || raw.phrase || "").trim();
    if (!term) continue;
    const dedupeKey = normalizeTextForMatch(term) || term.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const matched = findMatchingCueWithIndex(cleanedCues, raw);
    const rawType = String(raw.type || "").toLowerCase();
    const isPhrase =
      rawType === "phrase" ||
      rawType === "idiom" ||
      rawType.includes("短语") ||
      term.trim().includes(" ");

    const rawExamples = Array.isArray(raw.examples)
      ? raw.examples
      : raw.example
        ? [raw.example]
        : [];
    const examples = rawExamples
      .map((ex) => {
        if (typeof ex === "string") {
          return { sentence: ex.trim(), translation: "" };
        }
        return {
          sentence: String(ex?.sentence || ex?.text || ex?.original || "").trim(),
          translation: String(ex?.translation || ex?.meaning || ex?.zh || "").trim(),
        };
      })
      .filter((ex) => ex.sentence.length > 0)
      .slice(0, 3);

    const diffNum = Number(raw.difficulty);
    const difficulty = Number.isFinite(diffNum)
      ? Math.min(5, Math.max(1, Math.round(diffNum)))
      : 4;

    normalized.push({
      id: `item_${normalized.length}_${Math.random().toString(36).slice(2, 7)}`,
      term,
      surfaceForm: String(raw.surfaceForm || "").trim(),
      type: isPhrase ? "phrase" : "word",
      phonetic: String(raw.phonetic || raw.pronunciation || "").trim(),
      pos: String(raw.pos || (isPhrase ? "phrase" : "")).trim(),
      level: String(raw.level || raw.cefr || "").trim(),
      difficulty,
      translation: String(raw.translation || raw.meaning || "").trim(),
      explanation: String(raw.explanation || raw.note || raw.usage || "").trim(),
      videoQuote: String(raw.videoQuote || matched?.cue?.content || "").trim(),
      videoQuoteTranslation: String(
        raw.videoQuoteTranslation || raw.quoteTranslation || raw.videoQuoteZh || ""
      ).trim(),
      videoTime: matched?.cue ? matched.cue.from : null,
      examples,
    });
  }

  return normalized;
}

async function resolveLlmConfig(requestedApiCode) {
  const stored = await chrome.storage.local.get({
    pageTrsApi: defaultOptions.pageTrsApi,
    officialLLMBaseUrl: defaultOptions.officialLLMBaseUrl ?? OFFICIAL_LLM_BASE_URL,
    officialLLMKey: "",
    officialLLMModel: "",
    officialLLMStreamEnabled: true,
    officialLLMMaxConcurrency:
      defaultOptions.officialLLMMaxConcurrency ?? DEFAULT_OFFICIAL_LLM_MAX_CONCURRENCY,
    customOpenAIServices: [],
  });

  const customServices = Array.isArray(stored.customOpenAIServices)
    ? stored.customOpenAIServices
    : [];

  const isOfficialReady = Boolean(
    String(stored.officialLLMKey || "").trim() && String(stored.officialLLMModel || "").trim()
  );

  let targetApi = requestedApiCode;
  if (!targetApi) {
    if (
      stored.pageTrsApi === ServiceId.OfficialLLM ||
      isCustomOpenAIServiceId(stored.pageTrsApi)
    ) {
      targetApi = stored.pageTrsApi;
    } else {
      const readyCustom = customServices.find(
        (svc) => String(svc?.baseUrl || "").trim() && String(svc?.model || "").trim()
      );
      if (readyCustom) {
        targetApi = readyCustom.id;
      } else if (isOfficialReady) {
        targetApi = ServiceId.OfficialLLM;
      } else if (customServices[0]?.id) {
        targetApi = customServices[0].id;
      } else {
        targetApi = ServiceId.OfficialLLM;
      }
    }
  }

  if (targetApi === ServiceId.OfficialLLM) {
    const apiKey = String(stored.officialLLMKey || "").trim();
    const model = String(stored.officialLLMModel || "").trim();
    const serviceName = getServiceDisplayName(ServiceId.OfficialLLM);
    if (!apiKey) {
      const err = new Error(t("error.officialNeedKey"));
      err.needConfig = true;
      throw err;
    }
    if (!model) {
      const err = new Error(t("error.officialNeedModel"));
      err.needConfig = true;
      throw err;
    }
    return {
      apiCode: ServiceId.OfficialLLM,
      serviceName,
      endpoint: resolveChatCompletionsUrl(
        stored.officialLLMBaseUrl || OFFICIAL_LLM_BASE_URL,
        `${OFFICIAL_LLM_BASE_URL}/chat/completions`
      ),
      apiKey,
      model,
      streamEnabled: stored.officialLLMStreamEnabled !== false,
      maxConcurrency: normalizeLlmConcurrency(
        stored.officialLLMMaxConcurrency,
        DEFAULT_OFFICIAL_LLM_MAX_CONCURRENCY
      ),
    };
  }

  if (isCustomOpenAIServiceId(targetApi)) {
    const svc = customServices.find((item) => item?.id === targetApi);
    if (!svc) {
      const err = new Error(t("error.customNotFound"));
      err.needConfig = true;
      throw err;
    }
    const serviceName = svc.name || t("service.customDefault");
    const baseUrl = String(svc.baseUrl || "").trim();
    const model = String(svc.model || "").trim();
    if (!baseUrl) {
      const err = new Error(t("error.customNeedBaseUrl", { name: serviceName }));
      err.needConfig = true;
      throw err;
    }
    if (!model) {
      const err = new Error(t("error.customNeedModel", { name: serviceName }));
      err.needConfig = true;
      throw err;
    }
    return {
      apiCode: svc.id,
      serviceName,
      endpoint: resolveChatCompletionsUrl(baseUrl),
      apiKey: String(svc.apiKey || "").trim(),
      model,
      streamEnabled: svc.streamEnabled !== false,
      maxConcurrency: normalizeLlmConcurrency(
        svc.maxConcurrency,
        DEFAULT_CUSTOM_LLM_MAX_CONCURRENCY
      ),
    };
  }

  const err = new Error(t("classroom.errNeedLlmConfig"));
  err.needConfig = true;
  throw err;
}

async function consumeClassroomSSE(response, onDelta, signal) {
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!response.body || contentType.includes("application/json")) {
    const rawText = await response.text();
    let json;
    try {
      json = rawText ? JSON.parse(rawText) : null;
    } catch {
      throw new Error(rawText.slice(0, 200) || t("classroom.errInvalidJson"));
    }
    const apiErr = extractApiErrorMessage(json);
    if (apiErr) throw new Error(apiErr.slice(0, 240));
    const full = json?.choices?.[0]?.message?.content || "";
    if (full) onDelta(full);
    return full;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let lineBuffer = "";
  let accumulated = "";
  let sawSseData = false;
  let nonSseSample = "";

  const processLine = (rawLine) => {
    const line = rawLine.trim();
    if (!line || line.startsWith(":")) return false;
    if (!line.startsWith("data:")) {
      if (!sawSseData && nonSseSample.length < 4096) {
        nonSseSample += (nonSseSample ? "\n" : "") + line;
      }
      return false;
    }
    sawSseData = true;
    const payload = line.slice(5).trim();
    if (!payload) return false;
    if (payload === "[DONE]") return true;

    let parsed;
    try {
      parsed = JSON.parse(payload);
    } catch {
      return false;
    }
    const apiErr = extractApiErrorMessage(parsed);
    if (apiErr) throw new Error(apiErr.slice(0, 240));

    const delta =
      parsed?.choices?.[0]?.delta?.content ?? parsed?.choices?.[0]?.message?.content ?? "";
    if (delta) {
      accumulated += delta;
      onDelta(delta);
    }
    return false;
  };

  try {
    while (true) {
      if (signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      lineBuffer += decoder.decode(value, { stream: true });
      const lines = lineBuffer.split(/\r?\n/);
      lineBuffer = lines.pop() ?? "";
      for (const line of lines) {
        if (processLine(line)) return accumulated;
      }
    }

    const tail = lineBuffer + decoder.decode();
    if (tail.trim()) {
      for (const line of tail.split(/\r?\n/)) {
        if (processLine(line)) return accumulated;
      }
    }

    if (!sawSseData && nonSseSample.trim()) {
      try {
        const json = JSON.parse(nonSseSample.trim());
        const apiErr = extractApiErrorMessage(json);
        if (apiErr) throw new Error(apiErr.slice(0, 240));
        const full = json?.choices?.[0]?.message?.content || "";
        if (full) {
          accumulated += full;
          onDelta(full);
        }
      } catch (e) {
        if (e instanceof Error && !(e instanceof SyntaxError)) throw e;
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }

  return accumulated;
}

async function requestClassroomCompletion(
  llmCfg,
  prompt,
  { signal, onDelta, temperature = 0.3 } = {}
) {
  const headers = { "Content-Type": "application/json" };
  if (llmCfg.apiKey) {
    headers.Authorization = `Bearer ${llmCfg.apiKey}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 95000);
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException("Aborted", "AbortError");
    }
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const useStream = Boolean(onDelta && llmCfg.streamEnabled !== false);
  let res;
  try {
    ({ response: res } = await fetchOpenAIChatWithNoThinking({
      endpoint: llmCfg.endpoint,
      headers,
      body: {
        model: llmCfg.model,
        temperature,
        stream: useStream,
        messages: [
          {
            role: "system",
            content:
              "You are a professional language teacher. Always respond with strict valid JSON only, without markdown explanations outside the JSON object.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
      },
      signal: controller.signal,
    }));
  } catch (err) {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onExternalAbort);
    if (signal?.aborted) {
      throw err;
    }
    if (err?.name === "AbortError") {
      throw new Error(t("classroom.errTimeout", { name: llmCfg.serviceName }));
    }
    throw new Error(
      t("error.networkFailed", { name: llmCfg.serviceName, msg: err?.message || String(err) })
    );
  }

  try {
    if (!res.ok) {
      const rawText = await res.text();
      let detail = `HTTP ${res.status}`;
      if (rawText) {
        try {
          const errJson = JSON.parse(rawText);
          detail =
            extractApiErrorMessage(errJson) ||
            errJson?.error?.message ||
            errJson?.message ||
            rawText.slice(0, 240);
        } catch {
          detail = rawText.slice(0, 240);
        }
      }
      const isOfficialBusy =
        llmCfg.apiCode === ServiceId.OfficialLLM && isRateLimitOrOverload(res.status, detail);
      const err = new Error(
        isOfficialBusy
          ? t("error.officialBusy", { detail: String(detail).slice(0, 160) })
          : t("error.serverReturned", { name: llmCfg.serviceName, detail })
      );
      if (res.status === 401 || res.status === 403) err.needConfig = true;
      throw err;
    }

    if (useStream) {
      const content = await consumeClassroomSSE(res, onDelta, controller.signal);
      if (!content || typeof content !== "string") {
        throw new Error(t("classroom.errEmptyText", { name: llmCfg.serviceName }));
      }
      return content;
    }

    const rawText = await res.text();
    let json;
    try {
      json = rawText ? JSON.parse(rawText) : null;
    } catch {
      throw new Error(
        t("error.serverReturned", {
          name: llmCfg.serviceName,
          detail: rawText.slice(0, 200) || t("classroom.errInvalidJson"),
        })
      );
    }

    const apiErr = extractApiErrorMessage(json);
    if (apiErr) {
      throw new Error(
        t("error.serverReturned", { name: llmCfg.serviceName, detail: apiErr.slice(0, 240) })
      );
    }

    const content = json?.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string") {
      throw new Error(t("classroom.errEmptyText", { name: llmCfg.serviceName }));
    }
    return content;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}

function createStreamingProgressScanner(batchCues) {
  let buffer = "";
  let scannedLen = 0;
  let lastCount = 0;
  let maxMatchedCueIdx = -1;
  let latestTerm = "";

  return {
    push(delta) {
      buffer += delta;
      // Avoid rescanning on every tiny 1-token delta unless closing brace arrived or enough chars accumulated
      const shouldScan = delta.includes("}") || buffer.length - scannedLen >= 180;
      if (!shouldScan) {
        return {
          changed: false,
          charCount: buffer.length,
          itemCount: lastCount,
          maxMatchedCueIdx,
          latestTerm,
        };
      }
      scannedLen = buffer.length;
      const cleaned = stripThinkAndFences(buffer);
      const items = salvageTruncatedItems(cleaned);
      const prevCount = lastCount;
      if (items.length > lastCount) {
        for (let i = lastCount; i < items.length; i += 1) {
          const it = items[i];
          if (it?.term) latestTerm = String(it.term).trim();
          const matched = findMatchingCueWithIndex(batchCues, it);
          if (matched && matched.index > maxMatchedCueIdx) {
            maxMatchedCueIdx = matched.index;
          }
        }
        lastCount = items.length;
      }
      return {
        changed: lastCount !== prevCount,
        charCount: buffer.length,
        itemCount: lastCount,
        maxMatchedCueIdx,
        latestTerm,
      };
    },
  };
}

function setBoundedCacheEntry(cache, limit, key, value) {
  if (cache.has(key)) {
    cache.delete(key);
  }
  cache.set(key, value);
  while (cache.size > limit) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
}

function setCacheEntry(key, value) {
  setBoundedCacheEntry(classroomCache, CLASSROOM_CACHE_LIMIT, key, value);
}

export async function extractClassroomVocabulary(
  {
    apiCode,
    track,
    cues,
    videoTitle = "",
    platform = "bilibili",
    bvid = "",
    videoId = "",
    pageUrl = "",
    difficultyRatio = 20,
    targetLanguage = "",
    sectionId = "sec-1",
    sectionIndex = 0,
    sectionTitle = "",
    sectionTimeRange = "",
    isMultiSection = false,
    forceRefresh = false,
  } = {},
  { signal, onProgress } = {}
) {
  try {
    await ensureLocaleReady();
    const cleanedCues = cleanSubtitleCues(
      Array.isArray(cues) ? cues : Array.isArray(track?.cues) ? track.cues : []
    );
    if (cleanedCues.length === 0) {
      return {
        ok: false,
        error: t("classroom.errEmptyTrack"),
      };
    }

    const storedPrefs = await chrome.storage.local.get({
      destination: defaultOptions.destination,
      pageTrsDest: defaultOptions.pageTrsDest,
      classroomBatchMaxCues: defaultOptions.classroomBatchMaxCues,
      classroomBatchMaxChars: defaultOptions.classroomBatchMaxChars,
    });
    const resolvedTarget =
      String(targetLanguage || "").trim() ||
      storedPrefs.pageTrsDest?.[0] ||
      storedPrefs.destination ||
      "中文(简体)";
    const maxBatchCues = normalizeClassroomBatchMaxCues(storedPrefs.classroomBatchMaxCues);
    const maxBatchChars = normalizeClassroomBatchMaxChars(storedPrefs.classroomBatchMaxChars);

    const llmCfg = await resolveLlmConfig(apiCode);
    const ratio = Math.min(50, Math.max(5, Number(difficultyRatio) || 20));
    const cacheKey = [
      "v3",
      videoId || bvid || pageUrl,
      track?.key || track?.id || track?.lan || "default",
      sectionId || "sec-1",
      ratio,
      resolvedTarget,
      llmCfg.apiCode,
      llmCfg.model,
      `${maxBatchCues}x${maxBatchChars}`,
    ].join("::");

    if (!forceRefresh && classroomCache.has(cacheKey)) {
      const cached = classroomCache.get(cacheKey);
      onProgress?.({
        sectionId,
        sectionIndex,
        stage: "done",
        processedCues: cleanedCues.length,
        totalCues: cleanedCues.length,
        batchIndex: 1,
        batchCount: 1,
        extractedCount: cached.items?.length || 0,
        latestTerm: cached.items?.[cached.items.length - 1]?.term || "",
      });
      return {
        ...cached,
        fromCache: true,
      };
    }

    const estimatedWords = estimateUniqueLexicalUnits(cleanedCues);
    const { minCount, maxCount } = computeSectionVocabTarget(
      estimatedWords,
      ratio,
      Boolean(isMultiSection)
    );
    const batches = splitSectionIntoBatches(cleanedCues, {
      maxCues: maxBatchCues,
      maxChars: maxBatchChars,
    });
    const totalCues = cleanedCues.length;

    const emitProgress = (info) => {
      if (!onProgress || signal?.aborted) return;
      onProgress({
        sectionId,
        sectionIndex,
        totalCues,
        batchCount: batches.length,
        ...info,
      });
    };

    emitProgress({
      stage: "analyzing",
      processedCues: 0,
      batchIndex: 1,
      extractedCount: 0,
      latestTerm: "",
    });

    const combinedRawItems = [];
    const seenTerms = [];
    let detectedLanguage = "";
    let summary = "";
    let highestReportedCues = 0;

    for (let bIdx = 0; bIdx < batches.length; bIdx += 1) {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      const batch = batches[bIdx];
      const batchWeight = batch.cues.length / Math.max(1, totalCues);
      const batchMin = Math.max(
        4,
        Math.round(minCount * batchWeight)
      );
      const batchMax = Math.max(
        batchMin + 2,
        Math.round(maxCount * batchWeight)
      );
      const expectedBatchItems = Math.max(4, Math.round((batchMin + batchMax) / 2));

      const transcript = batch.cues
        .map((c) => `[${formatSubtitleTime(c.from)}] ${c.content}`)
        .join("\n");

      const prompt = buildBatchPrompt({
        transcript,
        videoTitle,
        platform,
        trackLabel: track?.lanDoc || track?.lan || "",
        trackLang: track?.lan || "",
        targetLanguage: resolvedTarget,
        ratio,
        minCount: batchMin,
        maxCount: batchMax,
        sectionTitle,
        sectionTimeRange,
        excludeTerms: seenTerms,
        needSummary: bIdx === 0,
      });

      const scanner = createStreamingProgressScanner(batch.cues);
      let lastEmitTs = 0;
      const batchLen = batch.cues.length;

      emitProgress({
        stage: "analyzing",
        processedCues: Math.max(highestReportedCues, batch.startOffset),
        batchIndex: bIdx + 1,
        extractedCount: combinedRawItems.length,
        latestTerm: seenTerms[seenTerms.length - 1] || "",
      });

      const rawContent = await runWithLlmConcurrency(
        {
          apiCode: llmCfg.apiCode,
          maxConcurrency: llmCfg.maxConcurrency,
          signal,
        },
        () =>
          requestClassroomCompletion(llmCfg, prompt, {
            signal,
            onDelta: onProgress
              ? (delta) => {
                  const status = scanner.push(delta);
                  const now = Date.now();
                  if (!status.changed && now - lastEmitTs < 140) return;
                  lastEmitTs = now;

                  // Blend item completion ratio + matched cue position + gentle token ramp
                  const itemProgress = Math.min(0.94, status.itemCount / expectedBatchItems);
                  const charProgress = Math.min(0.22, status.charCount / (expectedBatchItems * 420));
                  const cueProgress =
                    status.maxMatchedCueIdx >= 0
                      ? Math.min(0.95, (status.maxMatchedCueIdx + 1) / Math.max(1, batchLen))
                      : 0;
                  const blendedRatio = Math.min(
                    0.96,
                    Math.max(charProgress, itemProgress * 0.72 + cueProgress * 0.28, itemProgress)
                  );
                  const estimatedInBatch = Math.min(
                    Math.max(0, batchLen - 1),
                    Math.max(1, Math.round(batchLen * blendedRatio))
                  );
                  const currentProcessed = Math.min(
                    totalCues - 1,
                    Math.max(highestReportedCues, batch.startOffset + estimatedInBatch)
                  );
                  highestReportedCues = currentProcessed;

                  emitProgress({
                    stage: "streaming",
                    processedCues: currentProcessed,
                    batchIndex: bIdx + 1,
                    extractedCount: combinedRawItems.length + status.itemCount,
                    latestTerm: status.latestTerm || seenTerms[seenTerms.length - 1] || "",
                  });
                }
              : undefined,
          })
      );

      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      const parsed = parseClassroomJson(rawContent);
      if (!detectedLanguage && parsed.detectedLanguage) {
        detectedLanguage = String(parsed.detectedLanguage).trim();
      }
      if (!summary && parsed.summary) {
        summary = String(parsed.summary).trim();
      }

      for (const item of parsed.items || []) {
        if (!item || !item.term) continue;
        combinedRawItems.push(item);
        const cleanT = String(item.term).trim();
        if (cleanT && !seenTerms.includes(cleanT)) {
          seenTerms.push(cleanT);
        }
      }

      highestReportedCues = Math.max(highestReportedCues, batch.endOffset);
      emitProgress({
        stage: bIdx === batches.length - 1 ? "finalizing" : "analyzing",
        processedCues: highestReportedCues,
        batchIndex: bIdx + 1,
        extractedCount: combinedRawItems.length,
        latestTerm: seenTerms[seenTerms.length - 1] || "",
      });
    }

    const items = normalizeVocabularyItems(combinedRawItems, cleanedCues);
    if (items.length === 0) {
      return {
        ok: false,
        error: t("classroom.errNoValidItems"),
      };
    }

    // Sort highest difficulty first while preserving relative order for ties
    items.sort((a, b) => (b.difficulty || 4) - (a.difficulty || 4));

    const ttsSource =
      mapSubtitleLangToTtsSource(track?.lan, track?.lanDoc) ||
      mapSubtitleLangToTtsSource("", detectedLanguage || "") ||
      (hasArabicScript(items[0]?.term || cleanedCues[0]?.content || "") ? "阿拉伯语" : "");

    const payload = {
      ok: true,
      fromCache: false,
      sectionId,
      sectionIndex,
      sectionTitle,
      sectionTimeRange,
      apiCode: llmCfg.apiCode,
      serviceName: llmCfg.serviceName,
      model: llmCfg.model,
      difficultyRatio: ratio,
      targetLanguage: resolvedTarget,
      detectedLanguage: String(detectedLanguage || track?.lanDoc || track?.lan || "").trim(),
      ttsSource,
      summary: String(summary || "").trim(),
      estimatedWords,
      totalCues,
      batchCount: batches.length,
      items,
      generatedAt: Date.now(),
    };

    setCacheEntry(cacheKey, payload);
    emitProgress({
      stage: "done",
      processedCues: totalCues,
      batchIndex: batches.length,
      extractedCount: items.length,
      latestTerm: items[items.length - 1]?.term || "",
    });
    return payload;
  } catch (err) {
    if (signal?.aborted || err?.name === "AbortError") {
      return { ok: false, aborted: true, error: t("classroom.errCancelled") };
    }
    return {
      ok: false,
      error: err?.message || t("classroom.toastExtractFailed"),
      needConfig: Boolean(err?.needConfig),
    };
  }
}

function sampleCuesForQuiz(cleanedCues, maxCues = 220, maxChars = 15000) {
  if (!Array.isArray(cleanedCues) || cleanedCues.length === 0) return [];
  let totalChars = 0;
  for (const cue of cleanedCues) totalChars += cue.content.length;
  if (cleanedCues.length <= maxCues && totalChars <= maxChars) {
    return cleanedCues;
  }

  const windowCount = Math.min(6, Math.max(3, Math.ceil(cleanedCues.length / 40)));
  const cuesPerWindow = Math.max(8, Math.floor(maxCues / windowCount));
  const charBudgetPerWindow = Math.max(800, Math.floor(maxChars / windowCount));
  const step = cleanedCues.length / windowCount;

  const sampled = [];
  const usedIdx = new Set();
  for (let w = 0; w < windowCount; w += 1) {
    const winStart = Math.floor(w * step);
    const winEnd = w === windowCount - 1 ? cleanedCues.length : Math.floor((w + 1) * step);
    const center = Math.floor((winStart + winEnd) / 2);
    const half = Math.floor(cuesPerWindow / 2);
    const start = Math.max(winStart, Math.min(winEnd - cuesPerWindow, center - half));
    let winChars = 0;
    for (let i = Math.max(0, start); i < winEnd && sampled.length < maxCues; i += 1) {
      if (usedIdx.has(i)) continue;
      const cue = cleanedCues[i];
      if (winChars + cue.content.length > charBudgetPerWindow && winChars > 0) break;
      usedIdx.add(i);
      sampled.push(cue);
      winChars += cue.content.length;
    }
  }
  return sampled;
}

function buildQuizPrompt({
  transcript,
  videoTitle,
  platform = "bilibili",
  trackLabel,
  trackLang,
  targetLanguage,
  vocabTerms = [],
  avoidPrompts = [],
}) {
  const platformName = platform === "youtube" ? "YouTube" : "B 站";
  const targetEn = getLocalizedLanguageName(targetLanguage || "中文(简体)", "en");
  const targetDesc =
    targetEn && targetEn !== targetLanguage
      ? `${targetLanguage || "中文(简体)"} (${targetEn})`
      : targetLanguage || "中文(简体)";

  const vocabLine =
    Array.isArray(vocabTerms) && vocabTerms.length > 0
      ? `\n用户刚在「课前预习」中浏览过的重点词汇（可自然融入 3–4 题，制造“刚学过就考到”的惊喜感）：${vocabTerms
          .slice(0, 24)
          .join("、")}`
      : "";

  const avoidLine =
    Array.isArray(avoidPrompts) && avoidPrompts.length > 0
      ? `\n6. 用户点击了“再测一套新题”，请避开以下已出过的题目/考点，换新角度与新词句出题：\n${avoidPrompts
          .slice(0, 12)
          .map((p, idx) => `   - ${idx + 1}. ${p}`)
          .join("\n")}`
      : "";

  const isArabicTrack =
    hasArabicScript(transcript) ||
    /(?:^|[-_\s])(ar|ara)(?:$|[-_\s])|阿拉伯|arabic|العربية|عربي/i.test(
      `${trackLang || ""} ${trackLabel || ""}`
    );
  const arabicNote = isArabicTrack
    ? `\n- 阿拉伯语特别说明：quote 与 fill_blank 中的原语文本请直接保留字幕原貌；detectedLanguage 请填写「阿拉伯语」。`
    : "";

  return `你是一位风趣、擅长鼓励学生的外语视频学习教练。用户刚刚在 ${platformName} 看完了一部外语视频，想通过「课后测验」轻松检验一下学习效果。

视频标题：${videoTitle || "未命名视频"}
字幕轨道：${trackLabel || trackLang || "未知语言"}
讲解与选项语言：${targetDesc}${vocabLine}

请紧扣下方视频字幕内容，设计**正好 10 道趣味课后测验题**。

核心出题原则（非常重要）：
1. **轻松有趣、提升成就感为主**：8 道题设计得友好直观、贴近视频真实场景，让认真看过视频的学习者大概率能拿 7–9 分；同时安排 2 道稍微细一点的“趣味小彩蛋/细节挑战题”（标记 "isChallenge": true），留下一点点“原来还能这样理解/下次再注意这个细节”的待提高空间。
2. **固定 4 种题型搭配（共 10 题）**：
   - 第 1–3 题：type 为 "context_meaning"（语境猜词）。摘录一句视频原话作 quote，选中其中 1 个有价值的词汇或地道短语作 focusTerm，在 prompt 中用 ${targetDesc} 提问它在语境中的含义，提供 4 个 ${targetDesc} 选项（1个准确 + 3个有趣但合理的干扰项）。
   - 第 4–6 题：type 为 "fill_blank"（金句填空）。选一句地道有趣的字幕原句，把其中的关键表达（focusTerm / surfaceForm）挖空替换为 "_____" 放在 prompt 中；在 hint 字段给出整句话的 ${targetDesc} 译文提示（注意不要在 hint 里直接泄露外语原词）；提供 4 个视频原语选项（第1个放正确答案，其余3个放同词性/形近或语境干扰项）。
   - 第 7–8 题：type 为 "true_false"（快问快答判断）。用 ${targetDesc} 写一句关于视频中某个表达含义、用法或剧情细节的趣味判断陈述放在 prompt；correctIndex 为 0 表示“确实如此（正确）”，1 表示“并非如此（错误）”，options 留空数组 [] 即可。请保证 2 题一真一假或自然分布，并附上原句 quote 作依据。
   - 第 9–10 题：type 为 "comprehension"（剧情/语感理解，其中至少第 10 题设 "isChallenge": true）。用 ${targetDesc} 提问说话人这段话的言外之意、态度、幽默点或核心观点，提供 4 个 ${targetDesc} 选项。
3. **点评要像朋友鼓励**：每道题的 funNote 用 ${targetDesc} 写 1–2 句温暖、风趣的解析，答对时更有爽感，答错时也不会觉得受挫。
4. **严格只输出合法 JSON**，不要输出任何 Markdown 注释或额外说明文字。
5. focusTerm 与 focusTermTranslation 请尽量填写（方便用户一键把生词收进单词本），若某道理解题无特定词汇可留空字符串。${avoidLine}

JSON 结构如下：
{
  "detectedLanguage": "字幕语言名称（如 英语 / 日语 / 西班牙语 / 法语 / 阿拉伯语 等）",
  "themeSummary": "用 ${targetDesc} 一句话轻快总结本次测验涵盖的视频亮点",
  "questions": [
    {
      "type": "context_meaning | fill_blank | true_false | comprehension",
      "prompt": "题目题干（fill_blank 时为带 _____ 的原语字幕句）",
      "hint": "fill_blank 时填该句的 ${targetDesc} 译文提示，其他题型可留空字符串",
      "quote": "对应的视频字幕原句（不要带时间戳，直接摘自下方字幕）",
      "focusTerm": "本题核心词/短语原形（video language）",
      "surfaceForm": "字幕中实际出现的词形（如无变化可同 focusTerm）",
      "focusTermTranslation": "focusTerm 的简明 ${targetDesc} 释义",
      "options": ["选项1", "选项2", "选项3", "选项4"],
      "correctIndex": 0,
      "funNote": "1–2句风趣鼓励的 ${targetDesc} 解析",
      "isChallenge": false
    }
  ]
}

注意：
- questions 数组必须恰好包含 10 道题。
- 字符串内双引号务必正确转义，确保 JSON 完全合法。${arabicNote}

以下是视频字幕片段：
${transcript}`;
}

function parseQuizJson(rawContent) {
  const cleaned = stripThinkAndFences(rawContent);
  if (!cleaned) {
    throw new Error(t("classroom.errEmptyLlmResponse"));
  }

  const tryDirect = (candidate) => {
    try {
      return JSON.parse(candidate);
    } catch {
      return null;
    }
  };

  let parsed = tryDirect(cleaned);
  if (!parsed) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      parsed = tryDirect(cleaned.slice(firstBrace, lastBrace + 1));
    }
  }
  if (parsed && Array.isArray(parsed)) {
    parsed = { questions: parsed };
  }

  if (!parsed || !Array.isArray(parsed.questions)) {
    const salvaged = salvageArrayObjects(
      cleaned,
      "questions",
      (obj) => Boolean(obj?.prompt && obj?.type)
    );
    if (salvaged.length > 0) {
      const langMatch = cleaned.match(/"detectedLanguage"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      const themeMatch = cleaned.match(/"themeSummary"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      parsed = {
        detectedLanguage: langMatch ? langMatch[1] : "",
        themeSummary: themeMatch ? themeMatch[1] : "",
        questions: salvaged,
      };
    }
  }

  if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error(t("classroom.quizErrParseFailed"));
  }

  return parsed;
}

function shuffleOptionsWithCorrect(options, correctIndex) {
  const tagged = options.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  for (let i = tagged.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  const nextIndex = Math.max(
    0,
    tagged.findIndex((item) => item.isCorrect)
  );
  return {
    options: tagged.map((item) => item.text),
    correctIndex: nextIndex,
  };
}

function normalizeQuizQuestions(rawQuestions, cleanedCues) {
  const normalized = [];

  for (const raw of rawQuestions) {
    if (!raw || typeof raw !== "object") continue;
    const rawType = String(raw.type || "").trim().toLowerCase();
    const type = VALID_QUIZ_TYPES.has(rawType) ? rawType : "context_meaning";
    const prompt = String(raw.prompt || raw.question || "").trim();
    if (!prompt) continue;

    let options = [];
    let correctIndex = 0;

    if (type === "true_false") {
      const rawIdx = Number(raw.correctIndex);
      const isFalse =
        rawIdx === 1 ||
        raw.answer === false ||
        raw.isTrue === false ||
        String(raw.correctAnswer || "").toLowerCase() === "false";
      options = ["__TRUE__", "__FALSE__"];
      correctIndex = isFalse ? 1 : 0;
    } else {
      const rawOptions = Array.isArray(raw.options)
        ? raw.options.map((opt) => String(opt || "").trim()).filter(Boolean)
        : [];
      if (rawOptions.length < 2) continue;
      const boundedIdx = Number.isFinite(Number(raw.correctIndex))
        ? Math.min(rawOptions.length - 1, Math.max(0, Math.round(Number(raw.correctIndex))))
        : 0;
      const shuffled = shuffleOptionsWithCorrect(rawOptions.slice(0, 4), boundedIdx);
      options = shuffled.options;
      correctIndex = shuffled.correctIndex;
    }

    const focusTerm = String(raw.focusTerm || raw.term || "").trim();
    const surfaceForm = String(raw.surfaceForm || "").trim();
    const quote = String(raw.quote || raw.videoQuote || "").trim();
    const matched = findMatchingCueWithIndex(cleanedCues, {
      videoQuote: quote,
      surfaceForm,
      term: focusTerm,
    });

    normalized.push({
      id: `q_${normalized.length}_${Math.random().toString(36).slice(2, 6)}`,
      number: normalized.length + 1,
      type,
      prompt,
      hint: String(raw.hint || "").trim(),
      quote: quote || matched?.cue?.content || "",
      videoTime: matched?.cue ? matched.cue.from : null,
      focusTerm,
      surfaceForm,
      focusTermTranslation: String(raw.focusTermTranslation || raw.translation || "").trim(),
      options,
      correctIndex,
      funNote: String(raw.funNote || raw.explanation || "").trim(),
      isChallenge: Boolean(raw.isChallenge),
    });

    if (normalized.length >= QUIZ_QUESTION_COUNT) break;
  }

  return normalized;
}

function createQuizStreamingScanner() {
  let buffer = "";
  let scannedLen = 0;
  let lastCount = 0;
  let latestType = "";

  return {
    push(delta) {
      buffer += delta;
      const shouldScan = delta.includes("}") || buffer.length - scannedLen >= 160;
      if (!shouldScan) {
        return {
          changed: false,
          charCount: buffer.length,
          generatedCount: lastCount,
          latestType,
        };
      }
      scannedLen = buffer.length;
      const cleaned = stripThinkAndFences(buffer);
      const questions = salvageArrayObjects(
        cleaned,
        "questions",
        (obj) => Boolean(obj?.prompt && obj?.type)
      );
      const prevCount = lastCount;
      if (questions.length > lastCount) {
        lastCount = Math.min(QUIZ_QUESTION_COUNT, questions.length);
        latestType = String(questions[questions.length - 1]?.type || "").trim();
      }
      return {
        changed: lastCount !== prevCount,
        charCount: buffer.length,
        generatedCount: lastCount,
        latestType,
      };
    },
  };
}

export async function generateClassroomQuiz(
  {
    apiCode,
    track,
    cues,
    videoTitle = "",
    platform = "bilibili",
    bvid = "",
    videoId = "",
    pageUrl = "",
    targetLanguage = "",
    vocabTerms = [],
    avoidPrompts = [],
    forceRefresh = false,
  } = {},
  { signal, onProgress } = {}
) {
  try {
    await ensureLocaleReady();
    const cleanedCues = cleanSubtitleCues(
      Array.isArray(cues) ? cues : Array.isArray(track?.cues) ? track.cues : []
    );
    if (cleanedCues.length === 0) {
      return {
        ok: false,
        error: t("classroom.errEmptyTrack"),
      };
    }

    const storedPrefs = await chrome.storage.local.get({
      destination: defaultOptions.destination,
      pageTrsDest: defaultOptions.pageTrsDest,
    });
    const resolvedTarget =
      String(targetLanguage || "").trim() ||
      storedPrefs.pageTrsDest?.[0] ||
      storedPrefs.destination ||
      "中文(简体)";

    const llmCfg = await resolveLlmConfig(apiCode);
    const cacheKey = [
      "quiz-v1",
      videoId || bvid || pageUrl,
      track?.key || track?.id || track?.lan || "default",
      resolvedTarget,
      llmCfg.apiCode,
      llmCfg.model,
    ].join("::");

    if (!forceRefresh && quizCache.has(cacheKey)) {
      const cached = quizCache.get(cacheKey);
      onProgress?.({
        stage: "done",
        generatedCount: cached.questions?.length || QUIZ_QUESTION_COUNT,
        targetCount: QUIZ_QUESTION_COUNT,
        latestType: "",
      });
      return {
        ...cached,
        fromCache: true,
      };
    }

    const emitProgress = (info) => {
      if (!onProgress || signal?.aborted) return;
      onProgress({
        targetCount: QUIZ_QUESTION_COUNT,
        ...info,
      });
    };

    emitProgress({
      stage: "analyzing",
      generatedCount: 0,
      latestType: "",
    });

    const sampledCues = sampleCuesForQuiz(cleanedCues);
    const transcript = sampledCues
      .map((c) => `[${formatSubtitleTime(c.from)}] ${c.content}`)
      .join("\n");

    const prompt = buildQuizPrompt({
      transcript,
      videoTitle,
      platform,
      trackLabel: track?.lanDoc || track?.lan || "",
      trackLang: track?.lan || "",
      targetLanguage: resolvedTarget,
      vocabTerms,
      avoidPrompts,
    });

    const scanner = createQuizStreamingScanner();
    let lastEmitTs = 0;

    const rawContent = await runWithLlmConcurrency(
      {
        apiCode: llmCfg.apiCode,
        maxConcurrency: llmCfg.maxConcurrency,
        signal,
      },
      () =>
        requestClassroomCompletion(llmCfg, prompt, {
          signal,
          temperature: 0.45,
          onDelta: onProgress
            ? (delta) => {
                const status = scanner.push(delta);
                const now = Date.now();
                if (!status.changed && now - lastEmitTs < 140) return;
                lastEmitTs = now;
                emitProgress({
                  stage: "streaming",
                  generatedCount: status.generatedCount,
                  latestType: status.latestType,
                });
              }
            : undefined,
        })
    );

    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const parsed = parseQuizJson(rawContent);
    const questions = normalizeQuizQuestions(parsed.questions || [], cleanedCues);
    if (questions.length === 0) {
      return {
        ok: false,
        error: t("classroom.quizErrNoQuestions"),
      };
    }

    const detectedLanguage = String(
      parsed.detectedLanguage || track?.lanDoc || track?.lan || ""
    ).trim();
    const ttsSource =
      mapSubtitleLangToTtsSource(track?.lan, track?.lanDoc) ||
      mapSubtitleLangToTtsSource("", detectedLanguage) ||
      (hasArabicScript(questions[0]?.quote || cleanedCues[0]?.content || "") ? "阿拉伯语" : "");

    const payload = {
      ok: true,
      fromCache: false,
      apiCode: llmCfg.apiCode,
      serviceName: llmCfg.serviceName,
      model: llmCfg.model,
      targetLanguage: resolvedTarget,
      detectedLanguage,
      ttsSource,
      themeSummary: String(parsed.themeSummary || "").trim(),
      questions,
      generatedAt: Date.now(),
    };

    setBoundedCacheEntry(quizCache, QUIZ_CACHE_LIMIT, cacheKey, payload);
    emitProgress({
      stage: "done",
      generatedCount: questions.length,
      latestType: "",
    });
    return payload;
  } catch (err) {
    if (signal?.aborted || err?.name === "AbortError") {
      return { ok: false, aborted: true, error: t("classroom.errCancelled") };
    }
    return {
      ok: false,
      error: err?.message || t("classroom.quizErrGenerateFailed"),
      needConfig: Boolean(err?.needConfig),
    };
  }
}

export function registerClassroomStreamHandler() {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== "ndt-classroom-stream") return;

    const controller = new AbortController();
    port.onDisconnect.addListener(() => {
      controller.abort();
    });

    port.onMessage.addListener(async (msg) => {
      if (!msg) return;
      const isVocab = msg.action === "extract classroom vocabulary";
      const isQuiz = msg.action === "generate classroom quiz";
      if (!isVocab && !isQuiz) return;

      const runner = isQuiz ? generateClassroomQuiz : extractClassroomVocabulary;
      const fallbackErr = isQuiz
        ? t("classroom.quizErrGenerateFailed")
        : t("classroom.toastExtractFailed");

      const res = await runner(msg.data || {}, {
        signal: controller.signal,
        onProgress(progress) {
          if (!controller.signal.aborted) {
            safePost(port, { type: "progress", progress });
          }
        },
      });
      if (controller.signal.aborted) return;
      if (res?.ok) {
        safePost(port, { type: "done", result: res });
      } else {
        safePost(port, {
          type: "error",
          error: res?.error || fallbackErr,
          needConfig: Boolean(res?.needConfig),
          aborted: Boolean(res?.aborted),
        });
      }
    });
  });
}
