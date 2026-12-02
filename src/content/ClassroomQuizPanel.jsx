import * as React from "react";
import { formatSubtitleTime } from "../shared/subtitleTimeline.js";
import { findHighlightRanges, isRtlText, isolateBidiInline } from "../shared/textScript.js";
import { useI18n } from "../shared/i18n/index.js";

const OPTION_LETTERS = ["A", "B", "C", "D"];

function SparklesSvg({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2l1.6 4.7L16.3 8.3l-4.7 1.6L10 14.6l-1.6-4.7L3.7 8.3l4.7-1.6L10 2z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 13.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z"
        fill="currentColor"
      />
    </svg>
  );
}

function RefreshIcon({ size = 13, spinning = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={spinning ? "ndt-cls-spin" : undefined}
      aria-hidden="true"
    >
      <path
        d="M16.5 10a6.5 6.5 0 11-1.9-4.6M16.5 3.5v3.2h-3.2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SpeakerSvg({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3.5 7.5h3.2L11 4v12l-4.3-3.5H3.5a1 1 0 01-1-1v-3a1 1 0 011-1z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14 7.3a4 4 0 010 5.4M16.2 5.2a7 7 0 010 9.6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StarSvg({ filled = false, size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 2.2l2.39 4.84 5.34.78-3.86 3.76.91 5.32L10 14.39 5.22 16.9l.91-5.32-3.86-3.76 5.34-.78L10 2.2z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TrophySvg({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6 3.5h8v4.2a4 4 0 01-8 0V3.5z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M6 5H3.8a1.3 1.3 0 00-1.3 1.3v.7A2.8 2.8 0 005.3 9.8H6M14 5h2.2a1.3 1.3 0 011.3 1.3v.7a2.8 2.8 0 01-2.8 2.8H14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M10 11.7v3.6M7 16.5h6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function renderHighlightedQuote(quote, term, surfaceForm) {
  const text = String(quote || "");
  if (!text) return null;
  const ranges = findHighlightRanges(text, [surfaceForm, term]);
  if (ranges.length === 0) return text;
  const nodes = [];
  let cursor = 0;
  for (let i = 0; i < ranges.length; i += 1) {
    const { start, end } = ranges[i];
    if (start > cursor) {
      nodes.push(<React.Fragment key={`t-${i}`}>{text.slice(cursor, start)}</React.Fragment>);
    }
    nodes.push(
      <span key={`h-${i}`} className="ndt-cls-highlight">
        {text.slice(start, end)}
      </span>
    );
    cursor = end;
  }
  if (cursor < text.length) {
    nodes.push(<React.Fragment key="t-end">{text.slice(cursor)}</React.Fragment>);
  }
  return nodes;
}

function renderBlankSentence(prompt, filledWord, isAnswered) {
  const text = String(prompt || "");
  const parts = text.split(/_{3,}/);
  if (parts.length <= 1) {
    return text;
  }
  return parts.map((part, idx) => (
    <React.Fragment key={idx}>
      {part}
      {idx < parts.length - 1 && (
        <span className={`ndt-cls-quiz-blank ${isAnswered ? "is-filled" : ""}`}>
          {isAnswered ? filledWord : "_____"}
        </span>
      )}
    </React.Fragment>
  ));
}

function getRankTier(correctCount, totalCount) {
  const ratio = totalCount > 0 ? correctCount / totalCount : 0;
  if (correctCount === totalCount && totalCount > 0) {
    return {
      emoji: "🏆",
      titleKey: "classroom.quizRankMasterTitle",
      descKey: "classroom.quizRankMasterDesc",
      nudgeKey: "classroom.quizRankMasterNudge",
      tierClass: "is-tier-master",
    };
  }
  if (ratio >= 0.8) {
    return {
      emoji: "🌟",
      titleKey: "classroom.quizRankAceTitle",
      descKey: "classroom.quizRankAceDesc",
      nudgeKey: "classroom.quizRankAceNudge",
      tierClass: "is-tier-ace",
    };
  }
  if (ratio >= 0.6) {
    return {
      emoji: "🎯",
      titleKey: "classroom.quizRankExplorerTitle",
      descKey: "classroom.quizRankExplorerDesc",
      nudgeKey: "classroom.quizRankExplorerNudge",
      tierClass: "is-tier-explorer",
    };
  }
  if (ratio >= 0.4) {
    return {
      emoji: "🌱",
      titleKey: "classroom.quizRankWarmupTitle",
      descKey: "classroom.quizRankWarmupDesc",
      nudgeKey: "classroom.quizRankWarmupNudge",
      tierClass: "is-tier-warmup",
    };
  }
  return {
    emoji: "☕",
    titleKey: "classroom.quizRankChillTitle",
    descKey: "classroom.quizRankChillDesc",
    nudgeKey: "classroom.quizRankChillNudge",
    tierClass: "is-tier-chill",
  };
}

export const ClassroomQuizPanel = React.forwardRef(function ClassroomQuizPanel(
  {
    subState,
    tracks = [],
    playableTracks = [],
    selectableTracks = [],
    currentTrack = null,
    loadingTrackKey = "",
    currentPlatform = "bilibili",
    platformDisplayName = "",
    llmServices = [],
    selectedApiCode = "",
    onSelectApiCode,
    currentLlmObj = null,
    extractedVocabTerms = [],
    quizState,
    onSelectTrackForQuiz,
    onStartQuiz,
    onCancelQuiz,
    onSelectAnswer,
    onSetCurrentIndex,
    onSetShowReport,
    onRetryMissedQuestions,
    onRedetectSubtitles,
    onOpenSettings,
    onGoStudy,
    onSpeak,
    onSeekVideo,
    wordbook,
    studyLangKey = "",
    onToggleTermWordbook,
    showToast,
  },
  ref
) {
  const { t, getTrackLabel } = useI18n();

  const questions = Array.isArray(quizState?.data?.questions) ? quizState.data.questions : [];
  const answers = quizState?.answers || {};
  const currentIndex = Math.min(
    Math.max(0, Number(quizState?.currentIndex) || 0),
    Math.max(0, questions.length - 1)
  );
  const showReport = Boolean(quizState?.showReport);
  const currentQuestion = questions[currentIndex] || null;

  const stats = React.useMemo(() => {
    let answeredCount = 0;
    let correctCount = 0;
    let currentStreak = 0;
    let bestStreak = 0;
    const missedQuestions = [];
    const typeStats = {};

    for (const q of questions) {
      const picked = answers[q.id];
      const hasPicked = picked !== undefined && picked !== null;
      if (!typeStats[q.type]) {
        typeStats[q.type] = { total: 0, correct: 0 };
      }
      typeStats[q.type].total += 1;
      if (hasPicked) {
        answeredCount += 1;
        if (picked === q.correctIndex) {
          correctCount += 1;
          currentStreak += 1;
          bestStreak = Math.max(bestStreak, currentStreak);
          typeStats[q.type].correct += 1;
        } else {
          currentStreak = 0;
          missedQuestions.push(q);
        }
      } else {
        currentStreak = 0;
      }
    }

    // Trailing streak up to the active/latest answered item for live combo indicator
    let liveStreak = 0;
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      const picked = answers[q.id];
      if (picked === undefined || picked === null) continue;
      if (picked === q.correctIndex) {
        liveStreak += 1;
      } else {
        liveStreak = 0;
      }
    }

    return {
      total: questions.length,
      answeredCount,
      correctCount,
      bestStreak,
      liveStreak,
      missedQuestions,
      typeStats,
      allAnswered: questions.length > 0 && answeredCount === questions.length,
    };
  }, [questions, answers]);

  const getTypeLabel = React.useCallback(
    (type) => {
      switch (type) {
        case "context_meaning":
          return t("classroom.quizTypeContext");
        case "fill_blank":
          return t("classroom.quizTypeFillBlank");
        case "true_false":
          return t("classroom.quizTypeTrueFalse");
        case "comprehension":
          return t("classroom.quizTypeComprehension");
        default:
          return t("classroom.quizTypeContext");
      }
    },
    [t]
  );

  const getOptionLabel = React.useCallback(
    (q, opt, idx) => {
      if (q?.type === "true_false") {
        return idx === 0 ? t("classroom.quizOptionTrue") : t("classroom.quizOptionFalse");
      }
      return opt;
    },
    [t]
  );

  React.useImperativeHandle(
    ref,
    () => ({
      handleKeyDown(e) {
        if (quizState?.status !== "done" || showReport || !currentQuestion) return;
        const picked = answers[currentQuestion.id];
        const isAnswered = picked !== undefined && picked !== null;

        if (!isAnswered && ["1", "2", "3", "4"].includes(e.key)) {
          const optIdx = Number(e.key) - 1;
          if (optIdx >= 0 && optIdx < currentQuestion.options.length) {
            e.preventDefault();
            onSelectAnswer?.(currentQuestion.id, optIdx);
          }
          return;
        }

        if (e.key === "ArrowRight" || (e.key === "Enter" && isAnswered)) {
          e.preventDefault();
          if (currentIndex < questions.length - 1) {
            onSetCurrentIndex?.(currentIndex + 1);
          } else if (stats.allAnswered) {
            onSetShowReport?.(true);
          }
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (currentIndex > 0) {
            onSetCurrentIndex?.(currentIndex - 1);
          }
        }
      },
    }),
    [
      quizState?.status,
      showReport,
      currentQuestion,
      answers,
      currentIndex,
      questions.length,
      stats.allAnswered,
      onSelectAnswer,
      onSetCurrentIndex,
      onSetShowReport,
    ]
  );

  const quizLangKey =
    quizState?.data?.ttsSource ||
    quizState?.data?.detectedLanguage ||
    studyLangKey ||
    currentTrack?.lan ||
    "";

  const collectableMissedTerms = React.useMemo(() => {
    const list = [];
    const seen = new Set();
    for (const q of stats.missedQuestions) {
      const term = String(q.focusTerm || "").trim();
      if (!term) continue;
      const lower = term.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      if (!wordbook?.hasTerm?.(term, quizLangKey)) {
        list.push(q);
      }
    }
    return list;
  }, [stats.missedQuestions, wordbook, quizLangKey]);

  const handleSaveAllMissed = React.useCallback(async () => {
    if (collectableMissedTerms.length === 0) return;
    for (const q of collectableMissedTerms) {
      await onToggleTermWordbook?.(q, quizLangKey, { addOnly: true });
    }
    showToast?.(t("classroom.quizToastSavedAllMissed", { count: collectableMissedTerms.length }));
  }, [collectableMissedTerms, onToggleTermWordbook, quizLangKey, showToast, t]);

  const hasSubError =
    !subState.loading &&
    (subState.error ||
      (subState.data &&
        (!subState.data.ok ||
          (currentPlatform === "youtube"
            ? selectableTracks.length === 0 ||
              Boolean(subState.data.rateLimited && playableTracks.length === 0)
            : playableTracks.length === 0))));

  const rankTier = getRankTier(stats.correctCount, stats.total);
  const quizProgress = quizState?.progress || { generatedCount: 0, targetCount: 10, latestType: "" };
  const quizProgressPct =
    quizProgress.targetCount > 0
      ? Math.min(100, Math.round((quizProgress.generatedCount / quizProgress.targetCount) * 100))
      : 0;

  return (
    <>
      {/* Top Toolbar (Track & LLM Selector + Quiz Actions) */}
      <div className="ndt-cls-toolbar">
        <div className="ndt-cls-toolbar-group">
          <span className="ndt-cls-field-label">{t("classroom.subtitleTrack")}</span>
          {subState.loading ? (
            <span className="ndt-cls-field-label">{t("classroom.detectingSubtitles")}</span>
          ) : selectableTracks.length > 5 ? (
            <select
              className="ndt-cls-select"
              aria-label={t("classroom.selectTrackAria")}
              disabled={Boolean(loadingTrackKey) || quizState?.status === "loading"}
              value={currentTrack?.key || ""}
              onChange={(e) => {
                const chosen = selectableTracks.find((tr) => tr.key === e.target.value);
                if (chosen) onSelectTrackForQuiz?.(chosen);
              }}
            >
              {selectableTracks.map((tr) => (
                <option key={tr.key} value={tr.key}>
                  {getTrackLabel(tr) || t("subtitle.defaultTrackName")}
                  {tr.isActiveInPlayer
                    ? t("classroom.trackCurrentSuffix")
                    : tr.isOriginalLang
                      ? t("classroom.trackOriginalSuffix")
                      : ""}
                </option>
              ))}
            </select>
          ) : selectableTracks.length > 0 ? (
            <div className="ndt-cls-track-pills">
              {selectableTracks.map((tr) => {
                const isSel = currentTrack?.key === tr.key;
                const isBusy = loadingTrackKey === tr.key;
                const label = getTrackLabel(tr) || t("subtitle.defaultTrackName");
                return (
                  <button
                    key={tr.key}
                    type="button"
                    disabled={Boolean(loadingTrackKey) || quizState?.status === "loading"}
                    className={`ndt-cls-track-pill ${isSel ? "is-selected" : ""}`}
                    onClick={() => onSelectTrackForQuiz?.(tr)}
                    title={`${label}${tr.author ? ` · ${tr.author}` : ""}`}
                  >
                    <span>
                      {isBusy ? t("classroom.loading") : <bdi dir="auto">{label}</bdi>}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="ndt-cls-field-label">{t("classroom.noTracksDetected")}</span>
          )}
        </div>

        <div className="ndt-cls-toolbar-group">
          <select
            className="ndt-cls-select"
            aria-label={t("classroom.selectModelAria")}
            disabled={quizState?.status === "loading"}
            value={selectedApiCode}
            onChange={(e) => onSelectApiCode?.(e.target.value)}
          >
            {llmServices.map((svc) => (
              <option key={svc.id} value={svc.id}>
                {svc.name}
                {svc.model ? ` · ${svc.model}` : t("classroom.noModelParen")}
              </option>
            ))}
          </select>

          {quizState?.status === "done" && (
            <>
              <button
                type="button"
                className="ndt-cls-btn is-sm"
                onClick={() => onStartQuiz?.({ forceRefresh: true })}
                title={t("classroom.quizNewSetTitle")}
              >
                <RefreshIcon size={12} />
                <span>{t("classroom.quizNewSetBtn")}</span>
              </button>
              {stats.allAnswered && (
                <button
                  type="button"
                  className={`ndt-cls-btn is-sm ${showReport ? "is-primary" : ""}`}
                  onClick={() => onSetShowReport?.(!showReport)}
                >
                  <TrophySvg size={13} />
                  <span>
                    {showReport ? t("classroom.quizReviewQuestionsBtn") : t("classroom.quizViewReportBtn")}
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Deep-Blue Quiz Board Main Body */}
      <div
        className={`ndt-cls-body ${
          !subState.loading && !hasSubError ? "is-blackboard is-quiz-board" : ""
        }`}
      >
        {/* 1. Subtitles Loading */}
        {subState.loading && (
          <div className="ndt-cls-center-stage">
            <div className="ndt-cls-loading-ring" />
            <h3 className="ndt-cls-hero-title">
              {t("classroom.loadingVideoSubs", { platform: platformDisplayName })}
            </h3>
            <p className="ndt-cls-hero-desc">{t("classroom.loadingVideoSubsDesc")}</p>
          </div>
        )}

        {/* 2. Subtitles Error / Missing */}
        {hasSubError && (
          <div className="ndt-cls-center-stage">
            <div className="ndt-cls-error-box">
              {subState.error
                ? subState.error
                : currentPlatform === "youtube"
                  ? subState.data?.rateLimited || subState.data?.reason === "RATE_LIMITED"
                    ? t("classroom.errYtRateLimit")
                    : subState.data?.partial
                      ? t("classroom.errYtPartial", { count: tracks.length })
                      : t("classroom.errYtNoSub")
                  : subState.data?.reason === "NEED_LOGIN" ||
                      (subState.data?.partial && subState.data?.needLoginSubtitle)
                    ? t("classroom.errBiliNeedLogin")
                    : subState.data?.reason === "NO_SUBTITLE" || playableTracks.length === 0
                      ? t("classroom.errBiliNoSub")
                      : t("classroom.errUnknownSub")}
            </div>
            <div className="ndt-cls-action-row">
              <button
                type="button"
                className="ndt-cls-btn is-primary"
                onClick={onRedetectSubtitles}
              >
                <RefreshIcon size={13} />
                <span>{t("classroom.redetectSubtitles")}</span>
              </button>
            </div>
          </div>
        )}

        {/* 3. Quiz Landing Stage */}
        {!subState.loading &&
          !hasSubError &&
          selectableTracks.length > 0 &&
          (!quizState || quizState.status === "idle") && (
            <div className="ndt-cls-center-stage">
              <div className="ndt-cls-hero-badge">
                <TrophySvg size={13} />
                <span>{t("classroom.quizHeroBadge")}</span>
              </div>
              <h3 className="ndt-cls-hero-title">{t("classroom.quizLandingTitle")}</h3>
              <p className="ndt-cls-hero-desc">{t("classroom.quizLandingDesc")}</p>

              <div className="ndt-cls-quiz-type-grid">
                <div className="ndt-cls-quiz-type-pill">
                  <span>🎯</span>
                  <span>{t("classroom.quizTypeContextCount")}</span>
                </div>
                <div className="ndt-cls-quiz-type-pill">
                  <span>🧩</span>
                  <span>{t("classroom.quizTypeFillBlankCount")}</span>
                </div>
                <div className="ndt-cls-quiz-type-pill">
                  <span>⚡</span>
                  <span>{t("classroom.quizTypeTrueFalseCount")}</span>
                </div>
                <div className="ndt-cls-quiz-type-pill">
                  <span>🎭</span>
                  <span>{t("classroom.quizTypeCompCount")}</span>
                </div>
              </div>

              {extractedVocabTerms.length > 0 && (
                <div className="ndt-cls-quiz-linked-note">
                  <SparklesSvg size={13} />
                  <span>
                    {t("classroom.quizLinkedVocabNote", { count: extractedVocabTerms.length })}
                  </span>
                </div>
              )}

              <div className="ndt-cls-action-row" style={{ marginTop: 18 }}>
                <button
                  type="button"
                  className="ndt-cls-btn is-primary ndt-cls-quiz-start-btn"
                  disabled={!currentTrack || Boolean(loadingTrackKey)}
                  onClick={() => onStartQuiz?.({ track: currentTrack, forceRefresh: false })}
                >
                  <SparklesSvg size={14} />
                  <span>
                    {loadingTrackKey
                      ? t("classroom.ctaLoadingTrack")
                      : t("classroom.quizStartBtn")}
                  </span>
                </button>
              </div>

              {!currentLlmObj?.ready && (
                <div className="ndt-cls-action-row" style={{ marginTop: 14 }}>
                  <span className="ndt-cls-field-label">{t("classroom.llmNotConfigured")}</span>
                  <button type="button" className="ndt-cls-btn is-sm" onClick={onOpenSettings}>
                    {t("classroom.openSettingsBtn")}
                  </button>
                </div>
              )}
            </div>
          )}

        {/* 4. Generating Quiz (Streaming Progress) */}
        {!subState.loading && !hasSubError && quizState?.status === "loading" && (
          <div className="ndt-cls-center-stage">
            <div className="ndt-cls-loading-ring" />
            <div className="ndt-cls-hero-badge">
              <SparklesSvg size={13} />
              <span>
                {currentLlmObj?.name || t("classroom.defaultLlmLabel")}
                {currentLlmObj?.model ? ` · ${currentLlmObj.model}` : ""}
              </span>
            </div>
            <h3 className="ndt-cls-hero-title">
              {t("classroom.quizGeneratingTitle", {
                track: getTrackLabel(currentTrack) || t("subtitle.defaultTrackName"),
              })}
            </h3>

            <div className="ndt-cls-progress-card">
              <div className="ndt-cls-progress-card-top">
                <span className="ndt-cls-progress-card-label">
                  {t("classroom.quizProgressLabel")}
                </span>
                <span className="ndt-cls-progress-card-nums">
                  {t("classroom.quizGeneratedCount", {
                    done: quizProgress.generatedCount,
                    total: quizProgress.targetCount,
                  })}
                </span>
              </div>
              <div className="ndt-cls-progress-track">
                <div
                  className="ndt-cls-progress-bar-fill"
                  style={{ width: `${Math.max(8, quizProgressPct)}%` }}
                />
              </div>
              <div className="ndt-cls-progress-details">
                <span className="ndt-cls-progress-chip">
                  {t("classroom.quizCraftingHint")}
                </span>
                {quizProgress.latestType && (
                  <span className="ndt-cls-progress-chip is-accent">
                    {getTypeLabel(quizProgress.latestType)}
                  </span>
                )}
              </div>
            </div>

            <div className="ndt-cls-action-row" style={{ marginTop: 18 }}>
              <button type="button" className="ndt-cls-btn" onClick={onCancelQuiz}>
                {t("classroom.cancelAnalysis")}
              </button>
            </div>
          </div>
        )}

        {/* 5. Quiz Error State */}
        {!subState.loading && !hasSubError && quizState?.status === "error" && (
          <div className="ndt-cls-center-stage">
            <div className="ndt-cls-error-box">{quizState.error}</div>
            <div className="ndt-cls-action-row">
              {quizState.needConfig && (
                <button
                  type="button"
                  className="ndt-cls-btn is-primary"
                  onClick={onOpenSettings}
                >
                  {t("classroom.goConfigLlm")}
                </button>
              )}
              <button
                type="button"
                className={`ndt-cls-btn ${quizState.needConfig ? "" : "is-primary"}`}
                onClick={() => onStartQuiz?.({ forceRefresh: true })}
              >
                <RefreshIcon size={13} />
                <span>{t("classroom.quizRetryBtn")}</span>
              </button>
            </div>
          </div>
        )}

        {/* 6. Active Quiz Gameplay */}
        {!subState.loading &&
          !hasSubError &&
          quizState?.status === "done" &&
          !showReport &&
          currentQuestion && (
            <div className="ndt-cls-quiz-stage">
              {/* Top Question Pips & Streak Bar */}
              <div className="ndt-cls-quiz-hud">
                <div className="ndt-cls-quiz-pips" role="navigation" aria-label={t("classroom.quizNavAria")}>
                  {questions.map((q, idx) => {
                    const picked = answers[q.id];
                    const isAnswered = picked !== undefined && picked !== null;
                    const isRight = isAnswered && picked === q.correctIndex;
                    const isWrong = isAnswered && picked !== q.correctIndex;
                    const isCurrent = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        className={`ndt-cls-quiz-pip ${isCurrent ? "is-current" : ""} ${
                          isRight ? "is-right" : isWrong ? "is-wrong" : ""
                        }`}
                        onClick={() => onSetCurrentIndex?.(idx)}
                        title={t("classroom.quizPipTitle", { n: idx + 1 })}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                <div className="ndt-cls-quiz-hud-stats">
                  {stats.liveStreak >= 2 && (
                    <span className="ndt-cls-quiz-streak-pill">
                      🔥 {t("classroom.quizStreakBadge", { count: stats.liveStreak })}
                    </span>
                  )}
                  <span className="ndt-cls-quiz-score-pill">
                    ✨ {stats.correctCount} / {stats.total}
                  </span>
                </div>
              </div>

              {/* Scrollable Question Canvas */}
              <div className="ndt-cls-detail-scroll">
                <div className="ndt-cls-quiz-card">
                  {/* Question Header Badges */}
                  <div className="ndt-cls-quiz-q-meta">
                    <span className="ndt-cls-quiz-q-num">
                      {t("classroom.quizQuestionOf", {
                        current: currentIndex + 1,
                        total: questions.length,
                      })}
                    </span>
                    <span className={`ndt-cls-quiz-type-badge is-${currentQuestion.type}`}>
                      {getTypeLabel(currentQuestion.type)}
                    </span>
                    {currentQuestion.isChallenge && (
                      <span className="ndt-cls-quiz-challenge-badge">
                        ✨ {t("classroom.quizChallengeBadge")}
                      </span>
                    )}
                  </div>

                  {/* Prompt */}
                  {(() => {
                    const picked = answers[currentQuestion.id];
                    const isAnswered = picked !== undefined && picked !== null;
                    const isCorrect = isAnswered && picked === currentQuestion.correctIndex;
                    const correctOptText = currentQuestion.options[currentQuestion.correctIndex] || "";

                    return (
                      <>
                        <h3
                          className={`ndt-cls-quiz-prompt${
                            isRtlText(currentQuestion.prompt) ? " is-rtl" : ""
                          }`}
                          dir="auto"
                        >
                          {currentQuestion.type === "fill_blank"
                            ? renderBlankSentence(
                                currentQuestion.prompt,
                                correctOptText,
                                isAnswered
                              )
                            : currentQuestion.prompt}
                        </h3>

                        {/* Fill-blank hint OR Context quote box */}
                        {currentQuestion.type === "fill_blank" && currentQuestion.hint && (
                          <div className="ndt-cls-quiz-hint">
                            <span>💡 {t("classroom.quizHintPrefix")}</span>
                            <span>{currentQuestion.hint}</span>
                          </div>
                        )}

                        {currentQuestion.type === "context_meaning" && currentQuestion.quote && (
                          <div className="ndt-cls-quiz-quote-card">
                            <div
                              className={`ndt-cls-quote-box${
                                isRtlText(currentQuestion.quote) ? " is-rtl" : ""
                              }`}
                              dir="auto"
                            >
                              {renderHighlightedQuote(
                                currentQuestion.quote,
                                currentQuestion.focusTerm,
                                currentQuestion.surfaceForm
                              )}
                            </div>
                            <button
                              type="button"
                              className="ndt-cls-speak-btn is-mini"
                              onClick={() =>
                                onSpeak?.(
                                  currentQuestion.focusTerm || currentQuestion.quote,
                                  quizLangKey
                                )
                              }
                              title={t("wordbook.speakTerm")}
                            >
                              <SpeakerSvg size={13} />
                            </button>
                          </div>
                        )}

                        {currentQuestion.type === "comprehension" && currentQuestion.quote && (
                          <div className="ndt-cls-quiz-quote-card is-subtle">
                            <div
                              className={`ndt-cls-quote-box${
                                isRtlText(currentQuestion.quote) ? " is-rtl" : ""
                              }`}
                              dir="auto"
                            >
                              “{currentQuestion.quote}”
                            </div>
                            <button
                              type="button"
                              className="ndt-cls-speak-btn is-mini"
                              onClick={() => onSpeak?.(currentQuestion.quote, quizLangKey)}
                              title={t("wordbook.speakQuote")}
                            >
                              <SpeakerSvg size={13} />
                            </button>
                          </div>
                        )}

                        {/* Options Grid */}
                        <div
                          className={`ndt-cls-quiz-options ${
                            currentQuestion.type === "true_false" ? "is-two-col" : ""
                          }`}
                        >
                          {currentQuestion.options.map((opt, idx) => {
                            const labelText = getOptionLabel(currentQuestion, opt, idx);
                            const isSelected = picked === idx;
                            const isTrueAnswer = idx === currentQuestion.correctIndex;
                            let stateClass = "";
                            if (isAnswered) {
                              if (isTrueAnswer) stateClass = "is-correct";
                              else if (isSelected) stateClass = "is-wrong";
                              else stateClass = "is-dimmed";
                            }
                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={isAnswered}
                                className={`ndt-cls-quiz-option ${stateClass}`}
                                onClick={() => onSelectAnswer?.(currentQuestion.id, idx)}
                              >
                                <span className="ndt-cls-quiz-opt-key">
                                  {currentQuestion.type === "true_false"
                                    ? idx === 0
                                      ? "✓"
                                      : "✕"
                                    : OPTION_LETTERS[idx] || idx + 1}
                                </span>
                                <span
                                  className={`ndt-cls-quiz-opt-text${
                                    isRtlText(labelText) ? " is-rtl" : ""
                                  }`}
                                  dir="auto"
                                >
                                  {labelText}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Instant Feedback Drawer */}
                        {isAnswered && (
                          <div
                            className={`ndt-cls-quiz-feedback ${
                              isCorrect ? "is-correct" : "is-missed"
                            }`}
                          >
                            <div className="ndt-cls-quiz-feedback-head">
                              <span className="ndt-cls-quiz-feedback-title">
                                {isCorrect
                                  ? stats.liveStreak >= 3
                                    ? t("classroom.quizPraiseStreak", {
                                        count: stats.liveStreak,
                                      })
                                    : t("classroom.quizPraiseCorrect")
                                  : t("classroom.quizPraiseMissed")}
                              </span>

                              <div className="ndt-cls-quiz-feedback-tools">
                                {currentQuestion.quote && (
                                  <button
                                    type="button"
                                    className="ndt-cls-speak-btn is-mini"
                                    onClick={() => onSpeak?.(currentQuestion.quote, quizLangKey)}
                                    title={t("wordbook.speakQuote")}
                                  >
                                    <SpeakerSvg size={13} />
                                  </button>
                                )}
                                {currentQuestion.videoTime != null && (
                                  <button
                                    type="button"
                                    className="ndt-cls-time-btn"
                                    onClick={() => onSeekVideo?.(currentQuestion.videoTime, true)}
                                    title={t("wordbook.seekVideoTitle")}
                                  >
                                    {t("wordbook.seekVideoBtn", {
                                      time: formatSubtitleTime(currentQuestion.videoTime),
                                    })}
                                  </button>
                                )}
                                {currentQuestion.focusTerm && (() => {
                                  const isSaved = wordbook?.hasTerm?.(
                                    currentQuestion.focusTerm,
                                    quizLangKey
                                  );
                                  return (
                                    <button
                                      type="button"
                                      className={`ndt-cls-btn is-sm ${
                                        isSaved ? "is-saved" : ""
                                      }`}
                                      onClick={() =>
                                        onToggleTermWordbook?.(currentQuestion, quizLangKey)
                                      }
                                    >
                                      <StarSvg filled={isSaved} size={12} />
                                      <span>
                                        {isSaved
                                          ? t("classroom.inWordbookShort")
                                          : t("classroom.quizSaveTermShort", {
                                              term: isolateBidiInline(currentQuestion.focusTerm),
                                            })}
                                      </span>
                                    </button>
                                  );
                                })()}
                              </div>
                            </div>

                            {currentQuestion.funNote && (
                              <p className="ndt-cls-quiz-feedback-note">
                                {currentQuestion.funNote}
                              </p>
                            )}

                            {currentQuestion.type !== "context_meaning" &&
                              currentQuestion.type !== "comprehension" &&
                              currentQuestion.quote && (
                                <div
                                  className={`ndt-cls-quiz-feedback-quote${
                                    isRtlText(currentQuestion.quote) ? " is-rtl" : ""
                                  }`}
                                  dir="auto"
                                >
                                  “
                                  {renderHighlightedQuote(
                                    currentQuestion.quote,
                                    currentQuestion.focusTerm,
                                    currentQuestion.surfaceForm
                                  )}
                                  ”
                                </div>
                              )}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Footer Nav */}
              <div className="ndt-cls-detail-footer">
                <div className="ndt-cls-footer-left">
                  <span className="ndt-cls-quiz-hotkey-hint">
                    {t("classroom.quizHotkeyHint")}
                  </span>
                </div>

                <div className="ndt-cls-nav-btns">
                  <button
                    type="button"
                    className="ndt-cls-btn"
                    disabled={currentIndex <= 0}
                    onClick={() => onSetCurrentIndex?.(currentIndex - 1)}
                  >
                    {t("classroom.quizPrevBtn")}
                  </button>
                  {currentIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      className={`ndt-cls-btn ${
                        answers[currentQuestion.id] !== undefined ? "is-primary" : ""
                      }`}
                      onClick={() => onSetCurrentIndex?.(currentIndex + 1)}
                    >
                      {t("classroom.quizNextBtn")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ndt-cls-btn is-primary"
                      disabled={!stats.allAnswered}
                      onClick={() => onSetShowReport?.(true)}
                    >
                      <TrophySvg size={14} />
                      <span>
                        {stats.allAnswered
                          ? t("classroom.quizFinishReportBtn")
                          : t("classroom.quizFinishRemainingBtn", {
                              remaining: stats.total - stats.answeredCount,
                            })}
                      </span>
                    </button>
                  )}
                </div>

                <div className="ndt-cls-study-actions">
                  {stats.allAnswered && currentIndex < questions.length - 1 && (
                    <button
                      type="button"
                      className="ndt-cls-btn is-primary"
                      onClick={() => onSetShowReport?.(true)}
                    >
                      <TrophySvg size={14} />
                      <span>{t("classroom.quizViewReportBtn")}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

        {/* 7. Achievement Report Card */}
        {!subState.loading && !hasSubError && quizState?.status === "done" && showReport && (
          <div className="ndt-cls-quiz-report-scroll">
            <div className="ndt-cls-quiz-report">
              <div className={`ndt-cls-quiz-report-hero ${rankTier.tierClass}`}>
                <div className="ndt-cls-quiz-rank-emoji" aria-hidden="true">
                  {rankTier.emoji}
                </div>
                <div className="ndt-cls-quiz-score-badge">
                  {stats.correctCount} / {stats.total} ·{" "}
                  {stats.total > 0 ? Math.round((stats.correctCount / stats.total) * 100) : 0}%
                </div>
                <h3 className="ndt-cls-quiz-rank-title">{t(rankTier.titleKey)}</h3>
                <p className="ndt-cls-quiz-rank-desc">{t(rankTier.descKey)}</p>
                <p className="ndt-cls-quiz-rank-nudge">{t(rankTier.nudgeKey)}</p>
              </div>

              <div className="ndt-cls-quiz-stat-row">
                <div className="ndt-cls-quiz-stat-card">
                  <span className="ndt-cls-quiz-stat-val">
                    {stats.correctCount}/{stats.total}
                  </span>
                  <span className="ndt-cls-quiz-stat-lbl">
                    {t("classroom.quizStatCorrect")}
                  </span>
                </div>
                <div className="ndt-cls-quiz-stat-card">
                  <span className="ndt-cls-quiz-stat-val">🔥 {stats.bestStreak}</span>
                  <span className="ndt-cls-quiz-stat-lbl">
                    {t("classroom.quizStatStreak")}
                  </span>
                </div>
                <div className="ndt-cls-quiz-stat-card">
                  <span className="ndt-cls-quiz-stat-val">
                    {stats.missedQuestions.length === 0
                      ? "✨ 0"
                      : stats.missedQuestions.length}
                  </span>
                  <span className="ndt-cls-quiz-stat-lbl">
                    {t("classroom.quizStatRoomToGrow")}
                  </span>
                </div>
              </div>

              {stats.missedQuestions.length > 0 && (
                <div className="ndt-cls-quiz-missed-section">
                  <div className="ndt-cls-quiz-missed-head">
                    <div>
                      <h4 className="ndt-cls-quiz-missed-title">
                        🌱 {t("classroom.quizMissedSectionTitle", { count: stats.missedQuestions.length })}
                      </h4>
                      <p className="ndt-cls-quiz-missed-sub">
                        {t("classroom.quizMissedSectionSub")}
                      </p>
                    </div>
                    {collectableMissedTerms.length > 0 && (
                      <button
                        type="button"
                        className="ndt-cls-btn is-sm is-primary"
                        onClick={handleSaveAllMissed}
                      >
                        <StarSvg filled size={12} />
                        <span>
                          {t("classroom.quizSaveAllMissedBtn", {
                            count: collectableMissedTerms.length,
                          })}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="ndt-cls-quiz-missed-list">
                    {stats.missedQuestions.map((q) => {
                      const rightText = getOptionLabel(q, q.options[q.correctIndex], q.correctIndex);
                      const isSaved = q.focusTerm
                        ? wordbook?.hasTerm?.(q.focusTerm, quizLangKey)
                        : false;
                      return (
                        <div key={q.id} className="ndt-cls-quiz-missed-item">
                          <div className="ndt-cls-quiz-missed-top">
                            <span className="ndt-cls-quiz-type-badge is-sm">
                              #{q.number} · {getTypeLabel(q.type)}
                            </span>
                            <div className="ndt-cls-quiz-feedback-tools">
                              {q.videoTime != null && (
                                <button
                                  type="button"
                                  className="ndt-cls-time-btn"
                                  onClick={() => onSeekVideo?.(q.videoTime, true)}
                                >
                                  {t("wordbook.seekVideoBtn", {
                                    time: formatSubtitleTime(q.videoTime),
                                  })}
                                </button>
                              )}
                              {q.focusTerm && (
                                <button
                                  type="button"
                                  className={`ndt-cls-btn is-sm ${isSaved ? "is-saved" : ""}`}
                                  onClick={() => onToggleTermWordbook?.(q, quizLangKey)}
                                >
                                  <StarSvg filled={isSaved} size={12} />
                                  <span>
                                    {isSaved
                                      ? t("classroom.inWordbookShort")
                                      : t("classroom.addToWordbook")}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                          <div
                            className={`ndt-cls-quiz-missed-prompt${
                              isRtlText(q.prompt) ? " is-rtl" : ""
                            }`}
                            dir="auto"
                          >
                            {q.type === "fill_blank"
                              ? renderBlankSentence(q.prompt, rightText, true)
                              : q.prompt}
                          </div>
                          <div className="ndt-cls-quiz-missed-answer">
                            <span>{t("classroom.quizCorrectAnswerPrefix")}</span>
                            <strong dir="auto">{rightText}</strong>
                          </div>
                          {q.funNote && (
                            <div className="ndt-cls-quiz-missed-note">{q.funNote}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="ndt-cls-quiz-report-actions">
                {stats.missedQuestions.length > 0 && (
                  <button
                    type="button"
                    className="ndt-cls-btn is-primary"
                    onClick={() =>
                      onRetryMissedQuestions?.(stats.missedQuestions.map((q) => q.id))
                    }
                  >
                    <span>
                      🔥{" "}
                      {t("classroom.quizRetryMissedBtn", {
                        count: stats.missedQuestions.length,
                      })}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="ndt-cls-btn"
                  onClick={() => {
                    onSetCurrentIndex?.(0);
                    onSetShowReport?.(false);
                  }}
                >
                  <span>{t("classroom.quizReviewQuestionsBtn")}</span>
                </button>
                <button
                  type="button"
                  className={`ndt-cls-btn ${
                    stats.missedQuestions.length === 0 ? "is-primary" : ""
                  }`}
                  onClick={() => onStartQuiz?.({ forceRefresh: true })}
                >
                  <RefreshIcon size={13} />
                  <span>{t("classroom.quizNewSetBtn")}</span>
                </button>
                <button type="button" className="ndt-cls-btn" onClick={onGoStudy}>
                  <span>{t("classroom.quizBackToStudyBtn")}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
});
