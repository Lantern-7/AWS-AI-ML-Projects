/**
 * Fetches backend health and loaded knowledge-base stats.
 * @returns {Promise<{status: string, chunk_count: number, model: string}>}
 */
export async function fetchHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return res.json();
}

/**
 * Sends a student question to the RAG backend.
 * Supports AbortSignal so the user can cancel an in-flight request.
 *
 * @param {{ question: string, signal?: AbortSignal }} params
 * @returns {Promise<{
 *   answer: string,
 *   citations: Array<{chunk_id: string, page_number: number, source: string}>,
 *   confidence_score: number,
 *   is_grounded: boolean,
 *   retrieved_chunks: Array<{chunk_id: string, page_number: number, source: string, text: string, similarity_score: number}>
 * }>}
 */
export async function queryAdvisor({ question, history = [], signal }) {
  const res = await fetch('/api/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history }),
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Server error (${res.status})`);
  }
  return data;
}

/**
 * Streams a student question from POST /api/query/stream using SSE.
 */
export async function streamAdvisor({ question, history = [], signal, onEvent }) {
  const res = await fetch('/api/query/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history }),
    signal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Server error (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const block of events) {
      for (const line of block.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        const event = JSON.parse(jsonStr);
        if (event.type === 'error') {
          throw new Error(event.error || 'Streaming failed');
        }
        onEvent(event);
        if (event.type === 'done') {
          reader.cancel().catch(() => {});
          return;
        }
      }
    }
  }
}