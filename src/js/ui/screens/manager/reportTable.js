/**
 * The breakdown: every group the report splits into, ranked, with its share of the
 * whole, every measure side by side, and how it moved against the period before.
 *
 * The grouping, the sort, the search, and Top 10 or all are chosen right here on the
 * table. Searching and sorting redraw only the table, so typing never loses its place.
 */

import { el, keepFocus, render } from '../../dom.js';
import { segmented } from '../../components/segmented.js';
import {
  LINE_LEVEL_GROUPINGS,
  METRIC_OPTIONS,
  percentChange,
  rowTotals,
  sortRows,
} from '../../../domain/reports.js';
import { formatMetric, groupLabel, metricLabel } from '../../../app/reportNames.js';
import {
  TOP_ROWS,
  isTimeGrouping,
  labelForKey,
  setGroupBy,
  sortByColumn,
  view,
} from './reportView.js';

/** The groupings, with labels short enough to sit side by side. */
const GROUP_CHOICES = [
  { id: 'category', label: 'Category' },
  { id: 'item', label: 'Item' },
  { id: 'location', label: 'Restaurant' },
  { id: 'orderType', label: 'Order type' },
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'hour', label: 'Hour' },
];

/**
 * Puts the rows in the order the table is sorted by. Names sort by what is shown, not
 * by the id underneath, except for stretches of time, which sort by date.
 *
 * @param {object[]} rows Compared rows.
 * @returns {object[]} A new, sorted array.
 */
export function orderedRows(rows) {
  if (view.sortBy !== 'key' || isTimeGrouping()) {
    return sortRows(rows, view.sortBy, view.sortDirection);
  }
  const factor = view.sortDirection === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => factor * labelForKey(a.key).localeCompare(labelForKey(b.key)));
}

/**
 * Builds a column heading that sorts the table.
 *
 * @param {string} column 'key' or a measure id.
 * @param {string} label The heading text.
 * @param {Function} redraw Redraws the table.
 * @returns {HTMLElement} The heading cell.
 */
function sortHeading(column, label, redraw) {
  const isSorted = view.sortBy === column;
  const direction = view.sortDirection === 'asc' ? 'ascending' : 'descending';
  const classes = [column === 'key' ? 'breakdown__name' : 'numeric'];
  if (column === view.metric) {
    classes.push('is-metric');
  }
  return el(
    'th',
    { scope: 'col', class: classes.join(' '), 'aria-sort': isSorted ? direction : null },
    [
      el(
        'button',
        {
          class: `breakdown__sort${isSorted ? ' is-sorted' : ''}`,
          type: 'button',
          'data-focus-key': `report-sort-${column}`,
          onClick: () => {
            sortByColumn(column);
            keepFocus(redraw);
          },
        },
        [
          label,
          el('span', {
            class: 'breakdown__arrow',
            'aria-hidden': 'true',
            text: isSorted && view.sortDirection === 'asc' ? '▲' : '▼',
          }),
        ]
      ),
    ]
  );
}

/**
 * Builds the cell showing how a row moved.
 *
 * @param {number|null} change The percentage change, or null with no baseline.
 * @param {string} was The figure the period before, written out.
 * @param {boolean} isPreviousComplete Whether the history spans the period before.
 * @returns {HTMLElement} The cell.
 */
function changeCell(change, was, isPreviousComplete) {
  if (!isPreviousComplete) {
    return el('td', { class: 'numeric muted', text: 'n/a' });
  }
  if (change === null) {
    return el('td', { class: 'numeric' }, [
      el('span', { class: 'change change--new', text: 'New' }),
    ]);
  }
  const tone = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  const sign = change > 0 ? '+' : '';
  return el('td', { class: 'numeric' }, [
    el('span', { class: `change change--${tone}`, text: `${sign}${change}%` }),
    el('span', { class: 'change__was', text: `was ${was}` }),
  ]);
}

/**
 * Builds the measure cells for one line of the table.
 *
 * @param {object} figures A row, or the totals.
 * @returns {HTMLElement[]} One cell per measure.
 */
function metricCells(figures) {
  return METRIC_OPTIONS.map((option) =>
    el('td', {
      class: `numeric${option.id === view.metric ? ' is-metric' : ''}`,
      text: formatMetric(figures[option.id], option.id),
    })
  );
}

