import "../shared/utils/setupIcons.js";
import * as React from "react";
import { createRoot } from "react-dom/client";
import pick from "lodash/pick";
import { Classes, Icon } from "@blueprintjs/core";
import { y as InteractionModeEngine } from "../shared/utils/InteractionModeEngine.js";
import { A as useStorage } from "../shared/hooks/useStorage.js";
import { A as useDarkMode } from "../shared/hooks/useDarkMode.js";
import { g2 as defaultOptions } from "../shared/constants/defaults.js";
import {
  OFFICIAL_LLM_BASE_URL,
  OFFICIAL_LLM_ID,
  OFFICIAL_LLM_PORTAL_URL,
  fetchOfficialQuotaRmb,
  formatQuotaRmb,
} from "../shared/openaiUtils.js";
import {
  fetchOfficialModelPerfDetail,
  fetchOfficialModelsMetadata,
} from "../shared/officialModelMetrics.js";
import {
  ModelSelectorDropdown,
  OfficialModelSummaryBar,
  SecretKeyInput,
  runOpenAIConnectionTest,
} from "../components/ModelSelectorDropdown.jsx";
import { UiLanguageSelect } from "../components/UiLanguageSelect.jsx";
import {
  UI_LOCALE_TO_BCP47,
  UI_LOCALE_TO_TARGET_LANG,
  getDefaultTargetLanguagesForLocale,
  useI18n,
} from "../shared/i18n/index.js";

if (typeof document !== "undefined") {
  new InteractionModeEngine(document.documentElement, Classes.FOCUS_DISABLED).start();
}

const extApi = typeof browser !== "undefined" ? browser : chrome;

const TOTAL_STEPS = 4;

const WELCOME_STORAGE_DEFAULTS = pick(defaultOptions, [
  "darkMode",
  "onboardingCompleted",
  "destination",
  "secondDestination",
  "pageTrsDest",
  "recentUseLangTo",
  "pageTrsApi",
  "selectedAPIs",
  "officialLLMBaseUrl",
  "officialLLMKey",
  "officialLLMModel",
]);

const AUTO_DESTINATIONS = new Set(
  Object.values(UI_LOCALE_TO_TARGET_LANG).map((item) => item.destination)
);

async function hasAllUrlsPermission() {
  if (!extApi.permissions?.contains) return true;
  try {
    return await extApi.permissions.contains({ origins: ["<all_urls>"] });
  } catch {
    return true;
  }
}

function getOnboardingImageUrl(locale, key) {
  const prefix = locale === "zh" ? "cn" : "en";
  return extApi.runtime.getURL(`onboarding/${prefix}-${key}.jpg`);
}

