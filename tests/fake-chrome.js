// In-memory stand-in for the parts of the chrome.* API the extension uses.
// Every API call yields to the event loop first, like the real async API, so
// interleaving bugs show up in tests.

import { readFileSync } from "node:fs";

const TAB_GROUP_ID_NONE = -1;

const manifest = JSON.parse(readFileSync(new URL("../extension/manifest.json", import.meta.url), "utf8"));

// Chrome binds each command's suggested key, and lists a command to open the
// popup for every extension that has one.
function initialShortcuts() {
  return new Map([
    ["_execute_action", { description: "", shortcut: "" }],
    ...Object.entries(manifest.commands ?? {}).map(([name, command]) => [
      name,
      { description: command.description ?? "", shortcut: command.suggested_key?.default ?? "" }
    ])
  ]);
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

function createEvent() {
  const listeners = [];
  return {
    addListener(listener) {
      listeners.push(listener);
    },
    dispatch(...args) {
      return Promise.all(listeners.map((listener) => listener(...args)));
    }
  };
}

export function createFakeChrome() {
  const tabs = new Map();
  const groups = new Map();
  let nextTabId = 1;
  let nextGroupId = 100;
  let lastFocusedWindowId = 1;
  let currentTabId;
  const failures = new Map();
  const menuItems = new Map();
  const shortcuts = initialShortcuts();
  const openedUrls = [];
  let optionsPageOpens = 0;
  const storageAreas = { sync: new Map(), local: new Map() };
  const pendingEvents = [];
  const menuErrors = [];
  const callCounts = new Map();

  async function call(name, operation) {
    callCounts.set(name, (callCounts.get(name) ?? 0) + 1);
    await tick();
    const error = failures.get(name);
    if (error) {
      failures.delete(name);
      throw error;
    }
    return operation();
  }

  function requireTab(tabId) {
    const tab = tabs.get(tabId);
    if (!tab) throw new Error(`No tab with id: ${tabId}.`);
    return tab;
  }

  function requireGroup(groupId) {
    const group = groups.get(groupId);
    if (!group) throw new Error(`No group with id: ${groupId}.`);
    return group;
  }

  // Fires an event without waiting for its listeners, as Chrome does.
  // fake.settle() waits for them.
  function fire(event, ...args) {
    pendingEvents.push(event.dispatch(...args));
  }

  // Chrome reports a tab joining or leaving a group as a tabs.onUpdated.
  function setGroupId(tab, groupId) {
    if (tab.groupId === groupId) return;
    tab.groupId = groupId;
    fire(chrome.tabs.onUpdated, tab.id, { groupId }, { ...tab });
  }

  // Chrome deletes a group as soon as its last tab leaves it.
  function pruneEmptyGroups() {
    for (const group of groups.values()) {
      if (![...tabs.values()].some((tab) => tab.groupId === group.id)) {
        groups.delete(group.id);
      }
    }
  }

  function tabMatches(tab, query) {
    if (query.active !== undefined && tab.active !== query.active) return false;
    if (query.windowId !== undefined && tab.windowId !== query.windowId) return false;
    if (query.groupId !== undefined && tab.groupId !== query.groupId) return false;
    if ((query.lastFocusedWindow || query.currentWindow) && tab.windowId !== lastFocusedWindowId) {
      return false;
    }
    return true;
  }

  function groupMatches(group, query) {
    if (query.windowId !== undefined && group.windowId !== query.windowId) return false;
    if (query.title !== undefined && group.title !== query.title) return false;
    return true;
  }

  function readStorage(areaName, keys) {
    const area = storageAreas[areaName];
    const wanted = keys === null || keys === undefined ? [...area.keys()] : [].concat(keys);
    return Object.fromEntries(
      wanted.filter((key) => area.has(key)).map((key) => [key, structuredClone(area.get(key))])
    );
  }

  // Applies the writes, then fires storage.onChanged.
  function writeStorage(areaName, entries) {
    const area = storageAreas[areaName];
    const changes = {};
    for (const [key, newValue] of entries) {
      changes[key] = { oldValue: structuredClone(area.get(key)) };
      if (newValue === undefined) {
        area.delete(key);
      } else {
        area.set(key, structuredClone(newValue));
        changes[key].newValue = structuredClone(newValue);
      }
    }
    fire(chrome.storage.onChanged, changes, areaName);
  }

  function storageArea(areaName) {
    return {
      get: (keys) => call(`storage.${areaName}.get`, () => readStorage(areaName, keys)),
      set: (items) => call(`storage.${areaName}.set`, () => writeStorage(areaName, Object.entries(items))),
      remove: (keys) =>
        call(`storage.${areaName}.remove`, () => writeStorage(areaName, [].concat(keys).map((key) => [key, undefined])))
    };
  }

  function createGroup(windowId) {
    const group = { id: nextGroupId++, windowId, title: "", color: "grey", collapsed: false };
    groups.set(group.id, group);
    fire(chrome.tabGroups.onCreated, { ...group });
    return group;
  }

  const chrome = {
    tabs: {
      get: (tabId) => call("tabs.get", () => ({ ...requireTab(tabId) })),

      // The tab the calling extension page is shown in.
      getCurrent: () => call("tabs.getCurrent", () => (currentTabId === undefined ? undefined : { ...requireTab(currentTabId) })),

      query: (query = {}) =>
        call("tabs.query", () =>
          [...tabs.values()].filter((tab) => tabMatches(tab, query)).map((tab) => ({ ...tab }))
        ),

      group: ({ tabIds, groupId, createProperties }) =>
        call("tabs.group", () => {
          const targets = [].concat(tabIds).map(requireTab);
          const group =
            groupId === undefined
              ? createGroup(createProperties?.windowId ?? targets[0].windowId)
              : requireGroup(groupId);
          for (const tab of targets) {
            tab.windowId = group.windowId;
            setGroupId(tab, group.id);
          }
          pruneEmptyGroups();
          return group.id;
        }),

      create: ({ url }) =>
        call("tabs.create", () => {
          openedUrls.push(url);
        }),

      update: (tabId, { active }) =>
        call("tabs.update", () => {
          const tab = requireTab(tabId);
          if (active) {
            for (const other of tabs.values()) {
              if (other.windowId === tab.windowId) other.active = false;
            }
            tab.active = true;
          }
          return { ...tab };
        }),

      remove: (tabIds) =>
        call("tabs.remove", () => {
          for (const tab of [].concat(tabIds).map(requireTab)) {
            tabs.delete(tab.id);
            fire(chrome.tabs.onRemoved, tab.id, { windowId: tab.windowId, isWindowClosing: false });
          }
          pruneEmptyGroups();
        }),

      ungroup: (tabIds) =>
        call("tabs.ungroup", () => {
          for (const tab of [].concat(tabIds).map(requireTab)) {
            setGroupId(tab, TAB_GROUP_ID_NONE);
          }
          pruneEmptyGroups();
        }),

      onCreated: createEvent(),
      onRemoved: createEvent(),
      onUpdated: createEvent(),
      onAttached: createEvent()
    },

    windows: {
      update: (windowId, { focused }) =>
        call("windows.update", () => {
          if (focused) lastFocusedWindowId = windowId;
        })
    },

    tabGroups: {
      TAB_GROUP_ID_NONE,

      get: (groupId) => call("tabGroups.get", () => ({ ...requireGroup(groupId) })),

      query: (query = {}) =>
        call("tabGroups.query", () =>
          [...groups.values()].filter((group) => groupMatches(group, query)).map((group) => ({ ...group }))
        ),

      update: (groupId, properties) =>
        call("tabGroups.update", () => {
          const group = { ...Object.assign(requireGroup(groupId), properties) };
          fire(chrome.tabGroups.onUpdated, group);
          return group;
        }),

      onCreated: createEvent(),
      onUpdated: createEvent()
    },

    commands: {
      getAll: () =>
        call("commands.getAll", () =>
          [...shortcuts.entries()].map(([name, command]) => ({ name, ...command }))
        ),
      onCommand: createEvent()
    },

    runtime: {
      onInstalled: createEvent(),
      onStartup: createEvent(),
      getURL: (path) => `chrome-extension://fake/${path}`,
      openOptionsPage: () =>
        call("runtime.openOptionsPage", () => {
          optionsPageOpens += 1;
        })
    },

    storage: {
      sync: storageArea("sync"),
      local: storageArea("local"),
      onChanged: createEvent()
    },

    // Like Chrome, a duplicate id is reported as an error rather than ignored.
    contextMenus: {
      create(properties) {
        if (menuItems.has(properties.id)) {
          menuErrors.push(`Cannot create item with duplicate id ${properties.id}`);
        } else {
          menuItems.set(properties.id, { ...properties });
        }
        return properties.id;
      },
      removeAll(callback) {
        menuItems.clear();
        setImmediate(() => callback?.());
      },
      onClicked: createEvent()
    }
  };

  return {
    chrome,

    // Passing `title: undefined` models Chrome withholding the title. A
    // `pendingUrl` models a tab still loading that page.
    addTab({ windowId = 1, active = false, url, pendingUrl, ...rest } = {}) {
      const title = "title" in rest ? rest.title : "Tab";
      if (active) {
        for (const tab of tabs.values()) {
          if (tab.windowId === windowId) tab.active = false;
        }
      }
      const id = nextTabId++;
      const tab = { id, windowId, active, title, url: url ?? `https://example.com/${id}`, groupId: TAB_GROUP_ID_NONE };
      if (pendingUrl !== undefined) tab.pendingUrl = pendingUrl;
      tabs.set(tab.id, tab);
      fire(chrome.tabs.onCreated, { ...tab });
      return { ...tab };
    },

    // Creates a group (as the user or another extension would) holding the given tabs.
    addGroup({ tabIds, title = "", color = "grey" }) {
      const targets = tabIds.map(requireTab);
      const group = createGroup(targets[0].windowId);
      Object.assign(group, { title, color });
      for (const tab of targets) setGroupId(tab, group.id);
      pruneEmptyGroups();
      return { ...group };
    },

    tab: (tabId) => ({ ...requireTab(tabId) }),

    // Loads another page in the tab.
    navigate(tabId, url) {
      const tab = requireTab(tabId);
      tab.url = url;
      fire(chrome.tabs.onUpdated, tabId, { url }, { ...tab });
    },

    // What Chrome leaves after quitting and reopening with the last session
    // restored: the same pages in the same groups, but every group without the
    // title and colour it had.
    restoreSession() {
      for (const group of groups.values()) Object.assign(group, { title: "", color: "grey" });
    },

    hasTab: (tabId) => tabs.has(tabId),

    // Drags the tab, out of any group, into another window.
    moveTabToWindow(tabId, windowId) {
      const tab = requireTab(tabId);
      tab.windowId = windowId;
      setGroupId(tab, TAB_GROUP_ID_NONE);
      pruneEmptyGroups();
      fire(chrome.tabs.onAttached, tabId, { newWindowId: windowId, newPosition: 0 });
    },

    // How many times the named API (e.g. "tabs.query") has been called.
    calls: (name) => callCounts.get(name) ?? 0,

    menuItems: () => [...menuItems.values()],

    menuErrors: () => [...menuErrors],


    groups: (windowId) =>
      [...groups.values()].filter((group) => windowId === undefined || group.windowId === windowId),

    groupOf: (tabId) => {
      const { groupId } = requireTab(tabId);
      return groupId === TAB_GROUP_ID_NONE ? null : { ...requireGroup(groupId) };
    },

    // Makes tabs.getCurrent() return this tab, as for a page shown in it.
    setCurrentTab(tabId) {
      currentTabId = tabId;
    },

    // Rebinds a command, as the user would on chrome://extensions/shortcuts.
    setShortcut(name, shortcut) {
      shortcuts.get(name).shortcut = shortcut;
    },

    openedUrls: () => [...openedUrls],

    optionsPageOpens: () => optionsPageOpens,

    // Waits for every event listener fired so far to finish.
    async settle() {
      while (pendingEvents.length) await pendingEvents.shift();
    },

    focusWindow(windowId) {
      lastFocusedWindowId = windowId;
    },

    focusedWindow: () => lastFocusedWindowId,

    // The next call to the named API method (e.g. "tabs.group") rejects with error.
    failNext(name, error) {
      failures.set(name, error);
    }
  };
}

// Installs a fresh fake as the global `chrome` the extension code reads.
export function installFakeChrome() {
  const fake = createFakeChrome();
  globalThis.chrome = fake.chrome;
  return fake;
}
