# Libraries and tools

The event guidelines ask for a list of any templates or libraries used. This is it.

## At runtime: none

The program uses no frameworks, no libraries, and no packages. There is no React, no
jQuery, no chart library, no date library, and no CSS framework. Every line that runs in
the browser was written for this project or is a standard browser feature.

That was on purpose. The competition provides no electricity and warns that venue wifi
may be unreliable, so anything fetched from a content delivery network is a risk.
Writing the line chart by hand as SVG took an afternoon. A chart library that failed to
load could take the whole program down with it.

Things that would normally be a dependency, and what replaced them:

| Usually a library      | What this uses instead                                 |
| ---------------------- | ------------------------------------------------------ |
| A UI framework         | `src/js/ui/dom.js`, 154 lines                          |
| A router               | `src/js/app/router.js`, hash based                     |
| A state store          | `src/js/app/store.js`, one object and a subscribe list |
| A charting library     | `src/js/ui/components/trendChart.js`, plain SVG        |
| A CSV writer           | `src/js/domain/csv.js`                                 |
| A fuzzy search library | `src/js/domain/spelling.js`, bounded edit distance     |
| A test framework       | Node's built in `node --test`                          |
| A bundler              | `scripts/build-standalone.mjs`                         |
| A spell checker        | `scripts/spellcheck.mjs` with a committed word list    |

## Outside services: one, and it is optional

The Pie Assistant can answer with **Meta's Llama 3.3 70B**, reached through
**OpenRouter**. It is a web service, so nothing is installed or bundled. The program
talks to it with one request built on the browser's own `fetch`, in
`src/js/app/aiClient.js`. OpenRouter is asked to send each question to whichever host
is answering fastest, which for this model is usually Groq.

It only switches on when a key is pasted into the assistant's AI settings. Without one,
or whenever the service cannot be reached, the assistant answers from this device with
the built in matcher, so nothing else in the program depends on it. The offline build
allows that one address and refuses to build if any other file makes a network call.

## At development time: one, and it is optional

**Prettier** formats the source consistently. It is the only entry in
`devDependencies` and it is not required to run, build, test, or check the program.
`npm run check` deliberately needs nothing installed, so the quality gate works on a
machine that has never run `npm install`.

Install it only if you intend to edit the code:

```
npm install
npm run format
```

The code was written in **Visual Studio Code**, Microsoft's editor. Any text editor works.

## Fonts and images

Two fonts, both the ones House of Pies uses: Bebas Neue for headings and buttons,
Parkinsans for everything else. Both are under the SIL Open Font License 1.1 and both
ship with the program as Latin subsets in `assets/fonts`, 42 KB for the pair.

They are not loaded from Google, because a font fetched over the network fails at a
competition with no internet. The fallback in `src/css/tokens.css` is a condensed
stack, so even a machine that cannot use them gets close to the right shape.
Attribution is in [CREDITS.md](CREDITS.md).

Photographs are local files in `assets/img`, and the home page film is in
`assets/video`. Nothing is loaded from a remote host except the optional AI answers.
`npm run build` checks this. It refuses to write the offline file if any code but
`src/js/app/aiClient.js` calls `fetch`, or if any web address other than OpenRouter's
survives into it. Names under `http://www.w3.org/`, such as the SVG label, are let
through, since they look like addresses but are never fetched.

## Standard browser features used

`localStorage` for saving, wrapped in a fallback for browsers that block it on a
`file://` page. `Intl`-backed number formatting through `toLocaleString`. `SVG` for
the chart. None of it needs a polyfill in a current browser. Older browsers cannot run
it: the code uses `?.`, which no browser from before 2020 can read, and
`Object.hasOwn`, which some browsers only added in 2022.
