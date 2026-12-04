"""
AASTU Academic AI Advisor - Application Server & CLI.
Provides both a browser-based single-page web UI (with AASTU branding & logo)
and an interactive terminal mode.
"""

import os
import sys
import json
import argparse
import mimetypes
import webbrowser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from typing import List, Dict, Any

# Define base paths cleanly at module level
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(CURRENT_DIR)

# Add both to sys.path so src/ is always discoverable
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from src.vector_store import SimpleVectorStore
from src.rag_engine import RAGEngine, RAGResponse


def seed_knowledge_base(store: SimpleVectorStore) -> None:
    """Loads cached embeddings or seeds core handbook chapters."""
    cache_candidates = [
        os.path.join(CURRENT_DIR, "src", "vector_cache", "handbook_embeddings.json"),
        os.path.join(PARENT_DIR, "src", "vector_cache", "handbook_embeddings.json"),
        os.path.join(CURRENT_DIR, "vector_cache", "handbook_embeddings.json"),
    ]
    cache_path = next((p for p in cache_candidates if os.path.exists(p)), cache_candidates[0])

    if store.load_cache(cache_path):
        return

    print("No existing vector cache found. Seeding initial handbook knowledge...")
    sample_handbook_chunks = [
        {
            "chunk_id": "chunk_policy_1",
            "page_number": 42,
            "source": "AASTU Handbook",
            "text": "Academic Standing: A student must maintain a minimum Cumulative Grade Point Average (CGPA) of 2.00 to remain in good standing. Failure to do so leads to academic probation."
        },
        {
            "chunk_id": "chunk_policy_2",
            "page_number": 45,
            "source": "AASTU Handbook",
            "text": "Dismissal and Appeals: A student subject to academic dismissal may submit an appeal letter to the Academic Standards Committee within 10 working days of grade announcement."
        },
        {
            "chunk_id": "chunk_library_1",
            "page_number": 88,
            "source": "AASTU Handbook",
            "text": "Library Services: The university library opens at 8:00 AM and closes at 10:00 PM on weekdays. Valid student ID card is mandatory for entry."
        },
        {
            "chunk_id": "chunk_sports_1",
            "page_number": 115,
            "source": "AASTU Handbook",
            "text": "Campus Recreation: The university gymnasium and sports fields are open for all registered undergraduate students during scheduled athletic hours."
        }
    ]
    store.add_chunks(sample_handbook_chunks)
    store.save_cache(cache_path)


# ==========================================
# 1. Web Server Handler
# ==========================================
class RAGHTTPRequestHandler(SimpleHTTPRequestHandler):
    engine: RAGEngine = None

    def _get_web_dir(self) -> str:
        candidates = [
            os.path.join(CURRENT_DIR, "web", "dist"),
            os.path.join(PARENT_DIR, "web", "dist"),
            os.path.join(CURRENT_DIR, "web"),
            os.path.join(PARENT_DIR, "web"),
        ]
        for d in candidates:
            if os.path.exists(os.path.join(d, "index.html")):
                return d
        return CURRENT_DIR

    def _serve_file(self, file_path: str, content_type: str = None) -> None:
        if not content_type:
            content_type, _ = mimetypes.guess_type(file_path)
            content_type = content_type or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.end_headers()
        with open(file_path, "rb") as f:
            self.wfile.write(f.read())

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        """Serves /api/health, static React assets, logo.png, and index.html."""
        clean_path = self.path.split("?", 1)[0]

        if clean_path == "/api/health":
            self._send_json({
                "status": "ok",
                "chunk_count": len(self.engine.vector_store.entries),
                "model": self.engine.model_name,
            })
            return

        if clean_path == "/api/handbook":
            for pdf_path in [
                os.path.join(CURRENT_DIR, "Data", "AASTU Student Academic Handbook.pdf"),
                os.path.join(PARENT_DIR, "Data", "AASTU Student Academic Handbook.pdf"),
            ]:
                if os.path.isfile(pdf_path):
                    self.send_response(200)
                    self.send_header("Content-Type", "application/pdf")
                    self.send_header(
                        "Content-Disposition",
                        'attachment; filename="AASTU_Student_Academic_Handbook.pdf"',
                    )
                    self.send_header("Content-Length", str(os.path.getsize(pdf_path)))
                    self.end_headers()
                    with open(pdf_path, "rb") as f:
                        self.wfile.write(f.read())
                    return
            self.send_error(404, "Handbook PDF not found")
            return

        web_dir = self._get_web_dir()

        # Serve logo / favicon
        if clean_path in ["/logo.png", "/favicon.ico"]:
            for logo_path in [
                os.path.join(web_dir, "logo.png"),
                os.path.join(CURRENT_DIR, "web", "logo.png"),
            ]:
                if os.path.exists(logo_path):
                    self._serve_file(logo_path, "image/png")
                    return

        # Serve built static files (e.g. /assets/...) safely
        if clean_path != "/":
            rel_path = clean_path.lstrip("/")
            candidate = os.path.abspath(os.path.join(web_dir, rel_path))
            if candidate.startswith(os.path.abspath(web_dir)) and os.path.isfile(candidate):
                self._serve_file(candidate)
                return

        # Default / SPA fallback -> index.html
        html_path = os.path.join(web_dir, "index.html")
        if os.path.exists(html_path):
            self._serve_file(html_path, "text/html; charset=utf-8")
            return

        self.send_error(404, "Not Found")

    def do_POST(self):
        """API Endpoints: /api/query and /api/query/stream."""
        if self.path not in ["/api/query", "/api/query/stream"]:
            self.send_error(404, "Endpoint Not Found")
            return

        content_length = int(self.headers.get("Content-Length", 0))
        post_body = self.rfile.read(content_length)

        try:
            data = json.loads(post_body.decode("utf-8"))
            question = data.get("question", "").strip()
            history = data.get("history", [])

            if not question:
                self._send_json({"error": "Empty question provided"}, status=400)
                return

            if self.path == "/api/query/stream":
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "close")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.close_connection = True

                for event in self.engine.stream_query(question, top_k=5, history=history):
                    payload = f"data: {json.dumps(event)}\n\n".encode("utf-8")
                    self.wfile.write(payload)
                    self.wfile.flush()
                return

            # Non-streaming fallback endpoint
            response: RAGResponse = self.engine.query(question, top_k=5, history=history)
            self._send_json(response.model_dump())

        except (BrokenPipeError, ConnectionResetError):
            # Client cancelled / disconnected mid-stream
            return
        except Exception as e:
            if self.path == "/api/query/stream":
                try:
                    err_payload = f"data: {json.dumps({'type': 'error', 'error': str(e)})}\n\n".encode("utf-8")
                    self.wfile.write(err_payload)
                    self.wfile.flush()
                except Exception:
                    pass
            else:
                self._send_json({"error": str(e)}, status=500)

    def _send_json(self, payload: Dict[str, Any], status: int = 200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps(payload).encode("utf-8"))


