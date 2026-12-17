import React, { useState } from 'react';
import { Sparkles, ArrowRight, Compass } from 'lucide-react';
import { buildAppHref } from '../../config.ts';

const PRESET_QUESTIONS = [
  'Analyze my 10th house, D10 Dashamsha, and running Mahadasha for 2027 career growth.',
  'Check my 7th house, Venus/Jupiter dignity, D9 Navamsha, and Mangal Dosha cancellations for marriage.',
  'Explain what my active Vimshottari Mahadasha and Antardasha are activating right now.',
  'Evaluate Shani Sade-Sati or Saturn transit against my Ashtakavarga SAV/BAV bindus.',
  'Which classical Raja Yogas or Dhana Yogas are strongest in my birth chart?',
];

export const AiPromptLauncher: React.FC = () => {
  const [question, setQuestion] = useState(PRESET_QUESTIONS[0]!);

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const target = buildAppHref({ tab: 'ask', handoff: true, prompt: question.trim() || PRESET_QUESTIONS[0]! });
    window.location.href = target;
  };

  return (
    <div className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <div className="eyebrow">Try Verified AI Kundli Directly</div>
        <h2 className="serif-title" style={{ fontSize: 23, color: 'var(--text-main)', marginTop: 4 }}>
          Ask Your First Question — Launch Straight Into Your Chart Workspace
        </h2>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4, marginBottom: 0 }}>
          Choose a question below or write your own. Google Sign-In protects AI inference cleanly after you enter; free calculators remain open without login.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {PRESET_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setQuestion(q)}
            className="badge"
            style={{
              cursor: 'pointer',
              background: question === q ? 'var(--gold-soft)' : 'var(--bg-well)',
              borderColor: question === q ? 'var(--gold)' : 'var(--border-subtle)',
              color: question === q ? 'var(--gold)' : 'var(--text-secondary)',
              padding: '6px 11px',
              textAlign: 'left',
            }}
          >
            {q}
          </button>
        ))}
      </div>

      <form onSubmit={handleLaunch} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          aria-label="Your AI Kundli question"
          placeholder="Ask about career, marriage, D9 Navamsha, Dashas, or 2027 transits..."
          className="form-input"
          style={{ flex: '1 1 320px' }}
        />
        <button type="submit" className="btn btn-primary" style={{ padding: '11px 18px' }}>
          <Sparkles size={15} /> Ask AI Kundli <ArrowRight size={14} />
        </button>
        <a href="/tools/free-kundli/" className="btn btn-outline" style={{ padding: '10px 16px' }}>
          <Compass size={15} /> Free Kundli First
        </a>
      </form>
    </div>
  );
};
