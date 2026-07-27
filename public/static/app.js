/**
 * DC Facts App — client-side SPA logic
 *
 * This file runs in the browser (loaded as a plain <script>) as well as in the
 * Jest/jsdom test environment.  Because package.json has no "type": "module",
 * the project uses CommonJS on Node.js; the conditional export at the bottom
 * makes the pure-logic functions available to Jest while being a no-op in the
 * browser where `module` is undefined.
 */

'use strict';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Default background image path (relative to /static/) */
const DEFAULT_BG_IMAGE = '/static/images/capitol-hill.jpg';

/** Maximum allowed character lengths for validated fields */
const MAX_ID_LENGTH = 100;
const MAX_TEXT_LENGTH = 1000;

/** URL used to fetch the Fact_Store */
const FACTS_URL = '/static/facts.json';

// ---------------------------------------------------------------------------
// loadFacts  (Requirements 4.4, 4.5, 4.6)
// ---------------------------------------------------------------------------

/**
 * Fetch and validate facts from the Fact_Store at FACTS_URL.
 *
 * Validation rules (applied per-fact in order):
 *   1. `id` must be a non-empty string ≤ MAX_ID_LENGTH chars — else skip.
 *   2. `text` must be a non-empty string ≤ MAX_TEXT_LENGTH chars — else skip.
 *   3. Duplicate `text` values are skipped (first occurrence wins).
 *   4. Missing / non-array `sources` → treated as empty array.
 *   5. Missing / blank `image` → treated as DEFAULT_BG_IMAGE.
 *
 * @returns {Promise<{facts: object[], skipped: number}|{error: string}>}
 *   Resolves to a success object `{ facts, skipped }` on success, or an
 *   error object `{ error }` when the file is missing or JSON is unparseable.
 */
async function loadFacts() {
  // ── Network / HTTP errors → error result ──────────────────────────────────
  let response;
  try {
    response = await fetch(FACTS_URL);
  } catch (_networkError) {
    return { error: 'Could not load facts. Please try again later.' };
  }

  if (!response.ok) {
    return { error: 'Could not load facts. Please try again later.' };
  }

  // ── JSON parse errors → error result ──────────────────────────────────────
  let raw;
  try {
    raw = await response.json();
  } catch (_parseError) {
    return { error: 'Facts data is corrupted and could not be parsed.' };
  }

  // The top-level JSON must be an object with a `facts` array.
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.facts)) {
    return { error: 'Facts data is corrupted and could not be parsed.' };
  }

  // ── Per-fact validation ───────────────────────────────────────────────────
  const seenTexts = new Set();
  const validFacts = [];
  let skipped = 0;

  for (const entry of raw.facts) {
    // Rule 1: id must be a non-empty string within the allowed length.
    if (
      typeof entry.id !== 'string' ||
      entry.id.trim().length === 0 ||
      entry.id.length > MAX_ID_LENGTH
    ) {
      skipped++;
      continue;
    }

    // Rule 2: text must be a non-empty string within the allowed length.
    if (
      typeof entry.text !== 'string' ||
      entry.text.trim().length === 0 ||
      entry.text.length > MAX_TEXT_LENGTH
    ) {
      skipped++;
      continue;
    }

    // Rule 3: duplicate text → skip.
    if (seenTexts.has(entry.text)) {
      skipped++;
      continue;
    }
    seenTexts.add(entry.text);

    // Rule 4: missing sources → empty array.
    const sources = Array.isArray(entry.sources) ? entry.sources : [];

    // Rule 5: missing / blank image → default Capitol Hill path.
    const image =
      typeof entry.image === 'string' && entry.image.trim().length > 0
        ? entry.image
        : DEFAULT_BG_IMAGE;

    validFacts.push({
      id: entry.id,
      text: entry.text,
      sources,
      image,
    });
  }

  return { facts: validFacts, skipped };
}

// ---------------------------------------------------------------------------
// selectRandomFact  (Requirements 1.1, 2.2, 2.3, 2.4)
// ---------------------------------------------------------------------------

