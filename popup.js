function escapeMarkdown(text) {
  return String(text || "").replace(/([\\`*_{}[\]()#+\-.!])/g, "\\$1");
}

function showStatus(message, isError = false) {
  const status = document.getElementById("status");
  status.textContent = message;
  status.style.color = isError ? "#dc2626" : "";
}

async function getItems() {
  const data = await chrome.storage.local.get({ items: [] });
  return data.items || [];
}

async function renderList() {
  const listDiv = document.getElementById("list");
  const searchValue = document.getElementById("search-bar").value.trim().toLowerCase();
  const typeFilter = document.getElementById("type-filter").value;
  const items = await getItems();

  listDiv.replaceChildren();

  const filteredItems = items.filter((item) => {
    const haystack = [
      item.title,
      item.content,
      item.sourceType,
      ...(item.tags || [])
    ].join(" ").toLowerCase();

    const typeMatch = !typeFilter || item.sourceType === typeFilter;
    const textMatch = !searchValue || haystack.includes(searchValue);

    return typeMatch && textMatch;
  });

  if (filteredItems.length === 0) {
    const empty = document.createElement("p");
    empty.className = "meta";
    empty.textContent = searchValue || typeFilter
      ? "No anchors match those filters."
      : "No anchors saved yet.";
    listDiv.appendChild(empty);
    return;
  }

  filteredItems.forEach((item) => {
    listDiv.appendChild(createItemCard(item));
  });
}

function createItemCard(item) {
  const wrapper = document.createElement("div");
  wrapper.className = "item";

  const title = document.createElement("div");
  title.className = "item-title";
  title.textContent = item.title || "Untitled Anchor";
  wrapper.appendChild(title);

  const content = document.createElement("div");
  content.className = "item-content";
  content.id = `content-${item.dedupeKey}`;
  content.textContent = item.content || "";
  wrapper.appendChild(content);

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `${item.sourceType || "page"} | saved ${item.timestamp || ""}`;
  wrapper.appendChild(meta);

  const badges = document.createElement("div");
  badges.className = "badges";

  [item.sourceType, ...(item.tags || [])]
    .filter(Boolean)
    .forEach((value) => {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = value;
      badges.appendChild(badge);
    });

  if (item.duplicateCount > 1) {
    const duplicateBadge = document.createElement("span");
    duplicateBadge.className = "badge";
    duplicateBadge.textContent = `duplicates:${item.duplicateCount}`;
    badges.appendChild(duplicateBadge);
  }

  wrapper.appendChild(badges);

  const sourceLink = document.createElement("a");
  sourceLink.href = item.url;
  sourceLink.target = "_blank";
  sourceLink.rel = "noreferrer";
  sourceLink.textContent = "Open source";
  wrapper.appendChild(sourceLink);

  const controls = document.createElement("div");
  controls.className = "controls";

  const copyButton = document.createElement("button");
  copyButton.textContent = "Copy";
  copyButton.addEventListener("click", async () => {
    await navigator.clipboard.writeText(item.content || "");
    showStatus("Copied anchor text.");
  });

  const editButton = document.createElement("button");
  editButton.textContent = "Edit";
  editButton.addEventListener("click", () => enableEdit(wrapper, item));

  const deleteButton = document.createElement("button");
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", async () => {
    const items = await getItems();
    const updatedItems = items.filter((entry) => entry.dedupeKey !== item.dedupeKey);
    await chrome.storage.local.set({ items: updatedItems });
    showStatus("Anchor deleted.");
    renderList();
  });

  controls.append(copyButton, editButton, deleteButton);
  wrapper.appendChild(controls);

  return wrapper;
}

function enableEdit(wrapper, item) {
  wrapper.replaceChildren();

  const titleInput = document.createElement("input");
  titleInput.value = item.title || "";

  const contentInput = document.createElement("textarea");
  contentInput.value = item.content || "";

  const tagsInput = document.createElement("input");
  tagsInput.value = (item.tags || []).join(", ");
  tagsInput.placeholder = "Tags, comma separated";

  const controls = document.createElement("div");
  controls.className = "controls";

  const saveButton = document.createElement("button");
  saveButton.className = "primary";
  saveButton.textContent = "Save";
  saveButton.addEventListener("click", async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "update-anchor",
        payload: {
          originalDedupeKey: item.dedupeKey,
          updates: {
            title: titleInput.value.trim() || "Untitled Anchor",
            content: contentInput.value.trim(),
            tags: tagsInput.value.split(",").map((tag) => tag.trim()).filter(Boolean)
          }
        }
      });

      if (!response?.ok) {
        throw new Error(response?.error || "Update failed.");
      }

      showStatus(response.result?.merged ? "Anchor updated and merged." : "Anchor updated.");
      renderList();
    } catch (error) {
      showStatus(error.message, true);
    }
  });

  const cancelButton = document.createElement("button");
  cancelButton.textContent = "Cancel";
  cancelButton.addEventListener("click", renderList);

  controls.append(saveButton, cancelButton);
  wrapper.append(titleInput, contentInput, tagsInput, controls);
}

async function exportItems(format) {
  const items = await getItems();
  const timestamp = new Date().toISOString().slice(0, 10);
  let blob;
  let filename;

  if (format === "json") {
    blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
    filename = `source-anchor-${timestamp}.json`;
  } else {
    const lines = ["# Source-Anchor Export", ""];
    items.forEach((item) => {
      lines.push(`## ${escapeMarkdown(item.title || "Untitled Anchor")}`);
      lines.push(`- Type: ${escapeMarkdown(item.sourceType || "page")}`);
      lines.push(`- URL: ${item.url || ""}`);
      lines.push(`- Saved: ${escapeMarkdown(item.timestamp || "")}`);
      if (item.tags?.length) {
        lines.push(`- Tags: ${escapeMarkdown(item.tags.join(", "))}`);
      }
      lines.push("");
      lines.push(item.content || "");
      lines.push("");
    });

    blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    filename = `source-anchor-${timestamp}.md`;
  }

  const url = URL.createObjectURL(blob);
  await chrome.downloads.download({
    url,
    filename,
    saveAs: true
  });
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showStatus(`Exported ${format.toUpperCase()}.`);
}

