import * as React from "react";
import { Icon } from "@blueprintjs/core";
import {
  fetchOpenAIModels,
  normalizeOpenAIBaseUrl,
  readApiErrorDetail,
  resolveChatCompletionsUrl,
} from "../shared/openaiUtils.js";
import { fetchOfficialModelsMetadata } from "../shared/officialModelMetrics.js";
import {
  fetchOpenAIChatWithNoThinking,
  stripThinkingTags,
} from "../shared/llmThinkingConfig.js";
import { useI18n } from "../shared/i18n/index.js";

export const TEST_PROBE_BY_LOCALE = {
  zh: { sourceText: "Hello, world!", destZhName: "中文(简体)", promptLang: "Simplified Chinese" },
  en: { sourceText: "你好，世界！", destZhName: "英语", promptLang: "English" },
  es: { sourceText: "Hello, world!", destZhName: "西班牙语", promptLang: "Spanish" },
  fr: { sourceText: "Hello, world!", destZhName: "法语", promptLang: "French" },
  de: { sourceText: "Hello, world!", destZhName: "德语", promptLang: "German" },
  ja: { sourceText: "Hello, world!", destZhName: "日语", promptLang: "Japanese" },
  ko: { sourceText: "Hello, world!", destZhName: "韩语", promptLang: "Korean" },
};

export function SecretKeyInput({ value, onChange, placeholder }) {
  const { t } = useI18n();
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="ndt-input-wrap">
      <input
        type={visible ? "text" : "password"}
        className="ndt-input is-mono has-right-tools"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="ndt-input-tools">
        {value && (
          <button
            type="button"
            className="ndt-icon-btn"
            title={t("settings.clearKey")}
            onClick={() => onChange("")}
          >
            <Icon icon="cross" size={12} />
          </button>
        )}
        <button
          type="button"
          className="ndt-icon-btn"
          title={visible ? t("settings.hideKey") : t("settings.showKey")}
          onClick={() => setVisible((v) => !v)}
        >
          <Icon icon={visible ? "eye-off" : "eye-open"} size={13} />
        </button>
      </div>
    </div>
  );
}

function formatUsd2(value) {
  if (!Number.isFinite(Number(value))) return "—";
  return `$${Number(value).toFixed(2)}`;
}

function formatDurationMs(ms) {
  const num = Number(ms);
  if (!Number.isFinite(num) || num < 0) return "—";
  if (num >= 1000) return `${(num / 1000).toFixed(2)}s`;
  return `${Math.round(num)}ms`;
}

function formatTps(tps) {
  const num = Number(tps);
  if (!Number.isFinite(num) || num <= 0) return "—";
  return `${num.toFixed(1)}t/s`;
}

function formatBucketHour(ts) {
  try {
    const date = new Date(ts * 1000);
    const hh = String(date.getHours()).padStart(2, "0");
    return `${hh}:00`;
  } catch {
    return "";
  }
}

function HealthStatusBars({ health, uptime, t }) {
  if (!health?.buckets?.length) {
    const uptimeText =
      uptime && Number.isFinite(Number(uptime.uptime))
        ? `Uptime ${(Number(uptime.uptime) * 100).toFixed(1)}%`
        : "";
    return (
      <span
        className="model-health-wrap is-empty"
        title={uptimeText || t("settings.modelHealthNoData")}
      >
        <span className="model-health-bars" aria-hidden="true">
          {Array.from({ length: 24 }, (_, idx) => (
            <span key={idx} className="model-health-bar is-empty" />
          ))}
        </span>
        <span className="model-health-rate">—</span>
      </span>
    );
  }

  const rateText =
    health.successRate !== null ? `${Math.round(health.successRate * 10) / 10}%` : "—";
  const latencyText = formatDurationMs(health.avgLatencyMs);
  const tpsText = formatTps(health.avgTps);
  let tooltip = t("settings.modelHealthTooltip", {
    rate: health.successRate !== null ? health.successRate.toFixed(1) : "—",
    latency: latencyText,
    tps: tpsText,
  });
  if (uptime && Number.isFinite(Number(uptime.uptime))) {
    tooltip += ` · Uptime ${(Number(uptime.uptime) * 100).toFixed(1)}%`;
  }

  const rateClass =
    health.successRate === null
      ? ""
      : health.successRate >= 95
        ? "is-ok"
        : health.successRate >= 80
          ? "is-warn"
          : "is-bad";

  return (
    <span className="model-health-wrap" title={tooltip}>
      <span className="model-health-bars" aria-hidden="true">
        {health.buckets.map((bucket) => {
          const hourLabel = formatBucketHour(bucket.ts);
          const bucketTitle =
            bucket.successRate !== null
              ? `${hourLabel} · ${bucket.successRate.toFixed(1)}%`
              : `${hourLabel} · —`;
          return (
            <span
              key={bucket.ts}
              className={`model-health-bar is-${bucket.status}`}
              title={bucketTitle}
            />
          );
        })}
      </span>
      <span className={`model-health-rate ${rateClass}`}>{rateText}</span>
    </span>
  );
}

