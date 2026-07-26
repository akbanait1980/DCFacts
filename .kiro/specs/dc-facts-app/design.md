# Design Document: DC Facts App

## Overview

The DC Facts App is a Node.js-served Single Page Application that presents Washington DC facts to users in a visually rich, card-based interface. The application has no external data dependencies at runtime — all facts, metadata, and images are bundled statically. The user experience centers on a full-bleed fact card with a background image, a "Next" button to cycle through facts, and a tap-to-reveal source panel.

**Technology choices:**

- **Runtime**: Node.js (no framework, plain `http` module) for the server to keep the footprint minimal and meet the requirement of no build step for the server
- **Frontend**: Vanilla HTML/CSS/JavaScript (no framework) — the app is simple enough that a framework would add unnecessary complexity
- **Data**: Static JSON file (`facts.json`) loaded once at server startup and served as a JS module import or embedded in the HTML
- **Testing**: Jest for unit/integration tests; fast-check for property-based tests
- **Styling**: CSS custom properties for theming; CSS `background-image` for fact cards

---

## Architecture

The app follows a simple two-layer architecture: a thin Node.js static file server and a client-side SPA that manages all UI state.

```mermaid
graph TD
    Browser -->|HTTP GET /| NodeServer
    Browser -->|HTTP GET /static/...| NodeServer
    NodeServer -->|200 HTML| Browser
    NodeServer -->|200 Asset| Browser
    NodeServer -->|Reads once at start| FactsJSON[(facts.json)]

    subgraph Browser [Browser - Client SPA]
        AppInit[App Init] --> FactLoader[Fact Loader]
        FactLoader --> RandomSelector[Random Selector]
        RandomSelector --> FactCard[Fact Card Component]
        FactCard --> SourcePanel[Source Panel Component]
        NavControl[Navigation Control] --> RandomSelector
    end
```

**Request flow:**

1. Browser requests `/` → server returns `index.html`
2. `index.html` loads `app.js` and `styles.css` from `/static/`
3. `app.js` fetches `/static/facts.json` on startup, parses and validates it, then renders the initial random fact
4. All subsequent interactions are client-side state changes — no further HTTP requests

**Key architectural decisions:**

- Facts JSON is served as a static asset rather than embedded in HTML, keeping the HTML small and making the data independently cacheable
- All UI logic lives in `app.js` as a simple state machine — current fact, source panel visibility — rather than a component framework, keeping the build toolchain-free
- The Node.js server uses only the built-in `http`, `fs`, and `path` modules — zero npm dependencies for the server

---

## Components and Interfaces

### Node.js Server (`server.js`)

Responsibilities: serve `index.html` for the root path and all non-asset paths; serve static files from the `public/` directory; return 404 for missing assets; listen on `PORT` env var or default 3000.

```
GET /                     → 200 public/index.html
GET /static/<path>        → 200 public/static/<path>  (if exists)
                          → 404                        (if missing)
GET /<any other path>     → 200 public/index.html      (SPA fallback)
```

MIME type map (minimum required):

| Extension | MIME Type |
|-----------|-----------|
| `.html`   | `text/html` |
| `.css`    | `text/css` |
| `.js`     | `application/javascript` |
| `.json`   | `application/json` |
| `.png`    | `image/png` |
| `.jpg` / `.jpeg` | `image/jpeg` |
| `.webp`   | `image/webp` |
| `.svg`    | `image/svg+xml` |

### Client App (`public/static/app.js`)

Manages all client state and DOM manipulation.

**State object:**

```js
{
  facts: Fact[],          // validated facts loaded from facts.json
  currentIndex: number,   // index into facts[]
  sourcePanelVisible: boolean
}
```

**Public functions / entry points:**

| Function | Description |
|----------|-------------|
| `loadFacts()` | Fetch and validate `facts.json`; returns `{ facts, skipped }` |
| `selectRandomFact(facts, currentIndex)` | Pick a random index ≠ currentIndex (when facts.length > 1) |
| `renderFact(fact, state)` | Update DOM for the given fact |
| `toggleSourcePanel(fact, state)` | Toggle source panel visibility |
| `navigateNext(state)` | Select next fact, hide source panel, re-render |

These functions are exported for unit testing. The main `init()` function wires them to DOM events.

### Fact Card Component (DOM)

```html
<div id="fact-card" class="fact-card" style="--bg-image: url('...')">
  <p id="fact-text" class="fact-text">...</p>
</div>
```

