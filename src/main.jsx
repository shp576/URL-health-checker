import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import './styles.css';

function App() {
  const [urlText, setUrlText] = useState('https://example.com\nhttps://github.com');
  const [results, setResults] = useState([]);
  const [history, setHistory] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const urls = useMemo(
    () => urlText.split('\n').map((url) => url.trim()).filter(Boolean),
    [urlText]
  );

  async function loadDashboardData() {
    const [historyResponse, metricsResponse] = await Promise.all([
      axios.get('/api/history'),
      axios.get('/api/metrics'),
    ]);

    setHistory(historyResponse.data.history);
    setMetrics(metricsResponse.data.metrics);
  }

  async function handleCheck(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await axios.post('/api/check', { urls });
      setResults(response.data.results);
      await loadDashboardData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to check URLs right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboardData().catch(() => setError('Unable to load saved checks.'));
  }, []);

  return (
    <main className="page-shell">
      <section className="hero card">
        <div>
          <p className="eyebrow">URL Health Monitor</p>
          <h1>Monitor uptime, latency, and HTTP health in one simple dashboard.</h1>
          <p className="hero-copy">
            Enter one URL per line, run a check, and every result is saved for history and metrics.
          </p>
        </div>
        <div className="hero-stats">
          <MetricTile label="Tracked URLs" value={metrics.length} />
          <MetricTile label="Saved checks" value={history.length} />
        </div>
      </section>

      <section className="grid two-columns">
        <form className="card checker" onSubmit={handleCheck}>
          <div className="section-heading">
            <h2>Check URLs</h2>
            <span>{urls.length} queued</span>
          </div>
          <textarea
            value={urlText}
            onChange={(event) => setUrlText(event.target.value)}
            placeholder="https://example.com"
            rows="8"
          />
          {error && <div className="error-box">{error}</div>}
          <button type="submit" disabled={loading || urls.length === 0}>
            {loading ? 'Checking...' : 'Run health check'}
          </button>
        </form>

        <section className="card">
          <div className="section-heading">
            <h2>Latest Results</h2>
            <span>{results.length || 'No'} results</span>
          </div>
          <div className="stack">
            {results.length === 0 ? (
              <EmptyState text="Run a check to see live results here." />
            ) : (
              results.map((result) => <ResultRow key={result.id} item={result} />)
            )}
          </div>
        </section>
      </section>

      <section className="card">
        <div className="section-heading">
          <h2>URL Metrics</h2>
          <span>Uptime and average response time</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>URL</th>
                <th>Uptime</th>
                <th>Avg response</th>
                <th>Total checks</th>
                <th>Last checked</th>
              </tr>
            </thead>
            <tbody>
              {metrics.length === 0 ? (
                <tr><td colSpan="5"><EmptyState text="No metrics yet." /></td></tr>
              ) : (
                metrics.map((item) => (
                  <tr key={item.url}>
                    <td className="url-cell">{item.url}</td>
                    <td>{item.uptimePercent}%</td>
                    <td>{item.averageResponseTimeMs} ms</td>
                    <td>{item.totalChecks}</td>
                    <td>{formatDate(item.lastCheckedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="section-heading">
          <h2>History</h2>
          <span>Last 100 checks</span>
        </div>
        <div className="history-list">
          {history.length === 0 ? (
            <EmptyState text="Saved checks will appear here." />
          ) : (
            history.map((item) => <ResultRow key={item.id} item={item} compact />)
          )}
        </div>
      </section>
    </main>
  );
}

function MetricTile({ label, value }) {
  return (
    <div className="metric-tile">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function ResultRow({ item, compact = false }) {
  return (
    <article className={`result-row ${compact ? 'compact' : ''}`}>
      <div>
        <div className="result-title">
          <span className={`status-dot ${item.status.toLowerCase()}`}></span>
          <strong>{item.status}</strong>
          <span className="url-text">{item.url}</span>
        </div>
        {item.errorMessage && <p className="error-text">{item.errorMessage}</p>}
      </div>
      <div className="result-meta">
        <span>{item.responseTimeMs ?? '-'} ms</span>
        <span>HTTP {item.httpStatusCode ?? '-'}</span>
        <span>{formatDate(item.checkedAt)}</span>
      </div>
    </article>
  );
}

function EmptyState({ text }) {
  return <p className="empty-state">{text}</p>;
}

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString();
}

createRoot(document.getElementById('root')).render(<App />);
