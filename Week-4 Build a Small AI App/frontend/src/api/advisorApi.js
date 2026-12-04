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