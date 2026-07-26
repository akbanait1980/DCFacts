# Implementation Plan: DC Facts App

## Overview

Implement a Node.js-served Single Page Application that displays random Washington DC facts with background images, "Next" navigation, and a click-to-reveal source panel. The stack is vanilla JavaScript (no frameworks) on both client and server, with Jest + fast-check for testing.

## Tasks

- [ ] 1. Initialize project structure and configuration
  - Create the directory layout: `server.js`, `package.json`, `public/index.html`, `public/static/app.js`, `public/static/styles.css`, `public/static/facts.json`, `public/static/images/`, `test/`
  - Add `package.json` with `"type": "module"` (or CommonJS), Jest config (`testEnvironment: "node"` for server tests, `testEnvironment: "jsdom"` for client tests), and `fast-check` as a dev dependency
  - Add `jest.config.js` (or equivalent config in `package.json`) to support multiple test environments
  - _Requirements: 4.1, 6.1_

- [x] 2. Create the `facts.json` data store
  - [x] 2.1 Write `public/static/facts.json` with at least 10 distinct Washington DC facts
    - Each fact must include `id` (unique, 1–100 chars), `text` (unique, 1–1000 chars), `sources` array, and optional `image` path
    - Include a variety of source types: some facts with URL sources, some with plain-text sources, some with no sources, and at least 3 facts with unique `image` paths
    - Reference the default Capitol Hill image path (`images/capitol-hill.jpg`) in facts that do not have a dedicated image but confirm the fallback logic works
    - _Requirements: 4.2, 4.3_

