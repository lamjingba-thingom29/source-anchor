chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "save-selection",
    title: "Save Selection",
    contexts: ["selection"]
  });

  chrome.contextMenus.create({
    id: "save-page",
    title: "Save Entire Page",
    contexts: ["page"] 
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  let sourceUrl = info.pageUrl;
  let customTitle = "";

  // Get settings first
  const settings = await chrome.storage.local.get(['promptOnSave']);

  // If "Prompt to Rename" is ON, show a prompt in the active tab with default title
  if (settings.promptOnSave) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (defaultVal) => {
          return prompt("Enter a name for this anchor:", defaultVal);
        },
        args: [tab.title]
      });
      // result is null if user clicks "Cancel"
      customTitle = results[0].result === null ? "" : (results[0].result || tab.title);
      
      // If user clicked cancel, we stop the save operation
      if (results[0].result === null) return;
    } catch (err) {
      console.error("Failed to show prompt:", err);
      customTitle = tab.title;
    }
  }
  
  // YouTube Timestamp Logic
  if (sourceUrl.includes("youtube.com/watch")) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const video = document.querySelector('video');
          return video ? Math.floor(video.currentTime) : null;
        }
      });
      
      const timestamp = results[0].result;
      if (timestamp !== null) {
        sourceUrl = `${sourceUrl}&t=${timestamp}s`;
      }
    } catch (err) {
      console.error("Failed to get YT timestamp:", err);
    }
  }

  const newEntry = {
    url: sourceUrl,
    timestamp: new Date().toLocaleString(),
    type: info.menuItemId,
    title: customTitle || (info.menuItemId === "save-page" ? tab.title : ""),
    content: info.menuItemId === "save-selection" ? info.selectionText : tab.title
  };

  chrome.storage.local.get({ items: [] }, (data) => {
    const updatedItems = [newEntry, ...data.items]; // Add to front of list
    chrome.storage.local.set({ items: updatedItems });
  });
});
