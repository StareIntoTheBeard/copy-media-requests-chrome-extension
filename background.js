const FILTER = { urls: ['<all_urls>'] };
const SKIP = /^(data:|blob:|chrome-extension:)/;
const MEDIA_MIME = /^(video|audio)\/|mpegurl|dash\+xml/i;
const MEDIA_URL = /\.(m3u8|mpd|mp4|m4s|m4a|m4v|webm|mp3|aac|ogg|opus|flac|wav|mov)(\?|#|$)/i;
const MAX_PER_TAB = 1000;

const key = tabId => `tab:${tabId}`;
const pending = new Map(); // requestId -> { tabId, url } for xhr/fetch awaiting a content-type check

// Serialize storage writes so concurrent events can't clobber each other.
let queue = Promise.resolve();
const enqueue = fn => (queue = queue.then(fn, fn));

function addUrl(tabId, url, t) {
  enqueue(async () => {
    const k = key(tabId);
    const list = (await chrome.storage.session.get(k))[k] || [];
    if (list.some(e => e.url === url)) return;
    list.push({ url, t });
    if (list.length > MAX_PER_TAB) list.shift();
    await chrome.storage.session.set({ [k]: list });
  });
}

chrome.webRequest.onBeforeRequest.addListener(d => {
  if (d.tabId < 0 || SKIP.test(d.url)) return;
  if (d.type === 'media' || MEDIA_URL.test(d.url)) addUrl(d.tabId, d.url, d.timeStamp);
  else if (d.type === 'xmlhttprequest' || d.type === 'other') pending.set(d.requestId, { tabId: d.tabId, url: d.url, t: d.timeStamp });
}, FILTER);

chrome.webRequest.onHeadersReceived.addListener(
  d => {
    const p = pending.get(d.requestId);
    if (!p) return;
    const ct = d.responseHeaders?.find(h => h.name.toLowerCase() === 'content-type')?.value || '';
    if (MEDIA_MIME.test(ct)) addUrl(p.tabId, p.url, p.t);
  },
  FILTER,
  ['responseHeaders']
);

const done = d => pending.delete(d.requestId);
chrome.webRequest.onCompleted.addListener(done, FILTER);
chrome.webRequest.onErrorOccurred.addListener(done, FILTER);

// New top-level navigation or reload starts a fresh list.
chrome.webNavigation.onCommitted.addListener(d => {
  if (d.frameId === 0) enqueue(() => chrome.storage.session.remove(key(d.tabId)));
});
chrome.tabs.onRemoved.addListener(tabId => enqueue(() => chrome.storage.session.remove(key(tabId))));

async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (existing.length) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['CLIPBOARD'],
    justification: 'Write the copied URLs to the clipboard'
  });
}

function badge(ok, count) {
  chrome.action.setBadgeBackgroundColor({ color: ok ? '#1a7f37' : '#cf222e' });
  chrome.action.setBadgeText({ text: ok ? String(count) : '✗' });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 1500);
}

async function copyUrls() {
  let ok = false;
  let count = 0;
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab) {
      await queue;
      const k = key(tab.id);
      const list = ((await chrome.storage.session.get(k))[k] || []).sort((a, b) => a.t - b.t);
      count = list.length;
      if (count) {
        await ensureOffscreen();
        const res = await chrome.runtime.sendMessage({ target: 'offscreen', text: list.map(e => e.url).join('\n') });
        ok = !!res?.ok;
      }
    }
  } catch {}
  badge(ok, count);
}

chrome.commands.onCommand.addListener(cmd => {
  if (cmd === 'copy-media-urls') copyUrls();
});
