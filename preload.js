const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // API Key management
  getApiKey: () => ipcRenderer.invoke('get-api-key'),
  saveApiKey: (apiKey) => ipcRenderer.invoke('save-api-key', apiKey),
  
  // Spell check
  spellCheck: (word, options) => ipcRenderer.invoke('spell-check', word, options),
  
  // Clipboard
  copyToClipboard: (text) => ipcRenderer.invoke('copy-to-clipboard', text),
  
  // Replace text in original application
  replaceTextInOriginalApp: (text) => ipcRenderer.invoke('replace-text-in-original-app', text),
  
  // Word history
  getWordHistory: () => ipcRenderer.invoke('get-word-history'),
  clearWordHistory: () => ipcRenderer.invoke('clear-word-history'),
  deleteWordFromHistory: (misspelled) => ipcRenderer.invoke('delete-word-from-history', misspelled),
  
  // Listen for shortcut-triggered spellcheck
  onShortcutSpellcheck: (callback) => {
    ipcRenderer.on('shortcut-spellcheck', (event, text) => callback(text));
  },
  
  // Remove listener
  removeShortcutSpellcheckListener: () => {
    ipcRenderer.removeAllListeners('shortcut-spellcheck');
  }
});

