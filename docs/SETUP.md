# Setup

How to run the program, turn on AI answers, and run the checks, then where each part of
the assigned topic is covered.

## Running it

You need [Node.js](https://nodejs.org) 20.11 or newer. There's nothing to install.

```bash
npm start
```

Then open <http://localhost:4173>.

For the offline version:

```bash
npm run build
```

This creates `dist/standalone.html`, which opens with a double click. The photos are not inside that file. The build copies them to `dist/assets`, next to it, so always move or share the whole `dist` folder. Copy `standalone.html` on its own and every photo comes up blank.

The staff PIN is 1967. To use it, press **Sign in** at the top right, then **Staff sign in**.

### AI answers (optional)

The assistant works without this. To have it answer with Llama 3.3 instead:

1. Make an account at [openrouter.ai](https://openrouter.ai), add a few dollars of credit, and create a key.
2. In the app, press the round chat button in the bottom right corner, then AI settings.
3. Paste the key and press Save key.

The key is only saved in your browser and never goes in the code. If it's rejected or the internet drops, the assistant falls back to its built-in answers.

## Testing

```bash
npm run check
```

This runs the tests, then a few checks we wrote ourselves: every function is documented, the logic never imports from the screens, nothing on screen is misspelled, and the numbers in our docs still match the code.

## How it covers the topic

| The topic asks for       | Where it is                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------ |
| Products or services     | 355 food, drink, and bakery items, plus 71 catering items that need 48 hours' notice |
| Place and manage orders  | Track, edit item by item, cancel, reorder, print a receipt                           |
| Calculate totals         | Money kept in whole cents, with the discount taken off before tax                    |
| Review order information | Receipts, order history in the cart, and a spending summary                          |
| Unavailable items        | 11 items are sold out, and each one suggests substitutes                             |
| Inventory limits         | Stock is checked against what's already in your cart                                 |
| Invalid entries          | Every input is checked for shape, then for whether it fits the order                 |
| Budget constraints       | A spending limit that warns you, blocks checkout, and says what to remove            |
| Helping the business     | Time slots are capped so the counter doesn't back up                                 |
