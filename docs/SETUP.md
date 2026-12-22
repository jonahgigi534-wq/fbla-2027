# Setup

The details behind the README: the offline version, AI answers, and the checks.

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
