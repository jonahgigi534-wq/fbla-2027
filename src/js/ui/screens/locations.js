/**
 * The Find a restaurant screen: a search box and the six restaurants on the left, and
 * a map with every one of them marked on the right, numbered the same way.
 *
 * It also stands in for the menu, cart, and checkout until a restaurant is chosen.
 * main.js shows it in their place with isAskingFirst set, and choosing a restaurant
 * updates the store, which draws the screen that was asked for in the first place.
 *
 * The map is built once and kept, because the store redraws this screen on every
 * change and a map that started over each time would lose where the customer had
 * moved it.
 */

import { el, render, svgEl } from '../dom.js';
import { searchIcon } from '../components/menuBar.js';
import { createTexasMap } from '../components/texasMap.js';
import { LOCATIONS, DAY_NAMES } from '../../data/locations.js';
import { PLACES, ZIP_AREAS, ZIP_POINTS } from '../../data/places.js';
import { describeStatus } from '../../domain/hours.js';
import { findPlace, nearestFirst } from '../../domain/geo.js';
import { getState } from '../../app/store.js';
import { setLocation, setOrderType } from '../../app/actions.js';
import { navigate } from '../../app/router.js';

/** Below this many miles, distances keep one decimal place. */
const SHORT_TRIP_MILES = 10;

/** Where the search looks, all of it bundled with the app. */
const SEARCH_TABLES = { places: PLACES, zipPoints: ZIP_POINTS, zipAreas: ZIP_AREAS };

/**
 * What the customer last searched for, and which restaurant they last pressed.
 * Kept between redraws for the same reason as the map.
 */
const screen = {
  query: '',
  place: null,
  isNotFound: false,
  selectedId: null,
  isAskingFirst: false,
  map: null,
};

/**
 * The map, built the first time the screen is shown.
 *
 * @returns {object} The map from createTexasMap.
 */
function getMap() {
  if (!screen.map) {
    screen.map = createTexasMap({
      locations: LOCATIONS,
      onSelect: (id) => selectRestaurant(id, true),
    });
  }
  return screen.map;
}

/**
 * Marks a restaurant as the one being looked at, on the map and in the list.
 *
 * @param {string} id The restaurant's id.
 * @param {boolean} isFromMap True when its pin was pressed, so the list scrolls to it.
 * @returns {void}
 */
