import * as React from "react";
import { useI18n } from "../shared/i18n/index.js";

export function OfficialQuotaButton({ quota, loading, onRefresh }) {
  const { locale, t } = useI18n();
  const { usd, usdExchangeRate, quotaPerUnit, totalAvailable, unlimitedQuota } = quota;
  const showCny = locale === "zh";
  let value;
  let title;

  if (unlimitedQuota) {
    value = t("settings.quotaUnlimited");
    title = t("settings.quotaUnlimitedTooltip");
  } else if (showCny && usdExchangeRate === null) {
    value = title = t("error.quotaNoRate");
  } else {
    const amount = showCny ? usd * usdExchangeRate : usd;
    value = amount.toLocaleString(locale, {
      style: "currency",
      currency: showCny ? "CNY" : "USD",
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    });
    title = t("settings.quotaLimitedTooltip", {
      total: totalAvailable.toLocaleString(locale),
      rate: (showCny ? usdExchangeRate : quotaPerUnit).toLocaleString(locale),
    });
  }

  return (
    <button
      type="button"
      className={`official-quota-pill${usd === 0 ? " is-empty" : ""}`}
      onClick={onRefresh}
      disabled={loading}
      title={title}
    >
      <span className="official-quota-label">{t("settings.quotaLabel")}</span>
      <span className="official-quota-value">{value}</span>
    </button>
  );
}
