/**
 * The bar of controls across the top of the reports screen: which dates, which
 * restaurant, which kind of order, and whether to measure against the period before.
 *
 * What the report is grouped by lives on the breakdown table and which measure is
 * charted lives on the headline figures, next to the things they change.
 */

import { el } from '../../dom.js';
import { segmented } from '../../components/segmented.js';
import { LOCATIONS } from '../../../data/locations.js';
import { ORDER_TYPES } from '../../../app/store.js';
import { RANGE_PRESETS, activePreset, applyPreset, view } from './reportView.js';

/**
 * Builds one labeled dropdown.
 *
 * @param {string} id Element id.
 * @param {string} label Visible label.
 * @param {Array<{id: string, label: string}>} options What to choose from.
 * @param {string} value The current value.
 * @param {Function} onChange Called with the new value.
 * @returns {HTMLElement} The field.
 */
function selectField(id, label, options, value, onChange) {
  return el('label', { class: 'field report-controls__field', for: id }, [
    el('span', { class: 'field__label', text: label }),
    el(
      'select',
      {
        class: 'field__control',
        id,
        'data-focus-key': id,
        onChange: (event) => onChange(event.target.value),
      },
      options.map((option) =>
        el('option', { value: option.id, selected: option.id === value }, option.label)
      )
    ),
  ]);
}

/**
 * Builds one labeled date box.
 *
 * @param {string} id Element id.
 * @param {string} label Visible label.
 * @param {string} key Which end of the range it sets, 'startDate' or 'endDate'.
 * @param {Function} onChange Called after the date changes.
 * @returns {HTMLElement} The field.
 */
function dateField(id, label, key, onChange) {
  return el('label', { class: 'field report-controls__field', for: id }, [
    el('span', { class: 'field__label', text: label }),
    el('input', {
      class: 'field__control',
      id,
      type: 'date',
      value: view[key],
      'data-focus-key': id,
      // A date box reports a change for each part typed, and can be blank partway
      // through. A blank is not a new range, so the report waits for a whole date.
      onChange: (event) => {
        if (event.target.value === '') {
          return;
        }
        view[key] = event.target.value;
        onChange();
      },
    }),
  ]);
}

/**
 * Builds the switch that turns the comparison with the period before on and off.
 *
 * @param {Function} onChange Called after it flips.
 * @returns {HTMLElement} The switch.
 */
function compareSwitch(onChange) {
  return el('label', { class: 'switch', for: 'report-compare' }, [
    el('input', {
      class: 'switch__input',
      id: 'report-compare',
      type: 'checkbox',
      role: 'switch',
      checked: view.isComparing,
      'data-focus-key': 'report-compare',
      onChange: (event) => {
        view.isComparing = event.target.checked;
        onChange();
      },
    }),
    el('span', { class: 'switch__track', 'aria-hidden': 'true' }),
    el('span', { class: 'switch__label', text: 'Compare with the period before' }),
  ]);
}

/**
 * Marks the range button that matches the dates in the boxes, without rebuilding them.
 *
 * A date typed by hand redraws only the report, so the box being typed in stays put,
 * and this keeps the 7, 30, and 90 day buttons honest about what is showing.
 *
 * @param {HTMLElement} root The screen holding the controls.
 * @returns {void}
 */
export function markActivePreset(root) {
  const active = activePreset();
  for (const preset of RANGE_PRESETS) {
    root
      .querySelector(`[data-focus-key="report-range-${preset.id}"]`)
      ?.setAttribute('aria-pressed', String(preset.id === active));
  }
}

/**
 * Builds the control bar.
 *
 * @param {Function} onChange Called after any control changes.
 * @param {Function} onDatesChange Called after a date is typed, to redraw only the report.
 * @returns {HTMLElement} The bar.
 */
export function controls(onChange, onDatesChange) {
  const presets = segmented({
    label: 'Date range',
    choices: RANGE_PRESETS,
    value: activePreset(),
    focusKey: 'report-range',
    onSelect: (id) => {
      applyPreset(RANGE_PRESETS.find((preset) => preset.id === id));
      onChange();
    },
  });

  return el('section', { class: 'report-controls', 'aria-label': 'Report settings' }, [
    el('div', { class: 'report-controls__group' }, [
      el('div', { class: 'field report-controls__field' }, [
        el('span', { class: 'field__label', text: 'Last' }),
        presets,
      ]),
      dateField('report-start', 'From', 'startDate', onDatesChange),
      dateField('report-end', 'To', 'endDate', onDatesChange),
    ]),
    el('div', { class: 'report-controls__group' }, [
      selectField(
        'report-location',
        'Restaurant',
        [
          { id: '', label: 'All restaurants' },
          ...LOCATIONS.map((location) => ({ id: location.id, label: location.name })),
        ],
        view.locationId,
        (value) => {
          view.locationId = value;
          onChange();
        }
      ),
      selectField(
        'report-type',
        'Order type',
        [{ id: '', label: 'All order types' }, ...ORDER_TYPES],
        view.orderTypeId,
        (value) => {
          view.orderTypeId = value;
          onChange();
        }
      ),
      compareSwitch(onChange),
    ]),
  ]);
}
