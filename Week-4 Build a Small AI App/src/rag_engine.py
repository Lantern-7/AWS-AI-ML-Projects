"""
RAG Engine: Retrieve -> Augment -> Generate with Structured Pydantic Validation.
Loads system prompts from file, calls Gemini API, and validates outputs against
a strict Pydantic schema with automated repair retries.
"""

import os
import json
import urllib.request
import urllib.error
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field, ValidationError

# Import our previously built vector store
try:
    from src.vector_store import SimpleVectorStore, get_gemini_api_key
except ImportError:
    # Allows running directly when inside src/ or in Colab
    from vector_store import SimpleVectorStore, get_gemini_api_key


# ==========================================
# 1. Pydantic Models for Structured Output
# ==========================================
class Citation(BaseModel):
    chunk_id: str = Field(description="Unique ID of the source chunk")
    page_number: int = Field(description="Page number from the official handbook")
    source: str = Field(default="AASTU Handbook", description="Document source name")


class RetrievedChunk(BaseModel):
    chunk_id: str
    page_number: int
    source: str = "AASTU Handbook"
    text: str
    similarity_score: float


class RAGResponse(BaseModel):
    answer: str = Field(description="Direct, factual answer to the question")
    citations: List[Citation] = Field(default_factory=list, description="List of source citations")
    confidence_score: float = Field(ge=0.0, le=1.0, description="Confidence score between 0.0 and 1.0")
    is_grounded: bool = Field(description="True if the answer is directly supported by evidence")
    retrieved_chunks: List[RetrievedChunk] = Field(default_factory=list, description="Retrieved source chunks")
    rewritten_query: Optional[str] = Field(default=None, description="Standalone query rewritten from chat history")