function WelcomeApp() {
  useDarkMode();
  const { locale, t, getLanguageName } = useI18n();
  const [settings, updateStorage] = useStorage(WELCOME_STORAGE_DEFAULTS);

  const [step, setStep] = React.useState(0); // 0..3
  const [lightbox, setLightbox] = React.useState(null);
  const [syncToast, setSyncToast] = React.useState("");

  // Firefox <all_urls> host permission state
  const [needsHostPerm, setNeedsHostPerm] = React.useState(false);
  const [grantingPerm, setGrantingPerm] = React.useState(false);
  const [permJustGranted, setPermJustGranted] = React.useState(false);

  // Step 4 compact Community Sponsor state
  const [officialQuota, setOfficialQuota] = React.useState({
    loading: false,
    data: null,
    error: "",
  });
  const [officialModelsMeta, setOfficialModelsMeta] = React.useState(null);
  const [officialPerfDetail, setOfficialPerfDetail] = React.useState(null);
  const [setAsDefault, setSetAsDefault] = React.useState(true);
  const [testState, setTestState] = React.useState({
    loading: false,
    ok: false,
    message: "",
  });

  const syncToastTimerRef = React.useRef(null);
  const quotaAbortRef = React.useRef(null);

  const officialBaseUrl =
    String(settings?.officialLLMBaseUrl || "").trim() || OFFICIAL_LLM_BASE_URL;
  const officialKey = String(settings?.officialLLMKey || "").trim();
  const officialModel = String(settings?.officialLLMModel || "").trim();

  React.useEffect(() => {
    document.title = t("onboarding.pageTitle");
    document.documentElement.lang = UI_LOCALE_TO_BCP47[locale] || "en";
  }, [locale, t]);

  React.useEffect(() => {
    let active = true;
    hasAllUrlsPermission().then((granted) => {
      if (active) setNeedsHostPerm(!granted);
    });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!lightbox) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightbox]);

  React.useEffect(() => {
    return () => {
      if (syncToastTimerRef.current) clearTimeout(syncToastTimerRef.current);
      quotaAbortRef.current?.abort();
    };
  }, []);

  const refreshOfficialQuota = React.useCallback(
    async (keyOverride) => {
      const targetKey = String(keyOverride ?? officialKey).trim();
      quotaAbortRef.current?.abort();
      if (!targetKey) {
        setOfficialQuota({ loading: false, data: null, error: "" });
        return;
      }
      const controller = new AbortController();
      quotaAbortRef.current = controller;
      setOfficialQuota((prev) => ({ ...prev, loading: true, error: "" }));
      try {
        const data = await fetchOfficialQuotaRmb({
          baseUrl: officialBaseUrl,
          apiKey: targetKey,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setOfficialQuota({ loading: false, data, error: "" });
        }
      } catch (err) {
        if (!controller.signal.aborted && err?.name !== "AbortError") {
          setOfficialQuota({
            loading: false,
            data: null,
            error: err?.message || t("error.unknown"),
          });
        }
      }
    },
    [officialBaseUrl, officialKey, t]
  );

  // Auto-check quota when on Step 4 and key is present
  React.useEffect(() => {
    if (step !== 3) return undefined;
    if (!officialKey) {
      setOfficialQuota({ loading: false, data: null, error: "" });
      return undefined;
    }
    const timer = window.setTimeout(() => {
      refreshOfficialQuota(officialKey);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [step, officialKey, refreshOfficialQuota]);

  // Fetch selected model perf summary when on Step 4
  React.useEffect(() => {
    if (step !== 3 || !officialModel) {
      setOfficialPerfDetail(null);
      return undefined;
    }
    const controller = new AbortController();
    let active = true;

    const loadSummary = async () => {
      let meta = officialModelsMeta;
      if (!meta?.byModel?.[officialModel]) {
        try {
          meta = await fetchOfficialModelsMetadata({
            baseUrl: officialBaseUrl,
            apiKey: officialKey,
            modelIds: [officialModel],
            signal: controller.signal,
          });
          if (active && meta) setOfficialModelsMeta(meta);
        } catch {
          // ignore
        }
      }
      const group = meta?.byModel?.[officialModel]?.group || "default";
      try {
        const detail = await fetchOfficialModelPerfDetail({
          baseUrl: officialBaseUrl,
          apiKey: officialKey,
          model: officialModel,
          group,
          signal: controller.signal,
        });
        if (active) setOfficialPerfDetail(detail);
      } catch {
        if (active) setOfficialPerfDetail(null);
      }
    };

    loadSummary();
    return () => {
      active = false;
      controller.abort();
    };
  }, [step, officialBaseUrl, officialKey, officialModel, officialModelsMeta]);

  const showTargetSyncToast = React.useCallback((message) => {
    setSyncToast(message);
    if (syncToastTimerRef.current) clearTimeout(syncToastTimerRef.current);
    syncToastTimerRef.current = window.setTimeout(() => {
      setSyncToast("");
    }, 3200);
  }, []);

  const handleUiLocaleChange = React.useCallback(
    (nextLocale) => {
      if (!settings) return;
      const currentDest = settings.destination || "";
      const currentPageDest = settings.pageTrsDest?.[0] || "";
      const nextTarget = getDefaultTargetLanguagesForLocale(nextLocale);

      const canSyncDest = !currentDest || AUTO_DESTINATIONS.has(currentDest);
      const canSyncPageDest = !currentPageDest || AUTO_DESTINATIONS.has(currentPageDest);

      if (canSyncDest || canSyncPageDest) {
        const patch = {};
        if (canSyncDest) {
          patch.destination = nextTarget.destination;
          patch.secondDestination = nextTarget.secondDestination;
          patch.recentUseLangTo = [nextTarget.destination];
        }
        if (canSyncPageDest) {
          patch.pageTrsDest = [nextTarget.destination];
        }
        updateStorage(patch);
        showTargetSyncToast(
          t("onboarding.targetSyncedToast", {
            lang: getLanguageName(nextTarget.destination),
          })
        );
      }
    },
    [settings, updateStorage, getLanguageName, showTargetSyncToast, t]
  );

  const handleGrantHostPermission = async () => {
    if (!extApi.permissions?.request) return;
    setGrantingPerm(true);
    try {
      const granted = await extApi.permissions.request({ origins: ["<all_urls>"] });
      if (granted) {
        setNeedsHostPerm(false);
        setPermJustGranted(true);
      }
    } catch {
      // user cancelled
    } finally {
      setGrantingPerm(false);
    }
  };

  const applySponsorDefaultIfNeeded = React.useCallback(() => {
    const patch = { onboardingCompleted: true };
    if (officialKey && officialModel && setAsDefault) {
      const prevSelected = Array.isArray(settings?.selectedAPIs)
        ? settings.selectedAPIs
        : defaultOptions.selectedAPIs;
      patch.pageTrsApi = OFFICIAL_LLM_ID;
      patch.selectedAPIs = prevSelected.includes(OFFICIAL_LLM_ID)
        ? prevSelected
        : [OFFICIAL_LLM_ID, ...prevSelected];
    }
    updateStorage(patch);
    return patch;
  }, [officialKey, officialModel, setAsDefault, settings?.selectedAPIs, updateStorage]);

  const navigateToSettings = React.useCallback(
    (applyDefault = false) => {
      const patch = applyDefault
        ? applySponsorDefaultIfNeeded()
        : { onboardingCompleted: true };
      if (!applyDefault) {
        updateStorage(patch);
      }
      const targetUrl = extApi.runtime.getURL("settings.html");
      // Ensure storage write is queued before navigating away
      Promise.resolve(extApi.storage?.local?.set?.(patch))
        .catch(() => {})
        .finally(() => {
          window.location.href = targetUrl;
        });
    },
    [applySponsorDefaultIfNeeded, updateStorage]
  );

  const handleRunTest = async () => {
    setTestState({ loading: true, ok: false, message: "" });
    try {
      const { ms, output } = await runOpenAIConnectionTest({
        baseUrl: officialBaseUrl,
        apiKey: officialKey,
        model: officialModel,
        requireKey: true,
        locale,
        t,
      });
      applySponsorDefaultIfNeeded();
      setTestState({
        loading: false,
        ok: true,
        message: t("settings.testSuccess", { ms, output: output.slice(0, 60) }),
      });
      refreshOfficialQuota(officialKey);
    } catch (err) {
      setTestState({
        loading: false,
        ok: false,
        message: err?.message || t("settings.testFail"),
      });
    }
  };

  const stepLabels = [
    t("onboarding.stepLabel1"),
    t("onboarding.stepLabel2"),
    t("onboarding.stepLabel3"),
    t("onboarding.stepLabel4"),
  ];

  const renderStep1 = () => {
    const imgSrc = getOnboardingImageUrl(locale, "bilingual");
    return (
      <div className="ndt-hero-split">
        <div>
          <span className="ndt-welcome-badge">
            <Icon icon="translate" size={12} />
            <span>{t("onboarding.s1Badge")}</span>
          </span>
          <h1 className="ndt-welcome-title">{t("onboarding.s1Title")}</h1>
          <p className="ndt-welcome-desc">{t("onboarding.s1Desc")}</p>

          <div className="ndt-hero-points">
            <div className="ndt-hero-point">
              <span className="ndt-hero-point-icon">
                <Icon icon="comparison" size={15} />
              </span>
              <div>
                <div className="ndt-hero-point-title">{t("onboarding.s1Point1Title")}</div>
                <div className="ndt-hero-point-desc">{t("onboarding.s1Point1Desc")}</div>
              </div>
            </div>

            <div className="ndt-hero-point">
              <span className="ndt-hero-point-icon">
                <Icon icon="flash" size={15} />
              </span>
              <div>
                <div className="ndt-hero-point-title">{t("onboarding.s1Point2Title")}</div>
                <div className="ndt-hero-point-desc">{t("onboarding.s1Point2Desc")}</div>
              </div>
            </div>

            <div className="ndt-hero-point">
              <span className="ndt-hero-point-icon">
                <Icon icon="pin" size={15} />
              </span>
              <div>
                <div className="ndt-hero-point-title">{t("onboarding.s1Point3Title")}</div>
                <div className="ndt-hero-point-desc">{t("onboarding.s1Point3Desc")}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="ndt-media-col">
          <button
            type="button"
            className="ndt-shot-card"
            onClick={() =>
              setLightbox({
                src: imgSrc,
                alt: t("onboarding.s1ImgAlt"),
                caption: t("onboarding.s1ImgCaption"),
              })
            }
            aria-label={t("onboarding.zoomHint")}
          >
            <img src={imgSrc} alt={t("onboarding.s1ImgAlt")} />
            <span className="ndt-shot-zoom-pill">
              <Icon icon="zoom-in" size={12} />
              <span>{t("onboarding.zoomHint")}</span>
            </span>
          </button>
          <div className="ndt-shot-caption">{t("onboarding.s1ImgCaption")}</div>
        </div>
      </div>
    );
  };

  const renderStep2 = () => {
    const mainImgSrc = getOnboardingImageUrl(locale, "classroom");
    const toolbarImgSrc = getOnboardingImageUrl(locale, "video-toolbar");

    return (
      <div className="ndt-hero-split">
        <div>
          <span className="ndt-welcome-badge is-warm">
            <Icon icon="learning" size={12} />
            <span>{t("onboarding.s2Badge")}</span>
          </span>
          <h1 className="ndt-welcome-title">{t("onboarding.s2Title")}</h1>
          <p className="ndt-welcome-desc">{t("onboarding.s2Desc")}</p>

          <div className="ndt-hero-points">
            <div className="ndt-hero-point">
              <span className="ndt-hero-point-icon">
                <Icon icon="book" size={15} />
              </span>
              <div>
                <div className="ndt-hero-point-title">{t("onboarding.s2Point1Title")}</div>
                <div className="ndt-hero-point-desc">{t("onboarding.s2Point1Desc")}</div>
              </div>
            </div>

            <div className="ndt-hero-point">
              <span className="ndt-hero-point-icon">
                <Icon icon="endorsed" size={15} />
              </span>
              <div>
                <div className="ndt-hero-point-title">{t("onboarding.s2Point2Title")}</div>
                <div className="ndt-hero-point-desc">{t("onboarding.s2Point2Desc")}</div>
              </div>
            </div>

            <div className="ndt-hero-point">
              <span className="ndt-hero-point-icon">
                <Icon icon="step-forward" size={15} />
              </span>
              <div>
                <div className="ndt-hero-point-title">{t("onboarding.s2Point3Title")}</div>
                <div className="ndt-hero-point-desc">{t("onboarding.s2Point3Desc")}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="ndt-media-col">
          <button
            type="button"
            className="ndt-shot-card"
            onClick={() =>
              setLightbox({
                src: mainImgSrc,
                alt: t("onboarding.s2MainImgAlt"),
                caption: t("onboarding.s2MainImgAlt"),
              })
            }
            aria-label={t("onboarding.zoomHint")}
          >
            <img src={mainImgSrc} alt={t("onboarding.s2MainImgAlt")} />
            <span className="ndt-shot-zoom-pill">
              <Icon icon="zoom-in" size={12} />
              <span>{t("onboarding.zoomHint")}</span>
            </span>
          </button>

          <div className="ndt-toolbar-callout">
            <div className="ndt-toolbar-callout-meta">
              <span className="ndt-toolbar-callout-badge">
                <Icon icon="hand-right" size={11} />
                <span>{t("onboarding.s2ToolbarBadge")}</span>
              </span>
              <p className="ndt-toolbar-callout-hint">{t("onboarding.s2ToolbarHint")}</p>
            </div>

            <button
              type="button"
              className="ndt-toolbar-thumb"
              onClick={() =>
                setLightbox({
                  src: toolbarImgSrc,
                  alt: t("onboarding.s2ToolbarImgAlt"),
                  caption: t("onboarding.s2ToolbarHint"),
                })
              }
              aria-label={t("onboarding.zoomHint")}
              title={t("onboarding.zoomHint")}
            >
              <img src={toolbarImgSrc} alt={t("onboarding.s2ToolbarImgAlt")} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderStep3 = () => (
    <div>
      <div className="ndt-step3-header">
        <span className="ndt-welcome-badge">
          <Icon icon="grid-view" size={12} />
          <span>{t("onboarding.s3Badge")}</span>
        </span>
        <h1 className="ndt-welcome-title">{t("onboarding.s3Title")}</h1>
        <p className="ndt-welcome-desc">{t("onboarding.s3Desc")}</p>
      </div>

      <div className="ndt-mini-grid">
        <article className="ndt-mini-card">
          <div className="ndt-mini-card-top">
            <span className="ndt-mini-card-icon is-blue">
              <Icon icon="highlight" size={18} />
            </span>
            <span className="ndt-mini-card-tag">{t("onboarding.s3Card1Tag")}</span>
          </div>
          <h2 className="ndt-mini-card-title">{t("onboarding.s3Card1Title")}</h2>
          <p className="ndt-mini-card-desc">{t("onboarding.s3Card1Desc")}</p>
        </article>

        <article className="ndt-mini-card">
          <div className="ndt-mini-card-top">
            <span className="ndt-mini-card-icon is-orange">
              <Icon icon="star" size={18} />
            </span>
            <span className="ndt-mini-card-tag">{t("onboarding.s3Card2Tag")}</span>
          </div>
          <h2 className="ndt-mini-card-title">{t("onboarding.s3Card2Title")}</h2>
          <p className="ndt-mini-card-desc">{t("onboarding.s3Card2Desc")}</p>
        </article>

        <article className="ndt-mini-card">
          <div className="ndt-mini-card-top">
            <span className="ndt-mini-card-icon is-green">
              <Icon icon="lightning" size={18} />
            </span>
            <span className="ndt-mini-card-tag">{t("onboarding.s3Card3Tag")}</span>
          </div>
          <h2 className="ndt-mini-card-title">{t("onboarding.s3Card3Title")}</h2>
          <p className="ndt-mini-card-desc">{t("onboarding.s3Card3Desc")}</p>
        </article>

        <article className="ndt-mini-card">
          <div className="ndt-mini-card-top">
            <span className="ndt-mini-card-icon is-purple">
              <Icon icon="heart" size={18} />
            </span>
            <span className="ndt-mini-card-tag">{t("onboarding.s3Card4Tag")}</span>
          </div>
          <h2 className="ndt-mini-card-title">{t("onboarding.s3Card4Title")}</h2>
          <p className="ndt-mini-card-desc">{t("onboarding.s3Card4Desc")}</p>
        </article>
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className="ndt-sponsor-compact">
      <div className="ndt-sponsor-header">
        <div className="ndt-sponsor-header-copy">
          <span className="ndt-welcome-badge is-warm">
            <Icon icon="key" size={12} />
            <span>{t("onboarding.s4Badge")}</span>
          </span>
          <h1 className="ndt-welcome-title">{t("onboarding.s4Title")}</h1>
          <p className="ndt-welcome-desc">{t("onboarding.s4Desc")}</p>
        </div>

        <div className="ndt-sponsor-header-actions">
          {officialQuota.data && (
            <button
              type="button"
              className={`official-quota-pill ${
                !officialQuota.data.unlimitedQuota && officialQuota.data.rmb <= 0
                  ? "is-empty"
                  : ""
              }`}
              onClick={() => refreshOfficialQuota()}
              disabled={officialQuota.loading}
              title={
                officialQuota.data.unlimitedQuota
                  ? t("settings.quotaUnlimitedTooltip")
                  : t("settings.quotaLimitedTooltip", {
                      total: officialQuota.data.totalAvailable.toLocaleString(),
                      rate: officialQuota.data.usdExchangeRate,
                    })
              }
            >
              <span className="official-quota-label">{t("settings.quotaLabel")}</span>
              <span className="official-quota-value">
                {officialQuota.data.unlimitedQuota
                  ? t("settings.quotaUnlimited")
                  : formatQuotaRmb(officialQuota.data.rmb)}
              </span>
            </button>
          )}
          <a
            className="ndt-sponsor-get-btn"
            href={OFFICIAL_LLM_PORTAL_URL}
            target="_blank"
            rel="noreferrer"
          >
            <Icon icon="key" size={13} />
            <span>{t("onboarding.s4GetKeyBtn")}</span>
            <Icon icon="share" size={11} />
          </a>
        </div>
      </div>

      <div className="ndt-sponsor-card">
        <div className="ndt-sponsor-field">
          <div className="ndt-sponsor-field-head">
            <label className="field-title">API Key</label>
            {officialQuota.loading && (
              <span className="ndt-key-status is-loading">
                <Icon icon="refresh" size={12} className="ndt-spin" />
                <span>{t("onboarding.s4CheckingKey")}</span>
              </span>
            )}
            {!officialQuota.loading && officialQuota.data && (
              <span className="ndt-key-status is-ok">
                <Icon icon="tick-circle" size={12} />
                <span>{t("settings.statusReady")}</span>
              </span>
            )}
            {!officialQuota.loading && officialQuota.error && (
              <span className="ndt-key-status is-err">
                <Icon icon="warning-sign" size={12} />
                <span>{t("onboarding.s4KeyInvalid", { msg: officialQuota.error })}</span>
              </span>
            )}
          </div>
          <SecretKeyInput
            value={officialKey}
            placeholder={t("onboarding.s4KeyPlaceholder")}
            onChange={(val) => {
              setTestState({ loading: false, ok: false, message: "" });
              updateStorage({ officialLLMKey: val.trim() });
            }}
          />
        </div>

        <div className="ndt-sponsor-field">
          <div className="ndt-sponsor-field-head">
            <label className="field-title">{t("settings.modelLabel")}</label>
          </div>
          <div className="model-test-row">
            <ModelSelectorDropdown
              baseUrl={officialBaseUrl}
              apiKey={officialKey}
              model={officialModel}
              onSelectModel={(nextModel) => {
                setTestState({ loading: false, ok: false, message: "" });
                updateStorage({ officialLLMModel: nextModel });
              }}
              showRichMetrics
              richMetadata={officialModelsMeta}
              onRichMetadataLoaded={setOfficialModelsMeta}
            />
            <button
              type="button"
              className="ndt-btn is-primary model-test-btn"
              disabled={testState.loading}
              onClick={handleRunTest}
            >
              <Icon
                icon={testState.loading ? "refresh" : "flash"}
                size={13}
                className={testState.loading ? "ndt-spin" : ""}
              />
              <span>
                {testState.loading ? t("settings.testing") : t("settings.testConnection")}
              </span>
            </button>
          </div>

          <OfficialModelSummaryBar
            model={officialModel}
            metadata={officialModelsMeta}
            perfDetail={officialPerfDetail}
            t={t}
          />

          {testState.message && (
            <div className={`ndt-sponsor-test-msg ${testState.ok ? "is-ok" : "is-err"}`}>
              <Icon icon={testState.ok ? "tick-circle" : "error"} size={13} />
              <span>{testState.message}</span>
            </div>
          )}
        </div>

        <label className="ndt-check-label">
          <input
            type="checkbox"
            checked={setAsDefault}
            onChange={(e) => setSetAsDefault(e.target.checked)}
          />
          <span>{t("onboarding.s4SetDefaultCheck")}</span>
        </label>
      </div>

      <div className="ndt-sponsor-foot-note">
        <span>{t("onboarding.s4SkipNotice")}</span>
      </div>
    </div>
  );

  return (
    <div className="ndt-welcome-page">
      <header className="ndt-welcome-topbar">
        <div className="ndt-welcome-topbar-inner">
          <div className="ndt-welcome-brand">
            <span className="ndt-app-logo">
              <img src={extApi.runtime.getURL("logodark.png")} alt="" />
            </span>
            <span className="ndt-welcome-brand-name">{t("app.name")}</span>
            <span className="ndt-welcome-brand-pill">{t("onboarding.topbarSubtitle")}</span>
          </div>

          <nav className="ndt-welcome-stepper" aria-label={t("onboarding.stepNavAria")}>
            {stepLabels.map((label, idx) => (
              <button
                key={label}
                type="button"
                className={`ndt-welcome-step-btn ${
                  step === idx ? "is-active" : idx < step ? "is-done" : ""
                }`}
                onClick={() => setStep(idx)}
                aria-current={step === idx ? "step" : undefined}
              >
                <span className="ndt-welcome-step-num">
                  {idx < step ? <Icon icon="tick" size={10} /> : idx + 1}
                </span>
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="ndt-welcome-topbar-right">
            <UiLanguageSelect onChangeLocale={handleUiLocaleChange} />
            <button
              type="button"
              className="ndt-welcome-skip-top"
              onClick={() => navigateToSettings(false)}
            >
              {t("onboarding.skipBtn")}
            </button>
          </div>
        </div>
      </header>

      {(needsHostPerm || permJustGranted || syncToast) && (
        <div className="ndt-welcome-banners">
          {needsHostPerm && (
            <div className="ndt-welcome-perm-banner">
              <div className="ndt-welcome-perm-left">
                <Icon icon="shield" size={16} />
                <span>{t("onboarding.firefoxPermBanner")}</span>
              </div>
              <button
                type="button"
                className="ndt-w-btn is-primary"
                disabled={grantingPerm}
                onClick={handleGrantHostPermission}
              >
                <span>
                  {grantingPerm
                    ? t("onboarding.firefoxPermGranting")
                    : t("onboarding.firefoxPermBtn")}
                </span>
              </button>
            </div>
          )}

          {permJustGranted && !needsHostPerm && (
            <div className="ndt-welcome-perm-banner is-granted">
              <div className="ndt-welcome-perm-left">
                <Icon icon="tick-circle" size={16} />
                <span>{t("onboarding.firefoxPermGranted")}</span>
              </div>
            </div>
          )}

          {syncToast && (
            <div className="ndt-welcome-sync-toast" role="status">
              <Icon icon="tick" size={13} />
              <span>{syncToast}</span>
            </div>
          )}
        </div>
      )}

      <main className="ndt-welcome-main">
        <div className="ndt-welcome-shell" key={step}>
          <div className="ndt-welcome-body">
            {step === 0 && renderStep1()}
            {step === 1 && renderStep2()}
            {step === 2 && renderStep3()}
            {step === 3 && renderStep4()}
          </div>

          <footer className="ndt-welcome-footer">
            <div className="ndt-welcome-footer-left">
              <span className="ndt-welcome-counter">
                {t("onboarding.stepCounter", { current: step + 1, total: TOTAL_STEPS })}
              </span>
              {step > 0 && (
                <button
                  type="button"
                  className="ndt-w-btn is-secondary"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  <Icon icon="arrow-left" size={13} />
                  <span>{t("onboarding.prevBtn")}</span>
                </button>
              )}
            </div>

            <div className="ndt-welcome-footer-right">
              <button
                type="button"
                className="ndt-w-btn is-ghost"
                onClick={() => navigateToSettings(false)}
              >
                {t("onboarding.skipBottomBtn")}
              </button>

              {step < TOTAL_STEPS - 1 ? (
                <button
                  type="button"
                  className="ndt-w-btn is-primary"
                  onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
                >
                  <span>{t("onboarding.nextBtn")}</span>
                  <Icon icon="arrow-right" size={13} />
                </button>
              ) : (
                <button
                  type="button"
                  className="ndt-w-btn is-primary"
                  onClick={() => navigateToSettings(true)}
                >
                  <span>{t("onboarding.finishBtn")}</span>
                  <Icon icon="arrow-right" size={13} />
                </button>
              )}
            </div>
          </footer>
        </div>
      </main>

      {lightbox && (
        <div
          className="ndt-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt}
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="ndt-lightbox-close"
            onClick={() => setLightbox(null)}
          >
            <Icon icon="cross" size={14} />
            <span>{t("onboarding.lightboxClose")}</span>
          </button>
          <div className="ndt-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox.src} alt={lightbox.alt} />
            {lightbox.caption && (
              <div className="ndt-lightbox-caption">{lightbox.caption}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const rootEl = document.getElementById("app");
if (!rootEl) throw new Error("Missing #app container.");
createRoot(rootEl).render(<WelcomeApp />);
