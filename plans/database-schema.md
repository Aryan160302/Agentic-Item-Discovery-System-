# Database Schema

PostgreSQL with SQLAlchemy async ORM. Alembic for migrations. All tables use UUID primary keys and TIMESTAMPTZ timestamps.

## Entity Relationship

```
search_sessions  1--N  requirements
search_sessions  1--N  search_queries
search_sessions  1--N  search_results
search_sessions  1--N  products
search_sessions  1--N  emails
search_sessions  1--N  form_submissions
search_sessions  1--N  task_logs

search_queries   1--N  search_results
sellers          1--N  products
sellers          1--N  emails
search_results   1--1  products (optional)
search_results   1--1  form_submissions (optional)
```

## Tables

### search_sessions
Top-level entity. One per user search.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK, default gen_random_uuid() |
| status | VARCHAR(32) | pending, clarifying, searching, scraping, emailing, completed, failed |
| original_prompt | TEXT | NOT NULL |
| refined_prompt | TEXT | After clarification |
| clarification_log | JSONB | Array of {question, options, user_answer} |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

### requirements
Structured specs extracted from the prompt/clarification.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| session_id | UUID | FK -> search_sessions, CASCADE |
| part_name | VARCHAR(512) | NOT NULL |
| part_number | VARCHAR(256) | |
| oem_brand | VARCHAR(256) | |
| machine_model | VARCHAR(256) | |
| category | VARCHAR(256) | bearing, spindle, motor, etc. |
| material | VARCHAR(256) | |
| dimensions | JSONB | {length, width, height, diameter, unit} |
| quality_standard | VARCHAR(256) | ISO, DIN, etc. |
| quantity | INTEGER | DEFAULT 1 |
| urgency | VARCHAR(32) | immediate, within_week, within_month, flexible |
| budget_max | DECIMAL(12,2) | |
| currency | VARCHAR(8) | DEFAULT 'INR' |
| additional_specs | JSONB | DEFAULT '{}' |
| created_at | TIMESTAMPTZ | |

### search_queries
Every query variant sent to every search provider.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| session_id | UUID | FK -> search_sessions, CASCADE |
| provider | VARCHAR(32) | gemini, perplexity, brave |
| query_text | TEXT | NOT NULL |
| query_variant | VARCHAR(64) | india_local, cheapest, alternative, exact_spec, b2b_portal |
| raw_response | JSONB | |
| result_count | INTEGER | DEFAULT 0 |
| latency_ms | INTEGER | |
| created_at | TIMESTAMPTZ | |

### search_results
Individual URLs returned from search, after classification.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| session_id | UUID | FK -> search_sessions, CASCADE |
| query_id | UUID | FK -> search_queries, SET NULL |
| url | TEXT | NOT NULL |
| title | TEXT | |
| snippet | TEXT | |
| source_provider | VARCHAR(32) | NOT NULL |
| result_type | VARCHAR(32) | direct_product, potential_seller, form_fill, unknown |
| classification_confidence | FLOAT | |
| is_duplicate | BOOLEAN | DEFAULT FALSE |
| created_at | TIMESTAMPTZ | |

Indexes: `session_id`, `result_type`

### sellers
Deduplicated seller entities (shared across sessions).

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| name | VARCHAR(512) | NOT NULL |
| website | TEXT | |
| domain | VARCHAR(256) | UNIQUE WHERE NOT NULL |
| email | VARCHAR(256) | |
| phone | VARCHAR(64) | |
| address | TEXT | |
| city | VARCHAR(128) | |
| country | VARCHAR(64) | DEFAULT 'India' |
| business_type | VARCHAR(64) | manufacturer, distributor, trader, retailer |
| year_established | INTEGER | |
| gst_number | VARCHAR(32) | |
| reliability_score | FLOAT | 0.0 to 1.0 |
| reliability_details | JSONB | {reviews_count, avg_rating, scam_indicators[], ...} |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

### products
Scraped product details from direct product links.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| session_id | UUID | FK -> search_sessions, CASCADE |
| search_result_id | UUID | FK -> search_results, SET NULL |
| seller_id | UUID | FK -> sellers, SET NULL |
| url | TEXT | NOT NULL |
| product_name | VARCHAR(512) | |
| description | TEXT | |
| price | DECIMAL(12,2) | |
| currency | VARCHAR(8) | DEFAULT 'INR' |
| price_range | VARCHAR(128) | "Rs 500 - Rs 1200" |
| in_stock | BOOLEAN | |
| specs | JSONB | DEFAULT '{}' |
| images | JSONB | DEFAULT '[]', array of image URLs |
| match_score | FLOAT | 0.0 to 1.0 relevance |
| match_reasoning | TEXT | |
| scrape_status | VARCHAR(32) | pending, in_progress, completed, failed |
| scrape_adapter | VARCHAR(32) | browserbase, crawl4ai, computer_use |
| raw_scrape_data | JSONB | |
| created_at | TIMESTAMPTZ | |

Index: `session_id`

### emails
Outbound inquiry emails to potential sellers.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| session_id | UUID | FK -> search_sessions, CASCADE |
| seller_id | UUID | FK -> sellers, CASCADE |
| to_address | VARCHAR(256) | NOT NULL |
| subject | VARCHAR(512) | NOT NULL |
| body_html | TEXT | NOT NULL |
| body_text | TEXT | NOT NULL |
| status | VARCHAR(32) | draft, queued, sent, failed, mock_sent |
| sent_at | TIMESTAMPTZ | |
| response_received | BOOLEAN | DEFAULT FALSE |
| created_at | TIMESTAMPTZ | |

### form_submissions
Inquiry forms found and optionally auto-filled.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| session_id | UUID | FK -> search_sessions, CASCADE |
| search_result_id | UUID | FK -> search_results, SET NULL |
| seller_id | UUID | FK -> sellers, SET NULL |
| url | TEXT | NOT NULL |
| form_fields | JSONB | DEFAULT '{}' |
| status | VARCHAR(32) | detected, filled, submitted, failed, mock_submitted |
| screenshot_url | TEXT | |
| created_at | TIMESTAMPTZ | |

### task_logs
Tracks all background tasks for debugging/progress.

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| session_id | UUID | FK -> search_sessions, CASCADE |
| task_type | VARCHAR(64) | search, classify, scrape, email, form_fill, reliability_check |
| status | VARCHAR(32) | pending, running, completed, failed, retrying |
| input_data | JSONB | |
| output_data | JSONB | |
| error_message | TEXT | |
| started_at | TIMESTAMPTZ | |
| completed_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

Index: `session_id`