# ==========================================
# 2. Complete RAG Engine Class
# ==========================================
class RAGEngine:
    def __init__(self, vector_store: SimpleVectorStore, prompt_path: Optional[str] = None):
        self.vector_store = vector_store
        self.api_key = vector_store.api_key
        self.model_name = "gemini-flash-lite-latest"
        self.prompt_template = self._load_prompt_template(prompt_path)

    def _load_prompt_template(self, prompt_path: Optional[str]) -> str:
        """Loads prompt from file as required by Slide 13."""
        candidates = [
            prompt_path,
            os.path.join("prompts", "system_prompt.txt"),
            os.path.join("..", "prompts", "system_prompt.txt"),
            "/content/prompts/system_prompt.txt",
            "/content/system_prompt.txt",
        ]
        for p in candidates:
            if p and os.path.exists(p):
                with open(p, "r", encoding="utf-8") as f:
                    return f.read()

        # Fallback default if file is missing
        return (
            "You are an academic advisor. Answer using ONLY the context.\n"
            "Output JSON: {\"answer\": string, \"citations\": [{\"chunk_id\": string, \"page_number\": int}], "
            "\"confidence_score\": float, \"is_grounded\": bool}\n\n"
            "CONTEXT:\n{context}\n\nQUESTION:\n{question}"
        )

    def _call_gemini(self, prompt: str) -> str:
        """Calls Gemini API requesting JSON structured output."""
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_name}:generateContent?key={self.api_key}"
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.2  # Low temperature for factual, deterministic answers
            }
        }
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})

        with urllib.request.urlopen(req) as resp:
            raw_response = json.loads(resp.read().decode("utf-8"))
            return raw_response["candidates"][0]["content"]["parts"][0]["text"].strip()

    def rewrite_query(self, question: str, history: Optional[List[Dict[str, str]]] = None) -> str:
        """
        Rewrites a follow-up question into a standalone search query using
        the recent conversation history. Returns original question if no history.
        """
        if not history:
            return question

        recent_turns = history[-6:]
        history_lines = []
        for turn in recent_turns:
            role_label = "Student" if turn.get("role") == "user" else "Advisor"
            text = (turn.get("text") or "").strip()
            if text:
                history_lines.append(f"{role_label}: {text[:400]}")

        if not history_lines:
            return question

        rewrite_prompt = (
            "Rewrite the student's latest follow-up question into a clear, standalone search query "
            "for the AASTU Student Academic Handbook. Resolve pronouns like 'it', 'that', or 'this' "
            "using the conversation history. If the question is already standalone, return it EXACTLY unchanged. "
            "NEVER shorten a complete question into a fragment; preserve all nouns, rules, and conditions. "
            "Output ONLY the rewritten question text, nothing else.\n\n"
            "CONVERSATION HISTORY:\n"
            + "\n".join(history_lines)
            + f"\n\nLATEST QUESTION:\n{question}\n\nSTANDALONE QUESTION:"
        )

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_name}:generateContent?key={self.api_key}"
        )
        payload = {
            "contents": [{"parts": [{"text": rewrite_prompt}]}],
            "generationConfig": {"temperature": 0.0, "maxOutputTokens": 150},
        }
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})

        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
                rewritten = raw["candidates"][0]["content"]["parts"][0]["text"].strip()
                # Guard against truncated or overly shortened rewrites
                if not rewritten or len(rewritten.split()) < 4:
                    return question
                if len(question.split()) >= 6 and len(rewritten) < len(question) * 0.6:
                    return question
                return rewritten
        except Exception:
            return question

    def query(
        self,
        question: str,
        top_k: int = 3,
        max_repair_attempts: int = 2,
        history: Optional[List[Dict[str, str]]] = None,
    ) -> RAGResponse:
        """
        Executes the full RAG pipeline:
        Rewrite (if follow-up) -> Retrieve -> Augment -> Generate -> Pydantic Validation & Repair Loop.
        """
        standalone_question = self.rewrite_query(question, history)

        # Step 1: RETRIEVE
        retrieved_chunks = self.vector_store.search(standalone_question, top_k=top_k)

        # Step 2: AUGMENT
        context_parts = []
        for c in retrieved_chunks:
            context_parts.append(
                f"[Chunk: {c['chunk_id']} | Page: {c['page_number']}]\n{c['text']}"
            )
        context_str = "\n\n".join(context_parts)

        # Use .replace() so it doesn't conflict with JSON braces in the prompt
        full_prompt = (
            self.prompt_template
            .replace("{context}", context_str)
            .replace("{question}", standalone_question)
        )

        # Step 3 & 4: GENERATE with VALIDATION & REPAIR LOOP (Slide 6 & 13)
        current_prompt = full_prompt
        for attempt in range(max_repair_attempts + 1):
            raw_json = self._call_gemini(current_prompt)
            try:
                # Validate with Pydantic
                validated_response = RAGResponse.model_validate_json(raw_json)
                validated_response.retrieved_chunks = [
                    RetrievedChunk(**c) for c in retrieved_chunks
                ]
                if standalone_question.strip().lower() != question.strip().lower():
                    validated_response.rewritten_query = standalone_question
                return validated_response
            except ValidationError as err:
                if attempt < max_repair_attempts:
                    print(f"[Repair Loop] Validation failed on attempt {attempt + 1}. Retrying with error...")
                    current_prompt = (
                        f"{full_prompt}\n\n"
                        f"CRITICAL ERROR: Your previous response violated the schema:\n{err}\n"
                        f"Please fix and output ONLY valid JSON."
                    )
                else:
                    raise RuntimeError(f"RAG output failed validation after {max_repair_attempts} retries: {err}")

    def stream_query(
        self,
        question: str,
        top_k: int = 5,
        history: Optional[List[Dict[str, str]]] = None,
    ):
        """
        Streaming RAG pipeline yielding SSE-ready event dicts:
        - {"type": "meta", "rewritten_query": ...}
        - {"type": "token", "text": ...}
        - {"type": "done", "citations": ..., "confidence_score": ..., "is_grounded": ..., "retrieved_chunks": ...}
        """
        standalone_question = self.rewrite_query(question, history)
        rewritten = (
            standalone_question
            if standalone_question.strip().lower() != question.strip().lower()
            else None
        )
        if rewritten:
            yield {"type": "meta", "rewritten_query": rewritten}

        retrieved_chunks = self.vector_store.search(standalone_question, top_k=top_k)

        context_parts = [
            f"[Page: {c['page_number']}]\n{c['text']}"
            for c in retrieved_chunks
        ]
        context_str = "\n\n".join(context_parts)

        is_first_turn = not history
        greeting_rule = (
            "You may include a brief, warm one-sentence greeting at the start since this is the first message."
            if is_first_turn
            else "Do NOT greet the student or re-introduce yourself (never say 'Greetings!' or 'As the official Senior Academic Advisor AI...'). Start directly with the answer."
        )

        stream_prompt = (
            "You are the official Senior Academic Advisor AI for Addis Ababa Science and Technology University (AASTU).\n"
            f"{greeting_rule}\n"
            "Answer the student's question clearly using clean Markdown (bold headings, bullet points, or tables where helpful) "
            "strictly grounded in the handbook excerpts below.\n"
            "Do NOT output JSON, and do NOT include internal chunk IDs (like chunk_61). "
            "If the answer is not in the excerpts, state: \"I cannot find this specific detail in the official AASTU handbook.\"\n\n"
            f"CONTEXT EXCERPTS:\n{context_str}\n\nSTUDENT QUESTION:\n{standalone_question}"
        )

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_name}:streamGenerateContent?alt=sse&key={self.api_key}"
        )
        payload = {
            "contents": [{"parts": [{"text": stream_prompt}]}],
            "generationConfig": {"temperature": 0.2},
        }
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})

        full_answer_parts = []
        with urllib.request.urlopen(req, timeout=60) as resp:
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="ignore").strip()
                if not line.startswith("data:"):
                    continue
                json_str = line[5:].strip()
                if not json_str or json_str == "[DONE]":
                    continue
                try:
                    chunk_data = json.loads(json_str)
                    parts = chunk_data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
                    for part in parts:
                        text = part.get("text", "")
                        if text:
                            full_answer_parts.append(text)
                            yield {"type": "token", "text": text}
                except Exception:
                    continue

        full_answer = "".join(full_answer_parts).strip()
        not_found = "cannot find this specific detail" in full_answer.lower()
        top_score = retrieved_chunks[0]["similarity_score"] if retrieved_chunks else 0.0
        confidence = 0.25 if not_found else round(min(0.98, max(0.65, top_score + 0.15)), 2)

        citations = []
        followups = []
        if not not_found:
            citations = [
                {
                    "chunk_id": c["chunk_id"],
                    "page_number": c["page_number"],
                    "source": c.get("source", "AASTU Handbook"),
                }
                for c in retrieved_chunks[:3]
            ]
            followups = self._generate_followups(standalone_question, full_answer, context_str)

        yield {
            "type": "done",
            "citations": citations,
            "confidence_score": confidence,
            "is_grounded": not not_found,
            "retrieved_chunks": retrieved_chunks,
            "rewritten_query": rewritten,
            "followups": followups,
        }

    def _generate_followups(self, question: str, answer: str, context_str: str) -> List[str]:
        """Generates 2-3 short follow-up questions grounded in the retrieved handbook context."""
        prompt = (
            "Based on the AASTU handbook excerpts and the answer just given, suggest 3 short, natural "
            "follow-up questions a student might ask next. Only suggest questions answerable from the excerpts. "
            "Output ONLY a JSON array of 3 strings, e.g. [\"Question 1?\", \"Question 2?\", \"Question 3?\"].\n\n"
            f"QUESTION: {question}\n\nANSWER: {answer[:600]}\n\nEXCERPTS:\n{context_str[:2000]}"
        )
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_name}:generateContent?key={self.api_key}"
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.3,
            },
        }
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})

        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
                text = raw["candidates"][0]["content"]["parts"][0]["text"].strip()
                items = json.loads(text)
                if isinstance(items, list):
                    return [str(q).strip() for q in items if str(q).strip()][:3]
        except Exception:
            pass
        return []


