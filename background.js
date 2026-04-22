const MENU_SAVE_SELECTION = "save-selection";
const MENU_SAVE_PAGE = "save-page";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_SAVE_SELECTION,
      title: "Save Selection to Source-Anchor",
      contexts: ["selection"]
    });

    chrome.contextMenus.create({
      id: MENU_SAVE_PAGE,
      title: "Save Page to Source-Anchor",
      contexts: ["page"]
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) {
    return;
  }

  const mode = info.menuItemId === MENU_SAVE_SELECTION ? "selection" : "page";
  prepareDraftFromTab(tab, {
    mode,
    selectionText: info.selectionText || "",
    pageUrl: info.pageUrl || tab.url || ""
  });
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });

  if (!tab?.id) {
    return;
  }

  if (command === "save-page") {
    prepareDraftFromTab(tab, { mode: "page", pageUrl: tab.url || "" });
  }

  if (command === "save-selection") {
    prepareDraftFromTab(tab, { mode: "selection", pageUrl: tab.url || "" });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "selection-updated") {
    const tabId = sender.tab?.id;
    if (tabId) {
      setRecentSelection(tabId, message.payload).catch((error) => {
        console.error("Failed to cache selection:", error);
      });
    }
    return false;
  }

  if (message?.type === "prepare-save-from-popup") {
    prepareDraftFromPopup(message.mode)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.error("Failed to prepare draft from popup:", error);
        sendResponse({ ok: false, error: error.message });
      });

    return true;
  }

  if (message?.type === "get-pending-draft") {
    chrome.storage.local.get({ pendingDraft: null }, ({ pendingDraft }) => {
      sendResponse({ draft: pendingDraft });
    });
    return true;
  }

  if (message?.type === "save-anchor") {
    finalizeSave(message.payload)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => {
        console.error("Failed to save anchor:", error);
        sendResponse({ ok: false, error: error.message });
      });

    return true;
  }

  if (message?.type === "update-anchor") {
    updateAnchor(message.payload)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => {
        console.error("Failed to update anchor:", error);
        sendResponse({ ok: false, error: error.message });
      });

    return true;
  }
});

async function prepareDraftFromPopup(mode) {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });

  if (!tab?.id) {
    throw new Error("No active tab found.");
  }

  await prepareDraftFromTab(tab, { mode, pageUrl: tab.url || "" });
}

async function prepareDraftFromTab(tab, options) {
  const pageData = await getPageData(tab.id, options.mode);
  const baseUrl = pageData.canonicalUrl || options.pageUrl || tab.url || "";
  const anchoredUrl = buildAnchoredUrl(baseUrl, pageData);
  const sourceType = detectSourceType(anchoredUrl, pageData);
  const description = pageData.description || "";
  const author = pageData.author || "";
  const recentSelection = options.mode === "selection" ? await getRecentSelection(tab.id) : null;
  const selectedText = options.mode === "selection"
    ? pickBestSelection(
        options.selectionText,
        pageData.selectionText,
        recentSelection,
        baseUrl,
        tab.url || ""
      )
    : "";
  const defaultTitle = pageData.title || tab.title || "Untitled Anchor";
  const content = selectedText || defaultTitle;
  const tags = buildInitialTags(sourceType, pageData);

  const draft = {
    title: defaultTitle,
    content,
    url: anchoredUrl,
    canonicalUrl: normalizeUrl(baseUrl),
    sourceType,
    tags,
    description,
    author,
    mode: options.mode,
    pageTitle: pageData.title || tab.title || "",
    selectionText: selectedText,
    pageNumber: pageData.pageNumber || null,
    youtubeSeconds: pageData.youtubeSeconds ?? null,
    savedFromTabId: tab.id
  };

  const { confirmBeforeSave = true } = await chrome.storage.local.get({ confirmBeforeSave: true });

  if (confirmBeforeSave) {
    await chrome.storage.local.set({ pendingDraft: draft });
    await openSaveWindow();
    return { mode: "confirm" };
  }

  const result = await finalizeSave(draft);
  await flashSavedBadge(tab.id, result.duplicate ? "UPD" : "SAVED");
  return { mode: "autosave", ...result };
}

