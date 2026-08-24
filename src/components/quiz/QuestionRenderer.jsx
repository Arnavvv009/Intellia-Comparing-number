import React, { useEffect } from 'react';
import { Base10Blocks, PlaceValueChart } from '../shared/SharedComponents';
import { speak } from '../../utils/audio';

export const QuestionRenderer = ({ question, onAnswer }) => {
  const { type, visual, numA, numB, questionText, options } = question;

  useEffect(() => {
    if (questionText) {
      speak(questionText, true, 'question');
    }
  }, [questionText]);

  return (
    <div className="question-renderer">
      <div className="question-text-display">
        {questionText}
        <button
          type="button"
          className="audio-repeat-btn"
          onClick={() => speak(questionText, true, 'question')}
          title="Listen to question"
          aria-label="Listen to question"
        >
          🔊
        </button>
      </div>

      <div className="visual-display">
        {visual === 'blocks' && (
          <div className="visual-row">
            <Base10Blocks number={numA} label="A" />
            <div className="sym-box">?</div>
            <Base10Blocks number={numB} label="B" />
          </div>
        )}
        {visual === 'chart' && (
          <div className="visual-row">
            <PlaceValueChart number={numA} />
            <div className="sym-box">?</div>
            <PlaceValueChart number={numB} />
          </div>
        )}
        {visual === 'sentence' && (
          <div className="visual-row sentence">
            <span className="val">{numA ?? ""}</span>
            <span className="sym-box">?</span>
            <span className="val">{numB ?? ""}</span>
          </div>
        )}
        {visual === 'picture' && (
          <div className="visual-row picture">
            <div className="pic-item">📦 {numA}</div>
            <div className="sym-box">?</div>
            <div className="pic-item">📦 {numB}</div>
          </div>
        )}
      </div>

      {/* 2x2 Option Grid */}
      <div className="options-grid-2x2">
        {options.map((opt, i) => (
          <button
            key={i}
            className="option-card"
            onClick={() => onAnswer(opt)}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
};