/**
 * Pick a random fact index that is different from the currently displayed one.
 *
 * @param {Array} facts         - The validated array of fact objects.
 * @param {number} currentIndex - The index of the fact currently on screen.
 * @returns {number} A valid index into `facts`.
 *   - When facts.length === 0 → returns 0.
 *   - When facts.length === 1 → always returns 0.
 *   - When facts.length  >  1 → returns a random index ≠ currentIndex.
 */
function selectRandomFact(facts, currentIndex) {
  if (!facts || facts.length <= 1) {
    return 0;
  }

  let nextIndex;
  do {
    nextIndex = Math.floor(Math.random() * facts.length);
  } while (nextIndex === currentIndex);

  return nextIndex;
}

// ---------------------------------------------------------------------------
// renderFact  (Requirements 1.2, 1.3, 1.4, 2.6, 2.7, 5.2, 5.5)
// ---------------------------------------------------------------------------

/**
 * Update the DOM to display the given fact.
 *
 * - Sets `#fact-text` text content to `fact.text`.
 * - Sets the `--bg-image` CSS custom property on `#fact-card` to the fact's
 *   image path (or the default Capitol Hill path when none is present).
 * - Attaches a temporary `<img>` probe whose `onerror` handler removes the
 *   fact-specific `--bg-image` property, causing the CSS cascade to fall back
 *   to the default background defined on the `.fact-card` class (Req 5.5).
 *
 * @param {object} fact  - A validated fact object with at least `text` and
 *                         optionally `image` fields.
 * @param {object} state - The application state object (reserved for future
 *                         use; not mutated here).
 */
function renderFact(fact, state) {
  const factText = document.getElementById('fact-text');
  const factCard = document.getElementById('fact-card');

  if (!factText || !factCard) {
    return; // DOM not ready or wrong environment — bail silently.
  }

  // ── Requirement 1.2 / 2.6 — Display fact text ────────────────────────────
  factText.textContent = fact.text;

  // ── Requirements 1.3, 1.4, 2.7, 5.2 — Full-screen background image ──────
  const imagePath =
    typeof fact.image === 'string' && fact.image.trim().length > 0
      ? fact.image
      : DEFAULT_BG_IMAGE;

  // Normalise to a full /static/... URL when the path doesn't already start
  // with a slash.
  const imageUrl = imagePath.startsWith('/')
    ? imagePath
    : '/static/' + imagePath;

  // Set background on body for full-screen effect.
  document.body.style.setProperty('--bg-image', "url('" + imageUrl + "')");

  // ── Requirement 5.5 — onerror fallback probe ──────────────────────────────
  const probe = document.createElement('img');
  probe.style.display = 'none';
  probe.src = imageUrl;

  probe.onerror = function () {
    const current = document.body.style.getPropertyValue('--bg-image');
    if (current === "url('" + imageUrl + "')") {
      document.body.style.removeProperty('--bg-image');
    }
    probe.parentNode && probe.parentNode.removeChild(probe);
  };

  probe.onload = function () {
    probe.parentNode && probe.parentNode.removeChild(probe);
  };

  document.body.appendChild(probe);
}

// ---------------------------------------------------------------------------
// toggleSourcePanel  (Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6)
// ---------------------------------------------------------------------------

/**
 * Toggle the visibility of the source panel for the given fact.
 *
 * Behaviour:
 *   - When `state.sourcePanelVisible` is false (panel is hidden):
 *       • Populate `#source-list` with `<li>` items for each source.
 *         – Sources with a `url` starting with "http://" or "https://" are
 *           rendered as `<a href="..." target="_blank" rel="noopener">title</a>`.
 *         – Sources without a URL are rendered as plain text (the `title` field).
 *       • When `fact.sources` is empty, a single `<li>` with the text
 *         "No sources available." is shown instead.
 *       • Remove the `hidden` class from `#source-panel` to reveal it.
 *       • Set `state.sourcePanelVisible = true`.
 *   - When `state.sourcePanelVisible` is true (panel is visible):
 *       • Clear `#source-list` (remove all children).
 *       • Add the `hidden` class to `#source-panel` to conceal it.
 *       • Set `state.sourcePanelVisible = false`.
 *
 * @param {object} fact  - The currently displayed fact object.
 * @param {object} state - The application state; `sourcePanelVisible` is
 *                         mutated in place.
 */
