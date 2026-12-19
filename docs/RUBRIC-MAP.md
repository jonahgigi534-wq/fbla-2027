# Rating sheet map

Where to look for each scored item. The presentation rows are left out, since those
are scored in the room.

## Code Quality, 20 points

**Comments, naming, and formatting**

- Every function has a documentation block, private helpers included. 549 of 549,
  checked by
  `npm run check`, not by inspection.
- Every file opens with a short block saying what it is for, and why where that
  is not obvious.
- Inline comments give the reason for the code. The standard, and the reasoning
  behind it, is in [STYLE.md](STYLE.md).
- If you read one file, read `src/js/domain/pricing.js`. It is short, it is the part
  most likely to be got wrong, and its comments explain a decision that changes the
  total on every receipt.

**Modular structure**

- Four layers with an enforced rule between them:
  nothing in `domain/` may import from `ui/` or `app/`. Checked by
  `scripts/check-structure.mjs`.
- That rule is why the whole suite runs with no browser at all.
- No file outside `data/` over 400 lines, and no function over its ceiling, also
  checked. A function in domain or app may run to 80 lines, one in ui to 130, because a
  view builder is a declarative tree rather than branching logic. The reports screen
  reached 496 lines during development and is now split into `reports.js`,
  `reportControls.js`, `reportKpis.js`, `reportTable.js`, `reportExport.js`, and
  `reportView.js`.

## User Experience, 25 points

**Intuitive interface and clear instructions**

- Instructions are inside the program, under **Help**, not only in this repository.
- The main lists have an empty state that names the situation and offers one button
  that fixes it: the empty cart, the empty order queue, a menu filtered down to nothing,
  and a Help search with no match. Others say so without a button. A menu search with
  no match suggests a shorter word, and an empty report range or a stock search with no
  match gets a line of text.
- The staff PIN is shown as a hint under the field that asks for it, so nobody
  exploring the program hits a wall.

**Navigation, help menu, and an intelligent feature**

- **No spelling errors:** every on-screen string is checked against a committed word
  list by `scripts/spellcheck.mjs`. That check found the interface had been written in
  British English, and 50 words were changed to the American spelling.
- **Interactive help menu:** Help in the header opens the Help center. Its search
  matches each word you type against the titles, bodies, and keywords, and a button
  there opens the assistant. The assistant itself is a chat button in the bottom right
  corner of every page.
- **No navigation errors:** hash routing, so Back and Forward work, refresh returns to
  the same screen, Back closes the assistant when it takes the whole screen on a
  phone, and an unknown address lands on a real Not Found screen.
- **An intelligent feature:** the **Pie Assistant**, which answers in two ways. With a
  key saved, questions go to Llama 3.3 through OpenRouter, sent with the live menu,
  stock, hours, and cart and a set of rules against guessing; `test/aiPrompt.test.js`
  pins what it is told, including that nothing personal is sent. Without a key, or when
  the model cannot be reached, a built in matcher answers from this device: it scores
  keyword matches against a knowledge base and tolerates typos through bounded edit
  distance. 38 phrasings and 8 misspellings are pinned in `test/assistant.test.js`.
  Either way the customer gets an answer, and the panel says which one gave it.
- Before the topics, the built in matcher looks for a dish or category named in the
  question, weighting rare name words over common ones like pie, so "where is bayou goo
  pie" says where the pie is on the menu instead of listing the restaurants.
  `test/menuAnswers.test.js` pins that case, and also that an allergy question about a
  dish never gets a yes the ingredient list cannot back up.
- Ask the assistant how to do something and it answers with the route, such as "the
  bag icon at the top right > Spending limit > type the amount > Set limit". The routes
  come from `src/js/data/sitePaths.js`, and `test/sitePaths.test.js` fails when a route
  names a button no screen has.

**Input validation on both syntactical and semantic levels**

- Two files split the work. `domain/validation.js` asks whether a value is well
  formed. `domain/orderRules.js` asks whether it suits this order.
- The clearest example: a ZIP code can be five real digits and still not be one this
  restaurant delivers to. Each gets a different message.

## Functionality, 25 points

**Addresses all parts of the prompt, correlation explained in the instructions**

- The clause by clause mapping is in the [setup guide](SETUP.md), under How it
  covers the topic, and is covered in the presentation itself.
- Inside the program, the Help article "How this site covers the topic" maps each part
  of the topic to where it is on screen.

**A presentable report the user can customize and analyze**

- Sign in → Staff sign in → Reports. The page reads top to bottom: four headline
  figures, a day by day trend, and a ranked breakdown table.
- **Customize:** a date range with presets, filters for restaurant and order type, a
  switch for the comparison, seven groupings chosen on the table itself, four
  measures chosen by pressing a headline figure, sortable columns, a row search, and
  Top 10 or all rows.
- **Analyze:** each headline figure shows its change and a sparkline. The trend lays
  the period before under this one, day for day, and reads out any day by hover or
  arrow keys. Every row carries its share of the total and its change.
- **Error free:** report dates are local, not UTC, so evening orders count on the day
  they were placed. A change is only shown when the history covers the whole earlier
  period. Shares are of the rows' own total, never of a total that holds tax. The
  table explains in footnotes why category revenue and order counts differ from the
  headline figures. All of this is pinned in `test/reports.test.js`,
  `test/reportSeries.test.js`, and `test/chartMath.test.js`.
- Exports every row to CSV with its share and change, with an on-screen fallback when
  a browser blocks the download. Prints through a stylesheet that drops the controls
  and keeps the figures, the charts, and the table.
- The customer has a report of their own: **See your spending**, under Recent orders at
  the bottom of the cart.

**Data storage**

- 90 days of orders across six restaurants, generated from a fixed seed so the same
  history appears on any machine.
- Arrays and Maps throughout: the catalog is an array of 426 items indexed by id,
  carts and orders are arrays, reports group with a Map.
- Money is integer cents everywhere. Saved state carries a schema version and falls
  back to memory when a browser refuses to store anything.

## Documentation, 20 points

- Eight documents, indexed in [INDEX.md](INDEX.md), each with one job.
- A readme explaining how to run the program two ways: from a local server, or offline
  from the `dist` folder.
- The source, organized in four layers.
- A list of templates and libraries: [LIBRARIES.md](LIBRARIES.md). At runtime there
  are none.
- Attribution for everything borrowed: [CREDITS.md](CREDITS.md), including the House
  of Pies name, logo, photographs, film, and menu, with an unaffiliated project
  disclaimer.
- Short articles on the same topics are inside the program under **Help**, so they
  can be read during the presentation without opening a file.
