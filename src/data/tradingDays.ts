import tradingDaysCsv from "../content/data/trading-days.csv?raw";
import { parseCsvRows } from "../utils/csv";
import { DAY_MS, getClosingFridayUtc, parseIsoDateToUtcTime } from "../utils/dates";
import { findLastIndexAtOrBefore, resolveAlignedPointIndex, type TimedPoint } from "../utils/timeSeries";
import { lazy } from "./csvStore";

/**
 * Which point of a series belongs to a bulletin.
 *
 * A price counts only when it is from the week's last trading day: the Friday, or the last day
 * before it when that market was closed on the Friday. An older price is not the week's close, so
 * the panels show NA for it and for every change that needs it.
 *
 * Economic data and weekly releases (mortgage survey, Fed balance sheet) have no Friday value.
 * They use the basis `release`: the latest one, up to 21 days old.
 *
 * The overnight rates (EFFR, SOFR) are published on the next business day, so the last trading
 * day's rate is not out when the week's data is collected at the weekend. They use the basis
 * `overnight`: the rate of the business day before the week's last one, which is the last rate
 * published before the weekend. It is the same whenever the data is collected.
 */
export type Market = "us" | "us_bond" | "xetra" | "euronext" | "stoxx" | "london" | "tokyo" | "always";

export type WeekBasis = Market | "release" | "overnight";

/** A long weekend plus a holiday lies between the week's last trading day and the rate before it. */
const OVERNIGHT_MAX_AGE_MS = 4 * DAY_MS;

/** `trading-days.csv` rows are `friday,<market>,...`: the last day each market was open that week. */
const getLastTradingDays = lazy(() => {
  const [header, ...rows] = parseCsvRows(tradingDaysCsv);
  const byMarket = new Map<string, Map<number, number>>();

  header?.slice(1).forEach((market, index) => {
    const days = new Map<number, number>();
    for (const cells of rows) {
      const friday = parseIsoDateToUtcTime(cells[0] ?? "");
      const day = parseIsoDateToUtcTime(cells[index + 1] ?? "");
      if (friday !== null && day !== null) days.set(friday, day);
    }
    byMarket.set(market, days);
  });

  return byMarket;
});

/** Index of the point that belongs to the week of `time`, or -1. */
export function getWeekPointIndex(points: readonly TimedPoint[], basis: WeekBasis, time: number) {
  if (basis === "release") return resolveAlignedPointIndex(points, time);

  const friday = getClosingFridayUtc(time);
  // A week or market the file does not list needs a price from the Friday itself.
  const lastTradingDayOf = (market: Market) => getLastTradingDays().get(market)?.get(friday) ?? friday;

  if (basis === "overnight") {
    const lastTradingDay = lastTradingDayOf("us_bond");
    const index = findLastIndexAtOrBefore(points, lastTradingDay - DAY_MS);
    return index >= 0 && lastTradingDay - points[index].time <= OVERNIGHT_MAX_AGE_MS ? index : -1;
  }

  const index = findLastIndexAtOrBefore(points, friday);
  return index >= 0 && points[index].time >= lastTradingDayOf(basis) ? index : -1;
}

/** The point that belongs to the week of `time`, or null. */
export function getWeekPoint<T extends TimedPoint>(points: readonly T[], basis: WeekBasis, time: number) {
  const index = getWeekPointIndex(points, basis, time);
  return index >= 0 ? points[index] : null;
}
