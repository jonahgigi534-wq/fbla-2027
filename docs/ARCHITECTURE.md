# Architecture

## Four layers and one rule

```
src/js/
  data/    what the restaurant sells, where it is, and what it has already sold
  domain/  pure logic: money, pricing, cart, inventory, validation, reports
  app/     routing, state, saving
  ui/      screens and components
  main.js  wires the routes to the screens
```

Dependencies point one way only:

```
  ui  ───────►  app  ───────►  data  ───────►  domain
   │                             ▲                ▲
   └─────────────────────────────┘────────────────┘
```

**Nothing in `domain/` imports from `ui/` or `app/`.**

Because the logic never touches the page or the saved state, any function in it can be
called straight from a test with no browser and no setup. It is also the rule most
easily broken by accident, when a screen needs one more helper, so `npm run check`
enforces it.

## Why the logic is pure

A function in `domain/` takes what it needs as arguments and returns a value. Nothing
in it reads the page or the saved state, and only two read the clock: `createLine` in
`cart.js` uses it to give each new cart line its own id, and `daysAgo` counts back
from today when it is not given a date.

"Is this card expired", "has this pickup time passed", and "is Katy open at three in
the morning on a Saturday" all have a right answer that depends on when you ask. So the
rules that answer them take the moment as an argument, and each one becomes a test that
runs in a millisecond. Checking Katy does not mean waiting until Saturday.

## How a click becomes a saved order

1. A screen in `ui/` calls a function in `app/actions.js` or `app/orderActions.js`.
2. That function asks `domain/` whether the change is allowed. Adding to a cart goes
   through `checkAvailability`, which counts the cart as well as the shelf.
3. If allowed, it calls `update()` on `app/store.js` with a function describing the
   change.
4. The store builds a **new** state object, never editing the old one, saves it
   through `app/storage.js`, and tells every subscriber.
5. `main.js` is subscribed, so it redraws the current screen from the new state.

Placing an order is one update. It records the order, takes the stock off the shelf,
empties the cart along with its promo code and spending limit, and moves the order
number on. Doing it all at once means no screen can ever catch the program half way
through.

## Money

Every price, subtotal, tax figure, and total is a whole number of cents. Nothing is
stored as a decimal.

An order applies a promo, then 8.25% tax, then a tip. That is three multiplications in
a row, and on floating point it reliably produces totals like `24.310000000000002`.
Working in integers means the arithmetic is exact and rounding happens once, on
purpose, in `domain/money.js`.

The order of those steps was chosen on purpose. The discount comes off **before** tax
is worked out, because taxing the full price and discounting afterwards overcharges the
customer. `domain/pricing.js` lists the steps at the top of the file, and the tests pin
them.

## Saving

`app/storage.js` wraps every read and write in a try/catch and falls back to an
in-memory object when the browser refuses.

The offline build is opened from a `file://` address, where several browsers block
`localStorage` outright, and a private window or a locked down school laptop does the
same. When it happens the program keeps working and shows a banner saying the history
will not survive closing the tab.

Saved data carries a schema version. Anything from a different version is discarded
rather than guessed at, so stale data from an earlier build cannot corrupt a run.

## Routing

Routes live in the URL fragment (`#/menu/burgers`) rather than the path.

A fragment works identically over `http` and from a file on a disk. A path needs a
server to answer it, and the offline build has none.

The router guarantees four things, because all four are things a judge will try: Back
and Forward move between screens rather than leaving the program, refreshing returns
to the same screen, Back closes a full screen dialog (the assistant, on a phone)
instead of navigating out from behind it, and an address matching nothing lands on a
real Not Found screen with a way home.

## Item photos

Each item's picture is decided once, at startup, by `resolvePhoto` in
`src/js/data/menu.js`. It tries four things in order and stops at the first that
answers:

1. `src/js/data/itemPhotos.js`, which maps an item id to a file in `assets/img/menu/`.
   Files under `free/` are the free-license photos credited in `CREDITS.md`. An entry
   of `null` means no photo fits that dish and stops the search right there.
2. The `imageId` on the catalog item, for the few photos taken from the restaurant's
   home and bakery pages.
3. The category photo from `src/js/data/categoryPhotos.js`, flagged so the item screen
   can say it is a category photo.
4. Nothing, and the screen draws a tile with a food icon picked from the item's name.

The menu photos come first because some of the older home page photos had been tagged
on the wrong items, such as a steak plate on the banana pecan pancakes. The `null`
entries exist for the same reason: a drawn tile beats a picture of a different dish.

## The offline build

`npm run build` inlines every module into one file, because browsers refuse ES module
imports on a `file://` page.

Each module keeps its own scope through a small registry rather than being flattened
into one. Several modules independently define helpers with the same names: two
export `normalize`, two declare a local `fail`, and three have their own
`prefersStill`. One shared scope would silently pick a winner.

Photographs stay as separate files beside the HTML. Images load fine from `file://`,
unlike modules, and inlining them as base64 would turn a small file into a huge one
for nothing.

The build refuses to write a file that still has an `import` in it. It also checks the
network: only `app/aiClient.js` may call `fetch`, and the only web address allowed is
OpenRouter's, apart from names under `http://www.w3.org/` such as the SVG label, which
are never fetched. An import left in the file stops a `file://` page from running at
all, and a network call fails the moment the wifi does. The AI call is allowed because
the assistant answers from the device when it fails.
