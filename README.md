# Terminal

A weekly market update as a static site: one bulletin per week, and six pages of market data that all show the week the reader has selected.

Vite, React 19, TypeScript and Tailwind. Deployed to GitHub Pages from `main`.

## Pages

| Page | Route | Shows |
|---|---|---|
| Main | `/` | The weekly bulletin and the economic calendar |
| Duration | `/duration` | Treasury curve table, yield curve, fed funds futures (ZQ), implied cuts, slopes, Fed liquidity |
| Real | `/real` | Real yields, breakevens, credit spreads (OAS), commodities, Fed watch, housing |
| Beta | `/beta` | S&P 500, Nasdaq 100 and STOXX 600 charts, sector rotation, industry overview, major indexes, watchlist |
| Earnings | `/earnings` | Earnings season figures, next week's calendar, index forward P/E |
| Economy | `/economy` | GDPNow, monthly and quarterly indicators, GDP breakdown, debt-to-GDP |

## The active week

Every bulletin is a text file in `src/content/newsletters`, named `MM-DD-YY - Title.txt`. The date in the name is the bulletin's week, and the header's week picker steps through them. Every panel on every page shows its data **as of the selected bulletin's date**.

Which data point belongs to a week depends on what the number is (`getWeekPoint` in `src/data/tradingDays.ts`):

- **Prices** (yields, futures, spreads, index and stock closes, commodities, ON RRP and repo) count only if they are from the week's last trading day: the Friday, or the last day before it when that market was closed on the Friday. Anything older is not the week's close, so the panel shows `NA` for it and for every change that needs it. `src/content/data/trading-days.csv` lists the last trading day per market and week, and `instruments.csv` names each instrument's market.
- **Overnight rates** (EFFR, SOFR) are published one business day late, so the last trading day's rate is not out when the data is collected at the weekend. The week's rate is the one of the business day before the week's last trading day: normally Thursday's, which is the last rate published before the weekend. It stays the same when the later rate comes out (basis `overnight`).
- **Releases** (economic data, the mortgage survey, the Fed's weekly balance sheet) have no Friday value. They use the latest one on or before the active date, if it is at most 21 days old (`resolveAlignedPointIndex` in `src/utils/timeSeries.ts`).

"Last week" is the same rule seven days earlier. "Year start" is the last point on or before 1 January. A bulletin not dated on a Friday is about the last Friday on or before it (a Thursday bulletin is about the next day's Friday, which is then a holiday).

## Data

All market data lives in `src/content/data`. Those files are written by a local pipeline that is kept outside this repository; **do not edit them by hand.** `src/content/data/README.md` describes each file and its conventions. The ones that matter most when writing code:

- ISO dates, a header row, and a blank cell meaning "no value", never zero.
- Some weekly series carry explicit NA rows (a date with a blank value). The site shows `NA` for that week and does not fall back to an older value.
- A commodity's close is the settlement of the futures contract that traded most that day. Its weekly change compares the same contract on both Fridays (`commodity-contracts.csv`), never two different contracts.
- The data for a week is collected in one run at the weekend. No figure waits for a second run.
- Values are stored unrounded. Rounding is done in the components.
- `source` columns and `status.json` are there for auditing. They are not shown on the site.

The economic calendar on the Main page is the exception: it reads `src/content/econcalendar/economic-calendar.csv`, which is maintained by hand.

Each page loads only what it needs. The modules in `src/data` parse a file once, on first use:

| Module | Reads |
|---|---|
| `ratesData.ts` | Treasury nominal and real curves, fed funds futures, `series.csv` (spreads, rates, Fed liquidity) |
| `equityData.ts` | Daily closes and the instrument dictionary (indexes, sector ETFs, watchlist, commodities) |
| `earningsData.ts` | Weekly forward P/E, earnings season figures, earnings calendar |
| `econData.ts` | Economic indicators with their publication and revision history, GDPNow |
| `fedWatchData.ts` | Probabilities for the next FOMC meeting |
| `tradingDays.ts` | The last trading day per market and week; decides which point belongs to a bulletin |
| `newsletters.ts` | The bulletins |
| `economicData.ts` | The economic calendar |

## Publishing a week

1. Run the data pipeline, which updates `src/content/data`.
2. Add the bulletin: `src/content/newsletters/MM-DD-YY - Title.txt`.
3. Review the diff, commit and push to `main`. The site rebuilds and deploys itself (`.github/workflows/pages.yml`).

## Development

```
npm install
npm run dev       # local site at http://localhost:5173/website_portfolio/
npm run check     # lint, type-check and production build
```

The site is served under `/website_portfolio/` (`base` in `vite.config.ts`).

## Layout

```
src/
  pages/        one component and stylesheet per page
  components/   panels, built from PanelShell and CompactMetricsTable
  data/         one module per dataset (see above)
  state/        the selected bulletin (the active week)
  utils/        dates (all UTC), the lookup rule, CSV parsing, number formatting
  content/
    newsletters/   the bulletins
    data/          the data store (pipeline output)
    econcalendar/  the economic calendar
```

## Before changing a panel

- **The calculations are deliberate.** Several look unusual and were arrived at by correcting earlier versions. The Cuts panel, for example, reads each quarter's implied rate from the fed funds futures contract for the month *after* the quarter ends (Q1 from April, Q4 from the following January), chained from the EFFR. Read a panel's code and keep its numbers unchanged unless the change is the point.
- **Fed funds futures are matched by contract month, never by position**, because the front contract rolls.
- **Never fall back to an older price.** Look prices up with `getWeekPoint` and the instrument's market, and let a missing week close show as `NA`. Use the `release` basis only for data that is published weekly or monthly.
- **All dates are UTC midnight.** Formatting a data date with local-time getters shifts it by a day for readers west of UTC.
- **Panels show numbers, not provenance.** No source labels, "as of" notes or footnotes in the UI; keep the existing look (`src/App.css` holds the colour and size variables).
