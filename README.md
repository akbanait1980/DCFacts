# DC Facts

A single-page application that displays random facts about Washington DC with full-screen background imagery and source attribution.

## Features

- **Random Fact Display** — Shows a random DC fact on each page load and navigation. Consecutive facts are always different (when more than one fact exists).
- **Full-Screen Background Images** — Each fact can have an associated image displayed as a full-screen background with a dark overlay for text contrast.
- **Source Attribution** — Click the fact card to toggle a source panel showing references (with clickable links where available).
- **Square Analog Clock** — A live analog clock with a square dial is displayed in the top-left corner, showing hours, minutes, and seconds.
- **Data Validation** — Facts are validated on load; invalid entries (missing id/text, duplicates, oversized fields) are silently skipped with an optional banner notification.
- **Error Handling** — Graceful error messages for network failures, missing data files, and corrupted JSON.
- **Image Fallback** — If a fact's image fails to load, the app falls back to the default Capitol Hill image.

## Tech Stack

- **Runtime:** Node.js
- **Server:** Vanilla `http` module (no framework dependencies at runtime)
- **Client:** Vanilla JavaScript, HTML5, CSS3
- **Testing:** Jest with jsdom for client tests

## Project Structure

```
DCFacts/
├── server.js                  # HTTP server (serves SPA + static assets)
├── package.json               # Project metadata, scripts, and dependencies
├── public/
│   ├── index.html             # SPA entry point
│   └── static/
│       ├── app.js             # Client-side application logic
│       ├── styles.css         # Application styles
│       ├── facts.json         # Fact data store (12 DC facts)
│       └── images/            # Background images
│           ├── capitol-hill.jpg
│           ├── dc-capitol.jpg
│           ├── washington-monument.jpg
│           └── white-house.jpg
└── test/
    └── factLoader.test.js     # Unit tests for loadFacts() validation
```

## Getting Started

### Prerequisites

- Node.js (v14 or later)

### Installation

```bash
npm install
```

### Running the App

```bash
npm start
```

The server starts on `http://localhost:3000` by default. Set the `PORT` environment variable to use a different port:

```bash
PORT=8080 npm start
```

### Running Tests

```bash
npm test
```

Tests use Jest with two projects:
- **server** — Node environment tests for `server.js`
- **client** — jsdom environment tests for `app.js` (fact loading and validation)

## How It Works

### Server (`server.js`)

A lightweight HTTP server that:
- Serves `index.html` at the root path (`/`)
- Serves static assets under `/static/*` with proper MIME types
- Falls back to `index.html` for any unmatched routes (SPA support)
- Guards against path traversal attacks on static file requests

### Client (`app.js`)

On page load:
1. **`loadFacts()`** — Fetches `/static/facts.json`, validates each entry, and returns an array of valid facts plus a skip count.
2. **`selectRandomFact()`** — Picks a random index different from the currently displayed fact.
3. **`renderFact()`** — Updates the DOM with fact text and sets the full-screen background image via a CSS custom property.
4. **`startClock()`** — Initializes the analog clock and updates hand rotations every second.

User interactions:
- **Next button** — Calls `navigateNext()` to display a new random fact and hide the source panel.
- **Fact card click** — Calls `toggleSourcePanel()` to show/hide source references.

### Validation Rules

Each fact in `facts.json` must pass:
| Rule | Requirement |
|------|-------------|
| `id` is a non-empty string | Max 100 characters |
| `text` is a non-empty string | Max 1000 characters |
| No duplicate `text` values | First occurrence wins |
| `sources` defaults to `[]` | If missing or non-array |
| `image` defaults to Capitol Hill | If missing or blank |

### Data Format (`facts.json`)

```json
{
  "facts": [
    {
      "id": "dc-001",
      "text": "A fact about Washington DC.",
      "sources": [
        { "title": "Source Name", "url": "https://example.com" }
      ],
      "image": "images/example.jpg"
    }
  ]
}
```

- `sources[].url` is optional — entries without a URL display as plain text.
- `image` paths are relative to `/static/`.

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP server listen port |

## License

ISC
