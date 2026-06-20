# Development Guide

## Prerequisites

- **Node.js** 18+ (required for native ES modules and esbuild)
- **npm** 9+
- **Chrome** 114+ (matches the esbuild build target)
- **Git** (for version control)

## Getting Started

```bash
# Clone the repository
git clone https://github.com/your-username/media-connect.git
cd media-connect

# Install dependencies
npm install

# Build the extension
npm run build

# Load in Chrome
# 1. Navigate to chrome://extensions
# 2. Enable "Developer mode"
# 3. Click "Load unpacked"
# 4. Select the dist/ folder
```

## Project Structure

```
media-connect/
├── src/                    # Extension source code
│   ├── lib/                # Shared utilities
│   ├── content/            # Content scripts
│   ├── background/         # Service worker
│   ├── popup/              # Popup UI
│   ├── options/            # Options page
│   └── icons/              # Extension icons
├── scripts/                # Build & package scripts
├── tests/                  # Test suite
├── docs/                   # Documentation
├── manifest.json           # Chrome extension manifest
├── package.json            # Node.js config
├── eslint.config.js       # Linting rules
└── jest.config.js          # Test configuration
```

## NPM Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `build` | `node scripts/build.js` | Clean, bundle, copy to dist/ |
| `build:watch` | Same with `--watch` | Watch mode |
| `test` | `jest --coverage` | Run tests with coverage |
| `test:watch` | `jest --watch` | Interactive watch mode |
| `lint` | `eslint src/ tests/` | Lint source and tests |
| `format` | `prettier --write src/ tests/` | Format code |
| `package` | lint → test → build → zip | Full release pipeline |

## Build System

### esbuild

Content scripts are bundled using esbuild:

- **Format:** IIFE (Immediately Invoked Function Expression)
- **Target:** Chrome 114
- **Platform:** Browser
- **Minification:** Off (for debugging)
- **Sourcemaps:** Off

Entry points:
- `src/content/entry-soundcloud.js` → `dist/content/soundcloud.bundle.js`
- `src/content/entry-youtube.js` → `dist/content/youtube.bundle.js`

### Static Assets

The build script copies files that don't need bundling:

- `page-world.js` — runs in main world, not bundled
- `popup/*` — popup HTML, JS, CSS
- `options/*` — options HTML, JS, CSS, welcome page
- `lib/*.js` — shared utilities
- `background/background.js` — service worker
- `icons/*` — extension icons
- `manifest.json` — extension manifest
- `PRIVACY.md` — privacy policy

### Packaging

`scripts/package.js` creates a ZIP file using Node's built-in `zlib`:

- Manual ZIP format construction (no external ZIP library)
- CRC32 checksums for each file
- Deflate compression
- Output: `media-connect-v1.0.0.zip`

## Code Style

### General Rules

- **ES2022** syntax
- **ES modules** (`import`/`export`)
- **No semicolons** (Prettier default)
- **Descriptive variable names** over brevity
- **JSDoc** for public functions
- **Comments** only for "why", not "what"

### Example

```javascript
// Good: explains why, not what
// Debounce prevents rapid DOM mutation events from flooding
// the background service worker with duplicate updates
const DEBOUNCE_MS = 500;

// Bad: narrates what the code does
// Set the debounce time to 500 milliseconds
const DEBOUNCE_MS = 500;
```

### Linting

ESLint flat config with rules:

- No unused variables
- No console.log in production code
- Consistent import ordering
- Prefer `const` over `let`

## Working with the Extension

### Loading After Build

1. Run `npm run build`
2. Open `chrome://extensions`
3. Find the MediaConnect card
4. Click the refresh icon (circular arrow)
5. The extension is now updated

### Debugging

#### Service Worker (Background Script)

1. Go to `chrome://extensions`
2. Find MediaConnect
3. Click "Service Worker" link
4. DevTools opens with console for background logs

#### Content Scripts

1. Open DevTools on a media site (F12)
2. Go to Console
3. Content script logs appear in the page console

#### Popup

1. Right-click the extension icon
2. Select "Inspect Popup"
3. DevTools opens for the popup context

#### Options Page

1. Open the options page in a tab
2. Press F12 for DevTools
3. Standard web debugging

### Reloading

After making changes:

```bash
npm run build
# Then refresh the extension in chrome://extensions
```

For frequent development, consider using `npm run build:watch` (if available) to auto-rebuild on file changes.

## Adding a New Site

To add support for a new media site:

1. Create `src/content/sitename.js` with:
   - Site-specific DOM selectors
   - Metadata extraction functions
   - Playback control functions
   - Ad/live/short detection (if applicable)

2. Create `src/content/entry-sitename.js` that imports `content.js` and your new detector

3. Update `src/lib/constants.js`:
   - Add site config to `SITES`
   - Add match patterns
   - Add color and icon

4. Update `scripts/build.js`:
   - Add entry point to `contentEntries` array

5. Update `manifest.json`:
   - Add content script mapping
   - Add host permissions

6. Add tests in `tests/unit/`

7. Add HTML fixture in `tests/fixtures/`

## Common Development Tasks

### Adding a New Setting

1. Add key to `DEFAULTS` in `src/lib/constants.js`
2. Add key to `STORAGE_KEYS` in `src/lib/constants.js`
3. Add validation in `src/lib/storage.js`
4. Add UI element in `src/options/options.html`
5. Add toggle handler in `src/options/options.js`
6. Add usage check in `src/background/background.js`

### Adding a New Message Type

1. Add to `MSG` in `src/lib/constants.js`
2. Add sender in the appropriate component
3. Add receiver handler in the target component
4. Add TypeScript-style documentation in `docs/communication-flow.md`

### Modifying the Detection Pipeline

1. Edit the relevant site detector (`soundcloud.js` or `youtube.js`)
2. Update the merge logic in `content.js` if needed
3. Add tests for new behavior
4. Update `docs/detection-pipeline.md`

## Environment Variables

No environment variables are needed. The project is self-contained.

## Build Outputs

| Output | Path | Description |
|--------|------|-------------|
| Unpacked extension | `dist/` | Loadable in Chrome |
| ZIP package | `media-connect-v1.0.0.zip` | For Chrome Web Store |
| Coverage report | `coverage/` | Generated by Jest |
