# Troubleshooting Guide

## Common Issues

### Extension doesn't detect media

**Symptoms:** Popup shows "Nothing playing" even when media is playing on a supported site.

**Solutions:**

1. **Check site enablement**
   - Open the popup
   - Verify the SoundCloud/YouTube toggle is ON (blue)
   - If using YouTube, ensure you're on a long-form video (not Shorts, Live, or Ad)

2. **Refresh the media page**
   - Content scripts may need a page reload after installation
   - Navigate to a new track/video on the same site

3. **Check the service worker console**
   - Go to `chrome://extensions`
   - Find MediaConnect
   - Click "Service Worker" link
   - Look for errors in the console

4. **Verify the site domain**
   - SoundCloud: `soundcloud.com` (not `on.soundcloud.com` for some features)
   - YouTube: `youtube.com` or `www.youtube.com` (not `music.youtube.com`)

5. **Check for conflicting extensions**
   - Ad blockers or script blockers may prevent content scripts from running
   - Try disabling other extensions temporarily

### Popup shows "Nothing playing"

**Symptoms:** Media is playing but popup doesn't update.

**Solutions:**

1. **Media must be actively playing** — Paused media may not trigger detection on some sites
2. **Wait a few seconds** — Detection has a 500ms debounce; initial detection may take a moment
3. **Check multiple tabs** — If multiple tabs have media, the "best" one (playing > paused) is shown
4. **Open popup after media starts** — Popup reads state on open; it doesn't receive real-time updates when closed

### Settings don't persist

**Symptoms:** Toggles reset after closing popup or restarting Chrome.

**Solutions:**

1. **Check storage permission** — The extension needs `storage` permission
2. **Check for errors** — Service worker console may show storage write failures
3. **Verify sync is enabled** — `chrome.storage.sync` requires Chrome sync to be enabled
4. **Check storage quota** — `chrome.storage.sync` has 8KB per-item limit

### CSP errors in console

**Symptoms:** Console shows "Refused to execute inline script" errors.

**Solutions:**

1. **Rebuild the extension**
   ```bash
   npm run build
   ```
2. **Reload the extension** in `chrome://extensions`
3. **Check for inline scripts** — All scripts should be external files (`<script src="...">`)
4. If developing, ensure no inline `<script>` blocks exist in HTML files

### Extension icon is gray

**Symptoms:** Icon appears desaturated/monochrome.

**This is normal.** The icon is grayscale by design (Chrome may also apply "inactive" styling). It doesn't indicate an error.

### Media controls don't work

**Symptoms:** Clicking prev/next/play in popup has no effect.

**Solutions:**

1. **Check the site** — Controls depend on DOM selectors that may break if the site updated
2. **YouTube previous** — Uses `history.back()` which may not work if there's no history
3. **SoundCloud ads** — Controls may not work during ad playback (ads are filtered but may still block)
4. **Check console** — Service worker may show errors from failed control commands

### High CPU or memory usage

**Symptoms:** Extension causes slowdowns.

**Solutions:**

1. **Check for infinite loops** — Service worker console for repeated errors
2. **Reduce detection frequency** — 500ms debounce should prevent excessive updates
3. **Disable on unused sites** — Turn off SoundCloud or YouTube if not needed
4. **Check for stale tabs** — Closed tabs should be cleaned up; if not, reload the extension

## Debug Mode

### Error Log Viewer

The options page includes a **Debug** section with an error log viewer:

1. Open the options page (right-click extension icon → Options)
2. Scroll to the "Debug" section
3. Click to expand the error log
4. Errors are timestamped and show which component failed

### Service Worker Console

For background script debugging:

1. `chrome://extensions` → MediaConnect → "Service Worker" link
2. Standard DevTools console
3. Shows all `console.log` and errors from `background.js`

### Content Script Console

For content script debugging:

1. Open DevTools on a media site (F12)
2. Console tab
3. Content script logs appear in the page console
4. Errors from content scripts show as `[MediaConnect]` prefixed messages

### Popup Console

For popup debugging:

1. Right-click extension icon
2. Select "Inspect Popup"
3. DevTools opens for popup context

## Error Messages

| Error | Meaning | Fix |
|-------|---------|-----|
| `dist/ not found` | Build not run | Run `npm run build` |
| `Failed to load extension` | Invalid manifest | Check `manifest.json` syntax |
| `Refused to execute inline script` | CSP violation | Rebuild; check for inline scripts |
| `Cannot read properties of null` | DOM selector returned null | Site may have changed its UI |
| `Extension context invalidated` | Extension was reloaded | Reload the tab |
| `Message port closed before response` | Service worker died | Normal for MV3; message will retry |

## Reporting Bugs

When reporting issues, include:

1. **Chrome version** — `chrome://settings/help`
2. **Operating system** — Windows/macOS/Linux and version
3. **Extension version** — Check `manifest.json` or options page footer
4. **Steps to reproduce** — Exact sequence of actions
5. **Expected behavior** — What should happen
6. **Actual behavior** — What actually happens
7. **Console errors** — From service worker and/or content script
8. **Test URL** — A specific page where the issue occurs

## Getting Help

- Open an issue on the repository
- Check existing issues for similar problems
- Include the troubleshooting information above