function toggleSourcePanel(fact, state) {
  const sourcePanel = document.getElementById('source-panel');
  const sourceList  = document.getElementById('source-list');

  if (!sourcePanel || !sourceList) {
    return; // DOM not ready or wrong environment — bail silently.
  }

  if (state.sourcePanelVisible) {
    // ── Hide the panel ──────────────────────────────────────────────────────
    sourceList.innerHTML = '';
    sourcePanel.classList.add('hidden');
    state.sourcePanelVisible = false;
  } else {
    // ── Show the panel ──────────────────────────────────────────────────────
    sourceList.innerHTML = '';

    const sources = Array.isArray(fact.sources) ? fact.sources : [];

    if (sources.length === 0) {
      // Requirement 3.6 — no sources available message.
      const li = document.createElement('li');
      li.textContent = 'No sources available.';
      sourceList.appendChild(li);
    } else {
      // Requirements 3.3, 3.4, 3.5 — render each source.
      for (const source of sources) {
        const li = document.createElement('li');

        const url = source.url;
        const isUrl =
          typeof url === 'string' &&
          (url.startsWith('http://') || url.startsWith('https://'));

        if (isUrl) {
          // Requirement 3.4 — URL source as hyperlink.
          const a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = source.title || url;
          li.appendChild(a);
        } else {
          // Requirement 3.5 — non-URL source as plain text.
          li.textContent = source.title || '';
        }

        sourceList.appendChild(li);
      }
    }

    sourcePanel.classList.remove('hidden');
    state.sourcePanelVisible = true;
  }
}

// ---------------------------------------------------------------------------
// navigateNext  (Requirements 2.2, 2.3, 2.4, 2.5, 2.7)
// ---------------------------------------------------------------------------

/**
 * Navigate to the next random fact.
 *
 * - Picks a new random index (different from current when possible).
 * - Updates `state.currentIndex`.
 * - Hides the source panel (`state.sourcePanelVisible = false`).
 * - Renders the new fact.
 *
 * @param {object} state - The application state containing `facts`,
 *                         `currentIndex`, and `sourcePanelVisible`.
 */
function navigateNext(state) {
  if (!state || !state.facts || state.facts.length === 0) {
    return;
  }

  // Requirement 2.5 / 3.7 — hide the source panel on navigation.
  const sourcePanel = document.getElementById('source-panel');
  if (sourcePanel) {
    sourcePanel.classList.add('hidden');
  }
  const sourceList = document.getElementById('source-list');
  if (sourceList) {
    sourceList.innerHTML = '';
  }
  state.sourcePanelVisible = false;

  // Requirement 2.3 — pick a different random fact.
  const nextIndex = selectRandomFact(state.facts, state.currentIndex);
  state.currentIndex = nextIndex;

  // Requirement 2.6 / 2.7 — render the new fact.
  renderFact(state.facts[state.currentIndex], state);
}

// ---------------------------------------------------------------------------
// init  (Requirements 1.1, 1.2, 1.5, 2.1, 2.2, 4.4, 4.5, 4.6)
// ---------------------------------------------------------------------------

/**
 * Initialise the DC Facts application.
 *
 * - Loads and validates facts from the server.
 * - On error: shows an error message in place of the fact card.
 * - On success with zero valid facts: shows "No valid facts available." error.
 * - On partial skip: shows a banner "X fact(s) were skipped due to data errors."
 * - Renders the first random fact.
 * - Wires up click handlers for navigation and source toggling.
 */
