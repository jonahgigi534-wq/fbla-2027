# House of Pies Ordering

An online ordering site for [House of Pies](https://houseofpies.com/), the Houston diner and bakery that's been around since 1967. Browse the menu, order from any of the six locations, set a spending limit, and track your order, while staff run the order queue, stock, and sales reports. Built with plain HTML, CSS, and JavaScript.

## How It Meets the Topic

The topic asks for a digital ordering system for a local business. House of Pies is a local business with two groups to help, so the program has a side for each.

**Customers get an easier way to order.**

- **Products and services**: The full menu is searchable, catering included.
- **Orders**: Customers can place, track, change, cancel, and repeat an order.
- **Totals**: The cart updates the discount, delivery fee, tax, and tip with every change.
- **Unavailable items**: A sold out dish stays on the menu and offers three others in its place.
- **Budget**: A spending limit holds checkout when the total goes over, and names what to remove.

**Staff get a clearer view of the business.**

- **Order queue**: Each order moves from received to baking, ready, and complete, so nothing gets lost.
- **Inventory**: Staff set the stock for each dish, and customers can't order more than is left.
- **Sales reports**: Staff see what sells, where, and when, which helps them plan what to bake.

## Quick Navigation

- [**Topic**](#how-it-meets-the-topic) (How the program answers the assigned topic)
- [**How to Use**](#how-to-use) (Start the program, place an order, open the staff side, and get help)
- [**Input Validation**](#input-validation) (How entries are checked, with an example)
- [**Comments & Formatting**](#1-appropriate-use-of-comments-naming-conventions-and-formatting) (1. Appropriate Use of Comments, Naming Conventions, and Formatting)
- [**Program Modularity**](#2-program-modularity-and-readable-design) (2. Program Modularity and Readable Design)
- [**Data Storage**](#3-data-storage-and-scope-management) (3. Data Storage and Scope Management)
- [**Report Generation**](#4-report-generation) (4. Report Generation)
- [**File Directory**](#5-file-directory-details) (5. File Directory Details)
- [**Libraries & Attribution**](#6-templates-libraries-and-attribution) (6. Templates, Libraries, and Attribution)

---

## How to Use

This is a website where customers order food from House of Pies and staff manage those orders. It runs in a web browser, with or without internet.

**Start the program.** Install [Node.js](https://nodejs.org) 20.11 or newer, run `npm start` in this folder, and open <http://localhost:4173>. For one offline copy, run `npm run build` and double click `dist/standalone.html`. [Setup](docs/SETUP.md) has the details.

**Place an order.**

1. Press **Menu** and pick the restaurant you're ordering from.
2. Find something in the category strip, or press the magnifying glass to search. Search forgives a typo and knows diets like "vegetarian".
3. Press **Add**. Open an item instead to see its ingredients and allergens.
4. Press the bag icon at the top right. Here you can change quantities, choose pickup, delivery, or dine in, enter a promo code, and set a spending limit.
5. Press **Go to checkout**, fill in your details, pick a time, and press **Place order**. No real payment is taken.
6. Follow the order on the next screen. You can change or cancel it until the kitchen starts.

**Open the staff side.** Press **Sign in** at the top right, then **Staff sign in**. The PIN is 1967. From there you can move orders along, change stock, and build sales reports.

**Get help.** Press **Help** for short guides, or the round chat button to ask the Pie Assistant. The [user guide](docs/USER-GUIDE.md) covers every screen.

## Input Validation

Checkout checks entries in two ways. The first is syntactical: is it written correctly? The second is semantic: does it make sense? The card number shows both.

| Check           | Question                              | Example that fails    | What the customer sees                                                  |
| --------------- | ------------------------------------- | --------------------- | ----------------------------------------------------------------------- |
| **Syntactical** | Is it 13 to 19 digits?                | `4242 4242`           | "Card numbers are between 13 and 19 digits long."                       |
| **Semantic**    | Do the digits pass the Luhn checksum? | `4242 4242 4242 4243` | "That card number fails its checksum, so a digit is probably mistyped." |

The Luhn checksum is the test real card numbers are built to pass. Starting from the right, it doubles every second digit, takes 9 off any result over 9, and adds everything up. The total has to divide evenly by 10, so one mistyped digit is always caught.

**Example Code (from `src/js/domain/validation.js`):**

```js
if (digits.length < 13 || digits.length > 19) {
  return fail('Card numbers are between 13 and 19 digits long.');
}
```

```js
if (!passesLuhn(digits)) {
  return fail('That card number fails its checksum, so a digit is probably mistyped.');
}
```

ZIP codes work the same way. `validateZip()` checks for five digits, then `checkDeliveryZip()` checks that the chosen restaurant delivers there.

## 1. Appropriate Use of Comments, Naming Conventions, and Formatting

Every file follows the same style, so any part of the code reads like the rest.

- **Naming Conventions**: Variables and functions use `camelCase` (e.g., `stockFor`, `checkAvailability()`). Fixed values use `UPPER_SNAKE_CASE` (e.g., `DELIVERY_FEE_CENTS`), and the one class uses `PascalCase` (`AiError`).
- **Formatting**: Prettier formats the code with one shared set of rules. In each file, imports come first, then fixed values, then functions.
- **Comments**: Every function has a comment saying what it does, what it takes, and what it returns. Comments inside functions explain why, not what. `npm run check` fails if a function is missing its comment.

**Example Code (from `src/js/domain/pricing.js`):**

```js
/** Houston combined state and local sales tax, 8.25 percent, in basis points. */
export const SALES_TAX_BASIS_POINTS = 825;

/** Flat delivery charge before any threshold is applied. */
export const DELIVERY_FEE_CENTS = 499;
```

## 2. Program Modularity and Readable Design

The program is split into small files that each do one job. Most of it is plain functions, not classes, and it still uses the core Object-Oriented Programming (OOP) ideas:

| OOP Concept                              | Project Implementation                                                                                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Encapsulation (data hiding)**          | The app's saved data (`state`) is private to `store.js`. Other files read it with `getState()` and change it only through `update()`.                                 |
| **Inheritance (reusing code)**           | `AiError` extends JavaScript's built-in `Error`. It keeps everything a normal error does and adds a `reason`, such as `timeout`, that the chat turns into a sentence. |
| **Polymorphism (multiple forms)**        | Every screen is a function called the same way. `main.js` looks up the screen for the current address and draws it without knowing which one it is.                   |
| **Abstraction (simplifying complexity)** | One call to `calculateOrderTotals()` works out the discount, delivery fee, tax, tip, and total. The cart never has to know the steps.                                 |

**Example Code (from `src/js/app/aiClient.js`):**

```js
export class AiError extends Error {
  constructor(reason) {
    super(`AI request failed: ${reason}`);
    this.reason = reason;
  }
}
```

## 3. Data Storage and Scope Management

Each value is stored in the type that fits it. Money is kept as a whole number of cents (`priceCents`), so totals never pick up rounding errors. A choice like `hasChosenLocation` is true or false. Everything is saved in the browser, so a refresh loses nothing.

- **Arrays and Lists**: The menu, the cart, and the order history are arrays. Each cart line is an object (e.g., `{ name, priceCents, quantity, note }`).
- **Dictionaries**: `stockOverrides` maps an item's id to the stock count staff set for it. Reports use a `Map` to add up each group's revenue, items, and orders.
- **Variable Scope**: Working values stay inside the function that needs them (e.g., `taxableBase` in `calculateOrderTotals()`). Data that every screen shares lives only in `store.js`.

**Example Code (from `src/js/app/store.js`):**

```js
export function update(produceChanges) {
  state = { ...state, ...produceChanges(state) };
  save(state);
  for (const listener of listeners) {
    listener(state);
  }
  return state;
}
```

## 4. Report Generation

Staff build their own sales report on the Reports screen. `domain/reports.js` does the math and `ui/screens/manager/` draws it.

- **Calculation**: Adds up revenue, items sold, order count, and average order for any date range. Canceled orders never count.
- **Presentation**: Groups results by day, week, hour, menu category, item, restaurant, or order type, and filters by restaurant or order type. Any report can be exported to CSV.
- **Visuals**: A line chart shows the trend, and bars show each row's share of the total. Every headline figure is compared with the period before it. Blocks show the busiest days and hours, and a donut splits sales by order type.
- **Questions**: The assistant beside the charts answers things like "why did revenue change" from the same orders, and can set the report to match its answer.

| Presentation Element  | Visual Output      | Purpose                                                |
| --------------------- | ------------------ | ------------------------------------------------------ |
| **String Formatting** | `$1,234.56`        | Turns stored cents into prices people can read.        |
| **Share Bars**        | Bar with a percent | Shows how much of the total each row makes up.         |
| **Dynamic Colors**    | Green / Red / Gray | Shows if a figure went up, went down, or stayed level. |
| **Trend Chart**       | Line chart         | Shows busy and slow days across the dates picked.      |

## 5. File Directory Details

Each folder has one job, and the folder names say what it is.

- **`/assets/`**: Photos, fonts, and the home page film.
- **`/docs/`**: The user guide, setup, testing notes, and full credits.
- **`/scripts/`**: The local server, the offline build, and the checks behind `npm run check`.
- **`/src/css/`**: Styles, with the shared colors and sizes in `tokens.css`.
- **`/src/js/`**: The program, in four layers.
  - **`data/`**: The menu, restaurants, promo codes, help articles, and sample orders.
  - **`domain/`**: The rules, such as pricing, stock, validation, and reports. It never touches the screen.
  - **`app/`**: Saved data, page addresses, and the AI connection.
  - **`ui/`**: The screens and the parts they share.
- **`/test/`**: Automatic tests.
- **`index.html`**: The page the program loads into.

### Key Scripts

| Script                | Purpose                                            |
| --------------------- | -------------------------------------------------- |
| `main.js`             | Starts the program and picks which screen to show  |
| `store.js`            | Central data hub (cart, orders, stock, budget)     |
| `menu.js`             | Combines the six menu files into one menu          |
| `pricing.js`          | Discounts, delivery fee, tax, tip, and total       |
| `inventory.js`        | Stock limits, low stock, and substitutes           |
| `validation.js`       | Checks names, phones, emails, ZIP codes, and cards |
| `budget.js`           | The spending limit and what to remove              |
| `reports.js`          | Sales reports                                      |
| `reportAnswers.js`    | Answers questions about the sales report           |
| `assistantAnswers.js` | Works out the Pie Assistant's answers              |
| `screenReader.js`     | Tells the Pie Assistant what is on the screen      |

## 6. Templates, Libraries, and Attribution

No template was used. The program uses no third-party JavaScript frameworks or runtime libraries. It uses the following external tools, services, fonts, and data sources.

| Library           | Author                           | License                     | Function                                                          |
| ----------------- | -------------------------------- | --------------------------- | ----------------------------------------------------------------- |
| **Node.js**       | OpenJS Foundation                | MIT                         | Runs the local server, the tests, and the offline build.          |
| **Prettier**      | James Long and contributors      | MIT                         | Formats the code. Not needed to run the program.                  |
| **Llama 3.3 70B** | Meta, reached through OpenRouter | Llama 3.3 Community License | Optional AI answers. Without it, the assistant answers by itself. |
| **OpenStreetMap** | OpenStreetMap contributors       | ODbL 1.0                    | Streets, water, and parks on the restaurant map.                  |
| **Bebas Neue**    | Dharma Type                      | SIL OFL 1.1                 | Font for headings and buttons.                                    |
| **Parkinsans**    | The Parkinsans Project Authors   | SIL OFL 1.1                 | Font for everything else.                                         |

We wrote the code in **Visual Studio Code** (Microsoft) and looked things up on **W3Schools** and in **YouTube** tutorials.

_Note: This is a student project and isn't affiliated with or endorsed by House of Pies. Their name, logo, photos, film, and menu belong to them. Every photo and source is credited in [docs/CREDITS.md](docs/CREDITS.md). Our code is under the [MIT License](LICENSE)._