/**
 * Builds one row of the table.
 *
 * @param {object} row A compared row.
 * @param {number} rank Its place in the sorted list.
 * @param {boolean} isPreviousComplete Whether the history spans the period before.
 * @returns {HTMLElement} The table row.
 */
function bodyRow(row, rank, isPreviousComplete) {
  return el('tr', {}, [
    el('td', { class: 'breakdown__rank', text: String(rank) }),
    el('th', { scope: 'row', class: 'breakdown__name' }, [
      el('span', { class: 'breakdown__label', text: labelForKey(row.key) }),
      el('span', { class: 'breakdown__share' }, [
        el('span', { class: 'breakdown__bar', style: `--share: ${Math.min(row.share, 100)}%` }),
        el('span', { class: 'breakdown__percent', text: `${row.share}%` }),
      ]),
    ]),
    ...metricCells(row),
    view.isComparing
      ? changeCell(
          row.changePercent,
          formatMetric(row.previousValue, view.metric),
          isPreviousComplete
        )
      : null,
  ]);
}

/**
 * Builds the totals line along the bottom.
 *
 * @param {object} comparison What compareWithPreviousPeriod returned.
 * @returns {HTMLElement} The footer.
 */
function totalsRow(comparison) {
  const now = rowTotals(comparison.rows, comparison.current.totals);
  const before = rowTotals(comparison.previous.rows, comparison.previous.totals);
  const change = percentChange(now[view.metric], before[view.metric]);
  return el('tfoot', {}, [
    el('tr', {}, [
      el('td', { class: 'breakdown__rank' }),
      el('th', { scope: 'row', class: 'breakdown__name', text: 'Total' }),
      ...metricCells(now),
      view.isComparing
        ? changeCell(
            change,
            formatMetric(before[view.metric], view.metric),
            comparison.isPreviousComplete
          )
        : null,
    ]),
  ]);
}

/**
 * Picks the rows to show: the ones matching the search, or the top ten, or all.
 *
 * @param {object[]} sorted Every row, sorted.
 * @returns {{shown: object[], isTrimmed: boolean}} The rows, and whether some are held back.
 */
function visibleRows(sorted) {
  const query = view.rowQuery.trim().toLowerCase();
  if (query) {
    return {
      shown: sorted.filter((row) => labelForKey(row.key).toLowerCase().includes(query)),
      isTrimmed: false,
    };
  }
  if (view.isShowingAll || isTimeGrouping() || sorted.length <= TOP_ROWS) {
    return { shown: sorted, isTrimmed: false };
  }
  return { shown: sorted.slice(0, TOP_ROWS), isTrimmed: true };
}

/**
 * Builds the button that shows every row or only the top ten.
 *
 * @param {number} total How many rows there are.
 * @param {boolean} isTrimmed Whether rows are being held back now.
 * @param {Function} redraw Redraws the table.
 * @returns {HTMLElement|null} The button, or null when there is nothing to toggle.
 */
function moreButton(total, isTrimmed, redraw) {
  if (view.rowQuery.trim() || isTimeGrouping() || total <= TOP_ROWS) {
    return null;
  }
  return el(
    'button',
    {
      class: 'breakdown__more',
      type: 'button',
      'data-focus-key': 'report-more',
      onClick: () => {
        view.isShowingAll = !view.isShowingAll;
        keepFocus(redraw);
      },
    },
    isTrimmed ? `Show all ${total} rows` : `Show the top ${TOP_ROWS}`
  );
}

/**
 * Builds the table and the button under it for the current settings.
 *
 * @param {object} comparison What compareWithPreviousPeriod returned.
 * @param {Function} redraw Redraws the table.
 * @returns {HTMLElement[]} The table, then the show more button when there is one.
 */
