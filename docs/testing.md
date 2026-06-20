# Testing Guide

## Test Framework

- **Runner:** Jest 29
- **Environment:** Jest Environment jsdom (JSDOM 24)
- **Chrome Mocks:** jest-chrome 0.8
- **Module Support:** Native ESM via `--experimental-vm-modules`

## Running Tests

```bash
# Full suite with coverage
npm run test

# Watch mode (interactive)
npm run test:watch

# Single test file
npx jest tests/unit/parsing.test.js

# Single test by name
npx jest -t "should parse SoundCloud title"

# With coverage report
npx jest --coverage --coverageReporters=text
```

## Test Structure

```
tests/
├── setup.js                        # Global setup (runs before all tests)
├── unit/
│   ├── constants.test.js           # Constants and configuration
│   ├── parsing.test.js             # Title parsing, ID extraction
│   ├── storage.test.js             # Storage get/save/validation
│   └── discord-bridge.test.js      # Discord bridge protocol
├── integration/
│   └── popup.test.js               # Popup DOM structure
└── fixtures/
    ├── soundcloud.html             # SoundCloud DOM snapshot
    ├── youtube.html                # YouTube DOM snapshot
    └── youtube-shorts.html         # YouTube Shorts DOM snapshot
```

## Test Categories

### Unit Tests

Test individual modules in isolation with mocked Chrome APIs.

**What's tested:**
- Pure functions (parsing, validation)
- Module behavior with mocked storage
- Edge cases (null, empty, invalid types)
- Error handling

**What's NOT tested:**
- DOM manipulation (use integration tests)
- Chrome API behavior (mocked by jest-chrome)
- Cross-module interactions

### Integration Tests

Test component behavior with real DOM (jsdom).

**What's tested:**
- HTML structure verification
- DOM element presence and types
- Component initialization

**What's tested in `tests/integration/popup.test.js`:**
- All required DOM elements exist
- Controls are disabled by default (no media)
- "Nothing playing" state displays correctly
- Icon states render correctly
- Site badge is hidden when no site detected
- Checkboxes are proper input types

### Fixtures

HTML files that replicate real page DOM structure for selector testing.

**Usage:**
```javascript
import { readFileSync } from 'fs';
const html = readFileSync('./tests/fixtures/soundcloud.html', 'utf-8');
document.body.innerHTML = html;
// Now test DOM selectors against real structure
```

## Global Setup

`tests/setup.js` runs before all tests and provides:

```javascript
// Polyfills
globalThis.TextEncoder = TextEncoder;
globalThis.TextDecoder = TextDecoder;

// Chrome API mocks
globalThis.chrome = require('jest-chrome');

// Media Session mock
navigator.mediaSession = { metadata: null };

// HTMLMediaElement prototype patches
// Makes video.duration, video.currentTime settable in jsdom

// Observer mocks
globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
```

## Chrome API Mocking

### jest-chrome

Provides Proxy-based mocks for the `chrome` namespace:

```javascript
// Messages are recorded, not actually sent
chrome.runtime.sendMessage({ type: 'TEST' });
// Check: chrome.runtime.sendMessage.mock.calls

// Storage is in-memory
chrome.storage.sync.set({ key: 'value' });
chrome.storage.sync.get('key', (result) => { /* ... */ });

// ConnectNative returns a mock port
const port = chrome.runtime.connectNative('com.mediaconnect.bridge');
port.postMessage({ type: 'HANDSHAKE' });
```

### Custom Mocks

For test-specific behavior, override mocks per test:

```javascript
test('handles storage error', () => {
  // Override the default mock for this test
  chrome.storage.sync.get.mockImplementation((keys, callback) => {
    callback({}); // Simulate empty storage
  });
  // ... test code
});
```

## Coverage

Coverage is collected across `src/` and reported in:

- **Terminal:** Summary table
- **HTML:** `coverage/lcov-report/index.html` (detailed per-file)

### Coverage Targets

| Module | Target | Priority |
|--------|--------|----------|
| `lib/storage.js` | 90%+ | Critical path |
| `lib/parsing.js` | 90%+ | Pure functions |
| `lib/constants.js` | 80%+ | Configuration |
| `lib/discord-bridge.js` | 70%+ | v1.1 scaffold |
| `content/content.js` | 60%+ | Complex mocking |
| `content/soundcloud.js` | 50%+ | DOM-dependent |
| `content/youtube.js` | 50%+ | DOM-dependent |

## Writing New Tests

### Unit Test Template

```javascript
import { chrome } from 'jest-chrome';
globalThis.chrome = chrome;

const { myFunction } = await import('../../src/lib/my-module.js');

describe('my-module', () => {
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    // Reset storage
    chrome.storage.sync.clear();
  });

  test('does something expected', () => {
    const result = myFunction('input');
    expect(result).toBe('expected');
  });

  test('handles edge case', () => {
    const result = myFunction(null);
    expect(result).toBeNull();
  });
});
```

### Integration Test Template

```javascript
import { readFileSync } from 'fs';
import { JSDOM } from 'jsdom';

const html = readFileSync('./src/popup/popup.html', 'utf-8');

describe('popup.html', () => {
  let dom;
  let document;

  beforeEach(() => {
    dom = new JSDOM(html, {
      url: 'chrome-extension://test/popup.html',
    });
    document = dom.window.document;
  });

  test('has required element', () => {
    const element = document.getElementById('my-element');
    expect(element).not.toBeNull();
  });
});
```

### Fixture-Based Test

```javascript
import { readFileSync } from 'fs';

const html = readFileSync('./tests/fixtures/soundcloud.html', 'utf-8');

describe('SoundCloud detection', () => {
  beforeEach(() => {
    document.body.innerHTML = html;
  });

  test('finds title element', () => {
    const titleEl = document.querySelector('.playbackSoundBadge__titleLink span');
    expect(titleEl).not.toBeNull();
    expect(titleEl.textContent).toBeTruthy();
  });
});
```

## CI Pipeline

Tests run on every push/PR to `main`:

```yaml
# .github/workflows/ci.yml
- run: npm run lint
- run: npm run test
- run: npm run build
- run: node scripts/package.js
```

## Debugging Tests

```bash
# Verbose output
npx jest --verbose

# Debug a single test
npx jest --testNamePattern="specific test name"

# Open in debugger
node --inspect-brk node_modules/.bin/jest tests/unit/parsing.test.js
```