function selectRestaurant(id, isFromMap) {
  screen.selectedId = id;
  const map = getMap();
  map.select(id);
  map.showLocation(id);
  for (const card of document.querySelectorAll('.restaurant-card')) {
    const isSelected = card.dataset.id === id;
    card.classList.toggle('restaurant-card--selected', isSelected);
    if (isSelected && isFromMap) {
      card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

/**
 * Orders from a restaurant and moves on. When the screen stands in for the menu or
 * the cart, the store update alone brings that screen back, so there is nowhere to go.
 *
 * @param {string} id The restaurant's id.
 * @param {boolean} [isDelivery] Whether the order is to be delivered. Otherwise the
 *   order keeps whichever way it was set to be collected.
 * @returns {void}
 */
function chooseRestaurant(id, isDelivery = false) {
  const isAskingFirst = screen.isAskingFirst;
  if (isDelivery) {
    setOrderType('delivery');
  }
  setLocation(id);
  if (!isAskingFirst) {
    navigate('/menu');
  }
}

/**
 * Writes a distance the way a person would say it.
 *
 * @param {number} miles The distance.
 * @returns {string} For example "4.2 miles" or "160 miles".
 */
function formatMiles(miles) {
  const rounded = miles < SHORT_TRIP_MILES ? miles.toFixed(1) : String(Math.round(miles));
  return `${rounded} ${rounded === '1.0' ? 'mile' : 'miles'}`;
}

/**
 * Builds one restaurant in the list, under the same number as its pin on the map.
 *
 * @param {object} location A restaurant from data/locations.js.
 * @param {object} context What the card needs to know.
 * @param {number} context.number Its place in the list, counting from 1.
 * @param {number|null} context.miles How far it is from the searched place, or null.
 * @param {Date} context.now The moment to describe the opening hours at.
 * @param {string|null} context.currentId The restaurant already being ordered from.
 * @returns {HTMLElement} The card.
 */
function restaurantCard(location, { number, miles, now, currentId }) {
  const status = describeStatus(location, now, DAY_NAMES);
  const isCurrent = location.id === currentId;
  const isSelected = location.id === screen.selectedId;
  return el(
    'li',
    {
      class: `restaurant-card${isSelected ? ' restaurant-card--selected' : ''}`,
      'data-id': location.id,
      // Anywhere on the card finds it on the map, the way the name does for the keyboard.
      onClick: (event) => {
        if (!event.target.closest('button, a')) {
          selectRestaurant(location.id, false);
        }
      },
    },
    [
      el('span', { class: 'restaurant-card__number', 'aria-hidden': 'true', text: String(number) }),
      el('div', { class: 'restaurant-card__facts' }, [
        el('div', { class: 'restaurant-card__heading' }, [
          el(
            'button',
            {
              class: 'restaurant-card__name',
              type: 'button',
              'aria-label': `Show ${location.name} on the map`,
              onClick: () => selectRestaurant(location.id, false),
            },
            location.name
          ),
          miles === null
            ? null
            : el('span', { class: 'restaurant-card__miles', text: formatMiles(miles) }),
        ]),
        el('address', { class: 'restaurant-card__address' }, [
          location.street,
          el('br'),
          location.cityStateZip,
        ]),
        el('p', {
          class: `restaurant-card__status${status.isOpen ? '' : ' restaurant-card__status--closed'}`,
          text: status.text,
        }),
        el('a', {
          class: 'restaurant-card__phone',
          href: `tel:+1${location.phone.replace(/\D/g, '')}`,
          text: location.phone,
        }),
        el('div', { class: 'restaurant-card__actions' }, [
          el(
            'button',
            {
              class: 'button button--small',
              type: 'button',
              'aria-label': `${isCurrent ? 'Keep ordering' : 'Order now'} from ${location.name}`,
              onClick: () => chooseRestaurant(location.id),
            },
            isCurrent ? 'Keep ordering' : 'Order now'
          ),
          el(
            'button',
            {
              class: 'button button--small button--secondary',
              type: 'button',
              'aria-label': `Delivery from ${location.name}`,
              onClick: () => chooseRestaurant(location.id, true),
            },
            'Delivery'
          ),
        ]),
      ]),
    ]
  );
}

/**
 * The crossed out pin shown when a search finds nothing.
 *
 * @returns {SVGSVGElement} The icon.
 */
function pinSlashIcon() {
  const paths = [
    'M12 21s-6.5-6.2-6.5-11.2A6.5 6.5 0 0 1 12 3.3a6.5 6.5 0 0 1 6.5 6.5c0 5-6.5 11.2-6.5 11.2Z',
    'M12 12.3a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
    'M4 4l16 16',
  ];
  return svgEl(
    'svg',
    { viewBox: '0 0 24 24', class: 'find-restaurant__empty-icon', 'aria-hidden': 'true' },
    paths.map((d) => svgEl('path', { d }))
  );
}

/**
 * The note shown when a search finds nothing.
 *
 * @returns {HTMLElement} The empty state.
 */
function notFoundState() {
  return el('div', { class: 'find-restaurant__empty', role: 'status' }, [
    pinSlashIcon(),
    el('p', { class: 'find-restaurant__empty-title', text: 'We could not find that place.' }),
    el('p', { text: 'Search for a different location, like Katy or 77057.' }),
    el(
      'button',
      { class: 'button button--small button--secondary', type: 'button', onClick: clearSearch },
      'Show all six restaurants'
    ),
  ]);
}

/**
 * What goes under the search box: the restaurants, nearest first once a place is
 * known, or a note that the place could not be found.
 *
 * @returns {HTMLElement[]} The summary line and the list, or the empty state.
 */
function buildResults() {
  if (screen.isNotFound) {
    return [notFoundState()];
  }
  const state = getState();
  const context = {
    now: new Date(),
    currentId: state.hasChosenLocation ? state.locationId : null,
  };
  const ranked = screen.place
    ? nearestFirst(LOCATIONS, screen.place)
    : LOCATIONS.map((location) => ({ location, miles: null }));
  getMap().setOrder(ranked.map(({ location }) => location.id));
  const count = `${ranked.length} restaurants`;
  return [
    el('p', {
      class: 'find-restaurant__count',
      role: 'status',
      text: screen.place ? `${count} near ${screen.place.label}` : `${count} in the Houston area`,
    }),
    el(
      'ol',
      { class: 'find-restaurant__list' },
      ranked.map(({ location, miles }, index) =>
        restaurantCard(location, { ...context, number: index + 1, miles })
      )
    ),
  ];
}

/**
 * Looks up what was typed and points the map and the list at it. Only the results
 * are drawn again, so the search box keeps its focus.
 *
 * @param {string} query What was typed.
 * @returns {void}
 */
function runSearch(query) {
  const isBlank = query.trim() === '';
  const place = isBlank ? null : findPlace(query, SEARCH_TABLES);
  screen.query = query;
  screen.place = place;
  screen.isNotFound = !isBlank && place === null;
  const map = getMap();
  if (place) {
    map.showPlace(place, nearestFirst(LOCATIONS, place)[0].location.id);
  } else {
    map.showPlace(null);
    map.showAll();
  }
  const results = document.querySelector('.find-restaurant__results');
  if (results) {
    render(results, buildResults());
  }
}

/**
 * Forgets the search and shows every restaurant again.
 *
 * @returns {void}
 */
function clearSearch() {
  const input = document.querySelector('.find-restaurant__input');
  if (input) {
    input.value = '';
    input.focus();
  }
  runSearch('');
}

/**
 * Builds the search box.
 *
 * @returns {HTMLElement} The search form.
 */
function buildSearch() {
  const input = el('input', {
    class: 'find-restaurant__input',
    id: 'restaurant-search',
    type: 'search',
    name: 'place',
    placeholder: 'Enter a city or ZIP code',
    autocomplete: 'postal-code',
    value: screen.query,
  });
  return el(
    'form',
    {
      class: 'find-restaurant__search',
      role: 'search',
      onSubmit: (event) => {
        event.preventDefault();
        runSearch(input.value);
      },
    },
    [
      el('label', { class: 'visually-hidden', for: 'restaurant-search', text: 'City or ZIP code' }),
      input,
      el('button', { class: 'find-restaurant__go', type: 'submit', 'aria-label': 'Search' }, [
        searchIcon('find-restaurant__go-icon'),
      ]),
    ]
  );
}

/**
 * Renders the Find a restaurant screen.
 *
 * @param {HTMLElement} container The main element to render into.
 * @param {{isAskingFirst?: boolean}} [params] isAskingFirst is set when the customer
 *   asked for the menu, cart, or checkout before choosing a restaurant.
 * @returns {void}
 */
export function renderLocations(container, params = {}) {
  screen.isAskingFirst = params.isAskingFirst === true;
  const state = getState();
  if (screen.selectedId === null && state.hasChosenLocation) {
    screen.selectedId = state.locationId;
  }
  const map = getMap();
  map.select(screen.selectedId);

  render(container, [
    el('section', { class: 'find-restaurant' }, [
      el('div', { class: 'find-restaurant__panel' }, [
        el('div', { class: 'find-restaurant__top' }, [
          screen.isAskingFirst
            ? el('p', {
                class: 'find-restaurant__ask',
                text: 'Choose a restaurant first. We will take you right back to where you were going.',
              })
            : null,
          el('h1', { class: 'find-restaurant__title', text: 'Find a restaurant' }),
          el('p', {
            class: 'find-restaurant__lede',
            text: 'Search by city or ZIP, or pick a pin on the map.',
          }),
          buildSearch(),
        ]),
        el('div', { class: 'find-restaurant__results' }, buildResults()),
      ]),
      el('div', { class: 'find-restaurant__map' }, [map.element]),
    ]),
  ]);
}
