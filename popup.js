const $ = id => document.getElementById(id);
let tabKey = null;
let entries = [];
const selected = new Set();

function label(url) {
  try {
    const u = new URL(url);
    const last = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || u.hostname);
    return { name: last, host: u.hostname + (u.search ? ' ' + u.search.slice(0, 60) : '') };
  } catch {
    return { name: url, host: '' };
  }
}

function render() {
  const list = $('list');
  list.textContent = '';
  $('empty').hidden = entries.length > 0;
  $('count').textContent = entries.length;
  for (const { url } of entries) {
    const row = document.createElement('label');
    row.className = 'row';
    row.title = url;
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = selected.has(url);
    cb.onchange = () => {
      cb.checked ? selected.add(url) : selected.delete(url);
      $('all').checked = selected.size === entries.length;
    };
    const text = document.createElement('div');
    const { name, host } = label(url);
    const n = document.createElement('div');
    n.className = 'name';
    n.textContent = name;
    const h = document.createElement('div');
    h.className = 'host';
    h.textContent = host;
    text.append(n, h);
    row.append(cb, text);
    list.append(row);
  }
  $('all').checked = entries.length > 0 && selected.size === entries.length;
}

async function load() {
  entries = ((await chrome.storage.session.get(tabKey))[tabKey] || []).sort((a, b) => a.t - b.t);
  for (const u of [...selected]) if (!entries.some(e => e.url === u)) selected.delete(u);
  render();
}

const chosen = () => entries.map(e => e.url).filter(u => selected.has(u));
const say = msg => ($('status').textContent = msg);

$('all').onchange = e => {
  selected.clear();
  if (e.target.checked) entries.forEach(x => selected.add(x.url));
  render();
};

$('copy').onclick = async () => {
  const urls = chosen();
  if (!urls.length) return say('Nothing selected');
  await navigator.clipboard.writeText(urls.join('\n'));
  say(`Copied ${urls.length}`);
};

$('dl').onclick = async () => {
  const urls = chosen();
  if (!urls.length) return say('Nothing selected');
  let ok = 0;
  for (const url of urls) {
    try {
      await chrome.downloads.download({ url });
      ok++;
    } catch {}
  }
  say(`Started ${ok} of ${urls.length} download(s)`);
};

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return render();
  tabKey = `tab:${tab.id}`;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'session' && changes[tabKey]) load();
  });
  load();
})();
