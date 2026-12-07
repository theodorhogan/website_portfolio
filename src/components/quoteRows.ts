import type { QuotedSeries } from "../data/equityData";
import { getWeekPoint } from "../data/tradingDays";
import { DAY_MS, WEEK_MS } from "../utils/dates";
import { NA, formatPercentChange, formatPrice, getChangeTone, type ChangeTone } from "../utils/format";
import { computePercentChange, computeRollingHigh } from "../utils/timeSeries";

export type QuoteRow = {
  ticker: string;
  price: string;
  weekChange: string;
  weekTone: ChangeTone;
  lastWeekChange: string;
  lastWeekTone: ChangeTone;
  high52Week: string;
};

const TRAILING_52_WEEK_MS = 364 * DAY_MS;

/**
 * Price, week-on-week change, prior week's change and trailing high for one ticker as of `time`.
 * Each figure is NA when a close it needs is not from its week's last trading day.
 */
export function buildQuoteRow(ticker: string, series: QuotedSeries | undefined, time: number | null): QuoteRow {
  if (time === null || !series) {
    return {
      ticker,
      price: NA,
      weekChange: NA,
      weekTone: "neutral",
      lastWeekChange: NA,
      lastWeekTone: "neutral",
      high52Week: NA,
    };
  }

  const { points, market } = series;
  const current = getWeekPoint(points, market, time);
  const lastWeek = getWeekPoint(points, market, time - WEEK_MS)?.value ?? null;
  const twoWeeks = getWeekPoint(points, market, time - 2 * WEEK_MS)?.value ?? null;
  const weekChange = computePercentChange(current?.value ?? null, lastWeek);
  const lastWeekChange = computePercentChange(lastWeek, twoWeeks);

  return {
    ticker,
    price: formatPrice(current?.value ?? null),
    weekChange: formatPercentChange(weekChange),
    weekTone: getChangeTone(weekChange),
    lastWeekChange: formatPercentChange(lastWeekChange, true),
    lastWeekTone: getChangeTone(lastWeekChange),
    high52Week: formatPrice(current && computeRollingHigh(points, current.time, TRAILING_52_WEEK_MS)),
  };
}