def run_web(engine: RAGEngine, port: int = None) -> None:
    """Launches the HTTP web server and binds to public host for deployment."""
    # Read PORT from cloud environment (Render/AWS) or default to 8000
    server_port = port or int(os.environ.get("PORT", 8000))
    host = "0.0.0.0"  # Allows incoming traffic from the internet

    RAGHTTPRequestHandler.engine = engine
    server_address = (host, server_port)
    httpd = ThreadingHTTPServer(server_address, RAGHTTPRequestHandler)

    url = f"http://localhost:{server_port}"
    print("=" * 65)
    print(f"  AASTU ACADEMIC AI ADVISOR - SERVER ONLINE")
    print(f"  Listening on: {host}:{server_port}")
    print("=" * 65)

    # Only open browser if running locally on desktop
    if "PORT" not in os.environ:
        webbrowser.open(url)

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        httpd.server_close()
        print("Server stopped cleanly.")


# ==========================================
# 2. Terminal Interactive CLI Mode
# ==========================================
def run_cli(engine: RAGEngine) -> None:
    """Runs interactive terminal chat mode."""
    print("=" * 65)
    print("  AASTU ACADEMIC AI ADVISOR - INTERACTIVE TERMINAL CHAT")
    print("  Type your question and press Enter. Type 'exit' to quit.")
    print("=" * 65)

    while True:
        try:
            question = input("\nStudent > ").strip()
            if not question:
                continue
            if question.lower() in ["exit", "quit", "q"]:
                print("Goodbye!")
                break

            print("Thinking and verifying sources...")
            response: RAGResponse = engine.query(question, top_k=3)

            print(f"\nAI Advisor: {response.answer}")
            print(f"Confidence: {response.confidence_score * 100:.0f}% | Grounded: {response.is_grounded}")
            if response.citations:
                print("Citations:")
                for c in response.citations:
                    print(f"  - {c.source} (Page {c.page_number}) [{c.chunk_id}]")

        except KeyboardInterrupt:
            print("\nExiting chat...")
            break


# ==========================================
# Main Entry Point
# ==========================================
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="AASTU Student Academic Advisor RAG App")
    parser.add_argument("--cli", action="store_true", help="Run in terminal CLI mode instead of launching web UI")
    parser.add_argument("--port", type=int, default=8000, help="Web server port (default: 8000)")
    args = parser.parse_args()

    store = SimpleVectorStore()
    seed_knowledge_base(store)
    engine = RAGEngine(vector_store=store)

    if args.cli:
        run_cli(engine)
    else:
        run_web(engine, port=args.port)