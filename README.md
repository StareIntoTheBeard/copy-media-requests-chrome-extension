# Copy Media URLs

A small Chrome extension (Manifest V3) that records the media requests a tab makes and lets you pick which ones to download or copy. It works without DevTools open.

## Install

1. Clone or download this repo.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click **Load unpacked** and select this folder.

## Use

- Click the toolbar icon, or press `Ctrl+Shift+U` (`Cmd+Shift+U` on Mac), to open the list of media on the current tab.
- Check the items you want, then **Download** (saved through Chrome to your Downloads folder) or **Copy URLs**.
- `Ctrl+Shift+Y` (`Cmd+Shift+Y` on Mac) copies every media URL on the tab without opening the popup.
- Rebind shortcuts at `chrome://extensions/shortcuts`.

## What counts as media

A request is captured if any of these is true:

- Chrome classifies it as Media.
- Its response content-type is audio, video, HLS, or DASH.
- Its URL ends in a common media extension (`.m3u8`, `.mpd`, `.mp4`, `.m4s`, `.webm`, `.mp3`, `.m4a`, and similar).

The list is kept per tab in session storage, deduplicated by URL, and cleared on a new top-level navigation or reload. Only requests made after the extension is installed or reloaded are seen.

## Permissions

`webRequest` with access to all sites is needed to observe requests. Everything stays local; the extension makes no network calls of its own.

## Limits

- Chrome's downloader can't set a `Referer` header, so sites that require one may return 403.
- HLS and DASH streams download as manifests or segments, not a single video file. Use `yt-dlp` or `ffmpeg` with the copied URL.
- Requests made by a page's own service worker have no tab attached and are skipped.

## License

MIT
