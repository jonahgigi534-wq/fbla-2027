/**
 * When the orders come in: a table of weekday against hour, each square shaded by
 * how many orders that hour sees in an average week.
 *
 * It is a real table, so a screen reader can walk it row by row and hear each count.
 * Pointing at a square, or moving through them with the arrow keys once the grid has
 * focus, writes the details in the line underneath.
 */

import { el } from '../dom.js';
import { hourLabel } from '../../domain/reportSeries.js';

/** The arrow keys and the row and column step each one makes. */
const MOVES = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/**
 * Writes an hour as briefly as it can be, for the narrow column headings.
 *
 * @param {number} hour 0 to 23.
 * @returns {string} Such as "9a" or "12p".
 */
function compactHour(hour) {
  return hourLabel(hour).replace(' am', 'a').replace(' pm', 'p');
}

/**
 * Describes one square in words.
 *
 * @param {object} row The weekday row.
 * @param {object} cell The square.
 * @param {Function} formatMoney Writes cents as dollars.
 * @returns {string} The description.
 */
function describeCell(row, cell, formatMoney) {
  const when = `${row.name}s, ${hourLabel(cell.hour)}`;
  if (row.weeks === 0) {
    return `${when}: no ${row.name}s fall in this range.`;
  }
  const span = row.weeks === 1 ? `one ${row.name}` : `${row.weeks} ${row.name}s`;
  if (cell.orders === 0) {
    return `${when}: no orders across ${span}.`;
  }
  const average = Math.round(cell.perWeek * 10) / 10;
  const count = `${cell.orders} order${cell.orders === 1 ? '' : 's'}`;
  return `${when}: ${count} across ${span}, about ${average} a week, ${formatMoney(cell.revenue)} in sales.`;
}

/**
 * The line under the grid before anything is pointed at: the busiest square.
 *
 * @param {object} grid The grid data.
 * @param {Function} formatMoney Writes cents as dollars.
 * @returns {string} The description.
 */
function defaultReadout(grid, formatMoney) {
  const row = grid.rows.find((entry) => entry.day === grid.busiest.day);
  const cell = row.cells.find((entry) => entry.hour === grid.busiest.hour);
  return `Busiest. ${describeCell(row, cell, formatMoney)}`;
}

/**
 * Builds one shaded square.
 *
 * @param {object} row The weekday row.
 * @param {object} cell The square.
 * @param {object} context The grid, the money formatter, and the readout setter.
 * @returns {HTMLElement} The table cell.
 */
function heatCell(row, cell, { grid, formatMoney, read }) {
  const strength = grid.peak === 0 ? 0 : Math.round((cell.perWeek / grid.peak) * 100);
  const isBusiest = grid.busiest.day === row.day && grid.busiest.hour === cell.hour;
  const text = describeCell(row, cell, formatMoney);
  const classes = ['heat__cell', isBusiest ? 'is-busiest' : '', cell.orders === 0 ? 'is-empty' : ''];
  return el(
    'td',
    {
      class: classes.join(' ').trim(),
      style: `--heat: ${strength}%`,
      'data-day': row.day,
      'data-hour': cell.hour,
      onPointerenter: () => read(text, row.day, cell.hour),
    },
    [el('span', { class: 'visually-hidden', text })]
  );
}

/**
 * Lets the arrow keys move a highlight around the grid, starting at the busiest square.
 *
 * @param {HTMLElement} table The table.
 * @param {object} grid The grid data.
 * @param {Function} readAt Reads the square at a row and column index.
 * @returns {void}
 */
function attachKeys(table, grid, readAt) {
  let row = Math.max(0, grid.rows.findIndex((entry) => entry.day === grid.busiest.day));
  let column = Math.max(0, grid.hours.indexOf(grid.busiest.hour));

  table.addEventListener('focus', () => readAt(row, column));
  table.addEventListener('keydown', (event) => {
    const move = MOVES[event.key];
    if (!move) {
      return;
    }
    event.preventDefault();
    row = Math.max(0, Math.min(grid.rows.length - 1, row + move[0]));
    column = Math.max(0, Math.min(grid.hours.length - 1, column + move[1]));
    readAt(row, column);
  });
}

/**
 * Builds the table itself.
 *
 * @param {object} context The grid, the money formatter, and the readout setter.
 * @returns {HTMLElement} The table.
 */
function heatTable(context) {
  const { grid } = context;
  return el('table', { class: 'heat__table', tabindex: '0', 'data-focus-key': 'report-heat' }, [
    el('caption', {
      class: 'visually-hidden',
      text: 'Orders by weekday and hour. Use the arrow keys to move between squares.',
    }),
    el('thead', {}, [
      el('tr', {}, [
        el('td', { class: 'heat__corner' }),
        ...grid.hours.map((hour) =>
          el(
            'th',
            { scope: 'col', class: 'heat__hour', 'aria-label': hourLabel(hour) },
            compactHour(hour)
          )
        ),
      ]),
    ]),
    el(
      'tbody',
      {},
      grid.rows.map((row) =>
        el('tr', {}, [
          el('th', { scope: 'row', class: 'heat__day', 'aria-label': row.name }, row.name.slice(0, 3)),
          ...row.cells.map((cell) => heatCell(row, cell, context)),
        ])
      )
    ),
  ]);
}

/**
 * Builds the heat grid.
 *
 * @param {object} options What to draw.
 * @param {object} options.grid The result of weekHourGrid.
 * @param {Function} options.formatMoney Writes cents as dollars.
 * @returns {HTMLElement} The grid with its legend and readout.
 */
export function heatGrid({ grid, formatMoney }) {
  if (!grid.busiest) {
    return el('p', { class: 'heat__empty', text: 'No orders in this range, so nothing to map.' });
  }

  const readout = el('p', { class: 'heat__readout', 'aria-live': 'polite' });
  const holder = { table: null };
  const read = (text, day, hour) => {
    readout.textContent = text;
    holder.table.querySelector('.is-reading')?.classList.remove('is-reading');
    holder.table.querySelector(`[data-day="${day}"][data-hour="${hour}"]`)?.classList.add('is-reading');
  };
  const table = heatTable({ grid, formatMoney, read });
  holder.table = table;

  attachKeys(table, grid, (rowIndex, column) => {
    const row = grid.rows[rowIndex];
    const cell = row.cells[column];
    read(describeCell(row, cell, formatMoney), row.day, cell.hour);
  });
  const reset = () => {
    readout.textContent = defaultReadout(grid, formatMoney);
    table.querySelector('.is-reading')?.classList.remove('is-reading');
  };
  table.addEventListener('pointerleave', () => {
    if (document.activeElement !== table) {
      reset();
    }
  });
  table.addEventListener('blur', reset);
  reset();

  return el('div', { class: 'heat' }, [
    el('div', { class: 'heat__scroll' }, [table]),
    el('div', { class: 'heat__foot' }, [
      el('div', { class: 'heat__legend', 'aria-hidden': 'true' }, [
        el('span', { text: 'Quiet' }),
        el('span', { class: 'heat__ramp' }),
        el('span', { text: 'Busy' }),
      ]),
      readout,
    ]),
  ]);
}
