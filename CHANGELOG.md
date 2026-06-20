# Changelog

All notable changes to MediaConnect are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-06-20

### Added

- **Initial release** — Chrome extension (Manifest V3) for SoundCloud and YouTube media tracking
- **Now-Playing Dashboard** — 360px popup with album art, track info, progress bar, and playback controls (prev/play/next)
- **Four-layer detection pipeline** — Media Session API, HTML5 media element, site-specific DOM selectors, title parsing
- **SoundCloud support** — Full metadata extraction, ad detection, playback controls
- **YouTube support** — Full metadata extraction with Shorts, Live, and Ad filtering
- **Multi-tab management** — Priority-based tab selection (playing > paused > stopped)
- **SPA navigation detection** — Main-world script intercepts history API for seamless tracking
- **Selective tracking** — Enable/disable SoundCloud and YouTube independently
- **YouTube filters** — Configurable Shorts and Live stream skipping
- **Settings persistence** — `chrome.storage.sync` for preferences, `chrome.storage.local` for runtime state
- **Dark theme** — Consistent UI across popup, options, and welcome pages
- **Options page** — Full settings management with error log viewer and reset
- **Welcome page** — First-install onboarding with getting-started guide
- **Privacy page** — Standalone privacy policy view
- **Discord Rich Presence bridge** — Native messaging scaffold for v1.1 (not yet active)
- **Error logging** — Capped local error log (50 entries) viewable in options
- **Build pipeline** — esbuild bundling + asset copy to dist/
- **Packaging** — ZIP creation for Chrome Web Store upload
- **Test suite** — Unit tests (constants, parsing, storage, discord-bridge) + integration tests (popup)
- **CI/CD** — GitHub Actions workflow for lint, test, build, and package

### Architecture

- Content scripts run in isolated world with main-world helper for SPA detection
- Service worker manages state with debounced storage writes
- Storage layer with explicit key whitelisting and validation
- Strict CSP (`script-src 'self'`) — no inline scripts or external resources

### Security

- Isolated world boundary prevents page JS from accessing extension APIs
- Main-world script produces hints only — all data re-verified in isolated world
- Storage validation rejects unknown keys and invalid types
- No external network requests — fully self-contained extension

---

## [Unreleased]

### Planned for v1.1

- Discord Rich Presence integration (bridge scaffolded)
- Additional site support (Spotify Web, Bandcamp?)
- Media Session API improvements
- Performance optimizations for multi-tab scenarios
- Enhanced error recovery

---

## Release Process

1. Update version in `manifest.json` and `package.json`
2. Update this changelog
3. Run full pipeline: `npm run package`
4. Create a git tag: `git tag v1.0.0`
5. Push tag: `git push --tags`
6. Upload `media-connect-v1.0.0.zip` to Chrome Web Store
7. Create GitHub release with changelog notes
