# DECISIONS.md — Architecture & Technical Decision Record

This document records all significant architectural, technical, and implementation decisions for **ContractIQ**.

Format for each record:
- **Decision:** What was chosen
- **Context:** Problem statement and situation
- **Why this decision was made:** Justification and technical reasoning
- **Alternatives considered:** Other options evaluated
- **Why alternatives were rejected:** Disadvantages or mismatches
- **Consequences / Trade-offs:** Technical debt, operational requirements, or downstream implications
- **Phase:** Project phase when decided
- **Date:** Decision date (YYYY-MM-DD)

---

## 1. Implemented & Baseline Decisions (Phase 0)

### DEC-001: Frontend Framework & Build Tooling
- **Decision:** React 19 (`react` 19.0.0, `react-dom` 19.0.0) with TypeScript 5.7 and Vite 8 (`@vitejs/plugin-react`).
- **Context:** Project requires a fast, interactive single-page dashboard for contract analysis, filtering, and evidence inspection.
- **Why this decision was made:** Existing working codebase was provided with React 19 + TypeScript + Vite. It provides near-instant hot module replacement (HMR), strict type checking, and clean modern React idioms without framework bloat.
- **Alternatives considered:** Next.js (App Router), Remix, Vue 3, vanilla JavaScript.
- **Why alternatives were rejected:** Rule 1 & Rule 2 prohibit rewriting working functionality. The existing Vite SPA is fast, lightweight, and completely sufficient for client dashboard interactions.
- **Consequences / Trade-offs:** Pure SPA requires a separate backend API server (e.g. FastAPI / Express) and reverse proxy routing for production deployment rather than unified serverless functions.
- **Phase:** Phase 0 (Baseline)
- **Date:** 2026-09-12

### DEC-002: Client-Side Routing Architecture
- **Decision:** React Router v7 (`react-router-dom` 7.18.3) using `BrowserRouter`.
- **Context:** Need navigation across Dashboard, Contracts library, Contract overview, Obligations tracker, Risk monitor, Comparison tool, and Contract upload.
- **Why this decision was made:** Already implemented with nested layout routing via `<Shell />` and `<Outlet />`, providing clean route-driven page views and deep-linking capabilities (e.g. `/contracts/:id`).
- **Alternatives considered:** TanStack Router, state-based tab switching, Next.js page routing.
- **Why alternatives were rejected:** React Router v7 was already implemented and working cleanly with the existing component hierarchy.
- **Consequences / Trade-offs:** Production static file server or reverse proxy must rewrite all routes to `index.html` (SPA fallback).
- **Phase:** Phase 0 (Baseline)
- **Date:** 2026-09-12

### DEC-003: Styling & Design System Approach
- **Decision:** Tailwind CSS v4 via `@tailwindcss/vite` and CSS custom variables for semantic design tokens.
- **Context:** Enterprise contract management interface requiring clean data tables, badges, risk color scales, and typography.
- **Why this decision was made:** Tailwind CSS v4 is configured with `@theme inline` in `src/index.css`, linking variables like `--background`, `--primary` (`#1E3A5F`), `--accent` (`#2563EB`), and semantic risk levels (`critical`, `high`, `medium`, `low`). Inter and JetBrains Mono provide crisp readability.
- **Alternatives considered:** Tailwind CSS v3 with `tailwind.config.js`, CSS Modules, Styled Components, Material UI.
- **Why alternatives were rejected:** Tailwind v4 Vite plugin provides faster compilation, zero runtime overhead, and already styles all existing screens cleanly.
- **Consequences / Trade-offs:** Tailwind v4 lacks a standalone `tailwind.config.js` file; theme customizations must be maintained directly in `src/index.css` via `@theme` directives.
- **Phase:** Phase 0 (Baseline)
- **Date:** 2026-09-12

### DEC-004: Baseline Mock Data Architecture
- **Decision:** Strongly-typed mock records centralized in `src/data/mock.ts`.
- **Context:** Need realistic domain data to develop and audit UI layouts prior to backend and database implementation.
- **Why this decision was made:** `mock.ts` defines explicit domain interfaces (`Contract`, `Risk`, `Obligation`, `AuditEvent`, `RiskLevel`, `ContractStatus`, `ProcessingStatus`) with realistic legal contract data (Salesforce MSA, AWS SaaS, Accenture PSA, etc.) that mirror expected schema definitions.
- **Alternatives considered:** MSW (Mock Service Worker), local JSON fixtures, ad-hoc component state.
- **Why alternatives were rejected:** In-memory TypeScript exports allow full type inference, zero external mock server dependencies, and immediate rendering during the baseline phase.
- **Consequences / Trade-offs:** State is read-only; actions like "Mark Reviewed", "Upload", or "Mark Complete" currently lack persistence until an API client is connected.
- **Phase:** Phase 0 (Baseline)
- **Date:** 2026-09-12

### DEC-005: Shell Layout Pattern
- **Decision:** Two-tier persistent layout: fixed `Sidebar` (left) + fixed `Header` (top) wrapping a scrollable main content area.
- **Context:** Contract analysts need persistent access to navigation, search, notifications, and profile details without losing view context.
- **Why this decision was made:** Standard, robust SaaS layout implemented in `src/components/layout/Shell.tsx`. Fits dense enterprise data displays.
- **Alternatives considered:** Single horizontal navbar, collapsible side drawer, floating navigation bar.
- **Why alternatives were rejected:** Deep hierarchical navigation (Contracts -> Overview -> Clauses) benefits from fixed lateral orientation.
- **Consequences / Trade-offs:** Consumes horizontal screen real estate (~240px); mobile responsiveness is not yet implemented.
- **Phase:** Phase 0 (Baseline)
- **Date:** 2026-09-12

---

## 2. Implemented & Confirmed Decisions (Phase 1)

### DEC-006: Backend Language & Framework
- **Decision:** Python with FastAPI (`fastapi==0.115.5`, `uvicorn[standard]==0.32.1`).
- **Context:** Phase 1 requires a backend REST API server that can eventually serve as the foundation for a document processing, RAG retrieval, and structured extraction pipeline.
- **Why this decision was made:** Python has the dominant ecosystem for all downstream Phase 2–4 requirements: `pdfplumber`/`PyMuPDF` for extraction, `sentence-transformers` / Gemini/OpenAI SDK for embeddings, `LangChain`/`LlamaIndex` for orchestration. FastAPI provides automatic OpenAPI documentation, Pydantic validation, async support, and is the standard choice for Python AI/ML backends. It avoids introducing a second language when Node.js would not benefit the backend at all.
- **Alternatives considered:** Node.js + Express / Fastify / NestJS.
- **Why alternatives were rejected:** Node.js would add zero value for the backend. All heavy-lifting in Phase 2–4 (PDF extraction, embeddings, RAG) requires Python libraries. Unifying backend in Python is simpler and more maintainable (Rule 2, Rule 10, Rule 11).
- **Consequences / Trade-offs:** Backend is a separate process from the Vite SPA. In development, CORS is configured to allow all origins (restricted in Phase 5 production hardening).
- **Phase:** Phase 1
- **Date:** 2026-09-12

### DEC-007: Primary Database & Vector Store
- **Decision:** Neon PostgreSQL (cloud-managed, serverless) with `pgvector` extension (version 0.8.6 already installed on Neon `production` branch).
- **Context:** ContractIQ requires ACID-compliant relational storage for contract metadata, clauses, obligations, and risk signals, plus vector similarity search for RAG retrieval (Phase 3).
- **Why this decision was made:** PostgreSQL provides transactional guarantees across all relational tables. `pgvector` enables unified relational + vector storage without a separate vector database (Pinecone/Milvus), reducing operational complexity. Neon provides serverless autoscaling, branching for development isolation, and a managed production deployment. pgvector 0.8.6 supports HNSW and IVFFlat indexing required for Phase 3.
- **Alternatives considered:** Supabase (PostgreSQL + pgvector), PlanetScale (MySQL — no pgvector), local Docker PostgreSQL, Pinecone (vector-only, no relational), Weaviate.
- **Why alternatives were rejected:** Supabase was viable but Neon was already provisioned and verified. MySQL/PlanetScale has no native pgvector support. Pinecone would require a separate relational database for contract metadata. Local Docker adds operational dependency that violates Rule 10 (prefer simple architecture).
- **Consequences / Trade-offs:** Application is cloud-dependent (Neon). Local development requires `DATABASE_URL` from Neon in a gitignored `.env` file. Connection pooling uses `pool_size=5, max_overflow=10` with `pool_pre_ping=True` for Neon's serverless connection behavior.
- **Phase:** Phase 1
- **Date:** 2026-09-12

### DEC-017: ORM & Migration Tooling
- **Decision:** SQLAlchemy 2.0 (mapped columns + DeclarativeBase) with Alembic for schema migrations.
- **Context:** Phase 1 needs an ORM layer for all 7 database entities and a migration system to track schema changes across development, staging, and production.
- **Why this decision was made:** SQLAlchemy 2.0's new mapped-column style provides full type inference in Python and strict typing compatible with `strict: true` style Python typing. Alembic is SQLAlchemy's native migration tool with autogenerate capability. Together they form the de-facto standard for Python/PostgreSQL backends.
- **Alternatives considered:** Tortoise ORM (async-first), SQLModel (Pydantic + SQLAlchemy hybrid), Prisma (TypeScript-native), raw psycopg2.
- **Why alternatives were rejected:** Tortoise ORM / SQLModel are less mature than SQLAlchemy 2.0. Prisma is TypeScript-first and conflicts with the Python backend decision (DEC-006). Raw psycopg2 would require hand-writing all migration SQL, which is error-prone.
- **Consequences / Trade-offs:** Alembic is the sole schema migration authority. Tables must never be created by means other than Alembic migrations (e.g., no `Base.metadata.create_all()` in production).
- **Phase:** Phase 1
- **Date:** 2026-09-12