async function init() {
  const errorEl = document.getElementById('error-message');
  const skipBanner = document.getElementById('skip-banner');
  const factCard = document.getElementById('fact-card');
  const nextBtn = document.getElementById('next-btn');

  // ── Load facts ────────────────────────────────────────────────────────────
  const result = await loadFacts();

  if (result.error) {
    // Requirement 4.5 / 1.5 — show error, hide fact card.
    if (errorEl) {
      errorEl.textContent = result.error;
      errorEl.classList.remove('hidden');
    }
    if (factCard) factCard.classList.add('hidden');
    if (nextBtn) nextBtn.classList.add('hidden');
    return;
  }

  if (result.facts.length === 0) {
    // No valid facts after validation.
    if (errorEl) {
      errorEl.textContent = 'No valid facts available.';
      errorEl.classList.remove('hidden');
    }
    if (factCard) factCard.classList.add('hidden');
    if (nextBtn) nextBtn.classList.add('hidden');
    return;
  }

  // Requirement 4.6 — partial skip banner.
  if (result.skipped > 0 && skipBanner) {
    skipBanner.textContent =
      result.skipped + ' fact(s) were skipped due to data errors.';
    skipBanner.classList.remove('hidden');
  }

  // ── Build application state ───────────────────────────────────────────────
  const state = {
    facts: result.facts,
    currentIndex: -1,
    sourcePanelVisible: false,
  };

  // ── Initial render ────────────────────────────────────────────────────────
  state.currentIndex = selectRandomFact(state.facts, state.currentIndex);
  renderFact(state.facts[state.currentIndex], state);

  // ── Wire event handlers ───────────────────────────────────────────────────
  // Requirement 2.1 — "Next" button navigates to a new fact.
  if (nextBtn) {
    nextBtn.addEventListener('click', function () {
      navigateNext(state);
    });
  }

  // Requirement 3.1 — clicking the fact card toggles the source panel.
  if (factCard) {
    factCard.addEventListener('click', function () {
      toggleSourcePanel(state.facts[state.currentIndex], state);
    });
  }
}

// ---------------------------------------------------------------------------
// Clock  — square analog clock in top-left corner
// ---------------------------------------------------------------------------

/**
 * Update the clock hands to reflect the current time.
 * Called once per second via setInterval.
 */
function updateClock() {
  const now = new Date();
  const seconds = now.getSeconds();
  const minutes = now.getMinutes();
  const hours = now.getHours() % 12;

  const secondDeg = seconds * 6;           // 360 / 60
  const minuteDeg = minutes * 6 + seconds * 0.1;  // 360/60 + smooth offset
  const hourDeg = hours * 30 + minutes * 0.5;     // 360/12 + smooth offset

  const hourHand = document.getElementById('hour-hand');
  const minuteHand = document.getElementById('minute-hand');
  const secondHand = document.getElementById('second-hand');

  if (hourHand) hourHand.style.transform = 'rotate(' + hourDeg + 'deg)';
  if (minuteHand) minuteHand.style.transform = 'rotate(' + minuteDeg + 'deg)';
  if (secondHand) secondHand.style.transform = 'rotate(' + secondDeg + 'deg)';
}

/**
 * Start the clock — update immediately, then every second.
 */
function startClock() {
  updateClock();
  setInterval(updateClock, 1000);
}

// ---------------------------------------------------------------------------
// Bootstrap — run init when the DOM is ready
// ---------------------------------------------------------------------------

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      init();
      startClock();
    });
  } else {
    init();
    startClock();
  }
}

// ---------------------------------------------------------------------------
// Exports (CommonJS — no-op in the browser where `module` is undefined)
// ---------------------------------------------------------------------------

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    loadFacts,
    selectRandomFact,
    renderFact,
    toggleSourcePanel,
    navigateNext,
    init,
    updateClock,
    startClock,
    DEFAULT_BG_IMAGE,
    MAX_ID_LENGTH,
    MAX_TEXT_LENGTH,
  };
}
