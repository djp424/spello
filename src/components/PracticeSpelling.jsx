const { useState, useEffect, useMemo } = React;

function PracticeSpelling({ wordHistory, onNavigateBack }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [feedback, setFeedback] = useState(null); // 'correct', 'incorrect', or null
  const [isComplete, setIsComplete] = useState(false);

  // Shuffle the words once when component mounts
  const shuffledWords = useMemo(() => {
    const words = Object.values(wordHistory);
    // Fisher-Yates shuffle
    const shuffled = [...words];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, []);

  const currentWord = shuffledWords[currentIndex];
  const totalWords = shuffledWords.length;
  const requiredAttempts = 3;

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInputValue(value);
    setFeedback(null); // Clear feedback while typing
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!currentWord || !inputValue.trim()) return;

    const isCorrect = inputValue.trim().toLowerCase() === currentWord.corrected.toLowerCase();

    if (isCorrect) {
      setFeedback('correct');
      const newAttempts = correctAttempts + 1;
      setCorrectAttempts(newAttempts);
      setInputValue('');

      // Check if we've completed 3 correct attempts for this word
      if (newAttempts >= requiredAttempts) {
        // Move to next word after a brief delay
        setTimeout(() => {
          if (currentIndex + 1 >= totalWords) {
            // All words complete!
            setIsComplete(true);
          } else {
            setCurrentIndex(currentIndex + 1);
            setCorrectAttempts(0);
            setFeedback(null);
          }
        }, 600);
      }
    } else {
      setFeedback('incorrect');
      // Reset attempts on incorrect answer
      setCorrectAttempts(0);
      setInputValue('');
    }
  };

  // Render completion screen
  if (isComplete) {
    return (
      <div className="practice-spelling">
        <header className="header">
          <h1>Practice Complete!</h1>
          <button className="back-btn" onClick={onNavigateBack}>
            Done
          </button>
        </header>

        <main className="main-content">
          <div className="practice-complete">
            <div className="complete-icon">&#10003;</div>
            <h2>Great Job!</h2>
            <p>You've practiced all {totalWords} word{totalWords !== 1 ? 's' : ''} successfully.</p>
            <button className="practice-done-btn" onClick={onNavigateBack}>
              Back to Spello
            </button>
          </div>
        </main>
      </div>
    );
  }

  // No words to practice (shouldn't happen but handle gracefully)
  if (!currentWord) {
    return (
      <div className="practice-spelling">
        <header className="header">
          <h1>Practice Spelling</h1>
          <button className="back-btn" onClick={onNavigateBack}>
            Back
          </button>
        </header>

        <main className="main-content">
          <div className="practice-empty">
            <p>No words to practice. Start spell checking some words first!</p>
            <button className="back-btn" onClick={onNavigateBack}>
              Back to Spello
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="practice-spelling">
      <header className="header">
        <h1>Practice Spelling</h1>
        <button className="back-btn" onClick={onNavigateBack}>
          Exit
        </button>
      </header>

      <main className="main-content">
        <div className="practice-card">
          {/* Progress indicator */}
          <div className="practice-progress">
            <span className="progress-text">Word {currentIndex + 1} of {totalWords}</span>
          </div>

          {/* Word prompt */}
          <div className="practice-prompt">
            <div className="correct-word">{currentWord.corrected}</div>
            <p className="incorrect-label">Incorrect spelling: <span className="incorrect-word">{currentWord.misspelled}</span></p>
          </div>

          {/* Attempt progress */}
          <div className="attempt-progress">
            <span className="attempt-label">Correct attempts:</span>
            <div className="attempt-dots">
              {[...Array(requiredAttempts)].map((_, i) => (
                <span 
                  key={i} 
                  className={`attempt-dot ${i < correctAttempts ? 'filled' : ''} ${i === correctAttempts && feedback === 'correct' ? 'animate' : ''}`}
                />
              ))}
            </div>
            <span className="attempt-count">{correctAttempts}/{requiredAttempts}</span>
          </div>

          {/* Input form */}
          <form onSubmit={handleSubmit} className="practice-form">
            <input
              type="text"
              value={inputValue}
              onChange={handleInputChange}
              placeholder="Type the correct spelling..."
              className={`practice-input ${feedback === 'correct' ? 'input-correct' : ''} ${feedback === 'incorrect' ? 'input-incorrect' : ''}`}
              autoFocus
              autoComplete="off"
              autoCapitalize="off"
              spellCheck="false"
            />
            <button type="submit" className="practice-submit-btn" disabled={!inputValue.trim()}>
              Check
            </button>
          </form>

          {/* Feedback message */}
          {feedback && (
            <div className={`practice-feedback ${feedback}`}>
              {feedback === 'correct' ? (
                <span>Correct! {correctAttempts < requiredAttempts ? `${requiredAttempts - correctAttempts} more to go.` : 'Moving to next word...'}</span>
              ) : (
                <span>Not quite. Try again!</span>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}