### DEC-018: PostgreSQL Python Driver
- **Decision:** `psycopg2-binary==2.9.10` (binary wheel, no build dependencies).
- **Context:** SQLAlchemy requires a PostgreSQL driver. The binary wheel avoids needing `libpq-dev` or a C compiler in CI environments.
- **Alternatives considered:** `psycopg` (psycopg3 — async-native), `asyncpg` (async-only), `pg8000` (pure Python).
- **Why alternatives were rejected:** `psycopg2-binary` is the most battle-tested, widely documented driver with broad SQLAlchemy support. `psycopg3` (psycopg) is newer and the async model introduces unnecessary complexity in Phase 1. `asyncpg` requires a different connection string format and does not work with the sync SQLAlchemy engine used in Phase 1.
- **Consequences / Trade-offs:** `psycopg2-binary` is not recommended for production distribution packages (the maintainer recommends `psycopg2` with build deps for production). For Phase 5/6 production hardening, this can be revisited.
- **Phase:** Phase 1
- **Date:** 2026-09-12

### DEC-019: Environment Configuration Strategy
- **Decision:** `pydantic-settings==2.6.1` with a gitignored `backend/.env` file (populated from `backend/.env.example`).
- **Context:** The application must read `DATABASE_URL` and other secrets from the environment without hardcoding them. The `.env` file must never be committed.
- **Why this decision was made:** `pydantic-settings` integrates natively with FastAPI/Pydantic and provides type-validated, self-documenting settings. The `.gitignore` already excludes `.env*` patterns; `!.env.example` negation allows the template to be committed safely.
- **Alternatives considered:** `python-decouple`, `dynaconf`, raw `os.environ`.
- **Why alternatives were rejected:** `pydantic-settings` is already a dependency (via Pydantic) and provides the cleanest integration with FastAPI. Raw `os.environ` provides no type validation or default management.
- **Consequences / Trade-offs:** Developers must copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` before the server can connect to Neon.
- **Phase:** Phase 1
- **Date:** 2026-09-12

### DEC-020: Contract Entity REST API Design & Pagination
- **Decision:** FastAPI router with separate service layer (`backend/app/services/contract_service.py`), Pydantic v2 schemas (`backend/app/schemas/contract.py`), dual route mounting (`/contracts` and `/api/v1/contracts`), and stable offset/limit pagination with deterministic tie-breaking (`created_at.desc(), id.asc()`).
- **Context:** Phase 2A requires Contract CRUD and listing operations ahead of document file ingestion and extraction.
- **Why this decision was made:** Isolating data access in a service layer keeps route handlers clean and simplifies testing. Deterministic sorting guarantees consistent pagination across pages. Dual route mounting preserves backwards compatibility for direct path access and versioned prefixes.
- **Alternatives considered:** Putting SQL queries directly in route handlers; cursor-based pagination.
- **Why alternatives were rejected:** Raw queries in handlers violate separation of concerns. Cursor-based pagination adds unnecessary complexity at this scale (Rule 10).
- **Consequences / Trade-offs:** Offset pagination can be slow on very large tables (millions of records), but is optimal for enterprise contract portfolio sizes (<100k contracts).
- **Phase:** Phase 2A
- **Date:** 2026-09-12

### DEC-021: PDF Document Storage, Validation & Re-upload Strategy
- **Decision:** Local filesystem storage under `backend/storage/contracts/` using generated UUID filenames (`{contract_id}_{token}.pdf`), strict `%PDF-` signature and size limit enforcement, atomic file cleanup on failure, and deterministic re-upload replacement (updating contract record and safely unlinking old file).
- **Context:** Phase 2B requires storing uploaded PDF files safely, validating their authenticity, preventing path traversal, and avoiding orphaned storage files.
- **Why this decision was made:** Separating the client-provided filename from the physical filesystem path prevents path traversal attacks (`../../`). Checking `%PDF-` magic bytes prevents file spoofing. Atomic unlinking on DB commit failure prevents disk bloat. Replacing the previous file on re-upload keeps storage aligned with the single-document-per-contract model in Phase 1 without premature versioning complexity.
- **Alternatives considered:** Database BLOB/BYTEA storage; cloud object storage (S3/GCS) in local development; multi-version document tables.
- **Why alternatives were rejected:** Storing PDFs as database BLOBs causes database bloat and connection transfer overhead. Cloud object storage adds unnecessary external credentials and operational dependencies for local development. Multi-version tables would require database schema changes and migrations that exceed Phase 2B scope.
- **Consequences / Trade-offs:** Development storage relies on local filesystem (`backend/storage/contracts/`, ignored by Git). Production deployment (Phase 6) can swap the physical storage backend for S3/GCS using the same relative storage key interface.
- **Phase:** Phase 2B
- **Date:** 2026-09-12

### DEC-022: Contract Document Processing State Machine & Lifecycle
- **Decision:** Application-layer deterministic finite state machine (FSM) managing processing status transitions (`pending` -> `uploaded` -> `queued` -> `processing` -> `completed` / `failed`, with `failed` -> `queued` retry) backed by the existing `processing_status` and `processing_error` columns.
- **Context:** Phase 2C requires an auditable, controlled processing lifecycle to coordinate downstream extraction (Phase 3) and analysis without premature background queue dependencies.
- **Why this decision was made:** Centralizing transition rules in the service layer prevents illegal state jumps (such as `uploaded` directly to `completed` or transitioning contracts that have no uploaded file). Reusing existing database columns maintains zero-migration safety. Avoiding external queue brokers (Celery, Redis, RabbitMQ) adheres to Rule 2 and Rule 10 until background processing is actually implemented.
- **Alternatives considered:** Database-level ENUM or check constraint; Celery/Redis workflow state; workflow engine (Temporal/Airflow).
- **Why alternatives were rejected:** Altering Neon PostgreSQL with an ENUM type would require schema migrations. Heavy distributed queues add operational dependencies that violate Rule 10 (prefer simple, explainable architecture).
- **Consequences / Trade-offs:** State transitions are managed synchronously through the API layer; Phase 3 will drive these transitions as part of the extraction pipeline.
- **Phase:** Phase 2C
- **Date:** 2026-09-12



### DEC-008: PDF Text Extraction Engine & Scanned Document Handling
- **Decision:** PyMuPDF (`pymupdf==1.28.2`) for high-performance native text extraction with structural block layout and bounding box preservation, accompanied by explicit scanned/image-only document detection without OCR.
- **Context:** Phase 3A requires extracting raw text from uploaded contract PDFs, preserving 1-indexed page boundaries, character/word metrics, and structural heading candidates to enable accurate citation lineage in downstream chunking (Phase 3B) and retrieval (Phase 3C).
- **Why this decision was made:** PyMuPDF is 15–30x faster than pdfminer/pdfplumber, provides robust C-based MuPDF parsing that handles malformed enterprise contracts, accurately extracts text blocks (`page.get_text("blocks")`), and cleanly identifies raster images for scanned document detection. Scanned documents are explicitly flagged (`is_scanned: True`, `extraction_status: "scanned_requires_ocr"`) rather than pretending text extraction succeeded. Heavy external OCR dependencies (Tesseract) were excluded to adhere to Rule 2 and Rule 10.
- **Alternatives considered:** `pypdf`, `pdfplumber`, `pytesseract` / `EasyOCR`.
- **Why alternatives were rejected:** `pypdf` loses layout blocks, merges multi-column contract text, and has weak table handling. `pdfplumber` is CPU-intensive and slow on large multi-page legal documents. Tesseract/EasyOCR requires external binary system packages (`tesseract.exe`), adds multi-gigabyte models, and introduces brittle cross-platform dependencies unsuitable for standard digital-native enterprise contracts.
- **Consequences / Trade-offs:** Pure image-only contracts cannot extract text until an OCR fallback worker is added in a future phase. Native digital PDFs extract with sub-100ms latency and high layout fidelity.
- **Phase:** Phase 3A
- **Date:** 2026-09-12

### DEC-009: Text Normalization & Clause-Aware Document Chunking Strategy
- **Decision:** Conservative non-destructive text normalization and clause-aware document chunking with structural heading propagation, page-bounded segmentation, character offsets relative to normalized page text, and atomic idempotent persistence into `DocumentChunk` (with `embedding=None`).
- **Context:** Phase 3B requires transforming raw extraction text into discrete, semantically coherent evidence chunks for downstream embedding and vector search without splitting legal clauses arbitrarily across sentences.
- **Why this decision was made:** Legal contracts are structured by Sections, Articles, and numbered clauses. Chunking within 1-indexed page boundaries guarantees deterministic page citations. Propagating the nearest enclosing section header (`section_header`) preserves legal context when clauses span page breaks. Conservative normalization (NFKC, CRLF/CR to LF, horizontal whitespace and blank line collapse, soft-hyphen healing) preserves exact casing, currency figures ($), percentages (%), and punctuation without altering legal meaning. Atomic deletion and replacement within a single transaction ensures idempotency without orphaned records.
- **Alternatives considered:** Generic recursive character splitter (LangChain); Markdown conversion; naive sliding character windows.
- **Why alternatives were rejected:** Generic character splitters slice clauses blindly across sentences and legal terms, losing structural provenance and producing unreliable page citations. Markdown conversion adds parsing dependencies and risks formatting artifacts.
- **Consequences / Trade-offs:** Character offsets (`char_start`, `char_end`) refer to normalized page text rather than raw PDF coordinates. Chunks remain bounded to individual pages; oversized clauses (> 2,000 chars) are partitioned at sentence boundaries with a rolling 150-char overlap.
- **Phase:** Phase 3B
- **Date:** 2026-09-12

### DEC-010: Embedding Model & Provider Abstraction
- **Decision:** Google Gemini `gemini-embedding-2` with 768 output dimensions, cosine similarity, task types `RETRIEVAL_DOCUMENT` (document chunks) and `RETRIEVAL_QUERY` (search queries), accessed via official `google-genai==2.23.0` through an `EmbeddingProvider` abstraction with guaranteed $N \to N$ ordering and safe batching.
- **Context:** Phase 4A requires selecting and integrating an embedding model to compute dense vector representations for contract document chunks and future search queries.
- **Why this decision was made:** `gemini-embedding-2` provides state-of-the-art semantic representation, natively supports flexible output dimensionality (configured to 768 dimensions), and supports specialized task types (`RETRIEVAL_DOCUMENT` for chunk indexing, `RETRIEVAL_QUERY` for search queries) optimizing cosine distance retrieval. Using the official `google-genai` SDK unifies upstream Google AI tools and avoids obsolete embedding models like `text-embedding-004`. The `EmbeddingProvider` abstraction decouples business logic from upstream provider details and strictly preserves $N \to N$ input-to-output ordering.
- **Alternatives considered:** OpenAI `text-embedding-3-small`, Google `text-embedding-004` (obsolete), local HuggingFace `sentence-transformers` (e.g. `bge-small-en-v1.5`).
- **Why alternatives were rejected:** `text-embedding-004` is obsolete. Local sentence-transformers require PyTorch/transformers dependencies (~2GB+ wheels) that violate Rule 2 and Rule 10 for serverless deployments. OpenAI adds an additional vendor dependency when Gemini is the target AI platform.
- **Consequences / Trade-offs:** Requires `GEMINI_API_KEY` for live production embedding. Local unit tests use 100% mocked SDK calls to allow CI/offline execution. Chunks are embedded in batches of 100 to avoid API rate limits while strictly preserving sequential order. Schema migration for vector dimension constraint is deferred to database migration phase per Phase 4A scope constraints.
- **Phase:** Phase 4A
- **Date:** 2026-09-12

### DEC-023: Contract Chunk Vector Embedding Generation & Persistence
- **Decision:** Standalone service (`backend/app/services/embedding_generation_service.py`) with `generate_contract_embeddings()`, idempotent chunk filtering (`embedding IS NULL` skipped unless `force_reembed=True`), 768-dimensional validation, atomic per-contract commit with rollback on failure, and REST endpoints `POST /contracts/{contract_id}/embed` and `/api/v1/contracts/{contract_id}/embed`.
- **Context:** Phase 4B requires generating dense vector representations for persisted `DocumentChunk` records and persisting them into `document_chunks.embedding` in PostgreSQL.
- **Why this decision was made:** Loading chunks deterministically ordered by `chunk_index.asc()` preserves exact document lineage. Using `EmbeddingProvider.embed_texts()` reuses the Phase 4A batching infrastructure (batches $\le 100$) and enforces `RETRIEVAL_DOCUMENT` task type. Idempotency guarantees zero redundant Gemini API calls on rerun. Single atomic commit per contract guarantees all-or-nothing persistence: if upstream fails, `db.rollback()` leaves the database in a clean, fully retryable state.
- **Alternatives considered:** Per-batch commit; Celery/Redis background worker; converting entire backend to async SQLAlchemy.
- **Why alternatives were rejected:** Per-batch commit leaves contracts in a half-embedded, corrupt evidence state. Distributed workers violate Rule 2 and Rule 10 before scale demands it. Converting backend to async SQLAlchemy just for Phase 4B would require rewriting all existing working database services (violating Rule 1).
- **Consequences / Trade-offs:** Chunks are embedded synchronously during the request; contracts with >500 chunks may take a few seconds. Column remains untyped `Vector(None)` until Phase 4C applies the `Vector(768)` migration.
- **Phase:** Phase 4B
- **Date:** 2026-09-12

### DEC-024: Typed Vector(768) Schema Migration and HNSW Indexing for Contract Chunks
- **Decision:** Enforce `Vector(768)` on `document_chunks.embedding` via Alembic migration (`18338ecd31a9`), preserve `nullable=True`, configure the SQLAlchemy model via `settings.embedding_dimension`, and create an HNSW index `idx_document_chunks_embedding_hnsw` using `vector_cosine_ops`.
- **Context:** Following Phase 4B embedding persistence, Phase 4C finalizes database schema typing and index infrastructure in preparation for semantic vector retrieval.
- **Why this decision was made:** Google Gemini embedding model is `gemini-embedding-2`, and embeddings are 768-dimensional dense vectors. PostgreSQL stores them as `Vector(768)`. Enforcing `Vector(768)` at the PostgreSQL engine level prevents dimensionality mismatch errors and guarantees data integrity. Cosine similarity is the target similarity metric for unit-normalized retrieval vectors. HNSW with `vector_cosine_ops` is used for approximate nearest-neighbor retrieval preparation because it is an appropriate pgvector index for cosine similarity and does not require training data or pre-existing rows (unlike IVFFlat which requires existing centroid data). Using pgvector defaults (`m=16, ef_construction=64`) avoids speculative tuning and maintains architectural simplicity (Rules 10 & 11).
- **Alternatives considered:** Untyped `Vector(None)`; IVFFlat index; postponing index creation to retrieval phase.
- **Why alternatives were rejected:** Untyped vectors permit silent dimensionality corruption. IVFFlat cannot be properly built on an empty or sparsely populated table without subsequent re-indexing. Creating the index in Phase 4C completes storage and indexing infrastructure, establishing a clear phase boundary before Phase 5A.
- **Consequences / Trade-offs:** Vector inserts with dimensions other than 768 are rejected by both SQLAlchemy/pgvector and PostgreSQL. Index graph updates incrementally on new chunk insertions. Query retrieval, similarity scoring, and top-k filtering belong strictly to Phase 5A (retrieval is NOT implemented in Phase 4C).
- **Phase:** Phase 4C
- **Date:** 2026-09-12

### DEC-025: Semantic Vector Retrieval Engine (pgvector Cosine Similarity Search)
- **Decision:** Implement contract-scoped semantic vector retrieval (`retrieval_service.py`) using existing `EmbeddingProvider.embed_query()` (`gemini-embedding-2`, `RETRIEVAL_QUERY`, 768 dimensions), executing pgvector cosine distance queries (`<=>`, `order_by(distance.asc()).limit(top_k)`), mapping raw cosine distance to exact similarity score (`similarity_score = 1.0 - distance`), supporting optional `min_similarity` filtering, and exposing REST endpoints `POST /contracts/{contract_id}/query` and `/api/v1/contracts/{contract_id}/query`.
- **Context:** Phase 5A requires implementing semantic vector retrieval against indexed contract chunks ahead of keyword retrieval (Phase 5B) and hybrid RRF fusion (Phase 5C).
- **Why this decision was made:** Reusing the Phase 4A `EmbeddingProvider` abstraction guarantees identical vector spaces and avoids duplicating Gemini SDK clients. Utilizing pgvector's `<=>` operator leverages the Phase 4C HNSW index (`vector_cosine_ops`). Bounding `top_k` to `[1, 20]` with default `5` protects memory while supplying sufficient chunk evidence for downstream review. Filtering `DocumentChunk.embedding.is_not(None)` prevents NULL distance evaluation errors. Strict contract scoping (`DocumentChunk.contract_id == contract_id`) prevents cross-tenant or cross-contract evidence leakage.
- **Alternatives considered:** Keyword-only search; client-side embedding generation; premature RAG/LLM synthesis in Phase 5A.
- **Why alternatives were rejected:** Keyword search fails on semantic paraphrasing (addressed in Phase 5B). Client-side embeddings leak API keys to browsers. Generating answers or citations violates Phase 5A scope boundaries (Rule 12: RAG finds evidence; synthesis is deferred to Phase 5C).
- **Consequences / Trade-offs:** Pure vector retrieval can miss exact keyword codes or acronyms; this is an accepted intermediate state resolved by hybrid search and RRF in Phase 5B.
- **Phase:** Phase 5A
- **Date:** 2026-09-12

### DEC-026: Keyword Retrieval Engine via PostgreSQL Full-Text Search
- **Decision:** Implement contract-scoped keyword retrieval (`keyword_retrieval_service.py`) using PostgreSQL native Full-Text Search. Add a stored generated `search_vector` column to `document_chunks` (`GENERATED ALWAYS AS (to_tsvector('english', text)) STORED`), indexed with a PostgreSQL GIN index (`idx_document_chunks_search_vector_gin`). Use `websearch_to_tsquery('english', query)` for safe query construction and Cover Density ranking (`ts_rank_cd`) for relevance scoring. Expose REST endpoints `POST /contracts/{contract_id}/keyword-query` and `/api/v1/contracts/{contract_id}/keyword-query`.
- **Context:** Phase 5 requires a second independent retrieval mechanism over chunk text alongside Phase 5A semantic vector retrieval, prior to hybrid fusion (Phase 5C).
- **Technical Distinction:** PostgreSQL native Full-Text Search utilizes `tsvector`, `tsquery`, and `ts_rank` / `ts_rank_cd`. It is **not** BM25 and must not be described as BM25. Cover Density ranking (`ts_rank_cd`) calculates relevance based on matching lexeme frequency and phrase proximity within the chunk text.
- **Why this decision was made:** Storing `search_vector` as a PostgreSQL generated column ensures automatic database-level synchronization whenever chunks are inserted or modified. The GIN index provides logarithmic inverted-index lookup. Using `websearch_to_tsquery` provides modern search bar query semantics (quoted phrases, negation, AND/OR logic) without throwing syntax exceptions on punctuation or arbitrary user inputs. Bounding `top_k` to `[1, 20]` with default `5` protects memory and adheres to platform conventions. Exposing `keyword_rank` separately from semantic similarity preserves transparent metric provenance. Strict contract scoping (`DocumentChunk.contract_id == contract_id`) ensures complete tenant and contract isolation.
- **Alternatives considered:** On-the-fly `to_tsvector` without a persistent column or GIN index; external search engine (Elasticsearch, OpenSearch); combined vector + keyword retrieval (deferred to Phase 5C).
- **Why alternatives were rejected:** On-the-fly `to_tsvector` requires sequential table scans for every search, degrading at scale. External search engines introduce operational complexity and break Rule 2 / Rule 10 (prefer simple, explainable architecture). Combining retrieval paths prematurely violates phase decoupling.
- **Consequences / Trade-offs:** Pure keyword search requires lexical overlap and does not capture semantic paraphrasing (which is covered by Phase 5A). Reciprocal Rank Fusion in Phase 5C will combine both complementary retrieval paths.
- **Phase:** Phase 5B
- **Date:** 2026-09-12

### DEC-027: Hybrid Retrieval Fusion via Reciprocal Rank Fusion (RRF)
- **Decision:** Combine Phase 5A semantic vector retrieval (pgvector cosine similarity) and Phase 5B keyword retrieval (PostgreSQL native Full-Text Search with `ts_rank_cd`) in a dedicated service layer (`hybrid_retrieval_service.py`) using Reciprocal Rank Fusion (RRF). Apply standard RRF formula `score = sum(1.0 / (k + rank))` with fixed smoothing constant `k = 60`. Deduplicate chunks that appear in both retrieval result sets while preserving chunk metadata, return unified `hybrid_score` and `rrf_score`, and expose transparent rank and score provenance (`semantic_rank`, `semantic_similarity`, `keyword_rank`, `keyword_score`). Support strict contract scoping, bounded `top_k` (1–20, default 5), clean handling of empty result sets, and zero vector embedding leakage. Expose REST endpoints `POST /contracts/{contract_id}/hybrid-query` and `/api/v1/contracts/{contract_id}/hybrid-query`.
- **Context:** Phase 5C requires merging dense semantic similarity (which excels at conceptual questions) and sparse lexical search (which excels at exact names, dates, numbers, and codes) into a single unified retrieval ranking ahead of Phase 5D evaluation and downstream RAG.
- **Why this decision was made:** RRF is scale-invariant and distribution-agnostic: unlike linear score combination (`alpha * sim + (1 - alpha) * kw_rank`), RRF does not require normalizing or calibrating incompatible score distributions (cosine similarity in [0, 1] vs unbounded cover density `ts_rank_cd`). The empirical constant `k = 60` (Cormack et al., 2009) is the established standard in modern search systems. Preserving each component's individual rank and score ensures transparent auditability. Deduplication guarantees chunks appearing in both candidate pools receive fused score boosts without duplicate context windows.
- **Alternatives considered:** Linear score weighting (`alpha * vector_score + (1 - alpha) * keyword_score`); vector-only retrieval; keyword-only retrieval; external cross-encoder reranker.
- **Why alternatives were rejected:** Linear weighting fails without dynamic calibration across diverse query types and violates explainability. Vector-only misses exact contractual terms and legal citations. Keyword-only fails on conceptual queries. Cross-encoder reranking introduces heavy model dependencies and inference latency (deferred as an optional post-processor in later phases).
- **Consequences / Trade-offs:** Chunks fetched from both sub-retrievers are fused in-memory; retrieval latency equals the sum (or concurrent execution) of pgvector and PostgreSQL FTS queries. Zero database schema migrations required.
- **Phase:** Phase 5C
- **Date:** 2026-09-12

### DEC-028: Deterministic Retrieval Evaluation Framework & Benchmarking Methodology
- **Decision:** Implement an offline, deterministic retrieval evaluation framework (`app.evaluation`) calculating standard Information Retrieval metrics (Precision@K, Recall@K, and MRR@K) across all three retrieval methods (semantic, keyword, and hybrid). Store a version-controlled benchmark dataset in JSON (`retrieval_eval_dataset.json`) containing realistic enterprise contract chunks, multi-class queries (semantic, keyword, hybrid), and ground-truth relevant chunk IDs. Execute evaluation using fixed orthogonal unit vectors via `MockEvalEmbeddingProvider`, guaranteeing 100% deterministic, zero-cost, zero-API-dependency test execution in CI/CD.
- **Context:** Phase 5 requires empirical verification and measurable quality metrics comparing semantic, keyword, and hybrid retrieval before proceeding to downstream RAG and structured extraction.
- **Why this decision was made:** Precision@K, Recall@K, and MRR@K are the established standards in information retrieval science. Evaluating all three methods on the same query set demonstrates the clear superiority of hybrid retrieval over standalone keyword or semantic approaches on diverse query distributions. Using deterministic orthogonal vectors isolates the retrieval logic from LLM embedding API variance and guarantees reproducible CI/CD verification.
- **Alternatives considered:** Live LLM-as-a-judge evaluation (RAGAS / TruLens); manual ad-hoc query testing; vector-only benchmarking.
- **Why alternatives were rejected:** LLM-as-a-judge introduces nondeterministic scoring, API rate limit exposure, and high token costs. Ad-hoc testing lacks regression protection and quantitative metrics.
- **Consequences / Trade-offs:** Evaluation assesses the ranking and fusion pipeline; updating the benchmark requires curating ground-truth query-chunk references in the version-controlled JSON dataset.
- **Phase:** Phase 5D
- **Date:** 2026-09-12

### DEC-029: Structured Output Infrastructure & Gemini Provider Abstraction
- **Decision:** Implement a vendor-independent structured output validation layer (`structured_output_validator.py`) and provider abstraction (`StructuredLLMProvider`) backed by Google Gemini (`GeminiStructuredOutputProvider`) via the official `google-genai` SDK. Enforce strict Pydantic v2 model validation, handle markdown code fence stripping (````json ... ````), and provide explicit custom exception hierarchies (`StructuredOutputParseError`, `StructuredOutputValidationError`, `StructuredOutputProviderError`, `StructuredOutputConfigurationError`).
- **Context:** Phase 6A requires a reusable, reliable foundation for structured LLM responses prior to implementing business schemas (clauses, obligations, facts, risk analysis).
- **Why this decision was made:** Google Gemini natively supports structured outputs (`GenerateContentConfig(response_mime_type="application/json", response_schema=schema)`), aligning with our existing Gemini embedding infrastructure (DEC-010) and avoiding secondary vendor dependencies (Rule 2). Isolating provider-specific logic behind `StructuredLLMProvider` decouples domain schemas from Gemini APIs and allows swapping providers or injecting mock clients for zero-cost, 100% deterministic test execution. A defensive post-processing validator ensures robustness against edge cases such as markdown fences, unclosed brackets, or type mismatches.
- **Alternatives considered:** Instructor library; raw unconstrained JSON prompt generation with manual regex; OpenAI Structured Outputs.
- **Why alternatives were rejected:** The Instructor library adds an external dependency that wraps SDK clients opacity and violates Rule 2 when Pydantic v2 + `google-genai` native JSON schema achieves the same goal with full transparency and zero extra weight. Unconstrained prompt parsing frequently hallucinates malformed JSON. OpenAI adds an unnecessary multi-vendor billing dependency when Gemini is already the primary AI provider.
- **Consequences / Trade-offs:** Upstream LLM responses must strictly conform to target Pydantic schemas; failures raise explicit typed exceptions that callers must handle or retry. Domain-specific schemas remain separate from the provider infrastructure.
- **Phase:** Phase 6A
- **Date:** 2026-09-13

### DEC-030: Clause Extraction Architecture & Deterministic Processing
- **Decision:** Extract contractual clauses from `DocumentChunk` records deterministically ordered by `chunk_index.asc()` using `StructuredLLMProvider` (`gemini-2.5-flash` with `ChunkClauseExtractionResult` Pydantic schema). Persist extracted clauses directly into the existing `clauses` database table preserving strict evidence lineage (`clause → chunk → page → contract`). Implement idempotent execution where rerun returns existing clauses without making redundant LLM calls unless `force_reextract=True`.
- **Context:** Phase 6B requires extracting structured legal clauses (clause type, verbatim text, section/label, page number) from document chunks ahead of downstream obligation extraction and risk analysis.
- **Why this decision was made:** Bounding clause extraction to chunk boundaries preserves 1-indexed source page provenance and chunk references. Ordering by `chunk_index.asc()` ensures deterministic document traversal. Using the Phase 6A validation layer protects the extraction pipeline against malformed JSON or schema violations. Reusing the initial database `clauses` table avoids premature migrations (Rule 1, Rule 2, Rule 10). Atomic transaction commit per contract guarantees all-or-nothing persistence with automatic rollback on error.
- **Alternatives considered:** Full-document whole-text extraction in a single prompt; regex-only clause extraction; creating new clause tables.
- **Why alternatives were rejected:** Whole-document extraction exceeds prompt context reliability on large enterprise contracts and loses granular page/chunk lineage. Regex-only extraction fails on diverse legal phrasing and boilerplate variants. Modifying or adding new clause tables is unnecessary when the existing `clauses` table schema already supports all required fields.
- **Consequences / Trade-offs:** Chunks are processed sequentially; very large contracts (e.g. 100+ chunks) take time proportional to chunk count. Future optimization could batch chunks concurrently within safe rate limits.
### DEC-031: Obligation Extraction Architecture, Schema Migration & Evidence Lineage
- **Decision:** Extract structured contractual obligations from previously extracted `Clause` records using `StructuredLLMProvider` (`gemini-2.5-flash` with `ClauseObligationExtractionResult` Pydantic schema). Apply Alembic migration (`c82e75f1b94a`) to extend `obligations` with `obligation_type` (VARCHAR(100), indexed), `deadline_info` (VARCHAR(500)), and `extraction_confidence` (FLOAT). Preserve strict 5-tier source evidence traceability (`obligation → clause → chunk → page → contract`). Implement idempotent execution where rerun returns existing obligations without invoking the LLM unless `force_reextract=True`. Expose REST endpoints `POST /contracts/{contract_id}/extract-obligations` and `GET /contracts/{contract_id}/obligations` (with versioned `/api/v1` aliases).
- **Context:** Phase 6C requires identifying, categorizing, and tracking actionable contractual obligations (title, description, responsible party, category/type, relative or absolute deadlines, frequency, and verbatim evidence text) from clauses extracted in Phase 6B.
- **Why this decision was made:** Extracting obligations from discrete, classified clauses provides focused semantic context and avoids token-window degradation. Preserving direct foreign keys to both `source_clause_id` and `source_chunk_id`, along with `page_number`, provides transparent auditability and enables the UI to deep-link directly to the exact source clause and PDF page. Adding `deadline_info` accommodates flexible relative deadlines (e.g., "within 30 days of invoice receipt", "at least 60 days prior to expiration") that cannot be coerced into a rigid calendar Date. Migration `c82e75f1b94a` was applied and verified for full downgrade reversibility on Neon PostgreSQL.
- **Alternatives considered:** Extracting obligations directly from raw document chunks; whole-document extraction; storing deadline info solely in `description`.
- **Why alternatives were rejected:** Raw chunk extraction duplicates clause parsing and risks inconsistent clause-obligation mapping. Whole-document extraction suffers from context loss and hallucination. Storing deadline text solely in description prevents programmatic filtering and deadline tracking.
- **Consequences / Trade-offs:** Obligation extraction requires clauses to exist; attempting extraction on a contract without clauses returns 400 Bad Request.
- **Phase:** Phase 6C
- **Date:** 2026-09-13

### DEC-032: Contract Fact Extraction Architecture, Schema & Evidence Lineage
- **Decision:** Extract structured contract-level facts (effective date, expiration date, contract value, payment terms, currency, parties, governing law, notice period, renewal term, termination notice period, liability cap, dispute forum, etc.) from previously extracted `Clause` records using `StructuredLLMProvider` (`gemini-2.5-flash` with `ClauseFactExtractionResult` Pydantic schema). Apply Alembic migration (`e41a982f63cb`) creating the dedicated `contract_facts` table with columns `contract_id`, `source_clause_id`, `source_chunk_id`, `fact_key`, `fact_value`, `fact_value_json`, `verbatim_evidence`, `page_number`, and `confidence`. Preserve strict 5-tier evidence lineage (`fact → source clause → chunk → page → contract`). Implement idempotent execution where rerun returns existing facts without calling the LLM unless `force_reextract=True`. Expose REST endpoints `POST /contracts/{contract_id}/extract-facts` and `GET /contracts/{contract_id}/facts` (with versioned `/api/v1` aliases).
- **Context:** Phase 6D requires extracting reliable, auditable contract-level facts to serve as input data for downstream deterministic risk rule evaluation (Phase 6E) and contract comparison.
- **Why this decision was made:** Extracting facts from classified clauses bounds the context window, produces precise clause and page citations, and prevents context dilution. Persisting facts in a dedicated `contract_facts` table with explicit foreign keys to `contracts`, `clauses`, and `document_chunks` guarantees referential integrity and transparent citation drill-down. Providing both textual `fact_value` and optional `fact_value_json` supports both scalar facts (dates, periods) and compound facts (party rosters, tiered payment terms). Strict validation prevents the LLM from hallucinating values when a fact is absent from the contract text.
- **Alternatives considered:** Whole-document fact extraction prompt; extracting facts from raw unchunked PDF text; embedding facts into `contracts` table columns.
- **Why alternatives were rejected:** Whole-document prompts lose page-level evidence lineage and suffer from context degradation on large contracts. Extracting from raw PDF bypasses clause classification. Storing facts as ad-hoc columns on `contracts` lacks flexibility for variable contractual structures and prevents 1-to-many evidence citations.
- **Consequences / Trade-offs:** Fact extraction requires clauses to exist; attempting extraction on a contract without clauses returns 400 Bad Request.
- **Phase:** Phase 6D
- **Date:** 2026-09-13

### DEC-033: Evidence Data Model, Schema & Lineage Architecture
- **Decision:** Implement a persistent, source-oriented, and immutable `Evidence` SQLAlchemy ORM model and corresponding Pydantic v2 schemas (`EvidenceBase`, `EvidenceCreate`, `EvidenceResponse`, `EvidenceLineage`, `EvidenceListResponse`). Apply Alembic migration `a71f49b1a03e` creating the `evidence` table with foreign keys `contract_id` (CASCADE), `source_clause_id` (SET NULL), and `source_chunk_id` (SET NULL), along with `source_item_type` (`'clause' | 'obligation' | 'contract_fact'`), `source_item_id`, `source_item_reference`, `page_number`, `source_text`, `char_start`, and `char_end`. Enforce strict 6-tier evidence lineage (`evidence → source item → clause → chunk → page → contract`). Implement database check constraints (`ck_evidence_page_number_positive`, `ck_evidence_char_start_non_negative`, `ck_evidence_char_end_gte_start`, `ck_evidence_source_item_type_valid`) and indexes (`ix_evidence_contract_id`, `ix_evidence_source_clause_id`, `ix_evidence_source_chunk_id`, `ix_evidence_source_item`, `ix_evidence_contract_page`, `ix_evidence_created_at`). Enforce immutability through omitting `updated_at` and attaching a SQLAlchemy `before_update` event listener preventing in-place mutations.
- **Context:** Phase 7A requires establishing a dedicated evidence model to anchor all extracted contract entities (clauses, obligations, contract facts) directly to immutable textual and structural source spans within the contract document before citations, RAG, and UI highlight integration.
- **Why this decision was made:** Centralizing evidence in a dedicated table allows polymorphic citation across multiple entity types without duplicating verbatim text or span coordinates across every domain model. Linking directly to parent contract, source clause, and document chunk preserves full lineage trace back to the PDF page and contract root. Enforcing immutability ensures historical evidence observations cannot be tampered with or altered after creation.
- **Alternatives considered:** Embedding evidence text and spans solely within each individual domain entity table; storing JSON blobs of evidence; dynamic unpersisted lineage calculation.
- **Why alternatives were rejected:** Embedding evidence within domain entities duplicates schema columns and makes cross-entity evidence querying inefficient. Unpersisted lineage lacks referential integrity and auditability. JSON blobs prevent database-level foreign keys and indexing.
- **Consequences / Trade-offs:** Evidence records must be linked to a valid contract and source item; deleting a contract cascades to its evidence, while deleting a chunk or clause nullifies the respective foreign key to preserve historical auditability.
- **Phase:** Phase 7A
- **Date:** 2026-09-13

### DEC-034: Evidence API, Lineage Tracing & Deterministic Validation
- **Decision:** Implement dedicated REST API endpoints under `/contracts/{contract_id}/evidence` (and `/api/v1` aliases) providing CRUD listing, source item filtering (`source_item_type`, `source_item_id`, `page_number`), and complete 6-tier lineage resolution (`/lineage`). Implement deterministic evidence validation (`POST /contracts/{contract_id}/evidence/validate`) verifying contract ownership, source item presence, structural clause/chunk integrity, page consistency, verbatim substring containment, and span alignment.
- **Context:** Evidence records anchor extracted domain entities to source documents. Downstream citations and UI highlights require verifying that evidence has not become stale, orphaned, or corrupted.
- **Why this decision was made:** Exposing dedicated evidence retrieval and lineage tracing endpoints ensures the frontend and citation views can query provenance without traversing disparate domain tables. Providing deterministic validation enables the platform to detect text mismatches, unlinked entities, or page divergence without expensive LLM round-trips.
- **Alternatives considered:** Relying purely on database foreign keys without text or page checks; delegating validation to runtime LLM re-extraction; calculating lineage ad-hoc on the frontend.
- **Why alternatives were rejected:** Foreign keys do not check verbatim text authenticity or span boundaries against underlying chunks. LLM-based validation is non-deterministic, slow, and expensive. Frontend lineage calculation duplicates data and exposes raw internal IDs.
- **Consequences / Trade-offs:** Validation requires loading referenced chunk/clause records from the database to perform string and page checks.
- **Phase:** Phase 7B & Phase 7C
- **Date:** 2026-09-13

### DEC-035: Deterministic Contract Risk Engine & Idempotent Evaluation
- **Decision:** Implement a modular, deterministic risk rule architecture (`BaseRiskRule`, `ContractEvaluationContext`, `evaluate_contract_rules`) evaluating structured contract facts, clauses, and obligations. Strictly prohibit the LLM from determining risk severity or triggering rules nondeterministically. Implement renewal rules (`RULE_CONTRACT_EXPIRED`, `RULE_CONTRACT_EXPIRING_SOON`, `RULE_AUTO_RENEWAL_ACTIVE`, `RULE_AUTO_RENEWAL_SHORT_NOTICE`) and contract risk rules (`RULE_TERMINATION_NOTICE_SHORT`, `RULE_UNCAPPED_LIABILITY`, `RULE_BROAD_INDEMNIFICATION`, `RULE_MISSING_GOVERNING_LAW`, `RULE_HIGH_PRIORITY_OVERDUE_OBLIGATION`). Preserve strict 6-tier evidence lineage: `risk → rule → structured fact/clause/obligation → evidence → chunk → page → contract`. Provide idempotent evaluation via `POST /contracts/{contract_id}/risks/evaluate` (returns existing signals unless `force_reevaluate=True`) and listing via `GET /contracts/{contract_id}/risks`.
- **Context:** Core ContractIQ design rule 12 mandates: *RAG finds evidence. Structured extraction turns evidence into data. Deterministic rules turn structured data into actionable risk intelligence.*
- **Why this decision was made:** Legal and procurement risk evaluation must be explainable, consistent, auditable, and defendable. LLMs are non-deterministic and can generate variable severity ratings across identical inputs; deterministic rules operating over structured facts provide 100% reproducible risk flags with exact rule citations and action recommendations.
- **Alternatives considered:** Asking LLM prompts to output risk ratings and scores directly; computing risks dynamically on the frontend without persistence; hardcoded heuristic filters without an extensible rule framework.
- **Why alternatives were rejected:** LLM risk scoring produces hallucinations and non-reproducible outputs. Frontend calculation prevents central reporting and database audit trails. Hardcoded scripts lack extensibility.
- **Consequences / Trade-offs:** Risk rules only detect risks for which structured facts, clauses, or obligations were successfully extracted.
- **Phase:** Phase 8A–8D
- **Date:** 2026-09-13

### DEC-036: Grounded RAG Generation & Deterministic Citation Validation
- **Decision:** Implement a bounded, strictly grounded RAG generation pipeline (`answer_contract_query_grounded`, `build_grounded_context`, `verify_citation`) that couples hybrid retrieval (pgvector cosine + PostgreSQL FTS via RRF) with structured Pydantic answer schema generation (`StructuredRAGAnswerLLM`). Enforce deterministic citation verification: every claim citation is cross-validated against retrieved chunks for contract ownership, page number match, and verbatim text presence. If hybrid retrieval yields 0 matches or drops below minimum score threshold, or if LLM signals insufficient evidence, immediately return a safe, grounded not-found response without inventing contractual facts. Maintain strict lineage: `answer → claim → citation/evidence → chunk → page → contract`.
- **Context:** Core ContractIQ design rule 12 mandates: *RAG finds evidence. Structured extraction turns evidence into data. Deterministic rules turn structured data into actionable risk intelligence. Answers must always link to verifiable, page-level clause citations.*
- **Why this decision was made:** Legal question answering requires zero tolerance for hallucinated contractual commitments or fictitious clause citations. By enforcing confidence gating, bounding context to top-ranked chunks, requiring structured claim-by-claim citations, and validating citation verbatim text and page numbers against the database, the system produces explainable, auditable answers where every assertion is proven by physical contract text.
- **Alternatives considered:** Freeform markdown generation with post-hoc regex parsing; relying entirely on LLM self-verification without programmatic citation matching; generating answers without chunk/page bounding.
- **Why alternatives were rejected:** Freeform markdown outputs frequently hallucinate fake page numbers and non-existent clause references. Unbounded or unverified LLM answers cannot be audited or defended in enterprise procurement workflows.
- **Consequences / Trade-offs:** Queries asking for information not present in the contract receive explicit insufficient-evidence responses rather than speculative answers.
- **Phase:** Phase 9A–9E
- **Date:** 2026-09-13

### DEC-037: AI Analyst API Architecture & Multi-Contract Scoping
- **Decision:** Implement dedicated AI Analyst service and REST endpoints (`POST /analyst/query`, `POST /analyst/contracts/{contract_id}/query`, `POST /analyst/query/cross`) providing single-contract and multi-contract comparative question-answering. Enforce strict document scoping across multiple contracts by isolating retrieval per contract, formatting partitioned context blocks with explicit contract boundary delimiters, and validating citations against each referenced contract's chunk records. Flag citations referencing chunks outside queried contracts with `CitationVerificationStatus.WRONG_CONTRACT`. Return structured claims with full 6-tier evidence lineage (`answer → claim → evidence → chunk → page → contract`) and optional retrieval debug metadata (method, selected chunks, ranks, scores) while strictly prohibiting the exposure of vector embeddings or secret credentials.
- **Context:** Enterprise users need both deep single-contract inquiries and comparative contract analysis (e.g. comparing SLA termination or liability caps across multiple vendors) without risk of cross-document hallucination or evidence bleeding.
- **Why this decision was made:** Grouping single-contract and multi-contract analysis under a dedicated analyst service layer ensures consistent claim citation validation, confidence gating, and evidence linkage. Strict scoping prevents the LLM from misattributing obligations between competing agreements. Exposing optional debug metadata provides full auditability of retrieval decisions without leaking sensitive infrastructure secrets.
- **Alternatives considered:** Merging chunks from all contracts into an unstructured retrieval pool; delegating cross-contract comparisons purely to frontend multi-prompting; omitting citation validation on multi-contract queries.
- **Why alternatives were rejected:** Unstructured chunk pooling causes evidence bleeding across contracts. Frontend orchestration increases latency and fails to produce unified comparative evidence traces. Omitting citation validation allows hallucinated comparisons.
- **Consequences / Trade-offs:** Multi-contract queries require running hybrid retrieval per contract and constructing larger bounded prompt contexts.
- **Phase:** Phase 10A–10E
### DEC-038: Cross-Contract Structured Comparison Engine
- **Decision:** Implement dedicated cross-contract comparison schemas (`comparison.py`), service layer (`comparison_service.py`), and REST API endpoints (`POST /contracts/compare` and `GET /contracts/compare` with versioned `/api/v1` aliases). The comparison engine evaluates 2 to 10 contracts using already-extracted structured data (`Contract`, `ContractFact`, `Obligation`, `Evidence`). Fields compared include financial values, notice periods, term dates, governing law, and key obligations. Computes deterministic variance analysis (percentage variance, absolute numeric differences, day differences, missing term detection) entirely in application code without LLM hallucination. Generates complete 6-tier evidence citations (`comparison -> fact/obligation -> chunk -> page -> contract`) and strictly detects and flags broken or mismatched contract lineage (`WRONG_CONTRACT`).
- **Context:** Enterprise procurement, legal, and vendor operations teams must compare terms across competing vendor agreements or renewals without relying on ungrounded or non-deterministic generative summaries.
- **Why this decision was made:** By leveraging deterministic comparison logic directly over verified structured facts and obligations, we eliminate hallucination, guarantee 100% mathematical consistency for financial/notice comparisons, and preserve rigorous auditability back to exact contract page numbers. Reusing existing extracted facts avoids redundant LLM API costs and token latency.
- **Alternatives considered:** Feeding all contract texts directly into an LLM context window to generate a comparative table in Markdown/JSON.
- **Why alternatives were rejected:** Raw LLM generation across multiple large documents is non-deterministic, expensive, prone to missing subtle differences in numerical terms, and frequently hallucinates citations or mixes up parties.
- **Consequences / Trade-offs:** Comparison relies on existing extracted structured facts and obligations. If a field was not extracted or is absent in a contract, the engine safely marks it as unavailable (`is_available=False`, `MISSING_FIELD`) rather than guessing.
### DEC-039: Obligation Query & Deterministic Analysis Architecture
- **Decision:** Implement dedicated obligation query and analysis service layer (`obligation_service.py`), Pydantic v2 request/response schemas (`obligation_api.py`), and REST API endpoints (`GET /contracts/{contract_id}/obligations/query`, `POST /contracts/{contract_id}/obligations/query`, and `GET /contracts/{contract_id}/obligations/{obligation_id}`). The service supports multi-facet filtering (responsible party, obligation type, status, priority, recurrence, explicit due date existence, and calendar due date bounds). Every returned obligation resolves full 6-tier evidence lineage (`obligation → clause → chunk → page → contract`) and deterministically verifies authenticity, flagging `WRONG_CONTRACT`, `CHUNK_NOT_FOUND`, `PAGE_MISMATCH`, or `TEXT_MISMATCH`. Computes deterministic derived status (`is_overdue`, `days_until_due`, `cadence`, `confidence_tier`) and aggregate summary metrics (`by_responsible_party`, `by_obligation_type`, `recurring_count`, `overdue_count`, `upcoming_count`, `lineage_integrity_summary`) 100% in application code without LLM hallucination.
- **Context:** Phase 12 requires contract-scoped obligation retrieval, filtering, deterministic analysis, and evidence-backed lineage verification ahead of frontend dashboard and interactive citation rendering.
- **Why this decision was made:** Computing derived analysis (e.g. overdue flags, days remaining, party distributions) directly in application code guarantees mathematical precision and prevents LLM non-determinism from guessing due dates or legal responsibilities. Preserving the 6-tier lineage trace back to source chunks and pages ensures auditability. Strict contract scoping prevents cross-contract obligation leakage.
- **Alternatives considered:** Relying purely on LLM prompts to analyze obligation schedules; using client-side JavaScript for all obligation filtering and aggregation.
- **Why alternatives were rejected:** LLMs are non-deterministic and can hallucinate deadlines. Pure client-side filtering requires fetching all contract data to the browser, which creates performance and security concerns.
- **Consequences / Trade-offs:** Derived analysis uses structured data already extracted. If dates or parties were absent in the contract text, the engine safely marks them as unspecified without guessing.
- **Phase:** Phase 12A–12E
### DEC-040: JWT Authentication & Per-User Contract Isolation
- **Decision:** Implement stateless JWT access tokens signed with HMAC-SHA256 (`HS256`) and cryptographically salted password hashing using standard library PBKDF2-HMAC-SHA256 (600,000 rounds, 16-byte random salt). Store hashed passwords on the `User` model (`hashed_password`). Implement user registration (`POST /auth/register`), login (`POST /auth/login`), and authenticated profile retrieval (`GET /auth/me`). Add FastAPI auth dependency guards (`get_current_user`, `get_current_user_optional`, `verify_contract_access`) to enforce contract ownership (`Contract.uploaded_by == user.id`), preventing IDOR attacks on contracts and cascading child entities while granting administrative access across all records for `admin` role users. Public health endpoints remain unauthenticated.
- **Context:** Enterprise multi-tenant operation requires strict access control, contract isolation, prevention of unauthorized cross-user reads/updates/deletes (IDOR), and secure credential storage without plaintext passwords or token leakage.
- **Why this decision was made:** Using standard library PBKDF2-HMAC-SHA256 and HS256 JWT eliminates external library bloat (adhering strictly to Rule 2 of `AGENTS.md`) while providing high-grade NIST/OWASP-compliant resistance against brute-force attacks. Binding contracts to users via foreign key `uploaded_by` and validating access in both CRUD queries and service dependencies guarantees mathematical access segregation.
- **Alternatives considered:** External authentication providers (Firebase/Auth0/Supabase Auth); Argon2-cffi / bcrypt C-extensions; session-based cookie cookies with database-backed session tables.
- **Why alternatives were rejected:** External auth services introduce third-party cloud dependencies and latency. C-extension hashing libraries require external C compilers on Windows environments, creating deployment friction. Stateless JWTs avoid database roundtrips for token validation while keeping horizontal scaling straightforward.
- **Consequences / Trade-offs:** Revoking active JWTs before natural expiration requires token blocklisting or rotating the secret key.
- **Phase:** Phase 13A–13E
- **Date:** 2026-09-14

### DEC-041: Grounded RAG Quality Evaluation & Invariant Thresholds
- **Decision:** Implement an offline, deterministic evaluation suite (`app.evaluation.grounded_evaluator`) and quality metric framework (`app.evaluation.metrics`) measuring groundedness, citation validity, claim completeness, and cross-contract isolation. Store a version-controlled benchmark dataset in JSON (`grounded_eval_dataset.json`) containing 16 benchmark cases across 3 realistic agreements (Enterprise Cloud MSA `c1`, Apex SaaS Agreement `c2`, Empty Logistics Agreement `c3`). Enforce zero-tolerance production invariants:
  - Wrong-Contract Citation Acceptance: 0.0%
  - Hallucinated Chunk Citation Acceptance: 0.0%
  - Verbatim Text Mismatch Rejection: 100.0%
  - Insufficient-Evidence Detection Rate: 100.0%
  Evaluate 13 explicit failure modes deterministically via `MockEvalStructuredLLMProvider` and orthogonal embeddings with zero external Gemini API calls and zero billing dependencies. Export comprehensive machine-readable JSON reports and human-readable Markdown evaluation summaries.
- **Context:** Phase 17 requires systematic, reproducible verification of RAG quality, hallucination prevention, and failure-case recovery before production hardening and deployment.
- **Why this decision was made:** LLMs in production risk subtle hallucinations (e.g. citing chunks from wrong contracts, misquoting terms, or generating confident answers when context is lacking). Deterministic evaluation provides automated regression gating in CI/CD without live LLM non-determinism, token costs, or rate limits. Enforcing zero tolerance on wrong-contract citations and hallucinated chunk IDs guarantees legal auditability and safety.
- **Alternatives considered:** Live LLM-as-a-judge (RAGAS, TruLens, DeepEval); manual spot checks; reliance solely on unit tests.
- **Why alternatives were rejected:** LLM-as-a-judge approaches introduce non-deterministic judge scoring, high token costs, and vendor API rate limit failures in automated CI pipelines. Manual spot checks provide no regression protection.
- **Consequences / Trade-offs:** Evaluation assesses grounded extraction and citation validation against fixed benchmark ground truths; extending evaluation to novel legal clauses requires adding curated cases to the benchmark dataset.
### DEC-042: Prompt Injection Defense, Universal IDOR Enforcement & Secret Hygiene Standards
- **Decision:** Implement multi-layered security and reliability controls across backend query pipelines, API routers, upload handlers, and global exception handlers:
  1. **Prompt Injection Hardening:** Bounded all retrieved contract chunks in `<untrusted_contract_text chunk_id="{id}" page="{page}">` XML tags and injected defensive system directives forbidding LLMs from treating contract text as system commands, ignoring formatting rules, or bypassing citation requirements. Preserved 100% exact substring matching for citation validation.
  2. **Universal Tenancy & IDOR Protection:** Enforced `verify_contract_access_by_id` and `verify_contracts_access_by_ids` across all single-contract and multi-contract routes (`/contracts/*`, `/analyst/*`, `/contracts/compare`, `/obligations/*`). Users cannot access, query, extract, or compare contracts belonging to other tenants.
  3. **Input & File Upload Hardening:** Enforced `sanitize_filename` path traversal prevention, `%PDF-` magic byte inspection, 20MB file size ceiling, non-empty payload requirements, and atomic file removal on database failure.
  4. **Secret Scrubbing & Exception Masking:** Added `mask_secrets` utility scrubbing database passwords, `postgresql://` URIs, `GEMINI_API_KEY`, JWT secret tokens, and Authorization Bearer credentials from all client-facing error payloads and FastAPI global exception handlers.
- **Context:** Phase 18 requires rigorous enterprise security, prompt injection defenses, tenant boundary enforcement, and credentials safety before production deployment.
- **Why this decision was made:** RAG applications process untrusted user documents which may contain adversarial prompt injection payloads designed to leak system instructions or fabricate claims. Without universal IDOR checks, subresource endpoints (e.g. `/contracts/{id}/clauses`) risk leaking contractual data across organizations. Unhandled exceptions or error messages risk exposing DB connection strings or LLM API keys.
- **Alternatives considered:** Relying solely on client-side authentication checks; trusting raw LLM instructions without XML structural boundaries; relying on raw FastAPI traceback logging in production.
- **Why alternatives were rejected:** Client-only checks leave REST API endpoints vulnerable to direct IDOR attacks. Unbounded LLM context allows delimiter collision and instruction hijacking. Raw tracebacks frequently leak DB connection strings and credentials.
- **Consequences / Trade-offs:** Every contract-scoped subresource query performs an ownership check against `Contract.uploaded_by` (or admin role), ensuring rock-solid multi-tenant isolation.
- **Phase:** Phase 18A–18E
- **Date:** 2026-09-14

### DEC-043: Automated Secret Scanning & Key Remediation Protocol
- **Decision:** Implement a deterministic repository secret scanner (`app.core.secret_scanner`) and automated regression test suite (`tests/test_secret_scanner.py`) to enforce zero-secret commitments into version control. Purged the exposed Google API key from commit `557b9ae` via Git history rewrite (`git commit --amend`), replaced test fixtures with dynamic synthetic string constructors, and verified complete exclusion of `.env` files. Mandate developer key rotation for any exposed credential.
- **Context:** Following Phase 18 hardening, an exposed Google API key in unit test mock assertions was flagged by GitHub Secret Scanning. Immediate remediation required purging the secret from Git history, replacing static strings with synthetic mock constructs, adding pre-commit/test secret scanning, and marking the old key as compromised.
- **Why this decision was made:** Automated secret detection prevents accidental leaks of third-party API keys, JWT secrets, database connection strings, or private keys before commits are pushed to remotes. Rewriting the single affected commit ensures the secret is eliminated from reachable branch history.
- **Alternatives considered:** Simply adding a follow-up commit without rewriting history; relying entirely on external pre-commit hooks or GitHub remote scanners.
- **Why alternatives were rejected:** Leaving the secret in Git history leaves it reachable and vulnerable, keeping security alerts open. Remote scanners detect leaks after they occur rather than preventing them locally.
- **Consequences / Trade-offs:** Git history tip was amended; the exposed Google API key must be revoked and rotated in Google AI Studio / Cloud Console.
- **Phase:** Phase 18 Recovery
- **Date:** 2026-09-14

### DEC-044: Performance & Observability Architecture
- **Decision:** Establish a consolidated, leak-safe performance and observability framework:
  1. **Request Correlation & Latency Middleware:** `RequestIDMiddleware` generates or propagates `X-Request-ID` across every HTTP request and emits structured access log records measuring wall-clock duration (`duration_ms`), HTTP method, templated route, and status code.
  2. **Safe Structured Logging:** `configure_logging()` configures Python logging with `SafeLoggingFilter`, automatically scrubbing `DATABASE_URL` credentials, JWT Bearer tokens, Gemini API keys (`AIza...`), and authorization headers from all emitted records and tracebacks before reaching stdout. In production (`app_debug=False`), logs are emitted as compact JSON lines.
  3. **Multi-Stage Pipeline Profiling:** Instrumented discrete ContractIQ execution stages with wall-clock timing: `semantic_retrieval`, `keyword_retrieval`, `hybrid_rrf_fusion`, `db_vector_similarity_query`, `db_keyword_fts_query`, `gemini_embedding_batch`, `gemini_structured_llm_call`, `citation_validation`, and end-to-end `rag_pipeline_execution`. All metadata is strictly filtered through `SAFE_LOG_KEYS` to guarantee zero PII or contract text leakage.
  4. **Database Performance Indexing:** Added Alembic migration `f31920b7c102` introducing composite indexes: `document_chunks(contract_id, chunk_index)` to accelerate chunk ordering/assembly, `contract_facts(contract_id, fact_key)` to accelerate fact retrieval in comparison and queries, and `clauses(contract_id, clause_type)` to accelerate clause filtering in risk analysis.
  5. **Cloud Probing & Health Diagnostics:** Enhanced `/health` with safe environment, model, and connectivity flags without secrets. Added dedicated `/health/liveness` (process responsiveness) and `/health/readiness` (database dependency readiness returning 200/503) probes for production infrastructure orchestration.
- **Context:** Enterprise-grade deployment requires actionable latency observability and reliable performance diagnostics while strictly preserving secret isolation and data privacy.
- **Why this decision was made:** Complex multi-step pipelines (dense vector search, FTS, RRF, LLM generation, citation verification) require discrete timing visibility to identify performance bottlenecks and monitor upstream provider reliability without incurring external infrastructure complexity.
### DEC-045: Production Deployment & Platform Hardening Architecture
- **Decision:** Standardize production deployment across PaaS (Render / Railway), Serverless/Static Hosts (Vercel / Cloudflare Pages / Netlify), and Containerized Environments (Docker / Docker Compose):
  1. **Production Configuration Invariants:** Implemented strict Pydantic `@model_validator` that refuses to boot in production (`APP_ENV=production`) if `JWT_SECRET_KEY` is the dev default or < 32 characters, if `DATABASE_URL` is unconfigured, or if `GEMINI_API_KEY` is missing. Automatically forces `APP_DEBUG=False` in production, disabling Swagger UI (`/docs`, `/redoc`) and SQL echoing.
  2. **CORS Hardening:** Configured `cors_allowed_origins` based on `CORS_ORIGINS` environment variable in production, rejecting wildcard `*` with credentials and allowing only explicit frontend domains.
  3. **Multi-Target Deployment Artifacts:** Provided lightweight containerization (`backend/Dockerfile` with non-root user and healthcheck), entrypoint migration script (`backend/start.sh`), declarative PaaS blueprint (`render.yaml`), Docker Compose (`docker-compose.prod.yml`), and static SPA client-side rewrite rules (`public/_redirects`, `vercel.json`).
  4. **Database Migration Safety:** Production deployments execute `alembic upgrade head` before starting Uvicorn server processes. Schema migrations remain transactional and idempotent.
- **Context:** Transitioning ContractIQ from local development to production requires guaranteed environment validation, CORS isolation, SPA client-side routing, and simple reproducibility.
- **Why this decision was made:** Eliminates deployment mistakes (like booting with default dev JWT secrets or unmasked database errors) at validation time while keeping operational complexity low enough for a single student engineer to defend in an interview.
- **Alternatives considered:** Complex Kubernetes Helm charts; separate microservices for frontend and backend; managed auth services.
- **Why alternatives were rejected:** Over-engineering violates Rule 2, Rule 10, and Rule 11. The chosen architecture is fully portable across standard cloud providers.
- **Consequences / Trade-offs:** In production mode, environment variables must be populated before application startup.
- **Phase:** Phase 20A–20E
- **Date:** 2026-09-14

### DEC-046: Final Production Hardening, Secret Isolation & Operational Reliability
- **Decision:** Execute comprehensive production hardening across all application tiers:
  1. **Deployment Execution Fix:** Hardened `backend/start.sh` entrypoint to properly expand `${PORT:-8000}`, preventing container startup failure when deploying to PaaS/Docker environments.
  2. **Safe Exception Sanitization:** Sealed client-facing error leakage in grounded RAG (`query_contract_grounded`) and analyst routes by routing all exception messages through `mask_secrets` while logging diagnostic stack traces server-side with structured `logger.error` and request correlation IDs.
  3. **Multi-Tenant Security Architecture Verification:** Validated JWT token verification (tampered signature rejection, expired token 401, inactive user 403), contract ownership scoping (IDOR 403 prevention across tenants), and verified that unauthenticated callers on optional-auth endpoints are strictly bounded by contract scoping without exposing internal state.
  4. **Schema & Migration Verification:** Reconciled model test expectations (`contract_facts`, `evidence` in `test_models.py`) and verified live Neon database migration head `f31920b7c102` (`test_vector_schema.py`).
  5. **Comprehensive Failure-Mode Testing:** Created 96-test automated regression suite (`backend/tests/test_phase21_final_hardening.py`) verifying JWT edge cases, file upload safety (magic bytes, size, traversal), deterministic risk engine boundary conditions, grounded RAG failure modes (no retrieval, low confidence, text/page/contract citation mismatches), secret scrubbing, and deployment artifacts.
- **Context:** Phase 21 final hardening establishes the production-grade reliability, security, and interview-defensible integrity of ContractIQ without adding speculative infrastructure or rewriting working functionality.
- **Why this decision was made:** Eliminates real security leakage in API error returns, prevents deployment failure on custom ports, and guarantees that every failure mode has an automated regression test asserting safe behavior.
- **Alternatives considered:** Adding third-party WAF or API gateway proxies; rewriting the auth layer to require mandatory authentication on all routes.
- **Why alternatives were rejected:** Violates Rule 1, Rule 2, and Rule 10. The existing architecture is clean, explainable, and fully verified with 223+ passing tests.
- **Consequences / Trade-offs:** Unowned/demo contracts remain accessible for demo evaluation, while owned contracts are protected against cross-tenant access.
- **Phase:** Phase 21
- **Date:** 2026-09-15

---

### DEC-047: Master Bug-Fix Remediation (Settings, PDF Evidence Viewer, Library Consistency, Comparison Matrix, and Analyst Single/Cross Routing)
- **Decision:** Execute targeted fixes for the 6 reported application bugs across the existing backend and frontend while strictly preserving existing API contracts, database schema, authentication/ownership model, and deterministic business logic:
  1. **Settings Navigation & Profile Page:** Implemented `/settings` route, `Settings.tsx` component, sidebar navigation link, and header breadcrumbs for authenticated user profile review, workspace status, and security hygiene (without building an unrequested admin portal).
  2. **PDF Evidence Viewer:** Added `GET /contracts/{contract_id}/pdf` endpoint returning `FileResponse` with tenant ownership verification (`verify_contract_access`) and path traversal security. Updated `ContractOverview.tsx` to display original contract PDFs in an embedded preview alongside extracted evidence chunks.
  3. **Obligation Center & Library Data Consistency:** Purged mock contract and obligation fallbacks from `Obligations.tsx`, `Contracts.tsx`, and `ContractOverview.tsx`. Handled empty states and backend errors cleanly without fabricating mock data.
  4. **Obligation to Contract Deterministic Navigation:** Ensured obligation list items link directly to actual contract UUIDs (`/contracts/${ob.contractId}`) without falling back to mock IDs or defaulting to arbitrary mock contracts.
  5. **Compare Matrix Real Data & 2-10 Selection:** Removed hardcoded `fallbackCategories` and `mockContracts` from `Compare.tsx`. Expanded contract selection to support 2 to 10 contracts (removing the rigid 5-contract ceiling and allowing full deselection). Rendered side-by-side variance matrix directly from `ContractComparisonResponse`.
  6. **Analyst Single vs Cross Query Routing:** Preserved the strict backend API signature (`POST /analyst/contracts/{id}/query` for 1 selected contract; `POST /analyst/query/cross` for 2–10 contracts) via dynamic routing in `analystApi.query` and `Analyst.tsx`, maintaining Pydantic validation integrity.
- **Context:** User identified 6 concrete functional and UI disconnects between the frontend and the real database/backend.
- **Why this decision was made:** Adheres to Mandatory Rules 1, 2, 3, 7, 8, and 12. Connects all views to genuine PostgreSQL state, removes deceptive mock fallbacks, and guarantees authentic evidence-first contract intelligence.
- **Alternatives considered:** Weakening backend schema validation on `/analyst/query` to accept 1 contract; replacing broken mock data with newer mock datasets.
- **Why alternatives were rejected:** Explicitly prohibited by master instructions. Weakening backend schemas compromises type safety and breaks existing API contracts.
- **Consequences / Trade-offs:** If a contract was uploaded prior to PDF archiving or lacks raw files, the PDF tab displays an authentic 404 message ("Original PDF not stored for this contract") rather than a fake document.
- **Phase:** Phase 21 Post-Audit
- **Date:** 2026-09-17

---




## 3. Pending & Undecided Decisions (To Be Documented in Future Phases)


The following architectural decisions have **not yet been made** or are partially resolved:

### DEC-011: LLM Provider for Extraction & Analysis
- **Status:** **Resolved in Phase 6A (DEC-029) & updated in Phase 18:** Google Gemini (`gemini-3.8-flash` via official `google-genai` SDK) selected as primary provider with `StructuredLLMProvider` abstraction.
- **Remaining Open Question:** Secondary fallback provider (e.g. Claude 3.5 Sonnet or OpenAI GPT-4o-mini) if Gemini rate limits or availability requires redundancy.

### DEC-012: Post-Retrieval Reranking Architecture
- **Status:** **Not decided yet.**
- **Resolved in Phase 5C:** Hybrid retrieval fusion decided via Reciprocal Rank Fusion (DEC-027).
- **Remaining Open Question:** Optional secondary cross-encoder reranker (e.g. Cohere rerank or `bge-reranker`) prior to context window injection.
- **Considerations:** Latency budget vs marginal MRR/NDCG gain.

### DEC-013: Structured Output Schema & Extraction Technique
- **Status:** **Resolved across Phases 6A–6D (DEC-029, DEC-030, DEC-031, DEC-032):** Pydantic v2 schemas (`ChunkClauseExtractionResult`, `ClauseObligationExtractionResult`, `ClauseFactExtractionResult`) validated with Phase 6A infrastructure and Gemini JSON schema enforcement.

### DEC-014: Deterministic Risk Rule Architecture
- **Status:** **Resolved in Phase 8 (DEC-033):** Pure code-based deterministic rule engine with risk signal lineage.

### DEC-015: Authentication & Multi-Tenancy Strategy
- **Status:** **Resolved in Phase 13A & Phase 18B (DEC-041, DEC-042):** Custom JWT authentication, cryptographic salted hashing, and universal tenant IDOR isolation.

### DEC-016: Production Deployment Architecture
- **Status:** **Resolved in Phase 20 (DEC-045):** Multi-platform deployment (Render / Docker / Vercel) connecting to Neon PostgreSQL, environment-variable validation, non-root containerization, and SPA client-side rewrite rules.