- [x] 3. Implement the Node.js HTTP server
  - [x] 3.1 Write `server.js` using only the built-in `http`, `fs`, and `path` modules
    - Serve `public/index.html` for `GET /` with status 200 and `Content-Type: text/html`
    - Serve files from `public/static/` for `GET /static/<path>` with correct MIME type and status 200, or status 404 if the file does not exist
    - Fall back to `public/index.html` (status 200) for any other path that is not a static asset
    - Implement the MIME type map for `.html`, `.css`, `.js`, `.json`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.svg`
    - Listen on `process.env.PORT` or default to `3000`
    - Wrap startup in `process.on('uncaughtException', ...)` → `console.error` + `process.exit(1)`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7_

  - [ ]* 3.2 Write property-based test for static asset MIME types
    - **Property 8: Static asset serving returns correct MIME type**
    - **Validates: Requirements 6.3**
    - Use `fc.constantFrom('.html', '.css', '.js', '.json', '.png', '.jpg', '.webp')` to generate extensions; assert response status 200 and matching `Content-Type` header for known extensions
    - File: `test/server.test.js`

  - [ ]* 3.3 Write property-based test for non-existent asset paths returning 404
    - **Property 9: Non-existent asset paths return 404**
    - **Validates: Requirements 6.4**
    - Generate random path strings prefixed with `/static/` that do not correspond to real files; assert HTTP status 404
    - File: `test/server.test.js`

  - [ ]* 3.4 Write property-based test for non-asset paths returning SPA HTML
    - **Property 10: Non-asset paths fall back to the SPA HTML**
    - **Validates: Requirements 6.6**
    - Generate random path strings that do not start with `/static/`; assert HTTP status 200 and response body contains `<html`
    - File: `test/server.test.js`

  - [ ]* 3.5 Write integration tests for the server
    - Test `GET /` → 200 with HTML body
    - Test `GET /static/facts.json` → 200 with JSON content type
    - Test `GET /static/nonexistent.png` → 404
    - Test `GET /some/client/route` → 200 with HTML body (SPA fallback)
    - File: `test/server.test.js`

- [ ] 4. Checkpoint — Server foundation verified
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement fact loading and validation (`public/static/app.js` — `loadFacts` module)
  - [x] 5.1 Implement `loadFacts()` in `public/static/app.js`
    - Fetch `/static/facts.json`, parse JSON, apply validation rules: skip facts missing `id` or `text`, skip facts with `id`/`text` exceeding max lengths, skip duplicate `text` values; treat missing `sources` as empty array; treat missing `image` as default
    - Return `{ facts: Fact[], skipped: number }` or `{ error: string }` when file is missing or JSON is unparseable
    - Export `loadFacts` for testing
    - _Requirements: 4.4, 4.5, 4.6_

  - [ ]* 5.2 Write property-based test for fact validation (invalid entries skipped, skip count correct)
    - **Property 7: Fact schema validation excludes invalid entries and counts skips**
    - **Validates: Requirements 4.3, 4.6**
    - Use `fc.array(fc.oneof(validFact, invalidFact))` generators; assert `facts.length + skipped === input.length` and all returned facts have non-empty `id` and `text`
    - File: `test/factLoader.test.js`

  - [ ]* 5.3 Write unit tests for `loadFacts`
    - Test missing file → error result
    - Test invalid JSON → error result
    - Test all-invalid facts → empty array + correct skip count
    - Test mixed valid/invalid → valid subset returned
    - File: `test/factLoader.test.js`

- [x] 6. Implement random fact selection (`selectRandomFact`)
  - [x] 6.1 Implement `selectRandomFact(facts, currentIndex)` in `public/static/app.js`
    - Return a random index different from `currentIndex` when `facts.length > 1`
    - Return `0` (or the only index) when `facts.length === 1`
    - Export `selectRandomFact` for testing
    - _Requirements: 1.1, 2.2, 2.3, 2.4_

  - [ ]* 6.2 Write property-based test for uniform random selection (result ≠ current)
    - **Property 1: Uniform random selection across all facts**
    - **Validates: Requirements 1.1, 2.3**
    - Use `fc.array(fc.record({id: fc.string({minLength:1}), text: fc.string({minLength:1})}), {minLength: 2})` with a random `currentIndex`; run 100+ iterations; assert result index ≠ currentIndex and result is within bounds
    - File: `test/app.test.js`

  - [ ]* 6.3 Write unit tests for `selectRandomFact` edge cases
    - Test single-fact store always returns index 0
    - Test that result never equals currentIndex over many runs (n > 1)
    - File: `test/app.test.js`

- [ ] 7. Implement DOM rendering (`renderFact`, `toggleSourcePanel`)
  - [x] 7.1 Implement `renderFact(fact, state)` in `public/static/app.js`
    - Set `#fact-text` text content to `fact.text`
    - Set `--bg-image` CSS custom property on `#fact-card` to the fact's image path or the default Capitol Hill path
    - Attach an `onerror` probe so image load failures fall back to the default Capitol Hill image
    - Export `renderFact` for testing
    - _Requirements: 1.2, 1.3, 1.4, 2.6, 2.7, 5.2, 5.5_

  - [ ]* 7.2 Write property-based test for rendered fact card text
    - **Property 2: Rendered fact card contains the selected fact's text**
    - **Validates: Requirements 1.2**
    - Use `fc.record({id: fc.string({minLength:1}), text: fc.string({minLength:1}), sources: fc.array(fc.record({title: fc.string({minLength:1})}))})` in a jsdom environment; assert `document.getElementById('fact-text').textContent === fact.text`
    - File: `test/app.test.js`

  - [ ]* 7.3 Write unit tests for `renderFact` background image logic
    - Test fact with image → `--bg-image` set to fact's image path
    - Test fact without image → `--bg-image` set to default Capitol Hill path
    - File: `test/app.test.js`

  - [ ] 7.4 Implement `toggleSourcePanel(fact, state)` in `public/static/app.js`
    - When `sourcePanelVisible` is false: populate `#source-list` with `<li>` items (URL sources as `<a target="_blank" rel="noopener">` links, non-URL sources as plain text), show `#source-panel`, set `sourcePanelVisible = true`
    - When `sourcePanelVisible` is true: clear `#source-list`, hide `#source-panel`, set `sourcePanelVisible = false`
    - When `fact.sources` is empty: show `#source-panel` with a "No sources available." message
    - Export `toggleSourcePanel` for testing
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [ ]* 7.5 Write property-based test for source panel toggle idempotency (double-click)
    - **Property 4: Source panel toggle is idempotent on double-click**
    - **Validates: Requirements 3.1, 3.2**
    - Use `fc.record({...validFact, sources: fc.array(validSource, {minLength:1})})` in jsdom; call `toggleSourcePanel` twice; assert `sourcePanelVisible === false` after two calls
    - File: `test/app.test.js`

  - [ ]* 7.6 Write property-based test for source list item count
    - **Property 5: All sources for the current fact are listed in the source panel**
    - **Validates: Requirements 3.3**
    - Use `fc.array(validSource, {minLength:1, maxLength:20})`; assert `#source-list` `<li>` count equals `sources.length`
    - File: `test/app.test.js`

  - [ ]* 7.7 Write property-based test for URL sources rendered as hyperlinks
    - **Property 6: URL sources are rendered as hyperlinks**
    - **Validates: Requirements 3.4**
    - Use `fc.record({title: fc.string({minLength:1}), url: fc.webUrl()})`; assert rendered `<li>` contains `<a>` with `href === url`, `target="_blank"`, and non-empty text content
    - File: `test/app.test.js`

  - [ ]* 7.8 Write unit tests for `toggleSourcePanel`
    - Test empty `sources` array → "No sources available." message shown
    - Test non-URL source → plain text `<li>` item (no `<a>` tag)
    - Test URL source → `<a>` tag with correct `href`
    - File: `test/app.test.js`

