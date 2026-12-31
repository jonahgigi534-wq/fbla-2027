/**
 * A donut for a whole split into a few parts, with its figures in a list beside it.
 *
 * The list is the way in: each row is a button, so the parts can be read and chosen with
 * the keyboard. Pointing at a row or its slice shows that part in the middle.
 */

import { el, svgEl } from '../dom.js';

/** Radius of the ring in drawing units. */
const RADIUS = 40;

/** Thickness of the ring. */
const THICKNESS = 15;

/** Space left between slices, in drawing units. */
const GAP = 1.6;

/** The full way round the ring. */
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Works out where each slice starts and how long it is.
 *
 * @param {number[]} values One per part.
 * @returns {Array<{start: number, length: number}>} Distances round the ring.
 */
export function sliceArcs(values) {
  const total = values.reduce((sum, value) => sum + value, 0);
  const isAlone = values.filter((value) => value > 0).length <= 1;
  let start = 0;
  return values.map((value) => {
    const whole = total === 0 ? 0 : (value / total) * CIRCUMFERENCE;
    const arc = { start, length: isAlone ? whole : Math.max(whole - GAP, 0) };
    start += whole;
    return arc;
  });
}

/**
 * Builds the ring.
 *
 * @param {object[]} parts The parts.
 * @returns {SVGElement} The drawing, hidden from screen readers since the list says it all.
 */
function ring(parts) {
  const arcs = sliceArcs(parts.map((part) => part.value));
  return svgEl(
    'svg',
    { class: 'donut__ring', viewBox: '0 0 100 100', 'aria-hidden': 'true', focusable: 'false' },
    parts.map((part, index) =>
      svgEl('circle', {
        class: 'donut__slice',
        'data-key': part.key,
        cx: 50,
        cy: 50,
        r: RADIUS,
        fill: 'none',
        stroke: part.color,
        'stroke-width': THICKNESS,
        'stroke-dasharray': `${arcs[index].length} ${CIRCUMFERENCE}`,
        'stroke-dashoffset': -arcs[index].start,
        transform: 'rotate(-90 50 50)',
      })
    )
  );
}

/**
 * Builds the donut and its list.
 *
 * @param {object} options What to draw.
 * @param {Array<{key: string, label: string, value: number, color: string, figure: string,
 *   share: string}>} options.parts The parts, in a fixed order.
 * @param {{figure: string, label: string}} options.whole What the middle says at rest.
 * @param {string} options.pickedKey The part the page is filtered to, or an empty string.
 * @param {Function} options.onPick Called with a key when its row is pressed.
 * @returns {HTMLElement} The chart.
 */
export function donutChart({ parts, whole, pickedKey, onPick }) {
  const figure = el('strong', { class: 'donut__figure' });
  const label = el('span', { class: 'donut__label' });
  const svg = ring(parts);
  const host = el('div', { class: 'donut' });

  /**
   * Shows one part in the middle and fades the others, or goes back to the whole.
   *
   * @param {string} key The part, or an empty string for the whole.
   * @returns {void}
   */
  function point(key) {
    const part = parts.find((candidate) => candidate.key === key);
    figure.textContent = part ? part.share : whole.figure;
    label.textContent = part ? part.label : whole.label;
    for (const slice of svg.children) {
      slice.classList.toggle('is-faded', Boolean(part) && slice.dataset.key !== key);
    }
  }
  svg.addEventListener('pointerover', (event) => point(event.target.dataset.key ?? pickedKey));
  svg.addEventListener('pointerleave', () => point(pickedKey));
  point(pickedKey);

  const rows = parts.map((part) =>
    el('li', {}, [
      el(
        'button',
        {
          class: 'donut__row',
          type: 'button',
          'aria-pressed': String(part.key === pickedKey),
          'data-focus-key': `report-part-${part.key}`,
          onClick: () => onPick(part.key),
          onPointerEnter: () => point(part.key),
          onPointerLeave: () => point(pickedKey),
          onFocus: () => point(part.key),
          onBlur: () => point(pickedKey),
        },
        [
          el('span', { class: 'donut__swatch', style: `background: ${part.color}` }),
          el('span', { class: 'donut__name', text: part.label }),
          el('span', { class: 'donut__value', text: part.figure }),
          el('span', { class: 'donut__share', text: part.share }),
        ]
      ),
    ])
  );
  host.append(
    el('div', { class: 'donut__plot' }, [
      svg,
      el('div', { class: 'donut__middle', 'aria-hidden': 'true' }, [figure, label]),
    ]),
    el('ul', { class: 'donut__rows' }, rows)
  );
  return host;
}
