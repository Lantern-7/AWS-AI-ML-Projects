import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

const STAGES = [
  'Searching handbook chunks...',
  'Ranking semantic relevance...',
  'Verifying citations & grounding...',
];

export default function RagLoadingSkeleton() {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % STAGES.length);
    }, 1400);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="loading-card">
      <div className="loading-status">
        <Loader2 className="spinner-icon" />
        <span>{STAGES[stageIdx]}</span>
      </div>
      <div className="skeleton-lines">
        <div className="skeleton-bar long" />
        <div className="skeleton-bar medium" />
        <div className="skeleton-bar short" />
      </div>
    </div>
  );
}