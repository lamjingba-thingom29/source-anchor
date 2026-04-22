let selectionTimer = null;

function sendSelectionSnapshot() {
  const text = window.getSelection?.().toString().trim() || "";

  if (!text) {
    return;
  }

  chrome.runtime.sendMessage({
    type: "selection-updated",
    payload: {
      text,
      url: window.location.href,
      title: document.title || "",
      capturedAt: Date.now()
    }
  }).catch(() => {});
}

function queueSelectionSnapshot() {
  window.clearTimeout(selectionTimer);
  selectionTimer = window.setTimeout(sendSelectionSnapshot, 120);
}

document.addEventListener("selectionchange", queueSelectionSnapshot);
document.addEventListener("mouseup", queueSelectionSnapshot);
document.addEventListener("keyup", queueSelectionSnapshot);