function getPriceTierClass(pricing) {
  if (!pricing) return "";
  const raw = pricing.kind === "request" ? pricing.requestUsd : pricing.inputUsd;
  const num = Number(raw);
  if (!Number.isFinite(num)) return "";
  const rounded = Math.round(num * 100) / 100;
  if (rounded <= 0.01) return "is-price-green";
  if (rounded < 0.1) return "is-price-blue";
  if (rounded < 2) return "is-price-orange";
  return "is-price-red";
}

function ModelPricingSnippet({ pricing, t }) {
  if (!pricing) {
    return <span className="model-price-muted">{t("settings.modelPriceUnavailable")}</span>;
  }

  const tierClass = getPriceTierClass(pricing);

  if (pricing.kind === "request") {
    return (
      <span className="model-price-group">
        <span className={`model-price-text ${tierClass}`}>
          {t("settings.modelPricePerRequest")} <strong>{formatUsd2(pricing.requestUsd)}</strong>
        </span>
      </span>
    );
  }

  return (
    <span className="model-price-group">
      <span className={`model-price-text ${tierClass}`}>
        {t("settings.modelPriceInput")} <strong>{formatUsd2(pricing.inputUsd)}</strong>
        <span className="model-price-sep">·</span>
        {t("settings.modelPriceOutput")} <strong>{formatUsd2(pricing.outputUsd)}</strong>
        <span className="model-price-unit">/1M</span>
      </span>
    </span>
  );
}

