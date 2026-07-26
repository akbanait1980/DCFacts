/**
 * Unit tests for loadFacts()  — task 5.3
 *
 * These tests run in the jsdom environment (see jest config in package.json).
 * `fetch` is provided by jsdom; for tests that need controlled responses we
 * replace it with a lightweight stub.
 */

'use strict';

const { loadFacts, DEFAULT_BG_IMAGE, MAX_ID_LENGTH, MAX_TEXT_LENGTH } =
  require('../public/static/app.js');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Replace the global `fetch` with a stub for the duration of one test.
 * Call `restore()` in afterEach / finally to put the real one back.
 */
function stubFetch(handler) {
  const original = global.fetch;
  global.fetch = handler;
  return () => {
    global.fetch = original;
  };
}

/** Build a minimal Response-like object that fetch would return. */
function makeResponse({ ok = true, status = 200, body = '' } = {}) {
  return {
    ok,
    status,
    json: async () => {
      const parsed = JSON.parse(body);
      return parsed;
    },
  };
}

/** A valid fact entry for use in JSON payloads. */
function validEntry(overrides = {}) {
  return {
    id: 'fact-1',
    text: 'Washington DC was founded in 1790.',
    sources: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests: network / HTTP errors
// ---------------------------------------------------------------------------

describe('loadFacts — network and HTTP errors', () => {
  let restore;

  afterEach(() => {
    if (restore) {
      restore();
      restore = null;
    }
  });

  test('returns error when fetch throws (network failure)', async () => {
    restore = stubFetch(async () => {
      throw new Error('Network error');
    });

    const result = await loadFacts();

    expect(result).toHaveProperty('error');
    expect(typeof result.error).toBe('string');
    expect(result.error.length).toBeGreaterThan(0);
  });

  test('returns error when response status is 404 (file missing)', async () => {
    restore = stubFetch(async () => makeResponse({ ok: false, status: 404, body: 'Not Found' }));

    const result = await loadFacts();

    expect(result).toHaveProperty('error');
  });

  test('returns error when response status is 500', async () => {
    restore = stubFetch(async () => makeResponse({ ok: false, status: 500, body: 'Error' }));

    const result = await loadFacts();

    expect(result).toHaveProperty('error');
  });
});

// ---------------------------------------------------------------------------
// Tests: JSON parse errors
// ---------------------------------------------------------------------------

describe('loadFacts — JSON parse errors', () => {
  let restore;

  afterEach(() => {
    if (restore) {
      restore();
      restore = null;
    }
  });

  test('returns error when response body is not valid JSON', async () => {
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    }));

    const result = await loadFacts();

    expect(result).toHaveProperty('error');
  });

  test('returns error when JSON does not have a facts array', async () => {
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ notFacts: [] }),
    }));

    const result = await loadFacts();

    expect(result).toHaveProperty('error');
  });

  test('returns error when JSON is a bare array instead of an object', async () => {
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => [{ id: 'x', text: 'y' }],
    }));

    const result = await loadFacts();

    expect(result).toHaveProperty('error');
  });
});

// ---------------------------------------------------------------------------
// Tests: validation — all-invalid input
// ---------------------------------------------------------------------------

describe('loadFacts — all-invalid facts', () => {
  let restore;

  afterEach(() => {
    if (restore) {
      restore();
      restore = null;
    }
  });

  function stubWithFacts(factsArray) {
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ facts: factsArray }),
    }));
  }

  test('returns empty array when every entry is missing id', async () => {
    stubWithFacts([
      { text: 'Fact A' },
      { text: 'Fact B' },
    ]);

    const result = await loadFacts();

    expect(result).not.toHaveProperty('error');
    expect(result.facts).toEqual([]);
    expect(result.skipped).toBe(2);
  });

  test('returns empty array when every entry is missing text', async () => {
    stubWithFacts([
      { id: 'a' },
      { id: 'b' },
    ]);

    const result = await loadFacts();

    expect(result.facts).toEqual([]);
    expect(result.skipped).toBe(2);
  });

  test('returns empty array when id is empty string', async () => {
    stubWithFacts([{ id: '', text: 'Some fact text' }]);

    const result = await loadFacts();

    expect(result.facts).toEqual([]);
    expect(result.skipped).toBe(1);
  });

  test('returns empty array when text is empty string', async () => {
    stubWithFacts([{ id: 'abc', text: '' }]);

    const result = await loadFacts();

    expect(result.facts).toEqual([]);
    expect(result.skipped).toBe(1);
  });

  test('skips fact when id exceeds MAX_ID_LENGTH', async () => {
    const longId = 'x'.repeat(MAX_ID_LENGTH + 1);
    stubWithFacts([{ id: longId, text: 'Valid text here.' }]);

    const result = await loadFacts();

    expect(result.facts).toEqual([]);
    expect(result.skipped).toBe(1);
  });

  test('skips fact when text exceeds MAX_TEXT_LENGTH', async () => {
    const longText = 'a'.repeat(MAX_TEXT_LENGTH + 1);
    stubWithFacts([{ id: 'valid-id', text: longText }]);

    const result = await loadFacts();

    expect(result.facts).toEqual([]);
    expect(result.skipped).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Tests: validation — mixed valid/invalid input
// ---------------------------------------------------------------------------

describe('loadFacts — mixed valid and invalid facts', () => {
  let restore;

  afterEach(() => {
    if (restore) {
      restore();
      restore = null;
    }
  });

  function stubWithFacts(factsArray) {
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ facts: factsArray }),
    }));
  }

  test('returns only valid facts with correct skip count', async () => {
    stubWithFacts([
      { id: 'good-1', text: 'The Lincoln Memorial was dedicated in 1922.' },
      { text: 'Missing id — should be skipped.' },
      { id: 'good-2', text: 'The Capitol dome weighs 8.9 million pounds.' },
      { id: 'bad', text: '' },
    ]);

    const result = await loadFacts();

    expect(result).not.toHaveProperty('error');
    expect(result.facts).toHaveLength(2);
    expect(result.skipped).toBe(2);
    expect(result.facts[0].id).toBe('good-1');
    expect(result.facts[1].id).toBe('good-2');
  });

  test('skips duplicate text values, counting each duplicate as skipped', async () => {
    const text = 'The Smithsonian has 19 museums.';
    stubWithFacts([
      { id: 'a', text },
      { id: 'b', text },  // duplicate
      { id: 'c', text },  // duplicate
    ]);

    const result = await loadFacts();

    expect(result.facts).toHaveLength(1);
    expect(result.skipped).toBe(2);
  });

  test('total of facts + skipped equals input length', async () => {
    const input = [
      { id: 'f1', text: 'Fact one.' },
      { id: 'f2', text: 'Fact two.' },
      { id: '', text: 'Bad id.' },
      { id: 'f3', text: 'Fact three.' },
      { id: 'f4' },  // missing text
    ];
    stubWithFacts(input);

    const result = await loadFacts();

    expect(result.facts.length + result.skipped).toBe(input.length);
  });
});

