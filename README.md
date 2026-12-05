# Business Raasta

Independent, bilingual student prototype for planning a clothing shop or café at commercial premises in Islamabad Capital Territory. It provides links and checklists, not legal/tax advice, filing or authorisation. An address in ICT does not settle municipal jurisdiction. The Urdu copy is an original plain-language companion and needs a fluent review before public launch.

## Run

No package installation or build is required. From the repository root:

```sh
python3 -m http.server 8788 --bind 127.0.0.1
```

Open `http://127.0.0.1:8788/`. Use HTTP, not `file://`, so the browser can load the JavaScript modules. Run the lightweight tests with `node --test tests/*.test.mjs`.

## How it works

- `index.html` holds all the views. Internal navigation changes the hash and displayed view without reloading. The language switch changes labels and text direction in place.
- `assets/state.mjs` keeps the draft form, the current result, the locale, the source filter, and review ticks separate. Review ticks are tracked per supported setup and content revision. No unsupported setup inherits a tailored checklist. No details were sent to a server by the form.
- `assets/content.mjs` and `assets/i18n.mjs` hold paired guidance and source links. `assets/app.mjs` renders the views and stores only enumerated choices and progress on this browser. Opening a sample does not overwrite your unfinished form; **Edit answers** explicitly copies the current checklist setup into the form. Clearing form answers does not delete a saved checklist. The footer reset clears both, after confirmation.
- Print uses the browser. WhatsApp is an editable message draft that opens only on user action; the site never sends it. The listed SECP office map is an external link, not proof a visit is needed. No live model or tracking script is included. This version uses transparent rules, so don't describe it as a live AI adviser.
- The site serves its own [Noto Naskh Arabic](https://github.com/notofonts/noto-docs/blob/main/docs/specimen/NotoNaskhArabic.md) variable WOFF2 (Google Fonts v44) for Urdu. English text and numerals can fall back to the system face. The [SIL Open Font License](assets/fonts/noto-naskh-arabic-OFL.txt) is bundled with the font.

## Browser smoke check

1. Select one answer on **Get started**, change to Urdu, then visit **Home** and come back. The form should still show the same selection.
2. Open the clothing sample, mark a card reviewed, and open its explanation. Change language: the checklist, tick and explanation should stay in place. Open the café sample, then return to the clothing sample; its previous tick should still be there.
3. Filter **Sources** to Food, then use browser Back and Forward. Confirm the right section opens and the filter stays selected. Reload once and confirm the language, draft, filter and saved reviews are restored.
4. On a phone, check the header, radio controls, sources and checklist in both text directions. Open the WhatsApp draft without sending, and confirm the print preview contains only the checklist.

## GitHub Pages

This static layout can be published from `main` and the repository root. All assets use project-relative paths. First confirm ownership and permission to publish, recheck every official link and the Urdu copy, and test the public URL on a phone and in a new browser session. Keep downloaded government documents, private material and keys out of this repo; visitors receive links to the originals. See [the source register](docs/sources.md).
