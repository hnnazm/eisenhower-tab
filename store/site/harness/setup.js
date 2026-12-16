// Runs before a page's own script: installs the fake chrome.* API with a
// believable set of tabs, all on fictional sites.
//
// Query parameters:
//   keys=i,j,shift+2,?   keys pressed once the page has rendered (an unescaped
//                        + arrives as a space; both spellings work)
import { installFakeChrome } from "/tests/fake-chrome.js";

// The fake yields with setImmediate, as Node does; a message channel is the
// browser's closest equivalent.
const queue = [];
const channel = new MessageChannel();
channel.port1.onmessage = () => queue.shift()?.();
globalThis.setImmediate = (callback, ...args) => {
  queue.push(() => callback(...args));
  channel.port2.postMessage(0);
};

const fake = installFakeChrome();

// Rows show favicons from Chrome's cache; the asset server draws one per host.
const getURL = fake.chrome.runtime.getURL;
fake.chrome.runtime.getURL = (path) =>
  path.startsWith("_favicon/") ? `${location.origin}/${path}` : getURL(path);

const QUADRANTS = {
  do: ["🔥 Do Now", "red"],
  schedule: ["📅 Schedule", "blue"],
  delegate: ["👥 Delegate", "yellow"],
  eliminate: ["🗑️ Eliminate", "grey"]
};

const TABS = [
  ["do", "Q3 board deck", "https://docs.northwind.app/deck/q3-board", { active: true }],
  ["do", "Invoice 2291 is overdue", "https://billing.ledgerly.io/invoices/2291"],
  ["do", "Fix flaky checkout test · Pull request 418", "https://git.northwind.dev/shop/pulls/418"],
  ["do", "Reply to the launch-date thread", "https://mail.northwind.app/thread/launch"],
  ["schedule", "Design review notes", "https://notes.northwind.app/design-review"],
  ["schedule", "Flights to Lisbon in March", "https://fly.skyhop.travel/search?to=LIS"],
  ["schedule", "Quarterly goals draft", "https://docs.northwind.app/goals"],
  ["schedule", "Reading list: deep work", "https://read.quietpages.net/deep-work"],
  ["schedule", "Dentist booking", "https://book.brightsmile.clinic/"],
  ["delegate", "March expense report", "https://billing.ledgerly.io/expenses/march"],
  ["delegate", "Onboarding page needs an update", "https://wiki.northwind.app/onboarding"],
  ["delegate", "Translate the pricing page", "https://wiki.northwind.app/pricing/translations"],
  ["delegate", "Book a venue for the offsite", "https://venues.gatherly.events/search"],
  ["eliminate", "The 10 best mechanical keyboards of 2026", "https://gearlist.reviews/keyboards"],
  ["eliminate", "Lo-fi beats to study to", "https://tunes.streamhut.fm/lofi"],
  ["eliminate", "Tech news front page", "https://news.bytewire.net/"],
  ["eliminate", "Every productivity app, ranked", "https://rankd.zone/productivity-apps"],
  [null, "How CSS grid auto-placement works", "https://devnotes.blog/css-grid-auto-placement"],
  [null, "Weather – Lisbon", "https://weather.skycast.app/lisbon"],
  [null, "Release notes 4.2", "https://git.northwind.dev/shop/releases/4.2"],
  [null, "Team lunch poll", "https://poll.quickvote.app/lunch"],
  [null, "Apartments near the park", "https://homes.findnest.app/search?near=park"]
];

const byQuadrant = new Map();
for (const [key, title, url, options] of TABS) {
  const tab = fake.addTab({ title, url, ...options });
  if (key) byQuadrant.set(key, [...(byQuadrant.get(key) ?? []), tab.id]);
}
for (const [key, [title, color]] of Object.entries(QUADRANTS)) {
  fake.addGroup({ tabIds: byQuadrant.get(key), title, color });
}

// The dashboard is a tab of its own; the popup acts on the active tab.
if (location.pathname.includes("dashboard")) {
  const self = fake.addTab({ title: "Tab Matrix", url: getURL("dashboard/dashboard.html") });
  fake.setCurrentTab(self.id);
}

// A screenshot shows the page in use, after it has been clicked.
document.hasFocus = () => true;

const KEYS = {
  "?": { key: "?", code: "Slash", shiftKey: true },
  enter: { key: "Enter", code: "Enter" }
};
function keyEvent(name) {
  if (KEYS[name]) return KEYS[name];
  const shifted = name.match(/^shift[+ ](\d)$/);
  if (shifted) return { key: shifted[1], code: `Digit${shifted[1]}`, shiftKey: true };
  if (/^\d$/.test(name)) return { key: name, code: `Digit${name}` };
  return { key: name, code: `Key${name.toUpperCase()}` };
}

const keys = new URLSearchParams(location.search).get("keys")?.split(",").filter(Boolean) ?? [];
if (keys.length) {
  const rendered = () => document.querySelector("li.tab");
  const start = () => {
    if (!rendered()) return setTimeout(start, 20);
    for (const name of keys) {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...keyEvent(name) }));
    }
  };
  start();
}
