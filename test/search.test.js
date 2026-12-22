/**
 * Tests for menu search, filtering, and sorting.
 *
 * The substring case is the one that was actually wrong once: matching descriptions
 * on substrings let the query "key" score every turkey sandwich on the menu.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  filterItems,
  matchHelpArticles,
  normalize,
  queryMenu,
  scoreItem,
  sortItems,
} from '../src/js/domain/search.js';
import { ALL_ITEMS } from '../src/js/data/menu.js';
import { HELP_ARTICLES } from '../src/js/data/helpArticles.js';

const keyLime = {
  id: 'a',
  name: 'Key Lime Pie Slice',
  description: 'Graham cracker crust and lime juice',
  isPopular: false,
};
const turkey = {
  id: 'b',
  name: 'Turkey Sandwich',
  description: 'Deli turkey breast on a bun',
  isPopular: false,
};

test('normalising strips punctuation and casing', () => {
  assert.equal(normalize('Key-Lime PIE!'), 'key lime pie');
});

test('a name match beats a description match', () => {
  assert.ok(scoreItem(keyLime, 'key lime') > scoreItem(turkey, 'key lime'));
});

test('the query "key" does not score a turkey sandwich', () => {
  assert.equal(scoreItem(turkey, 'key'), 0);
});

test('a name starting with the query beats one merely containing it', () => {
  const starts = { id: 'c', name: 'Pecan Pie', description: '', isPopular: false };
  const contains = { id: 'd', name: 'Texas Pecan Fudge Pie', description: '', isPopular: false };
  assert.ok(scoreItem(starts, 'pecan') > scoreItem(contains, 'pecan'));
});

test('filters combine with and, not or', () => {
  const filtered = filterItems(ALL_ITEMS, { dietaryTags: ['vegan'], maxPriceCents: 500 });
  for (const item of filtered) {
    assert.ok(item.dietaryTags.includes('vegan'), `${item.name} is not vegan`);
    assert.ok(item.priceCents <= 500, `${item.name} costs too much`);
  }
});

test('the in stock filter drops sold out items', () => {
  const filtered = filterItems(ALL_ITEMS, { inStockOnly: true });
  assert.ok(filtered.every((item) => item.stock > 0));
  assert.ok(filtered.length < ALL_ITEMS.length);
});

test('no filters keeps everything', () => {
  assert.equal(filterItems(ALL_ITEMS, {}).length, ALL_ITEMS.length);
});

test('sorting returns a new array rather than reordering the catalog', () => {
  const before = ALL_ITEMS.map((item) => item.id);
  sortItems(ALL_ITEMS, 'price-low');
  assert.deepEqual(
    ALL_ITEMS.map((item) => item.id),
    before
  );
});

test('sorts by price in both directions', () => {
  const low = sortItems(ALL_ITEMS, 'price-low');
  const high = sortItems(ALL_ITEMS, 'price-high');
  assert.ok(low[0].priceCents <= low[low.length - 1].priceCents);
  assert.ok(high[0].priceCents >= high[high.length - 1].priceCents);
});

test('an empty query returns everything in name order', () => {
  const results = queryMenu(ALL_ITEMS, { query: '' });
  assert.equal(results.length, ALL_ITEMS.length);
  assert.ok(results[0].name.localeCompare(results[1].name) <= 0);
});

test('a real search puts the obvious answers first', () => {
  const results = queryMenu(ALL_ITEMS, { query: 'key lime' });
  assert.ok(results.length > 0);
  assert.ok(results.slice(0, 4).every((item) => item.name.toLowerCase().includes('key lime')));
});

test('a search matching nothing returns nothing rather than everything', () => {
  assert.deepEqual(queryMenu(ALL_ITEMS, { query: 'zzqqxx' }), []);
});

test('a misspelled word still finds the dish', () => {
  const namesFor = (query) => queryMenu(ALL_ITEMS, { query }).map((item) => item.name);
  assert.match(namesFor('strawbery')[0], /strawberry/i);
  assert.match(namesFor('choclate')[0], /chocolate/i);
  assert.match(namesFor('bayuo goo')[0], /bayou goo/i);
  assert.match(namesFor('strawbery pie')[0], /strawberry/i);
});

test('a word that is on the menu is never treated as a typo', () => {
  const results = queryMenu(ALL_ITEMS, { query: 'chees' });
  assert.ok(results.length > 0, 'half a word finds dishes while it is being typed');
  assert.ok(results.every((item) => /chees/i.test(`${item.name} ${item.description}`)));
});

test('searching for a diet finds the items tagged with it', () => {
  const tagged = filterItems(ALL_ITEMS, { dietaryTags: ['vegetarian'] });
  assert.equal(queryMenu(ALL_ITEMS, { query: 'Vegetarian' }).length, tagged.length);
  assert.ok(queryMenu(ALL_ITEMS, { query: 'sugar-free' }).length > 0);
});

test('a diet and a dish together have to match both', () => {
  const results = queryMenu(ALL_ITEMS, { query: 'vegetarian omelette' });
  assert.ok(results.length > 0);
  for (const item of results) {
    assert.ok(item.dietaryTags.includes('vegetarian'), `${item.name} is not vegetarian`);
    assert.match(`${item.name} ${item.description}`, /omelette/i);
  }
});

test('a diet word in a description still counts when the item has no tag', () => {
  const names = queryMenu(ALL_ITEMS, { query: 'seasonal' }).map((item) => item.name);
  assert.ok(names.includes('Fruit Salad'));
});

test('searching within a section stays in that section', () => {
  const results = queryMenu(ALL_ITEMS, { query: 'pie', filters: { sectionId: 'bakery' } });
  assert.ok(results.length > 0);
  assert.ok(results.every((item) => item.sectionId === 'bakery'));
});

test('a help search matches each word, not the whole phrase', () => {
  const titles = matchHelpArticles(HELP_ARTICLES, 'cancel order').map((article) => article.title);
  assert.ok(titles.includes('Changing or canceling an order'));
});

test('a help search finds the guides on promo codes and delivery costs', () => {
  assert.ok(matchHelpArticles(HELP_ARTICLES, 'promo code').some((a) => a.id === 'promo-codes'));
  assert.ok(
    matchHelpArticles(HELP_ARTICLES, 'delivery fee').some((a) => a.id === 'delivery-costs')
  );
});

test('an empty help search shows every guide', () => {
  assert.equal(matchHelpArticles(HELP_ARTICLES, '   ').length, HELP_ARTICLES.length);
});