function tableParts(comparison, redraw) {
  const sorted = orderedRows(comparison.rows);
  const { shown, isTrimmed } = visibleRows(sorted);
  const ranks = new Map(sorted.map((row, index) => [row.key, index + 1]));
  const columns = 6 + (view.isComparing ? 1 : 0);

  const head = el('tr', {}, [
    el('th', { scope: 'col', class: 'breakdown__rank', 'aria-label': 'Rank', text: '#' }),
    sortHeading('key', groupLabel(view.groupBy), redraw),
    ...METRIC_OPTIONS.map((option) => sortHeading(option.id, option.label, redraw)),
    view.isComparing ? el('th', { scope: 'col', class: 'numeric', text: 'Change' }) : null,
  ]);
  const body =
    shown.length > 0
      ? shown.map((row) => bodyRow(row, ranks.get(row.key), comparison.isPreviousComplete))
      : [
          el('tr', {}, [
            el('td', {
              colspan: String(columns),
              class: 'breakdown__none',
              text: `Nothing matches "${view.rowQuery.trim()}".`,
            }),
          ]),
        ];

  const table = el('div', { class: 'breakdown__scroll' }, [
    el('table', { class: 'breakdown__table' }, [
      el('caption', {
        class: 'visually-hidden',
        text: `${metricLabel(view.metric)} by ${groupLabel(view.groupBy).toLowerCase()}. Each column heading sorts the table.`,
      }),
      el('thead', {}, [head]),
      el('tbody', {}, body),
      totalsRow(comparison),
    ]),
  ]);
  return [table, moreButton(sorted.length, isTrimmed, redraw)];
}

/**
 * Writes the notes under the table that explain what its totals count.
 *
 * @param {object} comparison What compareWithPreviousPeriod returned.
 * @returns {HTMLElement[]} The notes that apply.
 */
function footnotes(comparison) {
  const notes = [];
  if (LINE_LEVEL_GROUPINGS.includes(view.groupBy)) {
    notes.push(
      'Revenue here is menu price times quantity, before discounts, delivery, and tax, so it adds up to less than the revenue figure at the top.',
      'An order with a pie and a coffee counts once in each category, so the order counts add up to more than the total, which counts each order once.'
    );
  }
  if (view.metric === 'averageOrder') {
    notes.push('Averages do not add up across rows, so the shares are of revenue.');
  }
  if (view.isComparing && !comparison.isPreviousComplete) {
    notes.push(
      'The order history does not reach back across the period before, so there is no change to show.'
    );
  }
  return notes.map((note) => el('p', { class: 'breakdown__note', text: note }));
}

/**
 * Builds the box for searching the rows.
 *
 * @param {Function} redraw Redraws the table.
 * @returns {HTMLElement|null} The box, or null for stretches of time, which have no names.
 */
function searchBox(redraw) {
  if (isTimeGrouping()) {
    return null;
  }
  const prompt = `Find a ${groupLabel(view.groupBy).toLowerCase()}`;
  return el('label', { class: 'breakdown__search' }, [
    el('span', { class: 'visually-hidden', text: prompt }),
    el('input', {
      class: 'field__control',
      type: 'search',
      placeholder: prompt,
      value: view.rowQuery,
      'data-focus-key': 'report-search',
      onInput: (event) => {
        view.rowQuery = event.target.value;
        redraw();
      },
    }),
  ]);
}

/**
 * Builds the breakdown card.
 *
 * @param {object} comparison What compareWithPreviousPeriod returned.
 * @param {Function} onChange Redraws the whole report, for a new grouping.
 * @returns {HTMLElement} The card.
 */
export function breakdownCard(comparison, onChange) {
  const host = el('div', { class: 'breakdown__body' });
  const redraw = () => render(host, tableParts(comparison, redraw));
  redraw();

  return el('section', { class: 'report-card breakdown', 'aria-labelledby': 'breakdown-title' }, [
    el('header', { class: 'report-card__head' }, [
      el('h2', { class: 'report-card__title', id: 'breakdown-title', text: 'Breakdown' }),
      el('p', {
        class: 'report-card__sub',
        text: `${metricLabel(view.metric)} by ${groupLabel(view.groupBy).toLowerCase()}, with each row's share of the total. Press a heading to sort.`,
      }),
    ]),
    el('div', { class: 'breakdown__toolbar' }, [
      segmented({
        label: 'Break down by',
        choices: GROUP_CHOICES,
        value: view.groupBy,
        focusKey: 'report-group',
        className: 'segmented--scroll',
        onSelect: (id) => {
          setGroupBy(id);
          onChange();
        },
      }),
      searchBox(redraw),
    ]),
    comparison.rows.length === 0
      ? el('p', {
          class: 'breakdown__none',
          text: 'No orders fall inside this range and these filters.',
        })
      : host,
    ...footnotes(comparison),
  ]);
}