- Background image set via CSS custom property `--bg-image` on the card element
- Fact text has a semi-transparent dark overlay (via `::before` pseudo-element) ensuring 4.5:1 contrast ratio
- Clicking the card triggers source panel toggle

### Source Panel Component (DOM)

```html
<div id="source-panel" class="source-panel hidden">
  <ul id="source-list"></ul>
</div>
```

- Hidden by default via `.hidden { display: none }`
- Sources rendered as `<li>` items; URL sources become `<a target="_blank" rel="noopener">` links

### Navigation Control (DOM)

```html
<button id="next-btn" class="next-btn">Next</button>
```

Always visible. Click triggers `navigateNext()`.

---

## Data Models

### `Fact` (runtime validated object)

```ts
interface Source {
  title: string;       // 1–500 chars, display label
  url?: string;        // optional URL, renders as hyperlink if present
}

interface Fact {
  id: string;          // 1–100 chars, unique identifier
  text: string;        // 1–1000 chars, the fact content
  sources: Source[];   // zero or more source references
  image?: string;      // optional path relative to /static/images/
}
```

### `facts.json` schema

```json
{
  "$schema": "...",
  "facts": [
    {
      "id": "string (required, 1-100 chars)",
      "text": "string (required, 1-1000 chars)",
      "sources": [
        {
          "title": "string (required, 1-500 chars)",
          "url": "string (optional)"
        }
      ],
      "image": "string (optional, 1-500 chars)"
    }
  ]
}
```

Minimum content requirement: at least 10 distinct facts with no duplicate `text` values.

### Validation rules (applied at load time)

| Rule | Action on violation |
|------|---------------------|
| `id` missing or empty | Skip fact, increment skip counter |
| `text` missing or empty | Skip fact, increment skip counter |
| `id` or `text` exceeds max length | Skip fact, increment skip counter |
| Duplicate `text` | Skip duplicate, increment skip counter |
| `sources` missing | Treat as empty array |
| `image` missing | Use default Capitol Hill image |
| File missing or unparseable | Show error state, no Fact_Card rendered |

### File structure

