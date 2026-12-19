/**
 * Tests for the menu screen's decisions: what each address shows, what the category
 * strip lists, the notes beside a price, and the suggested searches.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuPageFor } from '../src/js/ui/screens/menu.js';
import { FAVORITES_ID, barEntries } from '../src/js/ui/components/menuBar.js';
import { SUGGESTED_SEARCHES } from '../src/js/ui/components/menuSearch.js';
import { cardNotes } from '../src/js/ui/components/itemCard.js';
import { ALL_ITEMS, SECTIONS } from '../src/js/data/menu.js';
import { queryMenu } from '../src/js/domain/search.js';

test('the menu opens on the house favorites, which are the popular items', () => {
  const page = menuPageFor(undefined);
  assert.equal(page.activeId, FAVORITES_ID);
  assert.ok(page.groups[0].items.length > 0);
  assert.ok(page.groups[0].items.every((item) => item.isPopular));
});

test('a category address shows that category and underlines it', () => {
  const page = menuPageFor('burgers');
  assert.equal(page.activeId, 'burgers');
  assert.equal(page.title, 'Crafted Burgers');
  assert.equal(page.groups.length, 1);
  assert.ok(page.groups[0].items.every((item) => item.categoryId === 'burgers'));
});

test('a section address shows each of its categories under its own heading', () => {
  const bakery = SECTIONS.find((section) => section.id === 'bakery');
  const page = menuPageFor('bakery');
  assert.equal(page.activeId, null);
  assert.deepEqual(
    page.groups.map((group) => group.name),
    bakery.categories.map((category) => category.name)
  );
});

test('an address that names nothing on the menu gives no page', () => {
  assert.equal(menuPageFor('not-a-category'), null);
});

test('the strip lists the favorites and then every category once', () => {
  const entries = barEntries();
  const categoryCount = SECTIONS.reduce((sum, section) => sum + section.categories.length, 0);
  assert.equal(entries[0].id, FAVORITES_ID);
  assert.equal(entries.length, categoryCount + 1);
  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length);
});

test('every suggested search finds something', () => {
  for (const term of SUGGESTED_SEARCHES) {
    const found = queryMenu(ALL_ITEMS, { query: term, sortId: 'relevance', filters: {} });
    assert.ok(found.length > 0, term);
  }
});

test('the notes beside a price put stock first and stop at two', () => {
  const item = {
    stock: 0,
    leadTimeHours: 48,
    dietaryTags: ['vegetarian', 'sugar-free'],
  };
  assert.deepEqual(cardNotes(item), [
    { text: 'Sold out', tone: 'danger' },
    { text: '48h notice', tone: 'plain' },
  ]);
});

test('a plentiful item with no diet tags has no notes', () => {
  assert.deepEqual(cardNotes({ stock: 50, leadTimeHours: 0, dietaryTags: [] }), []);
});

test('diet tags read as words', () => {
  assert.deepEqual(cardNotes({ stock: 50, leadTimeHours: 0, dietaryTags: ['sugar-free'] }), [
    { text: 'Sugar free', tone: 'plain' },
  ]);
});

test('every menu item has its own id, so looking one up never finds the wrong item', () => {
  const ids = ALL_ITEMS.map((item) => item.id);
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual(repeated, []);
});
