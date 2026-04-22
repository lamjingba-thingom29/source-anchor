let currentDraft = null;

function setStatus(message, isError = false) {
  const status = document.getElementById("status");
  status.textContent = message;
  status.style.color = isError ? "#dc2626" : "";
}

function fillForm(draft) {
  currentDraft = draft;
  document.getElementById("title").value = draft.title || "";
  document.getElementById("content").value = draft.content || "";
  document.getElementById("tags").value = (draft.tags || []).join(", ");
  document.getElementById("url").value = draft.url || "";

  const metaLines = [
    `Type: ${draft.sourceType || "page"}`,
    `Mode: ${draft.mode || "page"}`,
    draft.author ? `Author: ${draft.author}` : "",
    draft.description ? `Summary: ${draft.description}` : "",
    draft.pageNumber ? `PDF page: ${draft.pageNumber}` : "",
    Number.isInteger(draft.youtubeSeconds) ? `YouTube time: ${draft.youtubeSeconds}s` : ""
  ].filter(Boolean);

  document.getElementById("draft-meta").textContent = metaLines.join(" | ");
}

async function loadDraft() {
  const response = await chrome.runtime.sendMessage({ type: "get-pending-draft" });
  if (!response?.draft) {
    setStatus("No draft available.", true);
    return;
  }
  fillForm(response.draft);
}

document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get({ darkMode: false }, ({ darkMode }) => {
    document.body.classList.toggle("dark", !!darkMode);
  });

  loadDraft().catch((error) => setStatus(error.message, true));

  document.getElementById("cancel-btn").addEventListener("click", () => window.close());

  document.getElementById("save-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentDraft) {
      setStatus("Draft is missing.", true);
      return;
    }

    const payload = {
      ...currentDraft,
      title: document.getElementById("title").value.trim(),
      content: document.getElementById("content").value.trim(),
      tags: document.getElementById("tags").value,
      url: document.getElementById("url").value.trim()
    };

    try {
      const response = await chrome.runtime.sendMessage({
        type: "save-anchor",
        payload
      });

      if (!response?.ok) {
        throw new Error(response?.error || "Save failed.");
      }

      setStatus(response.result?.duplicate ? "Existing anchor updated." : "Anchor saved.");
      setTimeout(() => window.close(), 500);
    } catch (error) {
      setStatus(error.message, true);
    }
  });
});
