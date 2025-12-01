const { useState, useEffect } = React;

function App() {
  const [currentView, setCurrentView] = useState('spellchecker');
  const [wordHistory, setWordHistory] = useState({});

  // Fetch word history from electron
  const fetchWordHistory = async () => {
    try {
      if (window.electronAPI && window.electronAPI.getWordHistory) {
        const history = await window.electronAPI.getWordHistory();
        setWordHistory(history);
      }
    } catch (err) {
      console.error('Error fetching word history:', err);
    }
  };

  // Fetch history on mount
  useEffect(() => {
    fetchWordHistory();
  }, []);

  return (
    <div className="app">
      {currentView === 'spellchecker' && (
        <SpellChecker 
          wordHistory={wordHistory}
          onWordHistoryChange={fetchWordHistory}
          onNavigateToSettings={() => setCurrentView('settings')}
          onNavigateToPractice={() => setCurrentView('practice')}
        />
      )}
      {currentView === 'settings' && (
        <Settings onNavigateBack={() => setCurrentView('spellchecker')} />
      )}
      {currentView === 'practice' && (
        <PracticeSpelling 
          wordHistory={wordHistory}
          onNavigateBack={() => setCurrentView('spellchecker')} 
        />
      )}
    </div>
  );
}

ReactDOM.render(<App />, document.getElementById('root'));