async function getPageData(tabId, mode) {
  const [{ result } = {}] = await chrome.scripting.executeScript({
    target: { tabId },
    func: (captureMode) => {
      const title =
        document.querySelector('meta[property="og:title"]')?.content ||
        document.title ||
        "";
      const description =
        document.querySelector('meta[name="description"]')?.content ||
        document.querySelector('meta[property="og:description"]')?.content ||
        "";
      const author =
        document.querySelector('meta[name="author"]')?.content ||
        document.querySelector('meta[property="article:author"]')?.content ||
        "";
      const canonicalUrl =
        document.querySelector('link[rel="canonical"]')?.href ||
        window.location.href;
      const selectionText = captureMode === "selection"
        ? (window.getSelection?.().toString() || "")
        : "";
      const video = document.querySelector("video");
      const youtubeSeconds = video ? Math.floor(video.currentTime || 0) : null;
      const isPdf =
        document.contentType === "application/pdf" ||
        /\.pdf([?#].*)?$/i.test(window.location.href) ||
        /\.pdf([?#].*)?$/i.test(canonicalUrl);
      const pageNumberMatch = window.location.hash.match(/page=(\d+)/i);

      return {
        title,
        description,
        author,
        canonicalUrl,
        selectionText,
        youtubeSeconds,
        isPdf,
        pageNumber: pageNumberMatch ? pageNumberMatch[1] : null
      };
    },
    args: [mode]
  });

  return result || {};
}

function buildAnchoredUrl(rawUrl, pageData) {
  if (!rawUrl) {
    return "";
  }

  const url = new URL(rawUrl);

  if (isYouTubeWatchUrl(url) && Number.isInteger(pageData.youtubeSeconds) && pageData.youtubeSeconds >= 0) {
    url.searchParams.set("t", `${pageData.youtubeSeconds}s`);
  }

  if (pageData.isPdf && pageData.pageNumber) {
    url.hash = `page=${pageData.pageNumber}`;
  }

  return url.toString();
}

function detectSourceType(urlString, pageData) {
  if (!urlString) {
    return "page";
  }

  if (pageData.isPdf || /\.pdf([?#].*)?$/i.test(urlString)) {
    return "pdf";
  }

  const url = new URL(urlString);
  if (isYouTubeWatchUrl(url)) {
    return "youtube";
  }

  if (pageData.author || pageData.description) {
    return "article";
  }

  return "page";
}

function buildInitialTags(sourceType, pageData) {
  const tags = new Set();
  tags.add(sourceType);

  if (pageData.pageNumber) {
    tags.add(`page-${pageData.pageNumber}`);
  }

  if (pageData.author) {
    tags.add("authored");
  }

  return Array.from(tags);
}

async function openSaveWindow() {
  await chrome.windows.create({
    url: chrome.runtime.getURL("save.html"),
    type: "popup",
    width: 460,
    height: 640
  });
}

async function flashSavedBadge(tabId, text) {
  try {
    await chrome.action.setBadgeBackgroundColor({ color: "#2563EB", tabId });
    await chrome.action.setBadgeText({ text, tabId });
    await chrome.action.setTitle({
      tabId,
      title: text === "UPD" ? "Source-Anchor: existing anchor updated" : "Source-Anchor: anchor saved"
    });

    setTimeout(() => {
      chrome.action.setBadgeText({ text: "", tabId }).catch(() => {});
      chrome.action.setTitle({ tabId, title: "Source-Anchor" }).catch(() => {});
    }, 1600);
  } catch (error) {
    console.error("Failed to show saved badge:", error);
  }
}

async function updateAnchor(payload) {
  const { originalDedupeKey, updates } = payload || {};
  if (!originalDedupeKey || !updates) {
    throw new Error("Missing update payload.");
  }

  const { items = [] } = await chrome.storage.local.get({ items: [] });
  const targetIndex = items.findIndex((item) => item.dedupeKey === originalDedupeKey);

  if (targetIndex < 0) {
    throw new Error("Anchor not found.");
  }

  const now = new Date().toISOString();
  const existingItem = items[targetIndex];
  const normalizedItem = normalizePayload(
    {
      ...existingItem,
      ...updates
    },
    now
  );
  const nextDedupeKey = createDedupeKey(normalizedItem);
  const mergeIndex = items.findIndex((item, index) => index !== targetIndex && item.dedupeKey === nextDedupeKey);

  if (mergeIndex >= 0) {
    const mergedItem = {
      ...items[mergeIndex],
      ...normalizedItem,
      dedupeKey: nextDedupeKey,
      createdAt: items[mergeIndex].createdAt || existingItem.createdAt || now,
      updatedAt: now,
      lastSavedAt: now,
      duplicateCount: (items[mergeIndex].duplicateCount || 1) + (existingItem.duplicateCount || 1),
      tags: mergeTags(items[mergeIndex].tags, normalizedItem.tags)
    };

    items[mergeIndex] = mergedItem;
    items.splice(targetIndex, 1);
  } else {
    items[targetIndex] = {
      ...existingItem,
      ...normalizedItem,
      dedupeKey: nextDedupeKey,
      updatedAt: now,
      lastSavedAt: existingItem.lastSavedAt || now
    };
  }

  await chrome.storage.local.set({ items });
  return { merged: mergeIndex >= 0 };
}

async function finalizeSave(payload) {
  const now = new Date().toISOString();
  const normalizedPayload = normalizePayload(payload, now);
  const dedupeKey = createDedupeKey(normalizedPayload);
  const { items = [] } = await chrome.storage.local.get({ items: [] });
  const existingIndex = items.findIndex((item) => item.dedupeKey === dedupeKey);

  if (existingIndex >= 0) {
    const existingItem = items[existingIndex];
    items[existingIndex] = {
      ...existingItem,
      ...normalizedPayload,
      createdAt: existingItem.createdAt || now,
      updatedAt: now,
      tags: mergeTags(existingItem.tags, normalizedPayload.tags),
      duplicateCount: (existingItem.duplicateCount || 1) + 1,
      lastSavedAt: now,
      dedupeKey
    };
  } else {
    items.unshift({
      ...normalizedPayload,
      dedupeKey,
      createdAt: now,
      updatedAt: now,
      lastSavedAt: now,
      duplicateCount: 1
    });
  }

  await chrome.storage.local.set({ items, pendingDraft: null });

  return {
    duplicate: existingIndex >= 0,
    totalItems: items.length
  };
}

function normalizePayload(payload, now) {
  const tags = Array.isArray(payload.tags) ? payload.tags : parseTags(payload.tags);
  const normalizedUrl = payload.url || payload.canonicalUrl || "";

  return {
    title: (payload.title || "Untitled Anchor").trim(),
    content: (payload.content || "").trim(),
    url: normalizedUrl,
    canonicalUrl: normalizeUrl(payload.canonicalUrl || normalizedUrl),
    sourceType: payload.sourceType || "page",
    tags,
    description: (payload.description || "").trim(),
    author: (payload.author || "").trim(),
    mode: payload.mode || "page",
    pageNumber: payload.pageNumber || null,
    youtubeSeconds: payload.youtubeSeconds ?? null,
    timestamp: new Date(now).toLocaleString()
  };
}

function pickBestSelection(explicitSelection, liveSelection, recentSelection, baseUrl, tabUrl) {
  const directSelection = (explicitSelection || liveSelection || "").trim();
  if (directSelection) {
    return directSelection;
  }

  if (!recentSelection?.text) {
    return "";
  }

  const recentUrl = normalizeUrl(recentSelection.url || "");
  const canonicalBase = normalizeUrl(baseUrl || tabUrl || "");
  const currentTabUrl = normalizeUrl(tabUrl || "");

  if (recentUrl && recentUrl !== canonicalBase && recentUrl !== currentTabUrl) {
    return "";
  }

  return recentSelection.text.trim();
}

function createDedupeKey(item) {
  const canonical = normalizeUrl(item.canonicalUrl || item.url);
  const content = (item.content || "").trim().toLowerCase();
  const title = (item.title || "").trim().toLowerCase();
  return `${canonical}::${title}::${content}`;
}

function normalizeUrl(urlString) {
  if (!urlString) {
    return "";
  }

  try {
    const url = new URL(urlString);

    if (isYouTubeWatchUrl(url)) {
      const videoId = url.searchParams.get("v") || "";
      const time = url.searchParams.get("t") || "";
      return `https://www.youtube.com/watch?v=${videoId}${time ? `&t=${time}` : ""}`;
    }

    return `${url.origin}${url.pathname}${url.search}${url.hash}`;
  } catch {
    return urlString;
  }
}

function parseTags(tagsValue) {
  return String(tagsValue || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function mergeTags(existingTags = [], newTags = []) {
  return Array.from(new Set([...(existingTags || []), ...(newTags || [])]));
}

async function getRecentSelection(tabId) {
  const { recentSelections = {} } = await chrome.storage.session.get({ recentSelections: {} });
  return recentSelections[String(tabId)] || null;
}

async function setRecentSelection(tabId, selection) {
  const { recentSelections = {} } = await chrome.storage.session.get({ recentSelections: {} });
  recentSelections[String(tabId)] = selection;
  await chrome.storage.session.set({ recentSelections });
}

function isYouTubeWatchUrl(url) {
  return url.hostname.includes("youtube.com") && url.pathname === "/watch";
}
