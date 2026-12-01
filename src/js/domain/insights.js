/**
 * Turns a report into short findings a manager can act on.
 *
 * Each finding is worked out from the same figures as the table, so it can never
 * contradict it. They always talk about revenue, whatever measure the table is set
 * to: an earlier version quoted the change in items sold as if it were the change in
 * revenue whenever the measure was switched.
 */

import { formatUSD } from './money.js';
import { percentChange } from './reports.js';
import { hourLabel } from './reportSeries.js';

/** Below this many left, an item is called out as running down. */
const STOCKOUT_WARNING_LEVEL = 8;

/** How many low stock items to name before summarising the rest. */
const MAX_NAMED_ITEMS = 3;

/**
 * A row has to have been at least this share of the earlier period's revenue before
 * its change is worth naming. Without it a category that sold one coffee and then two
 * tops the list at up 100%.
 */
const MOVER_MIN_SHARE = 0.02;

/**
 * Describes a percentage change in words.
 *
 * @param {number|null} change The percentage change, or null when there is no baseline.
 * @returns {string} A phrase such as 'up 12% on the period before'.
 */
function describeChange(change) {
  if (change === null) {
    return 'with nothing to compare it against';
  }
  if (change === 0) {
    return 'level with the period before';
  }
  return `${change > 0 ? 'up' : 'down'} ${Math.abs(change)}% on the period before`;
}

/**
 * Works out how a row's revenue moved, whatever measure the report is set to.
 *
 * @param {object} row A row from compareWithPreviousPeriod.
 * @returns {number|null} The percentage change in revenue, or null with no baseline.
 */
function revenueChange(row) {
  return row.previous ? percentChange(row.revenue, row.previous.revenue) : null;
}

/**
 * Builds the sentence about the biggest earner.
 *
 * Its share is of the rows' own revenue. For categories and items that is menu
 * sales, the same figure the rows are made of, rather than a total that also holds
 * tax and delivery and would understate every share.
 *
 * @param {object[]} rows Rows from compareWithPreviousPeriod, in any order.
 * @param {Function} labelFor Turns a row key into a readable name.
 * @param {boolean} [isComparing] Whether to say how it moved.
 * @returns {string|null} The sentence, or null when there is nothing to say.
 */
export function topPerformerInsight(rows, labelFor, isComparing = true) {
  const total = rows.reduce((sum, row) => sum + row.revenue, 0);
  if (rows.length === 0 || total === 0) {
    return null;
  }
  const best = rows.reduce((top, row) => (row.revenue > top.revenue ? row : top));
  const share = Math.round((best.revenue / total) * 100);
  const movement = isComparing ? `, ${describeChange(revenueChange(best))}` : '';
  return `${labelFor(best.key)} brought in ${formatUSD(best.revenue)}, ${share}% of the total${movement}.`;
}

/**
 * Finds the rows whose revenue rose and fell the most, ignoring rows too small for a
 * percentage to mean anything.
 *
 * @param {object[]} rows Rows from compareWithPreviousPeriod.
 * @param {Function} labelFor Turns a row key into a readable name.
 * @returns {{climb: string|null, drop: string|null}} A sentence for each, or null.
 */
export function moverInsights(rows, labelFor) {
  const previousTotal = rows.reduce((sum, row) => sum + (row.previous?.revenue ?? 0), 0);
  const movers = rows
    .filter((row) => row.previous && row.previous.revenue >= previousTotal * MOVER_MIN_SHARE)
    .map((row) => ({ row, change: revenueChange(row) }))
    .filter((entry) => entry.change !== null && entry.change !== 0)
    .sort((a, b) => b.change - a.change);

  const top = movers[0];
  const bottom = movers[movers.length - 1];
  const sentence = (entry) =>
    `${labelFor(entry.row.key)}, ${describeChange(entry.change)}: ${formatUSD(entry.row.previous.revenue)} to ${formatUSD(entry.row.revenue)}.`;
  return {
    climb: top && top.change > 0 ? sentence(top) : null,
    drop: bottom && bottom.change < 0 ? sentence(bottom) : null,
  };
}

/**
 * Builds the sentence about the busiest time of the week.
 *
 * @param {object} grid The result of weekHourGrid.
 * @returns {string|null} The sentence, or null when there were no orders.
 */
export function busiestTimeInsight(grid) {
  const slot = grid.busiest;
  if (!slot) {
    return null;
  }
  const perWeek = Math.round(slot.perWeek * 10) / 10;
  const span = slot.weeks === 1 ? `one ${slot.name}` : `${slot.weeks} ${slot.name}s`;
  return `${slot.name}s from ${hourLabel(slot.hour)} are the busiest hour of the week: ${slot.orders} orders across ${span}, about ${perWeek} each time. Staff up for it.`;
}

/**
 * Builds a sentence naming what is about to run out.
 *
 * The one finding about what happens next, and the one a manager can act on today.
 *
 * @param {object[]} catalog Every catalog item.
 * @param {Object<string, number>} stockOverrides Live stock, keyed by item id.
 * @param {Function} stockFor Reads an item's current stock.
 * @returns {string|null} The sentence, or null when nothing is running low.
 */
