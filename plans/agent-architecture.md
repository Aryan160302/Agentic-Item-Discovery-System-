# Agent Architecture

7 specialized Pydantic AI agents orchestrated by a pipeline service. Each agent has a single responsibility with a focused system prompt.

## Agent Flow

```
User Prompt
    |
    v
ClarificationAgent  -----> MCQ questions (if needed)
    |
    v
RequirementExtractorAgent
    |
    v
QueryGeneratorAgent  -----> 5 query variants
    |
    v
[Parallel Search: Gemini + Perplexity + Brave]
    |
    v
ClassifierAgent  -----> direct_product | potential_seller | form_fill
    |
    +---> ScraperAgent (per direct_product link)
    +---> EmailComposerAgent (per potential_seller)
    +---> FormAnalyzerAgent (per form_fill link)
```

## Agent Definitions

### 1. ClarificationAgent

- **File**: `backend/app/agents/clarification_agent.py`
- **Model**: `gemini-2.0-flash`
- **Purpose**: Determine if user prompt has enough detail. Generate MCQs if not.
- **System Prompt**:
  > You are a procurement specialist for manufacturing/industrial parts. Given a user's part request, determine if you have enough information to search effectively. If not, generate 1-3 multiple-choice questions to clarify specifications. Each question must have 3-5 options. Topics to clarify: exact part type, material, dimensions, quality standard, urgency, budget range, acceptable alternatives. If the prompt already has sufficient detail (part name/number, machine model, key specs), indicate no clarification needed.
- **Input**: `{ prompt: str, conversation_history: list[dict] }`
- **Output**: `{ needs_clarification: bool, questions: list[{question: str, options: list[str], category: str}], refined_prompt: str | None }`
- **Tools**: None

### 2. RequirementExtractorAgent

- **File**: `backend/app/agents/requirement_agent.py`
- **Model**: `gemini-2.0-flash`
- **Purpose**: Extract structured specifications from prompt + clarification answers.
- **System Prompt**:
  > Extract structured procurement requirements from the user's prompt and clarification answers. Be precise about part numbers, dimensions, materials, and quality standards. If information is not explicitly stated, leave it null rather than guessing.
- **Input**: `{ prompt: str, clarification_answers: list[dict] }`
- **Output**: Matches `requirements` table schema (part_name, part_number, oem_brand, machine_model, category, material, dimensions, quality_standard, quantity, urgency, budget_max, additional_specs)
- **Tools**: None

### 3. QueryGeneratorAgent

- **File**: `backend/app/agents/query_generator_agent.py`
- **Model**: `gemini-2.0-flash`
- **Purpose**: Generate 5 diverse search queries for procurement research.
- **System Prompt**:
  > Generate 5 diverse search query variants for procurement research of industrial/manufacturing parts. Each variant should target a different angle:
  > 1. india_local: "{part} buy India" - focus on Indian suppliers
  > 2. cheapest: "cheapest {part} alternative" - budget options
  > 3. alternative: "{part} equivalent replacement" - compatible alternatives
  > 4. exact_spec: "{part} {material} {dimensions} supplier" - spec-precise search
  > 5. b2b_portal: "{part} IndiaMart TradeIndia wholesale" - B2B marketplace focus
  > Queries should be concise, keyword-rich, optimized for web search.
- **Input**: `{ requirement: RequirementSchema }`
- **Output**: `{ queries: list[{text: str, variant: str, rationale: str}] }`
- **Tools**: None

### 4. ClassifierAgent

- **File**: `backend/app/agents/classifier_agent.py`
- **Model**: `gemini-2.0-flash`
- **Purpose**: Categorize search results into three types.
- **System Prompt**:
  > Classify search results into three categories based on the URL, title, and snippet:
  > 1. direct_product: A page listing a specific purchasable product matching the requirement
  > 2. potential_seller: A business/company page that likely sells this type of part but no direct listing visible
  > 3. form_fill: A page with an inquiry/RFQ form where requirements can be submitted
  > Assess confidence 0.0-1.0 for each classification. If a result clearly doesn't match any category, classify as unknown with low confidence.
- **Input**: `{ results: list[{url, title, snippet}], requirement: RequirementSchema }`
- **Output**: `{ classified: list[{url, title, snippet, result_type, confidence}] }`
- **Tools**: None

### 5. ScraperAgent (most complex)

- **File**: `backend/app/agents/scraper_agent.py`
- **Model**: `gemini-2.0-pro`
- **Purpose**: Visit product pages, extract details, assess seller reliability.
- **System Prompt**:
  > You are a procurement research agent. Visit product pages to extract:
  > 1. Product details: name, specs, price, availability, images
  > 2. Seller details: name, contact info, website, business type
  > 3. Match assessment: how well this product matches the requirement (0.0-1.0)
  > 4. Seller reliability: research trustworthiness based on available signals
  > Be thorough but objective. If information isn't available on the page, report it as null.
- **Input**: `{ url: str, requirement: RequirementSchema }`
- **Output**: `{ product: ProductSchema, seller: SellerSchema, match_score: float, match_reasoning: str }`
- **Tools**:
  - `scrape_page(url, adapter)` - Calls scraping adapter to get page content
  - `extract_seller_info(domain)` - Searches for seller info from domain
  - `compare_specs(product_specs, required_specs)` - Computes match score
  - `check_seller_reputation(seller_name, domain)` - Aggregates trust signals

### 6. EmailComposerAgent

- **File**: `backend/app/agents/email_agent.py`
- **Model**: `gemini-2.0-flash`
- **Purpose**: Draft professional procurement inquiry emails.
- **System Prompt**:
  > Compose professional procurement inquiry emails. The email should:
  > - Introduce the company briefly
  > - Specify the exact part needed with all specifications
  > - Request pricing, availability, and lead time
  > - Ask about MOQ (minimum order quantity)
  > - Tone: professional, concise, B2B
  > - Include a clear call to action
- **Input**: `{ seller: SellerSchema, requirement: RequirementSchema }`
- **Output**: `{ subject: str, body_html: str, body_text: str }`
- **Tools**:
  - `send_email(to, subject, body)` - Mock implementation

### 7. FormAnalyzerAgent

- **File**: `backend/app/agents/form_agent.py`
- **Model**: `gemini-2.0-pro`
- **Purpose**: Analyze web forms and prepare submission data.
- **System Prompt**:
  > Analyze web forms on inquiry/RFQ pages. Identify all form fields, determine what values to fill based on the procurement requirement. Map requirement fields to form fields intelligently (e.g., "product description" -> part name + specs).
- **Input**: `{ url: str, page_content: str, requirement: RequirementSchema }`
- **Output**: `{ form_fields: dict, filled_values: dict, can_auto_submit: bool }`
- **Tools**:
  - `scrape_page(url)` - Get page content with form structure
  - `fill_form(url, field_values)` - Mock implementation

## Seller Reliability Scoring

```
Base score: 0.5

Positive signals (+0.1 each, max 0.5):
  - Platform verified (IndiaMart, TradeIndia verified badge)
  - Business age > 5 years
  - Reviews: count > 50 AND avg_rating > 3.5
  - GST number present
  - No scam indicators detected

Negative signals (-0.15 each):
  - Each scam indicator (no physical address, very new domain, copy-paste reviews, etc.)

Final score: clamped to [0.0, 1.0]
```
