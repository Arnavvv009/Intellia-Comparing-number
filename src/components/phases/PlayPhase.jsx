import React, { useState, useEffect } from 'react';
import { QuestionRenderer } from '../quiz/QuestionRenderer';
import { FeedbackOverlay } from '../shared/SharedComponents';
import { questionBank } from '../../data/questionBank';
import { generateSessionQuestions } from '../../utils/shuffle';
import { calcXP } from '../../utils/scoring';

export const PlayPhase = ({ state, dispatch, onComplete }) => {
  const [sessionQuestions, setSessionQuestions] = useState([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [worldCorrect, setWorldCorrect] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [mode, setMode] = useState('map');
  const [lives, setLives] = useState(3);
  const [activeWorld, setActiveWorld] = useState(null);

  useEffect(() => {
    setSessionQuestions(generateSessionQuestions(questionBank));
  }, []);

  const worlds = [
    { title: "Apple Orchard", range: "Questions 1–10", icon: "🍎", questions: 10 },
    { title: "Sticker Studio", range: "Questions 11–20", icon: "⭐", questions: 10 },
    { title: "Toy Town", range: "Questions 21–30", icon: "🧸", questions: 10 },
    { title: "Puppy Park", range: "Questions 31–40", icon: "🐶", questions: 10 },
    { title: "Pencil Palace", range: "Questions 41–50", icon: "✏️", questions: 10 },
    { title: "Group Galaxy", range: "Questions 51–60", icon: "🚀", questions: 10 },
    { title: "Basket Bay", range: "Questions 61–70", icon: "🧺", questions: 10 },
    { title: "Number Nest", range: "Questions 71–80", icon: "🔢", questions: 10 },
    { title: "Rainbow Groups", range: "Questions 81–90", icon: "🌈", questions: 10 },
    { title: "Division Castle", range: "Questions 91–100", icon: "🏰", questions: 10 }
  ];

  const handleSelectWorld = (worldIdx) => {
    dispatch({ type: 'SET_WORLD', payload: worldIdx });
    setCurrentQIndex(worldIdx * 10);
    setWorldCorrect(0);
    setLives(3);
    setActiveWorld(worlds[worldIdx]);
    setMode('quiz');
  };

  const handleAnswer = (answer) => {
    const q = sessionQuestions[currentQIndex];
    if (!q) return;
    const isCorrect = answer === q.correctAnswer;
    const xp = isCorrect ? calcXP(1, 0, state.streak + 1) : 0;

    if (isCorrect) {
      setWorldCorrect(prev => prev + 1);
      dispatch({ type: 'ANSWER_CORRECT', xp });
    } else {
      dispatch({ type: 'ANSWER_INCORRECT' });
      setLives(prev => Math.max(0, prev - 1));
    }

    setFeedback({
      isCorrect,
      text: isCorrect
        ? q.correctSymbol
          ? `${q.numA} ${q.correctSymbol} ${q.numB}`
          : "You got it!"
        : q.correctSymbol
          ? `The correct answer is: ${q.numA} ${q.correctSymbol} ${q.numB}`
          : `The correct answer was: ${q.correctAnswer}`,
      xp
    });
  };

  const handleContinue = () => {
    setFeedback(null);
    const questionInWorld = (currentQIndex % 10) + 1;
    const totalQ = activeWorld?.questions || 10;

    if (lives <= 0) {
      setMode('map');
      return;
    }

    if (questionInWorld >= totalQ) {
      dispatch({ type: 'COMPLETE_WORLD', score: worldCorrect });
      setMode('map');
      if (state.currentWorld === worlds.length - 1 && worldCorrect >= 6) {
        onComplete();
      }
    } else {
      setCurrentQIndex(prev => prev + 1);
    }
  };

  const handleQuitQuiz = () => {
    setFeedback(null);
    setMode('map');
  };

  // Quiz mode
  if (mode === 'quiz' && activeWorld) {
    const questionInWorld = (currentQIndex % 10) + 1;
    const totalQ = activeWorld.questions || 10;
    const percent = Math.round((questionInWorld / totalQ) * 100);
    const streakMultiplier = state.streak >= 5 ? Math.min(state.streak, 10) : state.streak;

    return (
      <div className="quiz-fullscreen">
        {/* Close quiz button */}
        <button className="quiz-close-btn" onClick={handleQuitQuiz}>✕</button>

        {/* World name badge */}
        <div className="world-badge">
          <span className="world-badge-icon">{activeWorld.icon}</span>
          <span className="world-badge-name">{activeWorld.title}</span>
        </div>

        {/* Stats bar */}
        <div className="quiz-stats-bar">
          <div className="stat-item stat-xp">
            <span className="stat-icon">⭐</span>
            <span className="stat-value">{state.xp}</span>
          </div>
          <div className="stat-item stat-hearts">
            {[...Array(3)].map((_, i) => (
              <span key={i} className={`heart ${i < lives ? 'alive' : 'dead'}`}>
                {i < lives ? '❤️' : '🖤'}
              </span>
            ))}
          </div>
          <div className="stat-item stat-streak">
            <span className="stat-icon">🍪</span>
            <span className="stat-value">{streakMultiplier}x</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="quiz-progress-section">
          <div className="quiz-progress-labels">
            <span>Question {questionInWorld}/{totalQ}</span>
            <span>{percent}%</span>
          </div>
          <div className="quiz-progress-track">
            <div className="quiz-progress-fill" style={{ width: `${percent}%` }} />
          </div>
        </div>

        {/* Question card */}
        <div className="quiz-question-card">
          {sessionQuestions[currentQIndex] && (
            <QuestionRenderer
              question={sessionQuestions[currentQIndex]}
              onAnswer={handleAnswer}
            />
          )}
        </div>

        {/* XP indicator top right */}
        {state.streak >= 2 && (
          <div className="xp-floating-badge">+{calcXP(1, 0, state.streak)} XP</div>
        )}

        {/* Feedback overlay */}
        {feedback && (
          <FeedbackOverlay
            isCorrect={feedback.isCorrect}
            text={feedback.text}
            xp={feedback.xp}
            onContinue={handleContinue}
          />
        )}
      </div>
    );
  }

  // Map mode
  return (
    <div className="phase-container play-phase">
      <div className="practice-header">
        <h2 className="practice-title">
          <span className="practice-title-icon">🎮</span> Practice — Choose Your World!
        </h2>
        <p className="practice-subtitle">
          Answer questions in each world. Earn stars and XP!
        </p>
      </div>

      <div className="worlds-container">
        {worlds.map((w, i) => {
          const score = state.worldScores[i];
          const isUnlocked = i === 0 || (state.worldScores[i - 1] !== null && state.worldScores[i - 1] >= 6);
          return (
            <div
              key={i}
              className={`world-card ${isUnlocked ? 'active' : 'locked'}`}
              onClick={() => isUnlocked && handleSelectWorld(i)}
            >
              {!isUnlocked && <div className="card-lock-badge">🔒</div>}
              
              <div className="world-icon">{w.icon}</div>
              <div className="world-name">{w.title}</div>
              <div className="world-range">{w.range}</div>
              
              {score !== null && (
                <div className="world-stars-display">
                  {"⭐".repeat(score >= 9 ? 3 : score >= 7 ? 2 : score >= 6 ? 1 : 0)}
                </div>
              )}
              
              {isUnlocked && (
                <button className="play-btn" onClick={(e) => { e.stopPropagation(); handleSelectWorld(i); }}>
                  ► PRACTICE
                </button>
              )}
            </div>
          );
        })}
      </div>

      <button className="nav-btn" onClick={onComplete} style={{ marginTop: '8px' }}>
        Finish Journey →
      </button>
    </div>
  );
};
