import { Menu, Plus, Sun, Moon, Database, Download } from 'lucide-react';
import { useChatStore } from '../store/useChatStore';

export default function Header({ health, healthLoading, onNewSearch }) {
  const { theme, toggleTheme, toggleSidebar } = useChatStore();

  return (
    <header className="app-header">
      <div className="header-left">
        <button
          onClick={toggleSidebar}
          aria-label="Toggle topics and history"
          className="icon-btn"
        >
          <Menu className="btn-icon" />
        </button>

        <button
          type="button"
          onClick={onNewSearch}
          className="brand-btn"
          title="Go to homepage"
        >
          <img src="/logo.png" alt="AASTU Logo" className="brand-logo" />
          <div>
            <h1 className="brand-title">AASTU Academic AI Advisor</h1>
            <p className="brand-subtitle">Official Student Handbook RAG Assistant</p>
          </div>
        </button>
      </div>

      <div className="header-actions">
        <div
          title={health?.model ? `Model: ${health.model}` : 'Backend status'}
          className="health-pill"
        >
          <Database className="health-icon" />
          {healthLoading ? (
            <span>Connecting...</span>
          ) : health ? (
            <span>Online</span>
          ) : (
            <span className="status-offline">Offline</span>
          )}
        </div>

        <a
          href="/api/handbook"
          download="AASTU_Student_Academic_Handbook.pdf"
          title="Download Official AASTU Student Handbook (PDF)"
          className="new-btn desktop-only"
        >
          <Download className="btn-icon" />
          <span className="btn-label">Handbook</span>
        </a>

        <button onClick={onNewSearch} className="new-btn desktop-only">
          <Plus className="btn-icon" />
          <span className="btn-label">New Search</span>
        </button>

        <button
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          className="icon-btn"
        >
          {theme === 'dark' ? <Sun className="sun-icon" /> : <Moon className="moon-icon" />}
        </button>
      </div>
    </header>
  );
}