async function importItems(file) {
  const text = await file.text();
  const imported = JSON.parse(text);
  if (!Array.isArray(imported)) {
    throw new Error("Invalid import format.");
  }

  const existing = await getItems();
  const merged = [...existing];
  const seenKeys = new Set(existing.map((item) => item.dedupeKey));

  imported.forEach((item) => {
    const normalizedItem = normalizeImportedItem(item);
    if (!normalizedItem || seenKeys.has(normalizedItem.dedupeKey)) {
      return;
    }
    merged.push(normalizedItem);
    seenKeys.add(normalizedItem.dedupeKey);
  });

  await chrome.storage.local.set({ items: merged });
  showStatus(`Imported ${merged.length - existing.length} anchors.`);
  renderList();
}

function normalizeImportedItem(item) {
  if (!item || typeof item !== "object") {
    return null;
  }

  const canonicalUrl = normalizeUrl(item.canonicalUrl || item.url || "");
  const normalized = {
    ...item,
    title: String(item.title || "Untitled Anchor").trim(),
    content: String(item.content || "").trim(),
    url: item.url || canonicalUrl,
    canonicalUrl,
    sourceType: item.sourceType || "page",
    tags: Array.isArray(item.tags)
      ? item.tags.filter(Boolean)
      : String(item.tags || "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
    timestamp: item.timestamp || new Date().toLocaleString(),
    createdAt: item.createdAt || new Date().toISOString(),
    updatedAt: item.updatedAt || item.createdAt || new Date().toISOString(),
    lastSavedAt: item.lastSavedAt || item.updatedAt || item.createdAt || new Date().toISOString(),
    duplicateCount: Number.isFinite(item.duplicateCount) ? item.duplicateCount : 1
  };

  normalized.dedupeKey = item.dedupeKey || createDedupeKey(normalized);
  return normalized;
}

function normalizeUrl(urlString) {
  if (!urlString) {
    return "";
  }

  try {
    const url = new URL(urlString);
    if (url.hostname.includes("youtube.com") && url.pathname === "/watch") {
      const videoId = url.searchParams.get("v") || "";
      const time = url.searchParams.get("t") || "";
      return `https://www.youtube.com/watch?v=${videoId}${time ? `&t=${time}` : ""}`;
    }
    return `${url.origin}${url.pathname}${url.search}${url.hash}`;
  } catch {
    return urlString;
  }
}

function createDedupeKey(item) {
  const canonical = normalizeUrl(item.canonicalUrl || item.url);
  const title = String(item.title || "").trim().toLowerCase();
  const content = String(item.content || "").trim().toLowerCase();
  return `${canonical}::${title}::${content}`;
}

async function prepareSave(mode) {
  const response = await chrome.runtime.sendMessage({
    type: "prepare-save-from-popup",
    mode
  });

  if (!response?.ok) {
    throw new Error(response?.error || "Unable to open save window.");
  }

  if (response.result?.mode === "autosave") {
    showStatus(response.result.duplicate ? "Existing anchor updated." : "Anchor saved.");
    return;
  }

  showStatus(`Opened ${mode} save window.`);
}

document.addEventListener("DOMContentLoaded", async () => {
  const listView = document.getElementById("list-view");
  const settingsView = document.getElementById("settings-view");
  const showListBtn = document.getElementById("show-list");
  const showSettingsBtn = document.getElementById("show-settings");
  const themeToggle = document.getElementById("theme-toggle");
  const confirmSaveToggle = document.getElementById("confirm-save-toggle");
  const savePageBtn = document.getElementById("save-page-btn");
  const saveSelectionBtn = document.getElementById("save-selection-btn");
  const importFile = document.getElementById("import-file");

  showListBtn.addEventListener("click", () => {
    listView.classList.remove("hidden");
    settingsView.classList.add("hidden");
    showListBtn.classList.add("active");
    showSettingsBtn.classList.remove("active");
  });

  showSettingsBtn.addEventListener("click", () => {
    listView.classList.add("hidden");
    settingsView.classList.remove("hidden");
    showSettingsBtn.classList.add("active");
    showListBtn.classList.remove("active");
  });

  document.getElementById("search-bar").addEventListener("input", renderList);
  document.getElementById("type-filter").addEventListener("change", renderList);

  savePageBtn.addEventListener("click", () => prepareSave("page").catch((error) => showStatus(error.message, true)));
  saveSelectionBtn.addEventListener("click", () => prepareSave("selection").catch((error) => showStatus(error.message, true)));
  document.getElementById("export-json-btn").addEventListener("click", () => exportItems("json"));
  document.getElementById("export-markdown-btn").addEventListener("click", () => exportItems("markdown"));

  importFile.addEventListener("change", async (event) => {
    const [file] = event.target.files;
    if (!file) {
      return;
    }

    try {
      await importItems(file);
    } catch (error) {
      showStatus(error.message, true);
    } finally {
      importFile.value = "";
    }
  });

  const {
    darkMode = false,
    confirmBeforeSave = true
  } = await chrome.storage.local.get({ darkMode: false, confirmBeforeSave: true });
  document.body.classList.toggle("dark", darkMode);
  themeToggle.checked = darkMode;
  confirmSaveToggle.checked = confirmBeforeSave;

  themeToggle.addEventListener("change", async (event) => {
    const isDark = event.target.checked;
    document.body.classList.toggle("dark", isDark);
    await chrome.storage.local.set({ darkMode: isDark });
  });

  confirmSaveToggle.addEventListener("change", async (event) => {
    await chrome.storage.local.set({ confirmBeforeSave: event.target.checked });
    showStatus(event.target.checked ? "Confirmation enabled." : "Auto-save enabled.");
  });

  showListBtn.classList.add("active");
  await renderList();
});
