// Core Functions
function renderList(filter = '') {
  const listDiv = document.getElementById('list');
  if (!listDiv) return;
  
  listDiv.innerHTML = '';
  
  chrome.storage.local.get({ items: [] }, (data) => {
    const filteredItems = data.items.filter(item => 
      (item.content || '').toLowerCase().includes(filter.toLowerCase()) || 
      (item.title || '').toLowerCase().includes(filter.toLowerCase())
    );

    if (filteredItems.length === 0) {
      listDiv.innerHTML = `<p style="text-align:center; color:#888; margin-top:20px;">${filter ? 'No matches found.' : 'No anchors yet.'}</p>`;
      return;
    }

    filteredItems.forEach((item, index) => {
      // Find the original index in the unfiltered list for editing/deletion
      const originalIndex = data.items.indexOf(item);
      
      const div = document.createElement('div');
      div.className = 'item';
      
      const escapedContent = (item.content || "").replace(/"/g, '&quot;');
      const displayTitle = item.title ? `<strong>${item.title}</strong><br>` : '';
      
      div.innerHTML = `
        <p id="content-${originalIndex}">${displayTitle}${item.content || ""}</p>
        <small><a href="${item.url}" target="_blank">Source</a> | ${item.timestamp}</small>
        <div class="controls">
          <button class="copy-btn" data-text="${escapedContent}">Copy</button>
          <button class="edit-btn" data-index="${originalIndex}">Edit</button>
          <button class="delete-btn" data-index="${originalIndex}">Delete</button>
        </div>
      `;
      listDiv.appendChild(div);
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => deleteItem(e.target.getAttribute('data-index')));
    });
    document.querySelectorAll('.edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => enableEdit(e.target.getAttribute('data-index')));
    });
  });
}

function deleteItem(index) {
  chrome.storage.local.get({ items: [] }, (data) => {
    data.items.splice(index, 1);
    chrome.storage.local.set({ items: data.items }, renderList);
  });
}

function enableEdit(index) {
  const p = document.getElementById(`content-${index}`);
  if (!p) return;
  const currentText = p.innerText;
  p.innerHTML = `<textarea id="edit-${index}" style="width:100%; height:60px;">${currentText}</textarea> <button id="save-${index}">Save</button>`;
  
  document.getElementById(`save-${index}`).addEventListener('click', () => {
      const newText = document.getElementById(`edit-${index}`).value;
      chrome.storage.local.get({ items: [] }, (data) => {
          data.items[index].content = newText;
          chrome.storage.local.set({ items: data.items }, renderList);
      });
  });
}

// UI and Navigation Logic
document.addEventListener('DOMContentLoaded', () => {
  const listView = document.getElementById('list-view');
  const settingsView = document.getElementById('settings-view');
  const showListBtn = document.getElementById('show-list');
  const showSettingsBtn = document.getElementById('show-settings');
  const themeToggle = document.getElementById('theme-toggle');
  const promptToggle = document.getElementById('prompt-toggle');
  const searchBar = document.getElementById('search-bar');

  showListBtn.addEventListener('click', () => {
    listView.classList.remove('hidden');
    settingsView.classList.add('hidden');
    showListBtn.classList.add('active');
    showSettingsBtn.classList.remove('active');
  });

  showSettingsBtn.addEventListener('click', () => {
    listView.classList.add('hidden');
    settingsView.classList.remove('hidden');
    showSettingsBtn.classList.add('active');
    showListBtn.classList.remove('active');
  });

  searchBar.addEventListener('input', (e) => {
    renderList(e.target.value);
  });

  showListBtn.classList.add('active');

  chrome.storage.local.get(['darkMode', 'promptOnSave'], (data) => {
    if (data.darkMode) {
      document.body.classList.add('dark');
      themeToggle.checked = true;
    }
    promptToggle.checked = !!data.promptOnSave;
  });

  themeToggle.addEventListener('change', (e) => {
    const isDark = e.target.checked;
    document.body.classList.toggle('dark', isDark);
    chrome.storage.local.set({ darkMode: isDark });
  });

  promptToggle.addEventListener('change', (e) => {
    chrome.storage.local.set({ promptOnSave: e.target.checked });
  });

  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('copy-btn')) {
      const text = e.target.getAttribute('data-text');
      navigator.clipboard.writeText(text);
      const originalText = e.target.innerText;
      e.target.innerText = "Copied!";
      setTimeout(() => e.target.innerText = originalText, 1500);
    }
  });

  renderList();
});