if __name__ == "__main__":
    print("=== Testing Full RAG Engine ===")
    
    # 1. Initialize Vector Store
    store = SimpleVectorStore()
    
    # 2. Add sample chunks if empty
    if not store.entries:
        sample_chunks = [
            {
                "chunk_id": "chunk_policy_1",
                "page_number": 42,
                "source": "AASTU Handbook",
                "text": "Academic Standing: A student must maintain a minimum Cumulative Grade Point Average (CGPA) of 2.00 to remain in good standing. A student whose CGPA falls below 2.00 is placed on academic probation."
            },
            {
                "chunk_id": "chunk_policy_2",
                "page_number": 45,
                "source": "AASTU Handbook",
                "text": "Dismissal and Appeals: A student subject to academic dismissal may submit an appeal letter to the Academic Standards Committee within 10 working days of grade announcement."
            }
        ]
        store.add_chunks(sample_chunks)

    # 3. Create RAG Engine
    engine = RAGEngine(vector_store=store)

    # 4. Test question
    question = "What is the minimum CGPA for academic standing, and can I appeal if dismissed?"
    print(f"\nStudent Question: {question}\n")

    response = engine.query(question, top_k=2)

    print("--- Validated Structured RAG Response ---")
    print(f"Answer: {response.answer}\n")
    print(f"Confidence: {response.confidence_score * 100}% | Grounded: {response.is_grounded}")
    print("Citations:")
    for c in response.citations:
        print(f"  * Source: {c.source} | Page: {c.page_number} | Chunk: {c.chunk_id}")