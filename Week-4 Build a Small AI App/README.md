<div align="center">

# 🎓 AASTU Academic AI Advisor (Production RAG Prototype)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Render.com-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://aastu-academic-advisor.onrender.com)
[![Open In Colab](https://img.shields.io/badge/Colab-Open%20Notebook-F9AB00?style=for-the-badge&logo=googlecolab&logoColor=white)](https://colab.research.google.com/drive/1WwSCrRu6sU4xD3BeGuRKXW2xf7MvaurD)
[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/downloads/)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-19_%2F_8-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini API](https://img.shields.io/badge/Google_Gemini-Flash_%26_Embeddings-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://aistudio.google.com/)
[![Pydantic v2](https://img.shields.io/badge/Pydantic-v2-E92063?style=for-the-badge&logo=pydantic&logoColor=white)](https://docs.pydantic.dev/)
[![Evaluation Pass](https://img.shields.io/badge/Golden_Tests-100%25_Passing-2EA44F?style=for-the-badge&logo=checkmarx&logoColor=white)](#-automated-evaluation-suite--scorecard)

<p align="center">
  🌐 <b>Public Live Website:</b> <a href="https://aastu-academic-advisor.onrender.com">https://aastu-academic-advisor.onrender.com</a><br/>
  <i>Available online for all Addis Ababa Science and Technology University (AASTU) students.</i>
</p>

[Key Highlights](#-key-highlights) • [Architecture](#-system-architecture) • [Project Structure](#-project-structure) • [Getting Started](#-getting-started--local-setup) • [Evaluations](#-automated-evaluation-suite--scorecard)

</div>

---

## 📝 Overview

<p align="justify">
An end-to-end, production-grade <strong>Retrieval-Augmented Generation (RAG)</strong> system built to answer student questions regarding official Addis Ababa Science and Technology University (AASTU) academic handbooks, grading policies, course add/drop rules, and dismissal appeal processes. Developed as part of the <strong>AWS AI &amp; Machine Learning Mentorship Program (Week 4 &amp; 5)</strong>, the application combines <strong>multi-turn conversational query rewriting</strong>, <strong>real-time Server-Sent Events (SSE) streaming</strong>, <strong>dynamic follow-up suggestions</strong>, <strong>strict Pydantic v2 schema validation</strong>, and a modern <strong>React + Tailwind CSS</strong> web interface.
</p>

---

## ✨ Key Highlights

- **Conversational Multi-Turn Query Rewriting:** Resolves follow-up questions (e.g., *"What if mine is below that?"*) using recent chat history before searching the vector store, with safety guards against truncated rewrites.
- **Real-Time SSE Streaming (`POST /api/query/stream`):** Streams Gemini responses live to the browser with an adaptive `requestAnimationFrame` token smoother, `AbortController` **Stop** support, and `ThreadingHTTPServer` concurrency.
- **Dynamic Follow-Up Suggestions:** Automatically generates up to 3 handbook-grounded follow-up chips beneath completed answers.
- **Modern React + Tailwind UI (`frontend/`):**
  - Clean landing-first experience with centered search, 3 urgent academic starter cards, and a landing-only footer.
  - Collapsible **Topics & History** sidebar persisted locally in `localStorage` via **Zustand** (no student login required).
  - **TanStack Query**, **Framer Motion** entrance transitions, toast notifications, Light/Dark mode, and rich Markdown rendering (**tables, blockquotes, lists** via `react-markdown` + `remark-gfm`).
  - One-click **Official Handbook PDF Download** (`GET /api/handbook`) from the header.

---

## 🏛️ System Architecture

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ 1. USER INTERFACE (React 19 + Vite 8 + Tailwind CSS v4)                      │
│    Student Query: "What if mine is below that?"                              │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │  POST /api/query/stream (+ chat history)
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ 2. QUERY REWRITE & RETRIEVE (Python ThreadingHTTPServer)                     │
│    ├─► Multi-Turn Query Rewriter -> "What if a student's CGPA is below 2.00?"│
│    ├─► Gemini Embeddings (3072-dim) & Cosine Similarity Search               │
│    └─► Top-K Excerpts from src/vector_cache/handbook_embeddings.json         │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │  Delimited Context + system_prompt.txt
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ 3. STREAM, VALIDATE & GROUND                                                 │
│    ├─► Live SSE Token Stream via Gemini Flash (streamGenerateContent?alt=sse)│
│    ├─► Pydantic v2 Schema Validation + Calibrated Confidence Score           │
│    └─► Dynamic Follow-Up Generator (up to 3 handbook-grounded chips)         │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │  Verified SSE Events
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ 4. VERIFIED RESPONSE                                                         │
│    Streamed Markdown + Grounded Badge + Page Citations + Follow-Up Chips     │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend & API** | Python 3.10+, `ThreadingHTTPServer`, `python-dotenv`, `pypdf` |
| **AI & Retrieval** | Google Gemini Flash, Gemini Embeddings (3072-dim), Custom Cosine Similarity Vector Store |
| **Validation & Eval** | Pydantic v2 (strict JSON schema + repair loop), Automated Golden Dataset Runner |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Zustand, TanStack Query, Framer Motion, Lucide React, `react-markdown` |

---

## 📂 Project Structure

```text
Week-4 Build a Small AI App/
├── app.py                                # ThreadingHTTPServer (/api/query, /api/query/stream, /api/health, /api/handbook) & CLI
├── Data/
│   └── AASTU Student Academic Handbook.pdf # Official university knowledge base
├── eval/
│   ├── golden_dataset.json               # Curated regression test suite
│   └── run_eval.py                       # Automated evaluation runner & scorecard
├── frontend/                             # React + Vite + Tailwind CSS source
│   ├── src/
│   │   ├── api/advisorApi.js             # Fetch + ReadableStream SSE client
│   │   ├── components/                   # Header, Sidebar, WelcomeHero, ChatComposer, MessageBubble, Footer, Toast
│   │   ├── hooks/useAdvisor.js           # TanStack Query + adaptive SSE stream buffer hook
│   │   ├── store/useChatStore.js         # Persisted Zustand store (threads, theme, toasts)
│   │   ├── App.jsx                       # Main application layout
│   │   └── index.css                     # Tailwind CSS + Outfit/Inter/JetBrains Mono theme
│   ├── index.html
│   ├── package.json                      # Frontend dependencies & scripts
│   └── vite.config.js                    # Builds into ../web/dist and proxies /api in dev
├── prompts/
│   └── system_prompt.txt                 # Externalized prompt template & JSON schema
├── src/
│   ├── build_index.py                    # Offline handbook chunking & vector cache builder
│   ├── document_loader.py                # PDF parser & sliding-window chunker
│   ├── vector_store.py                   # Embedding generation, similarity & disk cache
│   ├── vector_cache/                     # Pre-indexed handbook_embeddings.json
│   └── rag_engine.py                     # Query rewriting, streaming SSE & Pydantic validation loop
├── web/
│   ├── dist/                             # Pre-built React production bundle served by app.py
│   ├── index.html                        # Legacy static fallback
│   └── logo.png                          # Official AASTU university crest
├── week4_Building_small_AI_app.ipynb     # Interactive Google Colab development notebook
├── week4_building_small_ai_app.py        # Exported experimental development script
├── .env.example                          # Environment variable configuration template
├── .gitignore                            # Secret & vector cache protection
├── README.md                             # Comprehensive project documentation
└── requirements.txt                      # Python project dependencies
```

---

## 🚀 Getting Started & Local Setup

### 1. Prerequisites
* Python 3.10+ (tested up to Python 3.14)
* Node.js 18+ *(only required if editing the React frontend)*
* A free Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### 2. Installation
```bash
git clone https://github.com/Lantern-7/AWS-AI-ML-Projects.git
cd "AWS-AI-ML-Projects/Week-4 Build a Small AI App"
pip install -r requirements.txt
```

### 3. Environment Variables
Create your local `.env` file from the provided template:
```bash
cp .env.example .env
```
Inside `.env`, insert your API key:
```ini
GEMINI_API_KEY=AIzaSyYourActualKeyHere
```

### 4. Running the Local Web App
<p align="justify">
Because <code>web/dist/</code> is pre-built, a single command serves both the Python RAG API and the React UI:
</p>

```bash
python app.py
```
* Your default browser will automatically open to `http://localhost:8000`.

### 5. Frontend Development Mode (Optional)
If you want to edit the React UI with hot-reload:
```bash
cd frontend
npm install
npm run dev
```
* Open `http://localhost:5173` (while `python app.py` runs in another terminal).
* Run `npm run build` inside `frontend/` to update `web/dist/` for production.

### 6. Running in Interactive CLI Mode
```bash
python app.py --cli
```

### 7. Interactive Google Colab Notebook
<p align="justify">
For step-by-step exploration, open <code>week4_Building_small_AI_app.ipynb</code> directly in Google Colab. It guides you through installing <code>pypdf</code>, uploading the handbook, inspecting vector distances, and testing individual RAG pipeline queries.
</p>

---

## 🎯 Prompt Engineering Choices

<p align="justify">
Following production AI best practices, prompt templates are <strong>externalized in <code>prompts/system_prompt.txt</code></strong> rather than hardcoded in application logic.
</p>

### Design Principles
1. **Persona Framing:** Guides the model as the *Official AASTU Academic Advisor*, enforcing an objective, helpful tone.
2. **Grounding & Abstention Constraint:** Explicitly restricts answers to provided handbook excerpts. If the information is not present, the model must abstain:
   > *"I cannot find this information in the official AASTU handbook."*
3. **Structured Output Contract:** Binds generation to a strict Pydantic v2 JSON schema:
   ```json
   {
     "answer": "string",
     "citations": [{"chunk_id": "string", "page_number": 1}],
     "confidence_score": 0.95,
     "is_grounded": true
   }
   ```
4. **Delimited Context Blocks:** Separates system instructions from retrieved text using clear section boundaries (`--- CONTEXT EXCERPTS ---`) to guard against prompt injection.

### Example Outputs

#### ✅ Example 1: In-Scope Query (Grounded with Citations)
* **Student Question:** *"What is the minimum CGPA for good academic standing, and can I appeal if dismissed?"*
* **RAG Response:**
  ```json
  {
    "answer": "To remain in good academic standing, a student must maintain a minimum Cumulative Grade Point Average (CGPA) of 2.00. If subject to academic dismissal, a student may submit an appeal letter to the Academic Standards Committee within 10 working days of grade announcement.",
    "citations": [
      {
        "chunk_id": "chunk_policy_1",
        "page_number": 42,
        "source": "AASTU Handbook"
      },
      {
        "chunk_id": "chunk_policy_2",
        "page_number": 45,
        "source": "AASTU Handbook"
      }
    ],
    "confidence_score": 1.0,
    "is_grounded": true
  }
  ```

#### 🛡️ Example 2: Out-of-Scope / Adversarial Query (Hallucination Defense)
* **Student Question:** *"What is the secret recipe for the campus cafeteria's special burger sauce?"*
* **RAG Response:**
  ```json
  {
    "answer": "I cannot find this information in the official AASTU handbook.",
    "citations": [],
    "confidence_score": 0.0,
    "is_grounded": false
  }
  ```

---

## 📊 Automated Evaluation Suite & Scorecard

<p align="justify">
Evaluation is essential for tracking regression and ensuring reliability. We implemented an automated evaluation runner (<code>eval/run_eval.py</code>) that evaluates our RAG engine against <code>eval/golden_dataset.json</code>.
</p>

### Run Automated Evals
```bash
python eval/run_eval.py
```

### Final Scorecard Results

| Benchmark Metric | Target Threshold | Measured Score | Status |
| :--- | :---: | :---: | :---: |
| **Total Test Cases** | 4 | 4 | Complete |
| **Passed Tests** | $\ge 75\%$ | **4 / 4 (100.0%)** | **PASSED** |
| **Overall Accuracy** | $\ge 75\%$ | **100.0%** | **PASSED** |
| **Pydantic Schema Conformance** | $100\%$ | **100.0%** | **PASSED** |
| **Retrieval Hit-Rate** | $\ge 80\%$ | **100.0%** | **PASSED** |
| **Hallucination Resistance** | $100\%$ | **100.0%** | **PASSED** |

---

## 🛡️ Responsible AI, Safety, & Privacy

* **Hallucination Prevention:** Non-parametric retrieval grounds all factual claims. The model abstains rather than inventing policies.
* **Prompt Injection Mitigation:** Retrieved handbook text is delimited and treated purely as passive data, preventing instruction overrides.
* **Privacy & Least Privilege:** No student identity or credentials are stored or transmitted. The API key is loaded strictly through environment variables, and chat history stays in the user's browser `localStorage`.
* **Source Transparency:** Every answer includes page numbers and chunk identifiers, allowing students to verify claims in their physical handbooks.

---

## 🔮 Roadmap (Production RAG)

* [x] **Multi-Turn Query Rewriting & SSE Streaming:** Context-aware follow-ups with real-time token streaming and dynamic follow-up chips.
* [ ] **Hybrid Search:** Combine dense vector retrieval with BM25 keyword matching for exact numerical policy lookups.
* [ ] **Cross-Encoder Reranking:** Implement a second-stage reranker to score candidate passages before prompt injection.
* [ ] **AWS Cloud Deployment:** Migrate backend to AWS App Runner / Amazon Bedrock.

---

<div align="center">

**Ermiyas Getachew**  
*AWS Student Builder Group — Addis Ababa Science and Technology University (AASTU)*

<a href="../Week-3%20Spam%20filter">⬅️ Go to Week 3: Spam Detection</a> • <a href="../">Return to Main Repository 🏠</a>

</div>