```
DCFacts/
├── server.js                  # Node.js HTTP server
├── package.json
├── public/
│   ├── index.html             # SPA entry point
│   └── static/
│       ├── app.js             # Client-side SPA logic
│       ├── styles.css
│       ├── facts.json         # Fact_Store
│       └── images/
│           ├── capitol-hill.jpg   # Default background
│           ├── fact-1.jpg
│           ├── fact-2.jpg
│           └── ...
└── test/
    ├── server.test.js
    ├── factLoader.test.js
    └── app.test.js
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Uniform random selection across all facts

*For any* non-empty array of facts, calling `selectRandomFact` many times should select each fact with approximately equal probability (uniform distribution), and when more than one fact exists, the result should never equal the current index.

**Validates: Requirements 1.1, 2.3**

---

### Property 2: Rendered fact card contains the selected fact's text

*For any* valid fact object, calling `renderFact` should produce a DOM state where the fact-text element's text content equals the fact's `text` field.

**Validates: Requirements 1.2**

---

### Property 3: Navigation hides the source panel

*For any* application state where the source panel is visible, calling `navigateNext` should result in a state where `sourcePanelVisible` is `false`.

**Validates: Requirements 2.5, 3.7**

---

### Property 4: Source panel toggle is idempotent on double-click

*For any* fact, clicking the Fact_Card twice in succession (open then close) should return the source panel to its original hidden state — toggling is a strict on/off flip.

**Validates: Requirements 3.1, 3.2**

---

### Property 5: All sources for the current fact are listed in the source panel

*For any* fact with N source references (N ≥ 1), when the source panel is shown, the rendered source list should contain exactly N items.

**Validates: Requirements 3.3**

---

### Property 6: URL sources are rendered as hyperlinks

*For any* source object that contains a `url` field, the rendered source list item should contain an `<a>` element with `href` equal to the URL, `target="_blank"`, and a non-empty text label.

**Validates: Requirements 3.4**

---

### Property 7: Fact schema validation excludes invalid entries and counts skips

*For any* array of mixed valid and invalid fact objects (where invalid means missing `id` or `text`), the loader should return only the valid facts and a skip count equal to the number of invalid entries.

**Validates: Requirements 4.3, 4.6**

---

### Property 8: Static asset serving returns correct MIME type

*For any* valid static asset path served by the Node.js server, the HTTP response should have status 200 and a `Content-Type` header matching the file's extension.

**Validates: Requirements 6.3**

---

### Property 9: Non-existent asset paths return 404

*For any* request path that references a non-existent file under the static assets directory, the Node.js server should return HTTP status 404.

**Validates: Requirements 6.4**

---

### Property 10: Non-asset paths fall back to the SPA HTML

*For any* request path that does not match a static asset (and is not `/`), the Node.js server should return HTTP status 200 with the `index.html` content.

**Validates: Requirements 6.6**

---

## Error Handling

| Error Condition | Behavior |
|----------------|----------|
| `facts.json` missing | Server starts; client fetch fails → show error card: "Could not load facts. Please try again later." |
| `facts.json` unparseable (invalid JSON) | Client JSON.parse throws → show error card with descriptive message |
| All facts invalid after validation | Zero valid facts → show error card: "No valid facts available." |
| Some facts invalid | Load valid subset; show banner: "X fact(s) were skipped due to data errors." |
| Fact image fails to load | `onerror` handler on the CSS background → fall back to `capitol-hill.jpg` |
| Default Capitol Hill image fails to load | Background renders as solid dark color (CSS fallback) ensuring text contrast |
| Server unhandled startup error | `process.on('uncaughtException')` → `console.error(err)` → `process.exit(1)` |
| 404 for static assets | Plain text "Not Found" response with 404 status |

Image load failure fallback is implemented via an `<img>` probe element with an `onerror` handler that removes the fact-specific `--bg-image` CSS variable, causing the CSS cascade to fall back to the default background defined on the `.fact-card` class.

---

## Testing Strategy

The project uses **Jest** as the test runner for both unit/integration tests and property-based tests (via the **fast-check** library).

### Unit Tests

Focus on specific examples, edge cases, and error conditions:

- `selectRandomFact` with a single-fact store returns the same index
- `selectRandomFact` with an empty array throws or returns null
- `loadFacts` with a missing file returns an error result
- `loadFacts` with invalid JSON returns an error result
- `loadFacts` with all-invalid facts returns empty array and correct skip count
- `renderFact` with a fact that has no image sets the default Capitol Hill background
- `renderFact` with a fact that has an image sets the fact-specific background
- Source panel shows "no sources available" message when `sources` is empty
- URL sources render as `<a>` tags; non-URL sources render as plain text

### Property-Based Tests (fast-check)

Each property test runs a minimum of **100 iterations**. Each test is tagged with its design document property for traceability.

| Test | Property Reference | fast-check Generator |
|------|--------------------|----------------------|
| Uniform random selection, result ≠ current | **Feature: dc-facts-app, Property 1** | `fc.array(fc.record({id: fc.string(), text: fc.string()}), {minLength: 2})` |
| Rendered card text equals fact text | **Feature: dc-facts-app, Property 2** | `fc.record({id: fc.string({minLength:1}), text: fc.string({minLength:1}), sources: fc.array(...)})` |
| Navigation always hides source panel | **Feature: dc-facts-app, Property 3** | `fc.boolean()` (sourcePanelVisible) + `fc.array(validFact, {minLength:1})` |
| Double-click toggles source panel back to hidden | **Feature: dc-facts-app, Property 4** | `fc.record({...validFact, sources: fc.array(..., {minLength:1})})` |
| Source list item count equals sources array length | **Feature: dc-facts-app, Property 5** | `fc.array(validSource, {minLength:1, maxLength:20})` |
| URL sources render as anchor elements | **Feature: dc-facts-app, Property 6** | `fc.record({title: fc.string({minLength:1}), url: fc.webUrl()})` |
| Validation skips invalid facts and counts correctly | **Feature: dc-facts-app, Property 7** | `fc.array(fc.oneof(validFact, invalidFact))` |
| Static asset MIME types | **Feature: dc-facts-app, Property 8** | `fc.constantFrom('.html', '.css', '.js', '.json', '.png', '.jpg', '.webp')` |
| Non-existent paths return 404 | **Feature: dc-facts-app, Property 9** | `fc.string()` filtered to not match existing files |
| Non-asset paths return SPA HTML | **Feature: dc-facts-app, Property 10** | `fc.string()` filtered to not start with `/static/` |

### Integration Tests

- Server starts on `PORT=3001` and responds to requests
- `GET /` returns 200 with HTML containing `<html`
- `GET /static/facts.json` returns 200 with valid JSON
- `GET /static/nonexistent.png` returns 404
- `GET /some/client/route` returns 200 with HTML (SPA fallback)

### Accessibility

- Contrast ratio of fact text against backgrounds is verified manually and via automated tools (e.g., axe-core) in a smoke test
- All interactive elements (`button`, `a`) have accessible labels
- Source panel uses `aria-live="polite"` so screen readers announce content changes
