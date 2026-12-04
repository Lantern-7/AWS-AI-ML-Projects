import { ArrowRight } from 'lucide-react';
import ChatComposer from './ChatComposer';

const STARTER_CARDS = [
  {
    title: 'Minimum CGPA',
    question: 'What is the minimum CGPA required for good academic standing?',
  },
  {
    title: 'Dismissal Appeals',
    question: 'How do I appeal an academic dismissal and what is the deadline?',
  },
  {
    title: 'Course Add / Drop',
    question: 'What is the deadline and procedure for adding or dropping a course?',
  },
];

export default function WelcomeHero({ onSelectPrompt, isPending, onCancel }) {
  return (
    <div className="hero-container">
      <img src="/logo.png" alt="AASTU Crest" className="hero-logo" />
      <span className="hero-badge">Official AASTU Handbook AI</span>
      <h2 className="hero-title">How can I help with your academic policies?</h2>
      <p className="hero-subtitle">
        Ask any question about grading, probation, appeals, or campus services. Every answer is
        grounded in the official handbook with page citations.
      </p>

      <ChatComposer
        variant="hero"
        onSend={onSelectPrompt}
        isPending={isPending}
        onCancel={onCancel}
      />

      <p className="starter-label">Frequently asked questions</p>

      <div className="starter-grid">
        {STARTER_CARDS.map((card) => (
          <button
            key={card.title}
            onClick={() => onSelectPrompt(card.question)}
            className="starter-card"
          >
            <div>
              <p className="card-title">{card.title}</p>
              <p className="card-question">{card.question}</p>
            </div>
            <ArrowRight className="card-arrow" />
          </button>
        ))}
      </div>
    </div>
  );
}