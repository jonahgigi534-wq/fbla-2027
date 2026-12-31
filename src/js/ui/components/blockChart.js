/**
 * Columns of small blocks, one column per day or hour, with the tallest picked out.
 *
 * Every block is worth the same round amount, written under the chart, so a column can be
 * counted. Pointing at a column reads it out above the chart. Screen readers get the
 * figures as a list.
 */

import { el } from '../dom.js';
import { niceTicks } from './chartMath.js';

/** How many blocks a full column holds. */
const ROWS = 10;

/** Longest axis that can show every label. Past this, every third one is shown. */
const MOST_LABELS = 8;

/**
 * Builds one column.
 *
 * @param {object} entry The day or hour, with its label and value.
 * @param {object} context How to draw it.
 * @returns {HTMLElement} The column.
 */
function column(entry, { index, top, isTallest, shownLabel, format, onPoint }) {
  // Anything above zero gets a block, so a slow hour never looks like a closed one.
  const filled = entry.value > 0 ? Math.max(1, Math.round((entry.value / top) * ROWS)) : 0;
  const blocks = Array.from({ length: ROWS }, (_, row) =>
    el('span', {
      class: `blocks__block${ROWS - row <= filled ? ' is-filled' : ''}`,
      style: `--rise: ${ROWS - row + index}`,
    })
  );
  return el(
    'li',
    {
      class: `blocks__column${isTallest ? ' is-tallest' : ''}`,
      onPointerEnter: () => onPoint(entry),
    },
    [
      el('span', { class: 'visually-hidden', text: `${entry.label}: ${format(entry.value)}` }),
      el('span', { class: 'blocks__stack', 'aria-hidden': 'true' }, blocks),
      el('span', { class: 'blocks__label', 'aria-hidden': 'true', text: shownLabel }),
    ]
  );
}

/**
 * Builds the chart.
 *
 * @param {object} options What to draw.
 * @param {Array<{key: string, label: string, value: number}>} options.entries One per
 *   column, in order. At least one is above zero.
 * @param {string} options.tallestKey The key of the column to pick out.
 * @param {Function} options.format Writes a value in full, with what it counts.
 * @param {Function} options.blockWorth Writes what one block is worth.
 * @param {Function} options.shorten Writes a label briefly, for under the column.
 * @returns {HTMLElement} The chart.
 */
export function blockChart({ entries, tallestKey, format, blockWorth, shorten }) {
  const ticks = niceTicks(Math.max(...entries.map((entry) => entry.value)));
  const top = ticks[ticks.length - 1];
  const tallest = entries.find((entry) => entry.key === tallestKey);
  const readout = el('p', { class: 'blocks__readout', 'aria-hidden': 'true' });

  /**
   * Shows one column's figure above the chart.
   *
   * @param {object} entry The day or hour.
   * @returns {void}
   */
  function point(entry) {
    readout.replaceChildren(
      el('strong', { text: entry.label }),
      ` ${format(entry.value)}${entry === tallest ? ', the busiest' : ''}`
    );
  }
  point(tallest);

  const step = entries.length > MOST_LABELS ? 3 : 1;
  const columns = entries.map((entry, index) =>
    column(entry, {
      index,
      top,
      format,
      isTallest: entry === tallest,
      shownLabel: index % step === 0 ? shorten(entry.label) : '',
      onPoint: point,
    })
  );
  return el('div', { class: 'blocks' }, [
    readout,
    el('ul', { class: 'blocks__columns', onPointerLeave: () => point(tallest) }, columns),
    el('p', {
      class: 'breakdown__note',
      text: `Each block is ${blockWorth(Math.round((top / ROWS) * 100) / 100)}.`,
    }),
  ]);
}
