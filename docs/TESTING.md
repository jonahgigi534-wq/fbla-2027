# Testing

```
npm run check       tests, then structure, documentation, spelling, and facts
npm test            just the tests
npm run coverage    the tests with a coverage report
```

None of these need anything installed. Node's own test runner does the work, so the
whole quality gate runs on a machine that has never seen `npm install`.

## Where it stands

|                                             |                          |
| ------------------------------------------- | ------------------------ |
| Tests                                       | 578, all passing         |
| Line coverage, of the files the tests load  | 91%                      |
| Branch coverage, of the same                | 90%                      |
| Functions documented                        | 785 of 785               |
| Files over 400 lines, outside `data/`       | none                     |
| Misspelled words, on screen and in the docs | none, across 15,000 plus |

**What that coverage figure covers, and what it does not.** Node only counts the files
a test loads. That is every module in `src/js/domain/`, most of `src/js/data/` and
`src/js/app/`, and some files in `src/js/ui/`. Three test files cover pure helpers
in `ui/`: the chart arithmetic, what the header shows, and what the menu page lists, in
`test/chartMath.test.js`, `test/siteHeader.test.js`, and `test/menuPage.test.js`. The
carousel and the pie wheel keep their arithmetic in `domain/`, where
`test/carousel.test.js` and `test/pieWheel.test.js` cover it.

Those ui files are what pull the figure down. A test of what the menu page lists loads
the whole screen file but only runs its pure parts. The rest of `src/js/ui/` has no
automated tests. Its screens build elements and hand the thinking to `domain/`, so
testing them would mean standing up a whole page, and most of what came back would
test the browser. They are checked by walking through the program instead. Read the
figure as 91% of the files the tests load, not 91% of every line in the repository.

No test builds a whole page, and the router tests come closest. They fake a window, but
only just: a hash, the list of hashes visited, a listener for address changes, and one
for clicks, in about 100 lines at the top of `test/router.test.js`. That is the
whole surface the router touches, which is the reason it can be tested at all, and it
is a long way from pulling in a headless browser to render screens.

The AI client is tested the same way. It takes the function it sends requests with
as an argument, so the tests hand it one that answers instantly, or fails, or never
answers at all, and no request ever leaves the machine. The model's own answers are
not tested, because they come from someone else's server and differ every time. What
it is told is tested instead, in `test/aiPrompt.test.js`, because that is what decides
whether its answers are any good.

## What is tested

Every module in `src/js/domain/`, which is where the decisions live:

| Module           | What its tests protect                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `money`          | Half up rounding, including on negatives, and parsing what a customer types                                                                                          |
| `pricing`        | That discount comes off before tax, that the delivery fee is taxed, and that a delivery code covers the fee and leaves the food price alone                          |
| `cart`           | That nothing is edited in place, and that identical lines merge                                                                                                      |
| `inventory`      | That stock is counted against the cart, not just the shelf, and that a quantity must be a whole number of at least one                                               |
| `budget`         | That the removal suggested is the cheapest one that closes the gap, even when dropping it would lose a promo or bring back the delivery fee                          |
| `slots`          | The midnight roll, catering lead times, and the capacity cap                                                                                                         |
| `hours`          | Three different schedules, including Katy at 3am on a Saturday                                                                                                       |
| `validation`     | Field shape, including the Luhn checksum, a +1 country code, the curly apostrophe, a name with an accent, two dots in an email, and an all zero card                 |
| `orderRules`     | Delivery areas, expired cards, unusable slots, stock and the spending limit at checkout, backwards date ranges                                                       |
| `orders`         | The window in which an order can still be changed                                                                                                                    |
| `reports`        | That canceled orders never count, and that periods compare like for like                                                                                             |
| `assistant`      | 38 real phrasings, 8 of them misspelled, plus nonsense, and that it sees the same orders as the cart                                                                 |
| `search`         | Ranking, that word matching does not match inside words, and that a Help search matches each word typed                                                              |
| `dietary`        | That graham cracker is not read as ham, and that cauliflower wings and hash browns stay vegetarian while chicken wings do not                                        |
| `csv`            | Escaping commas, quotes, and line breaks                                                                                                                             |
| `carousel`       | Paging, and that the last page backfills rather than leaving a gap                                                                                                   |
| `pieWheel`       | Landing on the slice it picked, turning only forward, snapping and coasting after a drag, never the same pie twice                                                   |
| `aiPrompt`       | Every item at its real price with its ingredients, sold out marked, the gluten rule, a rule for each kind of question, nothing personal                              |
| `menuAnswers`    | That "show me where a cheesbureger is" finds the burger, that every filter in a question is applied, and that no allergy question gets a false yes                   |
| `spelling`       | That a swap of two letters is one mistake, and that a real word such as cash is never turned into food                                                               |
| `geo`            | Finding a town or ZIP, listing restaurants nearest first, and keeping the map zoom within its limits                                                                 |
| `inputFormat`    | That a phone or card number is grouped as it is typed, and still passes the checks                                                                                   |
| `localDates`     | That today is the local date even late in the evening, and that days move across a month end                                                                         |
| `reportSeries`   | That a late evening order counts on the day it was placed, and that the earlier line is only drawn when the history covers it                                        |
| `reportPatterns` | That a weekday is averaged over how many of them the range holds, that today does not drag its weekday down, and that something that stopped selling shows as a fall |
| `reportDates`    | That "last week" and "12/24" find the right days, and that "how are Saturdays" is not read as a date                                                                 |
| `words`          | That "1 item" and "2 items" come out right                                                                                                                           |

