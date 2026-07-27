# Supplier Scout Procurement Search - Architecture Documentation

## Overview

Procurement research platform for manufacturing companies. Automates finding replacement machine parts from alternative suppliers to reduce downtime vs. ordering from OEM.

## System Architecture

```
              +------------------+
              |   Next.js App    |
              |   Port 3000      |
              +--------+---------+
                       |
              REST + SSE (real-time)
                       |
              +--------+---------+
              |   FastAPI App    |
              |   Port 8000      |
              |  (+ background   |
              |   async tasks)   |
              +--------+---------+
                       |
                  PostgreSQL
                  (Cloud SQL)
```

### Communication Patterns

| From | To | Protocol | Purpose |
|------|----|----------|---------|
| Frontend | Backend | REST (HTTP) | CRUD operations, triggering searches |
| Frontend | Backend | SSE | Real-time progress updates during search/scraping |
| Backend | PostgreSQL | SQLAlchemy async | Data persistence |
| Backend | External APIs | HTTPS | Gemini, Perplexity, Brave Search |
| Backend | Scraping Services | HTTPS | BrowserBase, Crawl4AI, Computer Use |

### Why SSE over WebSocket
SSE is simpler for unidirectional server-to-client communication. Auto-reconnects. Works through HTTP/2 proxies. No bidirectional channel needed.

### Why asyncio over Celery
POC simplicity. FastAPI BackgroundTasks + asyncio.gather handles parallel search/scrape without external infrastructure. Can upgrade to Celery + Redis for production scaling.

## End-to-End Flow

1. User enters prompt describing the part needed
2. ClarificationAgent checks if prompt is detailed enough; generates MCQs if not
3. RequirementExtractorAgent extracts structured specs
4. QueryGeneratorAgent creates 5 search query variants
5. Multi-source search (Gemini + Perplexity + Brave) runs in parallel
6. Deduplication normalizes URLs
7. ClassifierAgent categorizes into: direct_product | potential_seller | form_fill
8. Three parallel pipelines process each category
9. Dashboard shows all results with ratings in real-time

## Detailed Documentation

- [Database Schema](database-schema.md) - PostgreSQL tables, columns, types, indexes
- [Agent Architecture](agent-architecture.md) - All 7 agents, their prompts, tools, and orchestration
- [API Endpoints](api-endpoints.md) - REST and SSE endpoint reference
- [Search Pipeline](search-pipeline.md) - Multi-source search strategy and deduplication
- [Scraping Pipeline](scraping-pipeline.md) - Adapter pattern for BrowserBase, Crawl4AI, Computer Use

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js (App Router), shadcn/ui, Tailwind, TanStack Query, Zustand |
| Backend | Python FastAPI, SQLAlchemy async, Pydantic AI |
| LLM | Google Gemini (flash for fast tasks, pro for complex reasoning) |
| Database | PostgreSQL |
| Real-time | SSE via in-memory asyncio.Queue |
| Scraping | Adapter pattern: Crawl4AI, BrowserBase, Computer Use |
| Deployment | GCP (Cloud Run + Cloud SQL) |
