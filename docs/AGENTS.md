# docs

The documentation site, built with Zensical. The root [AGENTS.md](../AGENTS.md) applies too,
its "Docs and changelogs" section first.

## Audiences

- `docs/use/` is for people who build reports. Plain words, one task per page.
- `docs/embed/`, `getting-started/`, `concepts/` and `reference/` are for developers.
- `docs/features.md` links to the pages. It never copies the behaviour.
- A `use/` page gives the task in a few lines, then steps, then details folded in `???` blocks.
- Prop names appear in `use/` only in a "For developers" box.
- A props table has one short line per prop. The full text goes into the "Props in detail" section.

## Pages and screenshots

- A new page goes into one `llmstxt` section in `zensical.toml` (`tests/llms-sections.test.js`).
- A list needs a blank line before it, or the item joins the paragraph (`tests/docs-lists.test.js`).
- A page or anchor that moves keeps its address with a redirect in `zensical.toml`.
- Screenshots come in light and dark pairs. A UI change takes them again (`npm run docs:screenshots`).
  Each is shown on a page with alt text and `#only-light` or `#only-dark` (`tests/screenshots.test.js`).
- The Excel screenshot `xlsx-result-*.png` is taken by hand. Its steps are in `scripts/docs-screenshots.js`.
- Clips are short silent videos of a step a picture cannot show. `npm run docs:clips` records them,
  light only. A page shows one as `docs/use/fields.md` does (`tests/docs-clips.test.js`).
  The tour clip also writes the README's GIF (`gif` in `scripts/docs-clips.js`): GitHub plays no video there.
  `node scripts/clips-drift.js` lists the commits since the clips were last checked; `--checked` records the check.
  Record a clip again only when the way the report works changed in what it shows (drag and drop, where the
  export buttons are, a new layout), never for a text, file name or colour: each recording stays in the history.
- Facts in `docs/compare.md` are linked and dated. Check them again when they change.
- Docs name no version of pivotkit. `tests/ci.test.js` lists the few exceptions.

## READMEs and build output

- Package READMEs are short npm pages. Their install facts must match `package.json` and the site.
- README links are absolute and are a contract: a published README cannot change.
- `docs/playground/`, `docs/schema/`, `site.css`, the social preview and `robots.txt` are build output.