- [ ] 8. Implement `navigateNext` and wire state machine
  - [ ] 8.1 Implement `navigateNext(state)` in `public/static/app.js`
    - Call `selectRandomFact` to pick the next index
    - Set `state.currentIndex` to the new index
    - Set `state.sourcePanelVisible = false` and hide `#source-panel`
    - Call `renderFact` with the new fact
    - Export `navigateNext` for testing
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.7_

  - [ ]* 8.2 Write property-based test for navigation hiding source panel
    - **Property 3: Navigation hides the source panel**
    - **Validates: Requirements 2.5, 3.7**
    - Use `fc.boolean()` for initial `sourcePanelVisible` + `fc.array(validFact, {minLength:1})`; call `navigateNext`; assert `state.sourcePanelVisible === false` and `#source-panel` has class `hidden`
    - File: `test/app.test.js`

  - [ ]* 8.3 Write unit tests for `navigateNext`
    - Test that `sourcePanelVisible` is always false after call
    - Test that `currentIndex` changes when `facts.length > 1`
    - Test that `currentIndex` stays same when `facts.length === 1`
    - File: `test/app.test.js`

- [ ] 9. Implement `init()` and wire DOM events
  - [ ] 9.1 Implement `init()` in `public/static/app.js`
    - Call `loadFacts()`; on error show an error message in place of `#fact-card`; on success with zero valid facts show "No valid facts available." error; on partial skip show a banner "X fact(s) were skipped due to data errors."
    - Call `selectRandomFact` and `renderFact` for the initial load
    - Attach click handler on `#next-btn` → `navigateNext(state)`
    - Attach click handler on `#fact-card` → `toggleSourcePanel(state.facts[state.currentIndex], state)`
    - Call `init()` at the bottom of `app.js` (DOMContentLoaded or direct invocation after DOM is ready)
    - _Requirements: 1.1, 1.2, 1.5, 2.1, 2.2, 4.4, 4.5, 4.6_

- [ ] 10. Build the HTML entry point and CSS
  - [ ] 10.1 Write `public/index.html`
    - Single-page layout: `#fact-card` with nested `#fact-text`, `#source-panel` with `#source-list`, `#next-btn`, and an `#error-message` element (hidden by default)
    - Link `styles.css`; load `app.js` as `<script type="module">` (or plain `<script defer>`)
    - Add `aria-live="polite"` on `#source-panel`; add accessible labels for `#next-btn`
    - _Requirements: 5.4, 6.2_

  - [ ] 10.2 Write `public/static/styles.css`
    - Full-bleed `.fact-card` using `background-image: var(--bg-image)` with a fallback to the Capitol Hill image via CSS cascade
    - Semi-transparent dark `::before` overlay on `.fact-card` ensuring ≥ 4.5:1 contrast ratio for `.fact-text`
    - `.hidden { display: none }` utility class
    - Style `.source-panel`, `.next-btn`, and `#error-message`
    - CSS custom properties for theming colors
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

- [ ] 11. Add placeholder images
  - [ ] 11.1 Add the default `public/static/images/capitol-hill.jpg` image and any per-fact images referenced in `facts.json`
    - The Capitol Hill image is required as the default background; per-fact images must match the paths in `facts.json`
    - _Requirements: 5.1, 1.3, 1.4_

- [ ] 12. Final checkpoint — Full integration verified
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- Property tests use **fast-check** and run a minimum of 100 iterations each
- Unit tests use **Jest** with jsdom for client-side DOM tests and the default Node environment for server tests
- Checkpoints ensure incremental validation at logical milestones
- The design document's 10 Correctness Properties are fully covered by tasks 3.2–3.4, 5.2, 6.2, 7.2, 7.5–7.7, and 8.2

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1"] },
    { "id": 1, "tasks": ["3.1", "5.1", "6.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "3.4", "3.5", "5.2", "5.3", "6.2", "6.3", "7.1"] },
    { "id": 3, "tasks": ["7.2", "7.3", "7.4", "8.1"] },
    { "id": 4, "tasks": ["7.5", "7.6", "7.7", "7.8", "8.2", "8.3", "9.1"] },
    { "id": 5, "tasks": ["10.1", "10.2"] },
    { "id": 6, "tasks": ["11.1"] }
  ]
}
```
