const { app, BrowserWindow, ipcMain, clipboard, globalShortcut, nativeImage } = require('electron');
const path = require('path');
const axios = require('axios');
const Store = require('electron-store');
const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

const store = new Store();

// Set the app name (must be done before app is ready)
app.name = 'Spello';
if (process.platform === 'darwin') {
  app.setName('Spello');
}

let mainWindow;
let originalApp = null; // Store the original application when shortcut is triggered

function createWindow() {
  // Load icon from PNG file
  const iconPath = path.join(__dirname, 'src/assets/logo.png');
  const appIcon = nativeImage.createFromPath(iconPath);

  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: 'Spello',
    icon: appIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadFile('index.html');

  // Set Dock Icon for macOS
  if (process.platform === 'darwin') {
    app.dock.setIcon(appIcon);
  }

  // Open DevTools in development
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

// Function to get the frontmost application name (macOS)
async function getFrontmostApp() {
  if (process.platform !== 'darwin') {
    return null;
  }

  try {
    const script = `
      tell application "System Events"
        name of first application process whose frontmost is true
      end tell
    `;
    const { stdout } = await execAsync(`osascript -e '${script}'`);
    return stdout.trim();
  } catch (error) {
    console.error('Error getting frontmost app:', error);
    return null;
  }
}

// Function to get selected text from active application (macOS)
async function getSelectedText() {
  if (process.platform !== 'darwin') {
    // For non-macOS, we'll use clipboard as fallback
    return clipboard.readText();
  }

  try {
    // Use AppleScript to copy selected text (Cmd+C)
    const copyScript = `
      tell application "System Events"
        keystroke "c" using command down
      end tell
    `;
    
    await execAsync(`osascript -e '${copyScript}'`);
    
    // Wait a bit for the copy to complete
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Get the copied text
    const selectedText = clipboard.readText();
    
    return selectedText.trim();
  } catch (error) {
    console.error('Error getting selected text:', error);
    // Fallback to clipboard
    return clipboard.readText();
  }
}

// Function to escape text for AppleScript
function escapeAppleScriptText(text) {
  // Escape backslashes first
  text = text.replace(/\\/g, '\\\\');
  // Escape double quotes
  text = text.replace(/"/g, '\\"');
  // Escape dollar signs (used for variables in AppleScript)
  text = text.replace(/\$/g, '\\$');
  // Escape backticks
  text = text.replace(/`/g, '\\`');
  return text;
}

// Word History Functions
// Get a word from history by misspelled word (case-insensitive)
function getWordFromHistory(word) {
  const history = store.get('wordHistory', {});
  const key = word.toLowerCase();
  return history[key] || null;
}

// Save or update a word in history
function saveWordToHistory(misspelled, corrected) {
  const history = store.get('wordHistory', {});
  const key = misspelled.toLowerCase();
  
  if (history[key]) {
    // Update existing entry
    history[key].count += 1;
    history[key].lastUsed = Date.now();
  } else {
    // Create new entry
    history[key] = {
      misspelled: misspelled,
      corrected: corrected,
      count: 1,
      lastUsed: Date.now()
    };
  }
  
  store.set('wordHistory', history);
  return history[key];
}

// Get all word history
function getWordHistory() {
  return store.get('wordHistory', {});
}

// Clear all word history
function clearWordHistory() {
  store.set('wordHistory', {});
  return true;
}

// Delete a single word from history
function deleteWordFromHistory(misspelled) {
  const history = store.get('wordHistory', {});
  const key = misspelled.toLowerCase();
  
  if (history[key]) {
    delete history[key];
    store.set('wordHistory', history);
    return true;
  }
  return false;
}

// Function to replace selected text in the original application (macOS)
// Simple approach: switch back to the original app and paste to replace the already-selected text
async function replaceTextInOriginalApp(correctedText) {
  if (process.platform !== 'darwin' || !originalApp) {
    console.log('Cannot replace: platform=', process.platform, 'originalApp=', originalApp);
    return false;
  }

  try {
    const escapedAppName = escapeAppleScriptText(originalApp);
    
    // Copy corrected text to clipboard
    clipboard.writeText(correctedText);
    
    console.log('Replacing selected text with:', correctedText, 'in app:', originalApp);
    
    // Simple strategy: switch back to the original app and paste
    // The word should still be selected from when the user triggered the shortcut
    const replaceScript = `
      tell application "${escapedAppName}"
        activate
      end tell
      delay 0.3
      tell application "System Events"
        keystroke "v" using command down
      end tell
    `;
    
    const result = await execAsync(`osascript -e '${replaceScript}'`);
    console.log('Replacement executed successfully');
    if (result.stderr) {
      console.log('AppleScript stderr:', result.stderr);
    }
    
    return true;
  } catch (error) {
    console.error('Error replacing text in original app:', error);
    console.error('Error details:', error.message);
    if (error.stderr) {
      console.error('AppleScript stderr:', error.stderr.toString());
    }
    return false;
  }
}

app.whenReady().then(() => {
  createWindow();

  // Register global shortcut Command+Control+S
  const shortcut = 'Command+Control+S';
  const ret = globalShortcut.register(shortcut, async () => {
    try {
      // Store the original application before we switch to Spello
      originalApp = await getFrontmostApp();
      
      // Get selected text
      const selectedText = await getSelectedText();
      
      if (!selectedText || !selectedText.trim()) {
        console.log('No text selected');
        originalApp = null; // Reset if no text selected
        return;
      }

      // Show and focus the window
      if (mainWindow) {
        if (mainWindow.isMinimized()) {
          mainWindow.restore();
        }
        mainWindow.show();
        mainWindow.focus();
        
        // Send the selected text to the renderer process
        mainWindow.webContents.send('shortcut-spellcheck', selectedText.trim());
      }
    } catch (error) {
      console.error('Error handling global shortcut:', error);
      originalApp = null; // Reset on error
    }
  });

  if (!ret) {
    console.error('Failed to register global shortcut');
  } else {
    console.log('Global shortcut Command+Control+S registered');
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Unregister all shortcuts when the app quits
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers

// Get API key
ipcMain.handle('get-api-key', () => {
  return store.get('apiKey', '');
});

// Save API key
ipcMain.handle('save-api-key', (event, apiKey) => {
  store.set('apiKey', apiKey);
  return true;
});

// Spell check using SerpAPI (with local history cache)
ipcMain.handle('spell-check', async (event, word, options = {}) => {
  const { skipIncrement = false } = options;
  
  // Check local history first
  const cachedWord = getWordFromHistory(word);
  if (cachedWord) {
    console.log('Found in local history:', cachedWord);
    // Only increment count if not skipping (e.g., not from history click)
    if (!skipIncrement) {
      saveWordToHistory(cachedWord.misspelled, cachedWord.corrected);
    }
    // Return in the same format as SerpAPI response
    return {
      search_information: {
        spelling_fix: cachedWord.corrected
      },
      fromCache: true
    };
  }

  // Not in cache, check API
  const apiKey = store.get('apiKey', '');
  
  if (!apiKey) {
    throw new Error('API key not configured. Please set it in Settings.');
  }

  try {
    const response = await axios.get('https://serpapi.com/search.json', {
      params: {
        engine: 'google_light',
        api_key: apiKey,
        q: word
      }
    });

    // Check if response is HTML (indicates missing/invalid API key or wrong endpoint)
    const contentType = response.headers['content-type'] || '';
    const isHtml = typeof response.data === 'string' && 
                   (response.data.trim().startsWith('<!DOCTYPE') || 
                    response.data.trim().startsWith('<html') ||
                    contentType.includes('text/html'));

    if (isHtml) {
      console.error('SerpAPI returned HTML instead of JSON. This usually means the API key is invalid or missing.');
      throw new Error('Invalid API key or API endpoint error. Please check your SerpAPI key in Settings.');
    }

    // Log spelling suggestion for debugging (only in dev mode)
    if (process.argv.includes('--dev')) {
      const spellingFix = response.data?.search_information?.spelling_fix;
      console.log('Spell Check Result:');
      console.log(`  Original: ${word}`);
      console.log(`  Suggested: ${spellingFix || 'No suggestion'}`);
    }

    // Save to history if there's a spelling correction
    const spellingFix = response.data?.search_information?.spelling_fix;
    if (spellingFix && spellingFix.toLowerCase() !== word.toLowerCase()) {
      saveWordToHistory(word, spellingFix);
      console.log('Saved to history:', word, '->', spellingFix);
    }

    return response.data;
  } catch (error) {
    // If it's already our custom error, re-throw it
    if (error.message.includes('Invalid API key') || error.message.includes('API endpoint error')) {
      throw error;
    }
    
    if (error.response) {
      // Check if error response is HTML
      const errorContentType = error.response.headers['content-type'] || '';
      const errorIsHtml = typeof error.response.data === 'string' && 
                          (error.response.data.trim().startsWith('<!DOCTYPE') || 
                           error.response.data.trim().startsWith('<html') ||
                           errorContentType.includes('text/html'));

      if (errorIsHtml) {
        throw new Error('Invalid API key or API endpoint error. Please check your SerpAPI key in Settings.');
      }

      const errorMessage = error.response.data?.error || error.response.statusText || 'Unknown API error';
      console.error('SerpAPI Error Response:', error.response.data);
      throw new Error(`API Error: ${errorMessage}`);
    } else if (error.request) {
      throw new Error('Network error: Could not reach SerpAPI');
    } else {
      throw new Error(`Error: ${error.message}`);
    }
  }
});

// Copy to clipboard
ipcMain.handle('copy-to-clipboard', (event, text) => {
  clipboard.writeText(text);
  return true;
});

// Replace text in original application
ipcMain.handle('replace-text-in-original-app', async (event, correctedText) => {
  console.log('IPC handler called for replace-text-in-original-app with:', correctedText);
  console.log('Current originalApp:', originalApp);
  const success = await replaceTextInOriginalApp(correctedText);
  originalApp = null; // Reset after replacement
  console.log('Replacement completed, success:', success);
  return success;
});

// Get word history
ipcMain.handle('get-word-history', () => {
  return getWordHistory();
});

// Clear word history
ipcMain.handle('clear-word-history', () => {
  return clearWordHistory();
});

// Delete a single word from history
ipcMain.handle('delete-word-from-history', (event, misspelled) => {
  return deleteWordFromHistory(misspelled);
});