Several modules outside `domain/` are tested too. The router, because the rating sheet
asks for no navigation errors and the router is what decides them. The AI client,
because its promise is that every failure turns into an answer from the device. The
customer actions, for the messages a screen shows and the rules on an order already
placed. The generated history, so the sample orders read like real ones. And the site
routes, so the assistant never sends anyone looking for a button that is not there:

| Module                 | What its tests protect                                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/router`           | Route matching, a refresh landing on the same screen, an unknown address reaching Not Found, and Back closing an open dialog without moving the screen under it                       |
| `app/aiClient`         | What is sent to OpenRouter, and that a rejected key, no credit, a busy service, no connection, a timeout, and an empty answer each come back as a reason the assistant can explain    |
| `app/assistantAnswers` | Questions about one restaurant, the nearest one, follow up questions, facts the site does not have, and nonsense                                                                      |
| `app/assistantScreen`  | What is on the page, "the second one", why a button is off, what an error means, and that nothing typed is repeated                                                                   |
| `app/reportAnswers`    | That each question is read the way it was meant, that its figures match the report, and that the AI is given totals and never a customer                                              |
| `app/actions`          | That an empty promo box asks for a code, and that an unknown code is named in the message                                                                                             |
| `app/orderActions`     | That ordering again goes through the same rules as Add, at today's prices, adding what is left of an item running low, and that an edit keeps the tip and the delivery minimum        |
| `app/restaurantGate`   | That the menu, an item, the cart, and checkout ask for a restaurant first, and nothing else does                                                                                      |
| `data/seedOrders`      | That sample orders are numbered in time order, and each is ready at the first slot after the kitchen time, on the day it was placed, and that no sample delivery is under the minimum |
| `data/sitePaths`       | That every button a route names is on a real screen, and that a how-to question gets its route even without the AI                                                                    |

The tiles in the home screen's Menu highlights, and the pies on its pie wheel, have
small tests of their own as well.

## What is not tested, and why

**Screen rendering.** No test opens a browser. The screens are thin: they read state
and call domain functions, and both of those are tested directly. Testing that a
button renders would mostly test the browser.

The screens are instead exercised by hand against a checklist before each release:
every route, Back, Forward, refresh, a garbage address, a full order end to end, and
the deliberate breakages listed below.

**The generated history's totals.** The tests check how the sample orders are
numbered, that each has a status the program knows, and when each one is ready. What
the ninety days add up to is not pinned. The reports tests build their own small set of
orders, so they do not cover it either. It is checked by running a report and reading
it.

## Bugs found along the way

Some were caught by a test, and the rest by the other checks or by hand.

**Search matched inside words.** The query `key` scored every turkey sandwich on the
menu. An earlier fix had covered item descriptions but not item names, and only
writing the test found the half that was left.

**A tie in the reports was not a tie by accident.** A test assumed two rows would
differ; they came out exactly equal. The code was right and the test had assumed
wrong, so the tie break is now pinned as deliberate behavior.

**The offline build had no header, footer, or buttons.** `print.css` is linked with
`media="print"` and hides all of them, which is right for a printed receipt. The
bundler concatenated every stylesheet into one unmediated `<style>` block, so those
rules applied on screen in `dist/standalone.html` alone. It survived because the route
checks drove the program with scripted clicks, and a scripted click works perfectly
well on a button with `display: none`. Found only when the tour tried to measure the
header and got back a box of zero by zero. The bundler now keeps each stylesheet under
the media it was linked with.

**Back closed a dialog and then trapped you on the screen.** Putting the address back
after closing a dialog was written with `location.replace`, which overwrites the
current history entry rather than adding one. Back had just popped an entry, so
replacing consumed it: the dialog closed correctly, and then a second Back did
nothing at all, because there was no longer anywhere to go. Navigating instead of
replacing pushes the entry back and leaves the history exactly as it was. The test
that asks for a second Back is the only reason this was found before a judge did.

**Every price in the offline build had lost its dollar sign.** The bundler put the
script into the page with a string replacement, and in a replacement string `$$` means
a single dollar sign. `formatUSD` builds every price as `` `$${dollars}` ``, so the
offline copy, the one that gets presented, showed 12.95 where the development copy
showed $12.95. Found while reading what the AI would be told, which printed prices
without the sign. The script now goes in through a function, which is inserted as it
is, and the build refuses to write a page whose script changed on the way in.

**The AI would not say hello.** Its first rules said to answer only from the facts
and otherwise say it did not know. It obeyed exactly: "hi" got a list of screen names,
and "what is 5 + 5", a question about politics, and a question about calories all got
the same refusal. Found by asking it the kind of thing a judge might ask. The rules
now sort questions into kinds, so a greeting gets a greeting, simple math gets an
answer, politics gets a polite no, and a calorie question gets the truth that the menu
lists none, with lighter dishes picked from their ingredients.

**The built in answers offered a ribeye for a 400 calorie meal.** The question ended
"what should i get", which is one of the recommendation phrases, so the matcher
answered with the restaurant's favorites, steak and burger included. Nothing in it
knew about calories. It now has a calorie topic that says the menu lists none and
offers salads, grilled dishes, oats, and fruit, and the test asks that exact question.
The same pass found that "hi" was thrown away as a filler word before matching, so a
greeting got "I did not follow that one".

**Asking where the cheeseburger is listed six restaurants.** The question was "show me
where a cheesbureger is". The misspelled word had two mistakes in it and only one was
allowed, so the only word left that meant anything was where. The matcher now corrects a
question before reading it, and food always comes before the restaurants. Asking it 480
questions and reading every answer turned up more: "vegan pies" ignored vegan, "pecan
pie" matched nothing because the menu calls it Texas Pecan Pie, and one unknown word made
"my nephew is allergic to eggs" fall through to an answer about nuts.

**Fruit pies listed no wheat.** Reading those answers also showed an apple pie in a list
without wheat. Its description says double crusted pie and never mentions flour, so the
allergen words missed it, along with the cheesecakes, tacos, and corn dogs. The words now
include crusts, tortillas, and batters, and a test holds the apple pie to it.

**"Are you open" got all six restaurants, even with Cypress picked.** The assistant used the
picked restaurant for a phone number and ignored it everywhere else, and it forgot "im in
cypress" by the next question. The AI was also told Kirby had been picked when nobody had
picked anything, because Kirby is where the site starts. Now one module decides whose
restaurant a question is about, and every answer goes through it.

**The assistant could not see the page it was sitting on.** With the burgers open, "which of
these is cheapest" searched all 426 items, and "why can't I check out" gave directions to
the checkout. It now reads the page first. Reading it back also turned up an old mistake:
the price of the Sugar Free Apple Pie came back as "Apple Pie is not marked sugar free".

**Cleaning up the AI's answers merged its paragraphs.** Stripping a markdown bullet
used `^\s*` in multiline mode, and `\s` matches newlines too, so removing a bullet took
the blank line in front of it. The test that asks for paragraphs to survive is what
noticed.

**One exported function had no `@returns`.** Found by the documentation check.

**The whole interface was in British English.** Found by the spell check. A Houston
diner had a "Help centre" and a list of "favourites". Fifty replacements across
twenty-seven files.

## Testing it by hand

The checklist run before the offline build is considered ready:

1. `npm run check` passes.
2. `npm start`, then visit every screen. Press Back, Forward, and F5 on each.
3. Open an item, press Back, and confirm the menu returns rather than the program
   exiting.
4. On a phone, open the assistant and press Back. The panel should close and leave you
   on the same screen. Press Back again and you should leave it as normal.
5. Type a nonsense address and confirm the Not Found screen appears.
6. Place a full order, then cancel it and confirm the stock returns.
7. Ask the assistant eight questions including two with typos and one nonsense
   string. Confirm none returns an empty answer. Do it once with no key, and once with
   the key saved, where the subtitle should start "Built with Llama 3.3". With the key,
   also try "hi", "what is 5 + 5", a question about politics, and a meal under 400
   calories: each should get a sensible answer rather than a refusal. Then turn the
   wifi off with the key still saved and ask again: the reply should say the AI could
   not be reached and answer anyway.
8. Break things on purpose: `-5` into a stock field, a report start date after its end
   date, a quantity above what is left, a pickup time outside opening hours, a
   delivery ZIP outside the area, and an expired card. Every one should produce a
   message that says why.
9. `npm run build`, turn the wifi off, and open `dist/standalone.html` by double
   clicking it. Place an order, run a report, export a CSV, and open print preview.
10. Repeat step 9 in a second browser and in a guest profile, in case an extension on
    the presenting laptop interferes.
