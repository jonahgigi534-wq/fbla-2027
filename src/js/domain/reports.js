/**
 * Sales reporting: filter a date range, group it, measure it, and compare it.
 *
 * buildReport lets a manager customize the view, and compareWithPreviousPeriod lets
 * them judge it, because a figure means little without the same stretch of days before
 * it.
 */

import { CANCELED } from './orders.js';
import { addDays, daysInRange, localDateKey, weekStart } from './localDates.js';

/** Every way the rows can be grouped, with the label the dropdown shows. */
export const GROUP_BY_OPTIONS = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'category', label: 'Menu category' },
  { id: 'item', label: 'Item' },
  { id: 'location', label: 'Restaurant' },
  { id: 'orderType', label: 'Order type' },
  { id: 'hour', label: 'Hour of day' },
];

/** Every measure, with how it is shown. */
export const METRIC_OPTIONS = [
  { id: 'revenue', label: 'Revenue', isMoney: true },
  { id: 'units', label: 'Items sold', isMoney: false },
  { id: 'orders', label: 'Order count', isMoney: false },
  { id: 'averageOrder', label: 'Average order value', isMoney: true },
];

/** Groupings whose rows are stretches of time, which read best in time order. */
export const TIME_GROUPINGS = ['day', 'week', 'hour'];

/**
 * Reads the local calendar date an order was placed on.
 *
 * @param {object} order An order.
 * @returns {string} An ISO date such as '2026-08-14'.
 */
export function orderDate(order) {
  return localDateKey(order.placedAt);
}

/**
 * Narrows a list of orders to the ones a report should count.
 *
 * Canceled orders never count, because they were never revenue.
 *
 * @param {object[]} orders Every order.
 * @param {object} filters What to keep.
 * @param {string} filters.startDate ISO date, included.
 * @param {string} filters.endDate ISO date, included.
 * @param {string} [filters.locationId] Keep only this restaurant.
 * @param {string} [filters.orderTypeId] Keep only this order type.
 * @returns {object[]} The orders that count.
 */
export function filterOrders(orders, { startDate, endDate, locationId, orderTypeId }) {
  return orders.filter((order) => {
    if (order.status === CANCELED) {
      return false;
    }
    const date = orderDate(order);
    if (date < startDate || date > endDate) {
      return false;
    }
    if (locationId && order.locationId !== locationId) {
      return false;
    }
    if (orderTypeId && order.orderTypeId !== orderTypeId) {
      return false;
    }
    return true;
  });
}

/**
 * Works out which bucket an order, or one line of it, belongs in.
 *
 * @param {string} groupBy One of the GROUP_BY_OPTIONS ids.
 * @param {object} order The order.
 * @param {object} [line] One line of it, needed for category and item.
 * @returns {string} The bucket key.
 */
function groupKeyFor(groupBy, order, line) {
  if (groupBy === 'day') {
    return orderDate(order);
  }
  if (groupBy === 'week') {
    return weekStart(orderDate(order));
  }
  if (groupBy === 'hour') {
    return String(new Date(order.placedAt).getHours()).padStart(2, '0') + ':00';
  }
  if (groupBy === 'location') {
    return order.locationId;
  }
  if (groupBy === 'orderType') {
    return order.orderTypeId;
  }
  if (groupBy === 'category') {
    return line.categoryId;
  }
  return line.itemId;
}

/** Groupings that split an order across its lines rather than counting it whole. */
export const LINE_LEVEL_GROUPINGS = ['category', 'item'];

/**
 * Builds the report table.
 *
 * Item and category groupings use line values, so they never take a share of tax or
 * delivery.
 *
 * @param {object[]} orders Every order.
 * @param {object} options What the manager asked for.
 * @param {string} options.startDate ISO date, included.
 * @param {string} options.endDate ISO date, included.
 * @param {string} options.groupBy One of the GROUP_BY_OPTIONS ids.
 * @param {string} [options.locationId] Restrict to one restaurant.
 * @param {string} [options.orderTypeId] Restrict to one order type.
 * @returns {{rows: object[], totals: object, orderCount: number}} The report.
 */
export function buildReport(orders, options) {
  const kept = filterOrders(orders, options);
  const isLineLevel = LINE_LEVEL_GROUPINGS.includes(options.groupBy);
  const buckets = new Map();

  /**
   * Finds or starts the bucket for a key.
   *
   * @param {string} key The bucket key.
   * @returns {object} The bucket.
   */
  function bucketFor(key) {
    if (!buckets.has(key)) {
      buckets.set(key, { key, revenue: 0, units: 0, orders: 0, orderIds: new Set() });
    }
    return buckets.get(key);
  }

  for (const order of kept) {
    if (isLineLevel) {
      for (const line of order.lines) {
        const bucket = bucketFor(groupKeyFor(options.groupBy, order, line));
        bucket.revenue += line.priceCents * line.quantity;
        bucket.units += line.quantity;
        bucket.orderIds.add(order.orderNumber);
      }
    } else {
      const bucket = bucketFor(groupKeyFor(options.groupBy, order));
      bucket.revenue += order.totals.total;
      bucket.units += order.lines.reduce((sum, line) => sum + line.quantity, 0);
      bucket.orderIds.add(order.orderNumber);
    }
  }

  const rows = [...buckets.values()].map((bucket) => ({
    key: bucket.key,
    revenue: bucket.revenue,
    units: bucket.units,
    orders: bucket.orderIds.size,
    averageOrder:
      bucket.orderIds.size === 0 ? 0 : Math.round(bucket.revenue / bucket.orderIds.size),
  }));

  const totalRevenue = kept.reduce((sum, order) => sum + order.totals.total, 0);
  const totalUnits = kept.reduce(
    (sum, order) => sum + order.lines.reduce((lineSum, line) => lineSum + line.quantity, 0),
    0
  );

  return {
    rows,
    orderCount: kept.length,
    totals: {
      revenue: totalRevenue,
      units: totalUnits,
      orders: kept.length,
      averageOrder: kept.length === 0 ? 0 : Math.round(totalRevenue / kept.length),
    },
  };
}