export function ModelSelectorDropdown({
  baseUrl,
  apiKey,
  model,
  onSelectModel,
  showRichMetrics = false,
  richMetadata = null,
  onRichMetadataLoaded = null,
}) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [models, setModels] = React.useState([]);
  const [fetchError, setFetchError] = React.useState("");
  const [previewNotice, setPreviewNotice] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [manualModel, setManualModel] = React.useState("");

  const rootRef = React.useRef(null);
  const abortRef = React.useRef(null);
  const lastSignatureRef = React.useRef("");

  const signature = `${baseUrl || ""}__${apiKey || ""}`;
  React.useEffect(() => {
    if (lastSignatureRef.current !== signature) {
      lastSignatureRef.current = signature;
      setModels([]);
      setFetchError("");
      setPreviewNotice("");
    }
  }, [signature]);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen]);

  const loadModels = React.useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setFetchError("");
    setPreviewNotice("");
    try {
      if (!showRichMetrics) {
        const list = await fetchOpenAIModels(baseUrl, apiKey, controller.signal);
        if (controller.signal.aborted) return;
        setModels(list);
        if (!list.length) {
          setFetchError(t("settings.modelEmptyListError"));
        }
        return;
      }

      const [modelsOutcome, metaOutcome] = await Promise.allSettled([
        fetchOpenAIModels(baseUrl, apiKey, controller.signal),
        fetchOfficialModelsMetadata({
          baseUrl,
          apiKey,
          signal: controller.signal,
        }),
      ]);

      if (controller.signal.aborted) return;

      const meta = metaOutcome.status === "fulfilled" ? metaOutcome.value : null;
      if (meta && onRichMetadataLoaded) {
        onRichMetadataLoaded(meta);
      }

      if (modelsOutcome.status === "fulfilled") {
        const list = modelsOutcome.value;
        setModels(list);
        if (!list.length) {
          setFetchError(t("settings.modelEmptyListError"));
        }
        const missingMetaIds = list.filter((id) => !meta?.byModel?.[id]?.health);
        if (missingMetaIds.length > 0 && list.length > 0) {
          fetchOfficialModelsMetadata({
            baseUrl,
            apiKey,
            modelIds: list,
            signal: controller.signal,
          })
            .then((enriched) => {
              if (!controller.signal.aborted && enriched && onRichMetadataLoaded) {
                onRichMetadataLoaded(enriched);
              }
            })
            .catch(() => {});
        }
        return;
      }

      const err = modelsOutcome.reason;
      if (err?.name === "AbortError") return;

      const trimmedKey = String(apiKey || "").trim();
      const publicList = (meta?.pricingModelNames || [])
        .slice()
        .sort((a, b) => a.localeCompare(b));
      if (!trimmedKey && publicList.length > 0) {
        setModels(publicList);
        setPreviewNotice(t("settings.modelPublicPreviewHint"));
      } else {
        setFetchError(err?.message || t("settings.modelFetchFail"));
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      setFetchError(err?.message || t("settings.modelFetchFail"));
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [baseUrl, apiKey, showRichMetrics, onRichMetadataLoaded, t]);

  const handleToggleOpen = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      setSearch("");
      setManualModel(model || "");
      loadModels();
    } else {
      abortRef.current?.abort();
    }
  };

  const filteredModels = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return models;
    return models.filter((id) => id.toLowerCase().includes(q));
  }, [models, search]);

  return (
    <div className="model-dropdown" ref={rootRef}>
      <button
        type="button"
        className={`model-dropdown-trigger ${isOpen ? "is-open" : ""}`}
        aria-expanded={isOpen}
        onClick={handleToggleOpen}
      >
        <span className={`model-dropdown-value ${model ? "" : "is-placeholder"}`}>
          {model || t("settings.modelDropdownPlaceholder")}
        </span>
        <span className="model-dropdown-right">
          {loading && <Icon icon="refresh" size={12} className="ndt-spin" />}
          <Icon icon={isOpen ? "chevron-up" : "chevron-down"} size={13} />
        </span>
      </button>

      {isOpen && (
        <div className={`model-popover ${showRichMetrics ? "is-rich" : ""}`} role="listbox">
          <div className="model-popover-search">
            <Icon icon="search" size={12} />
            <input
              type="text"
              value={search}
              placeholder={t("settings.modelFilterPlaceholder")}
              autoFocus
              onChange={(e) => setSearch(e.target.value)}
            />
            <button
              type="button"
              className="ndt-icon-btn"
              title={t("settings.modelRefreshTitle")}
              onClick={loadModels}
            >
              <Icon icon="refresh" size={12} className={loading ? "ndt-spin" : ""} />
            </button>
          </div>

          {loading && (
            <div className="model-popover-status is-loading">
              <span>{t("settings.modelLoading")}</span>
            </div>
          )}

          {!loading && previewNotice && (
            <div className="model-popover-status is-info">
              <span>{previewNotice}</span>
            </div>
          )}

          {!loading && fetchError && (
            <div className="model-popover-status is-error">
              <span style={{ minWidth: 0, wordBreak: "break-word" }}>{fetchError}</span>
              <button
                type="button"
                className="ndt-btn is-compact"
                onClick={loadModels}
              >
                {t("common.retry")}
              </button>
            </div>
          )}

          <div className={`model-popover-list ${showRichMetrics ? "is-rich" : ""}`}>
            {filteredModels.length > 0 ? (
              filteredModels.map((id) => {
                const selected = id === model;
                const info = showRichMetrics ? richMetadata?.byModel?.[id] : null;
                if (!showRichMetrics) {
                  return (
                    <button
                      key={id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`model-option ${selected ? "is-selected" : ""}`}
                      onClick={() => {
                        onSelectModel(id);
                        setIsOpen(false);
                      }}
                    >
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{id}</span>
                      {selected && <Icon icon="tick" size={12} />}
                    </button>
                  );
                }

                const latencyMs = info?.health?.avgLatencyMs;
                const tps = info?.health?.avgTps;
                const hasPerfSub = Number.isFinite(latencyMs) || Number.isFinite(tps);

                return (
                  <button
                    key={id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`model-option is-rich ${selected ? "is-selected" : ""}`}
                    onClick={() => {
                      onSelectModel(id);
                      setIsOpen(false);
                    }}
                  >
                    <div className="model-option-top">
                      <span className="model-option-name-wrap">
                        <span className="model-option-name" title={info?.description || id}>
                          {id}
                        </span>
                        {selected && <Icon icon="tick" size={12} className="model-option-tick" />}
                      </span>
                      <HealthStatusBars health={info?.health} uptime={info?.uptime} t={t} />
                    </div>
                    <div className="model-option-bottom">
                      <ModelPricingSnippet pricing={info?.pricing} t={t} />
                      {hasPerfSub && (
                        <span className="model-perf-sub">
                          {Number.isFinite(latencyMs) && <span>{formatDurationMs(latencyMs)}</span>}
                          {Number.isFinite(latencyMs) && Number.isFinite(tps) && <span>·</span>}
                          {Number.isFinite(tps) && <span>{formatTps(tps)}</span>}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            ) : (
              !loading &&
              !fetchError && <div className="model-empty-hint">{t("settings.modelNoMatch")}</div>
            )}
          </div>

          <form
            className="model-manual-row"
            onSubmit={(e) => {
              e.preventDefault();
              const next = manualModel.trim();
              if (!next) return;
              onSelectModel(next);
              setIsOpen(false);
            }}
          >
            <input
              type="text"
              value={manualModel}
              placeholder={t("settings.modelManualPlaceholder")}
              onChange={(e) => setManualModel(e.target.value)}
            />
            <button
              type="submit"
              className="ndt-btn is-compact"
              disabled={!manualModel.trim()}
            >
              {t("common.confirm")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function OfficialModelSummaryBar({ model, metadata, perfDetail, t }) {
  const info = model ? metadata?.byModel?.[model] : null;
  if (!model || (!info?.pricing && !info?.health && !perfDetail)) return null;

  const latencyMs = perfDetail?.avgLatencyMs ?? info?.health?.avgLatencyMs;
  const ttftMs = perfDetail?.avgTtftMs;
  const tps = perfDetail?.avgTps ?? info?.health?.avgTps;

  return (
    <div className="official-model-meta-bar">
      <div className="official-model-meta-left">
        <ModelPricingSnippet pricing={info?.pricing} t={t} />
      </div>
      <div className="official-model-meta-right">
        {Number.isFinite(ttftMs) && (
          <span className="official-model-stat">
            {t("settings.modelTtftLabel", { ttft: formatDurationMs(ttftMs) })}
          </span>
        )}
        {Number.isFinite(latencyMs) && (
          <span className="official-model-stat">
            {t("settings.modelLatencyLabel", { latency: formatDurationMs(latencyMs) })}
          </span>
        )}
        {Number.isFinite(tps) && <span className="official-model-stat">{formatTps(tps)}</span>}
        <HealthStatusBars health={info?.health} uptime={info?.uptime} t={t} />
      </div>
    </div>
  );
}

export async function runOpenAIConnectionTest({ baseUrl, apiKey, model, requireKey, locale, t }) {
  const cleanedBase = normalizeOpenAIBaseUrl(baseUrl);
  if (!cleanedBase) {
    throw new Error(t("settings.testNeedBaseUrl"));
  }
  if (requireKey && !String(apiKey || "").trim()) {
    throw new Error(t("settings.testNeedApiKey"));
  }
  const trimmedModel = String(model || "").trim();
  if (!trimmedModel) {
    throw new Error(t("settings.testNeedModel"));
  }

  const probe = TEST_PROBE_BY_LOCALE[locale] || TEST_PROBE_BY_LOCALE.en;
  const endpoint = resolveChatCompletionsUrl(cleanedBase);
  const headers = { "Content-Type": "application/json" };
  if (String(apiKey || "").trim()) {
    headers.Authorization = `Bearer ${String(apiKey).trim()}`;
  }

  const startedAt = performance.now();
  const { response: res } = await fetchOpenAIChatWithNoThinking({
    endpoint,
    headers,
    body: {
      model: trimmedModel,
      messages: [
        {
          role: "user",
          content: `Translate to ${probe.promptLang} only: ${probe.sourceText}`,
        },
      ],
    },
  });
  if (!res.ok) {
    throw new Error(await readApiErrorDetail(res));
  }
  const json = await res.json();
  const output = stripThinkingTags(json?.choices?.[0]?.message?.content || "");
  if (!output) {
    throw new Error(t("settings.testEmptyOutput"));
  }
  const ms = Math.round(performance.now() - startedAt);
  return { ms, output };
}
