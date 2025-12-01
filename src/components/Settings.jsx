const { useState, useEffect } = React;

function Settings({ onNavigateBack }) {
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadApiKey();
  }, []);

  const loadApiKey = async () => {
    try {
      const key = await window.electronAPI.getApiKey();
      setApiKey(key || '');
    } catch (err) {
      setError('Failed to load API key');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);

    try {
      await window.electronAPI.saveApiKey(apiKey);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError('Failed to save API key');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="settings">
      <header className="header">
        <h1>Settings</h1>
        <button className="back-btn" onClick={onNavigateBack}>
          Back
        </button>
      </header>

      <main className="main-content">
        <div className="settings-content">
          <h2>SerpAPI Configuration</h2>
          <p className="settings-description">
            Enter your SerpAPI API key to use the spelling checker.
            You can get your API key from{' '}
            <a href="https://serpapi.com/dashboard" target="_blank" rel="noopener noreferrer">
              serpapi.com/dashboard
            </a>
          </p>

          <form onSubmit={handleSave} className="settings-form">
            <div className="input-group">
              <label htmlFor="api-key">API Key</label>
              <input
                id="api-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter your SerpAPI API key"
                className="api-key-input"
              />
            </div>

            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            {saved && (
              <div className="success-message">
                API key saved successfully!
              </div>
            )}

            <button 
              type="submit" 
              className="save-btn"
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save API Key'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