// ---------------------------------------------------------------------------
// Tests: validation — field defaults
// ---------------------------------------------------------------------------

describe('loadFacts — field defaults', () => {
  let restore;

  afterEach(() => {
    if (restore) {
      restore();
      restore = null;
    }
  });

  function stubWithFacts(factsArray) {
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ facts: factsArray }),
    }));
  }

  test('missing sources is treated as empty array', async () => {
    stubWithFacts([{ id: 'x', text: 'A valid fact with no sources field.' }]);

    const result = await loadFacts();

    expect(result.facts).toHaveLength(1);
    expect(result.facts[0].sources).toEqual([]);
  });

  test('null sources is treated as empty array', async () => {
    stubWithFacts([{ id: 'x', text: 'A valid fact.', sources: null }]);

    const result = await loadFacts();

    expect(result.facts[0].sources).toEqual([]);
  });

  test('missing image is replaced with DEFAULT_BG_IMAGE', async () => {
    stubWithFacts([{ id: 'x', text: 'A valid fact without an image.' }]);

    const result = await loadFacts();

    expect(result.facts[0].image).toBe(DEFAULT_BG_IMAGE);
  });

  test('blank image string is replaced with DEFAULT_BG_IMAGE', async () => {
    stubWithFacts([{ id: 'x', text: 'A valid fact.', image: '   ' }]);

    const result = await loadFacts();

    expect(result.facts[0].image).toBe(DEFAULT_BG_IMAGE);
  });

  test('provided image path is preserved', async () => {
    stubWithFacts([{ id: 'x', text: 'A valid fact.', image: 'images/custom.jpg' }]);

    const result = await loadFacts();

    expect(result.facts[0].image).toBe('images/custom.jpg');
  });
});

// ---------------------------------------------------------------------------
// Tests: success path — valid data
// ---------------------------------------------------------------------------

describe('loadFacts — success path', () => {
  let restore;

  afterEach(() => {
    if (restore) {
      restore();
      restore = null;
    }
  });

  test('returns all valid facts with skipped=0 for clean data', async () => {
    const factsArray = [
      { id: 'dc-001', text: 'DC was founded in 1790.', sources: [{ title: 'Ref A' }], image: 'images/a.jpg' },
      { id: 'dc-002', text: 'The Mall is 1.9 miles long.', sources: [], image: 'images/b.jpg' },
    ];
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ facts: factsArray }),
    }));

    const result = await loadFacts();

    expect(result).not.toHaveProperty('error');
    expect(result.facts).toHaveLength(2);
    expect(result.skipped).toBe(0);
  });

  test('returned fact objects include id, text, sources, and image', async () => {
    const entry = {
      id: 'dc-001',
      text: 'The Capitol dome weighs 8.9 million pounds.',
      sources: [{ title: 'Source A', url: 'https://example.com' }],
      image: 'images/capitol.jpg',
    };
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ facts: [entry] }),
    }));

    const result = await loadFacts();

    const fact = result.facts[0];
    expect(fact.id).toBe(entry.id);
    expect(fact.text).toBe(entry.text);
    expect(fact.sources).toEqual(entry.sources);
    expect(fact.image).toBe(entry.image);
  });

  test('id at exactly MAX_ID_LENGTH is accepted', async () => {
    const id = 'x'.repeat(MAX_ID_LENGTH);
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ facts: [{ id, text: 'Edge case fact.' }] }),
    }));

    const result = await loadFacts();

    expect(result.facts).toHaveLength(1);
    expect(result.skipped).toBe(0);
  });

  test('text at exactly MAX_TEXT_LENGTH is accepted', async () => {
    const text = 'a'.repeat(MAX_TEXT_LENGTH);
    restore = stubFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ facts: [{ id: 'edge', text }] }),
    }));

    const result = await loadFacts();

    expect(result.facts).toHaveLength(1);
    expect(result.skipped).toBe(0);
  });
});
