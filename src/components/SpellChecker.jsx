const { useState, useEffect } = React;

function SpellChecker({ onNavigateToSettings, onNavigateToPractice, wordHistory, onWordHistoryChange }) {
  const [word, setWord] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isFromShortcut, setIsFromShortcut] = useState(false);

  // Listen for global shortcut
  useEffect(() => {
    const handleShortcutSpellcheck = (text) => {
      if (text && text.trim()) {
        console.log('Shortcut triggered with text:', text.trim());
        setWord(text.trim());
        setIsFromShortcut(true); // Mark that this was triggered by shortcut
        // Automatically trigger spellcheck - pass true to indicate it's from shortcut
        performSpellCheck(text.trim(), true);
      }
    };

    if (window.electronAPI && window.electronAPI.onShortcutSpellcheck) {
      window.electronAPI.onShortcutSpellcheck(handleShortcutSpellcheck);
    }

    // Cleanup listener on unmount
    return () => {
      if (window.electronAPI && window.electronAPI.removeShortcutSpellcheckListener) {
        window.electronAPI.removeShortcutSpellcheckListener();
      }
    };
  }, []);

  const getCorrectedTextFromResult = (result, originalWord) => {
    if (!result || !result.search_information) {
      return null;
    }
    
    const spellingFix = result.search_information.spelling_fix;
    if (!spellingFix) {
      return null;
    }
    
    // Compare case-insensitively to see if there's actually a correction
    if (spellingFix.toLowerCase() === originalWord.toLowerCase()) {
      return null;
    }
    
    return spellingFix;
  };

  const performSpellCheck = async (textToCheck, fromShortcut = false, options = {}) => {
    if (!textToCheck || !textToCheck.trim()) return;

    setLoading(true);
    setError(null);
    setSuggestions(null);
    setCopied(false);

    try {
      const result = await window.electronAPI.spellCheck(textToCheck.trim(), options);
      setSuggestions(result);
      
      // Check if this was triggered by shortcut (use parameter to avoid closure issues)
      const shouldReplace = fromShortcut || isFromShortcut;
      console.log('Spell check complete. isFromShortcut:', isFromShortcut, 'fromShortcut:', fromShortcut, 'shouldReplace:', shouldReplace);
      
      if (shouldReplace) {
        const correctedText = getCorrectedTextFromResult(result, textToCheck.trim());
        console.log('Corrected text:', correctedText);
        if (correctedText) {
          console.log('Attempting to replace word in original app...');
          // Automatically replace the word in the original app
          setTimeout(async () => {
            try {
              console.log('Calling replaceTextInOriginalApp with:', correctedText);
              const success = await window.electronAPI.replaceTextInOriginalApp(correctedText);
              console.log('Replace result:', success);
              setIsFromShortcut(false); // Reset flag after replacement
            } catch (err) {
              console.error('Error replacing text:', err);
              // Don't show error to user, just log it
            }
          }, 500); // Increased delay to ensure UI updates
        } else {
          console.log('No correction found, not replacing');
          setIsFromShortcut(false); // Reset flag if no correction found
        }
      }
    } catch (err) {
      setError(err.message);
      setIsFromShortcut(false); // Reset flag on error
    } finally {
      setLoading(false);
      // Refresh word history after spell check
      if (onWordHistoryChange) {
        onWordHistoryChange();
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!word.trim()) return;
    setIsFromShortcut(false); // Manual submission, not from shortcut
    performSpellCheck(word.trim());
  };

  const getCorrectedText = () => {
    if (!suggestions || !suggestions.search_information) {
      return null;
    }
    
    const spellingFix = suggestions.search_information.spelling_fix;
    if (!spellingFix) {
      return null;
    }
    
    // Compare case-insensitively to see if there's actually a correction
    if (spellingFix.toLowerCase() === word.toLowerCase()) {
      return null;
    }
    
    return spellingFix;
  };

  const handleCopy = async () => {
    const correctedText = getCorrectedText();
    if (!correctedText) return;
    
    try {
      await window.electronAPI.copyToClipboard(correctedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setError('Failed to copy to clipboard');
    }
  };

  // Get sorted history arrays
  const getHistoryArrays = () => {
    const entries = Object.values(wordHistory);
    
    // Most recent (sorted by lastUsed, descending)
    const mostRecent = [...entries]
      .sort((a, b) => b.lastUsed - a.lastUsed)
      .slice(0, 5);
    
    // Most common (sorted by count, descending)
    const mostCommon = [...entries]
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    
    return { mostRecent, mostCommon };
  };

  // Handle clicking a history item (don't increment count)
  const handleHistoryClick = (historyItem) => {
    setWord(historyItem.misspelled);
    performSpellCheck(historyItem.misspelled, false, { skipIncrement: true });
  };

  // Handle deleting a word from history
  const handleDeleteWord = async (e, misspelled) => {
    e.stopPropagation(); // Prevent triggering the history item click
    try {
      await window.electronAPI.deleteWordFromHistory(misspelled);
      if (onWordHistoryChange) {
        onWordHistoryChange();
      }
    } catch (err) {
      console.error('Error deleting word from history:', err);
    }
  };

  const handleReset = () => {
    setWord('');
    setSuggestions(null);
    setError(null);
    setCopied(false);
    setIsFromShortcut(false);
  };

  const handleClearSuggestions = () => {
    setSuggestions(null);
  };

  const correctedText = getCorrectedText();
  const { mostRecent, mostCommon } = getHistoryArrays();
  const hasHistory = Object.keys(wordHistory).length > 0;

  return (
    <div className="spell-checker">
      <header className="header">
        <div className="logo-container" onClick={handleReset} title="Click to reset">
          <img src="src/assets/logo.svg" alt="Spello Logo" className="app-logo" />
          <h1>Spello</h1>
        </div>
        <div className="header-buttons">
          <button 
            className="practice-btn" 
            onClick={onNavigateToPractice}
            disabled={!hasHistory}
            title={!hasHistory ? 'No words to practice yet' : 'Practice your misspelled words'}
          >
            Practice Spelling
          </button>
          <button className="settings-btn" onClick={onNavigateToSettings}>
            Settings
          </button>
        </div>
      </header>

      <main className="main-content">
        <form onSubmit={handleSubmit} className="spell-form">
          <div className="input-group">
            <div className="input-wrapper">
              <input
                type="text"
                value={word}
                onChange={(e) => setWord(e.target.value)}
                placeholder="Enter a word to check spelling..."
                className="word-input"
                disabled={loading}
              />
              {word && (
                <button 
                  type="button"
                  className="clear-input-btn"
                  onClick={() => setWord('')}
                  title="Clear input"
                >
                  ×
                </button>
              )}
            </div>
            <button 
              type="submit" 
              className="submit-btn"
              disabled={loading || !word.trim()}
            >
              {loading ? 'Checking...' : 'Check Spelling'}
            </button>
          </div>
        </form>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {suggestions && (
          <div className="results">
            <div className="result-header">
              <h2>Spelling Suggestions</h2>
              <button 
                className="close-results-btn"
                onClick={handleClearSuggestions}
                title="Close suggestions"
              >
                ×
              </button>
            </div>
            
            {correctedText ? (
              <div className="suggestion-box">
                <div className="original-word">
                  <span className="label">Original:</span>
                  <span className="word">{word}</span>
                </div>
                <div className="corrected-word">
                  <span className="label">Suggested:</span>
                  <span className="word corrected">{correctedText}</span>
                </div>
                <button 
                  className="copy-btn"
                  onClick={handleCopy}
                >
                  {copied ? '✓ Copied!' : 'Copy to Clipboard'}
                </button>
              </div>
            ) : (
              <div className="no-corrections">
                <p>No spelling corrections found. The word appears to be spelled correctly.</p>
              </div>
            )}

          </div>
        )}

        {hasHistory && (
          <div className="history-section">
            <h2>Spelling History</h2>
            <div className="history-columns">
              <div className="history-column">
                <h3>Most Recent</h3>
                <ul className="history-list">
                  {mostRecent.map((item) => (
                    <li 
                      key={item.misspelled} 
                      className="history-item"
                      onClick={() => handleHistoryClick(item)}
                    >
                      <span className="history-misspelled">{item.misspelled}</span>
                      <span className="history-arrow">→</span>
                      <span className="history-corrected">{item.corrected}</span>
                      <span className="history-count">{item.count}×</span>
                      <button 
                        className="history-delete-btn"
                        onClick={(e) => handleDeleteWord(e, item.misspelled)}
                        title="Remove from history"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="history-column">
                <h3>Most Common</h3>
                <ul className="history-list">
                  {mostCommon.map((item) => (
                    <li 
                      key={item.misspelled} 
                      className="history-item"
                      onClick={() => handleHistoryClick(item)}
                    >
                      <span className="history-misspelled">{item.misspelled}</span>
                      <span className="history-arrow">→</span>
                      <span className="history-corrected">{item.corrected}</span>
                      <span className="history-count">{item.count}×</span>
                      <button 
                        className="history-delete-btn"
                        onClick={(e) => handleDeleteWord(e, item.misspelled)}
                        title="Remove from history"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <button 
              className="practice-btn practice-btn-large" 
              onClick={onNavigateToPractice}
              disabled={!hasHistory}
              title={!hasHistory ? 'No words to practice yet' : 'Practice your misspelled words'}
            >
              Practice Spelling
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