/**
 * Sorts report rows by one measure, or by their key.
 *
 * Sorting by key puts days, weeks, and hours in time order, since their keys are
 * written so that text order is time order.
 *
 * @param {object[]} rows Rows from buildReport.
 * @param {string} metric One of the METRIC_OPTIONS ids, or 'key'.
 * @param {string} [direction] 'desc' by default, or 'asc'.
 * @returns {object[]} A new, sorted array.
 */
export function sortRows(rows, metric, direction = 'desc') {
  const factor = direction === 'asc' ? 1 : -1;
  if (metric === 'key') {
    return [...rows].sort((a, b) => factor * a.key.localeCompare(b.key));
  }
  return [...rows].sort((a, b) => factor * (a[metric] - b[metric]) || a.key.localeCompare(b.key));
}

/**
 * Finds the range of the same length immediately before the chosen one.
 *
 * Shifts back by its own length, so both periods cover the same number of days.
 *
 * @param {string} startDate ISO date.
 * @param {string} endDate ISO date.
 * @returns {{startDate: string, endDate: string}} The preceding range.
 */
export function previousPeriod(startDate, endDate) {
  const days = daysInRange(startDate, endDate);
  return { startDate: addDays(startDate, -days), endDate: addDays(startDate, -1) };
}

/**
 * Works out the percentage change between two figures.
 *
 * Growth from zero has no percentage, so it returns null and the screen shows a dash.
 *
 * @param {number} current The figure now.
 * @param {number} previous The figure before.
 * @returns {number|null} The percentage change, or null when there is no baseline.
 */
export function percentChange(current, previous) {
  if (previous === 0) {
    return null;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/**
 * Decides whether the history actually reaches back across a whole period.
 *
 * Without this, a period older than the history was compared against a single day and
 * showed rises of thirty thousand percent.
 *
 * @param {object[]} orders Every order.
 * @param {string} startDate ISO date the period starts.
 * @returns {boolean} True when the history begins on or before that date.
 */
export function coversPeriod(orders, startDate) {
  if (orders.length === 0) {
    return false;
  }
  let earliest = orderDate(orders[0]);
  for (const order of orders) {
    const date = orderDate(order);
    if (date < earliest) {
      earliest = date;
    }
  }
  return earliest <= startDate;
}

/**
 * Builds the report with the preceding period alongside it.
 *
 * Each row carries the whole of its previous row, not just the chosen measure, so
 * anything that talks about revenue can read the revenue change even while the
 * table is showing items sold. It also carries its share of the rows' own total for
 * the chosen measure. For category and item rows that total is menu sales, so a
 * share is never measured against a figure that includes tax and delivery.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The same options buildReport takes.
 * @returns {{current: object, previous: object, rows: object[], range: object,
 *   isPreviousComplete: boolean}} The report, the baseline, rows carrying both plus
 *   the change between them, and whether that change is worth showing at all.
 */
export function compareWithPreviousPeriod(orders, options) {
  const current = buildReport(orders, options);
  const range = previousPeriod(options.startDate, options.endDate);
  const previous = buildReport(orders, { ...options, ...range });
  const isPreviousComplete = coversPeriod(orders, range.startDate);

  const previousByKey = new Map(previous.rows.map((row) => [row.key, row]));
  const metric = options.metric ?? 'revenue';
  // Averages do not add up across rows, so a share of average order value would be
  // meaningless. Shares stay on revenue for that measure.
  const shareMetric = metric === 'averageOrder' ? 'revenue' : metric;
  const metricTotal = current.rows.reduce((sum, row) => sum + row[shareMetric], 0);

  const rows = current.rows.map((row) => {
    const before = previousByKey.get(row.key) ?? null;
    const previousValue = before ? before[metric] : 0;
    return {
      ...row,
      previous: before,
      previousValue,
      share: metricTotal === 0 ? 0 : Math.round((row[shareMetric] / metricTotal) * 1000) / 10,
      changePercent: isPreviousComplete ? percentChange(row[metric], previousValue) : null,
    };
  });

  return { current, previous, rows, range, isPreviousComplete };
}

/**
 * Adds up the rows for the table's totals line.
 *
 * Revenue and items add straight down. Orders do not, because one order with a pie
 * and a burger sits in two category rows, so the order count is the number of
 * distinct orders, taken from the report itself.
 *
 * @param {object[]} rows Rows from buildReport.
 * @param {object} totals The report's own totals.
 * @returns {{revenue: number, units: number, orders: number, averageOrder: number}}
 *   The figures for the totals line.
 */
export function rowTotals(rows, totals) {
  const revenue = rows.reduce((sum, row) => sum + row.revenue, 0);
  const units = rows.reduce((sum, row) => sum + row.units, 0);
  return {
    revenue,
    units,
    orders: totals.orders,
    averageOrder: totals.orders === 0 ? 0 : Math.round(revenue / totals.orders),
  };
}
