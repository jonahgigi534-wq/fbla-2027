/**
 * Getting the report off the screen as a CSV file a spreadsheet can open.
 *
 * The file holds every row, not only the ten on screen, and the share and change
 * columns the table shows, so the numbers can be worked on further without anything
 * having to be added back by hand.
 */

import { el, render } from '../../dom.js';
import { showToast } from '../../components/toast.js';
import { toCsv } from '../../../domain/csv.js';
import { countOf } from '../../../domain/words.js';
import { groupLabel, isMoneyMetric, metricLabel } from '../../../app/reportNames.js';
import { labelForKey, view } from './reportView.js';

/**
 * Writes cents as dollars with two places, which every spreadsheet reads as a number.
 *
 * @param {number} cents An amount in cents.
 * @returns {string} Such as '12.50'.
 */
function dollars(cents) {
  return (cents / 100).toFixed(2);
}

/**
 * Builds the CSV text for a set of rows.
 *
 * @param {object[]} rows Every row, in the order shown.
 * @param {boolean} isComparing Whether the previous period columns hold anything.
 * @returns {string} The CSV.
 */
function reportCsv(rows, isComparing) {
  const measure = metricLabel(view.metric);
  const isMoney = isMoneyMetric(view.metric);
  const headers = [
    groupLabel(view.groupBy),
    'Revenue',
    'Items sold',
    'Orders',
    'Average order',
    'Share %',
    ...(isComparing ? [`Previous ${measure.toLowerCase()}`, 'Change %'] : []),
  ];
  const body = rows.map((row) => [
    labelForKey(row.key),
    dollars(row.revenue),
    row.units,
    row.orders,
    dollars(row.averageOrder),
    row.share,
    ...(isComparing
      ? [
          isMoney ? dollars(row.previousValue) : row.previousValue,
          row.changePercent === null ? '' : row.changePercent,
        ]
      : []),
  ]);
  return toCsv(headers, body);
}

/**
 * Offers the rows as a CSV file.
 *
 * If the browser blocks the download, the CSV is shown in a text box to copy instead.
 *
 * @param {object[]} rows Every row, in the order shown.
 * @param {HTMLElement} fallbackHost Where to put the text box if the download fails.
 * @param {boolean} isComparing Whether to include the previous period columns.
 * @returns {void}
 */
export function exportCsv(rows, fallbackHost, isComparing) {
  const csv = reportCsv(rows, isComparing);
  try {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = el('a', {
      href: url,
      download: `house-of-pies-${view.groupBy}-${view.startDate}-to-${view.endDate}.csv`,
    });
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${countOf(rows.length, 'row')} as CSV.`);
  } catch {
    render(fallbackHost, [
      el('p', {
        class: 'field__hint',
        text: 'This browser blocked the download, so here is the CSV to copy instead.',
      }),
      el('textarea', { class: 'field__control', rows: '8', readonly: true }, csv),
    ]);
    showToast('Download blocked here. The CSV is on screen to copy.', 'error');
  }
}