export function stockWarningInsight(catalog, stockOverrides, stockFor) {
  const low = catalog
    .filter((item) => {
      const stock = stockFor(item, stockOverrides);
      return stock > 0 && stock <= STOCKOUT_WARNING_LEVEL;
    })
    .sort((a, b) => stockFor(a, stockOverrides) - stockFor(b, stockOverrides));

  const soldOut = catalog.filter((item) => stockFor(item, stockOverrides) === 0);
  const items = (count) => `${count} item${count === 1 ? ' is' : 's are'}`;

  if (low.length === 0 && soldOut.length === 0) {
    return null;
  }
  if (low.length === 0) {
    return `${items(soldOut.length)} sold out and need restocking.`;
  }

  const named = low
    .slice(0, MAX_NAMED_ITEMS)
    .map((item) => `${item.name} (${stockFor(item, stockOverrides)})`);
  const rest = low.length - named.length;
  const tail = rest > 0 ? `, and ${rest} other${rest === 1 ? '' : 's'}` : '';
  const soldOutTail = soldOut.length > 0 ? ` ${items(soldOut.length)} already out.` : '';

  return `Running low: ${named.join(', ')}${tail}.${soldOutTail}`;
}

/**
 * Builds a sentence about how the period as a whole moved.
 *
 * @param {object} current Totals for the chosen range.
 * @param {object} previous Totals for the preceding range.
 * @param {boolean} [isPreviousComplete] Whether the history spans the whole preceding
 *   range. When it does not, the sentence says there is nothing to compare against
 *   rather than quoting a percentage measured against a partial period.
 * @param {boolean} [isComparing] Whether the manager wants the comparison at all.
 * @returns {string} The sentence.
 */
export function periodSummaryInsight(
  current,
  previous,
  isPreviousComplete = true,
  isComparing = true
) {
  if (current.orders === 0) {
    return 'No orders fall inside this range.';
  }
  const change =
    previous.revenue === 0 || !isPreviousComplete
      ? null
      : percentChange(current.revenue, previous.revenue);
  const movement = isComparing ? `, ${describeChange(change)}` : '';
  return `${current.orders} orders totalling ${formatUSD(current.revenue)}${movement}. Average order ${formatUSD(current.averageOrder)}.`;
}

/**
 * Picks a tone for the overall finding from which way revenue went.
 *
 * @param {object} current Totals for the chosen range.
 * @param {object} previous Totals for the preceding range.
 * @param {boolean} isComparing Whether a comparison is being shown.
 * @returns {string} 'up', 'down', or 'neutral'.
 */
function overallTone(current, previous, isComparing) {
  if (!isComparing || previous.revenue === 0 || current.revenue === previous.revenue) {
    return 'neutral';
  }
  return current.revenue > previous.revenue ? 'up' : 'down';
}

/**
 * Collects every finding worth showing, each with a short label and a tone, dropping
 * the ones with nothing to say.
 *
 * @param {object} input Everything the findings are built from.
 * @param {object[]} input.rows Compared rows, in any order.
 * @param {object} input.current Totals for the chosen range.
 * @param {object} input.previous Totals for the preceding range.
 * @param {object} input.grid The weekday by hour grid, from weekHourGrid.
 * @param {Function} input.labelFor Turns a row key into a readable name.
 * @param {object[]} input.catalog Every catalog item.
 * @param {Object<string, number>} input.stockOverrides Live stock.
 * @param {Function} input.stockFor Reads an item's current stock.
 * @param {boolean} [input.isPreviousComplete] Whether the history spans the whole
 *   preceding range, from compareWithPreviousPeriod.
 * @param {boolean} [input.isComparing] Whether the manager has the comparison on.
 * @returns {Array<{id: string, label: string, tone: string, text: string}>} The
 *   findings, in the order they should be shown.
 */
export function buildInsights({
  rows,
  current,
  previous,
  grid,
  labelFor,
  catalog,
  stockOverrides,
  stockFor,
  isPreviousComplete = true,
  isComparing = true,
}) {
  const compared = isComparing && isPreviousComplete;
  const movers = compared ? moverInsights(rows, labelFor) : { climb: null, drop: null };
  return [
    {
      id: 'overall',
      label: 'The period',
      tone: overallTone(current, previous, compared),
      text: periodSummaryInsight(current, previous, isPreviousComplete, isComparing),
    },
    {
      id: 'top',
      label: 'Top earner',
      tone: 'neutral',
      text: topPerformerInsight(rows, labelFor, compared),
    },
    { id: 'climb', label: 'Biggest climb', tone: 'up', text: movers.climb },
    { id: 'drop', label: 'Biggest drop', tone: 'down', text: movers.drop },
    { id: 'busiest', label: 'Busiest time', tone: 'neutral', text: busiestTimeInsight(grid) },
    {
      id: 'stock',
      label: 'Restock',
      tone: 'alert',
      text: stockWarningInsight(catalog, stockOverrides, stockFor),
    },
  ].filter((finding) => finding.text !== null);
}
