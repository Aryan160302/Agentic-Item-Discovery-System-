# API Endpoints

Base URL: `/api/v1`

## Sessions

### Create Session
```
POST /api/v1/sessions
Body: { "prompt": "I need a replacement spindle bearing for Biesse Rover B machine" }
Response: { "session_id": "uuid", "status": "pending" }
```

### List Sessions
```
GET /api/v1/sessions?page=1&per_page=20&status=completed
Response: { "sessions": [...], "total": 42, "page": 1 }
```

### Get Session
```
GET /api/v1/sessions/{session_id}
Response: { full session object with requirements, result counts }
```

### Delete Session
```
DELETE /api/v1/sessions/{session_id}
Response: { "deleted": true }
```

## Clarification Flow

### Get Clarification Questions
```
GET /api/v1/sessions/{session_id}/clarification
Response: {
  "needs_clarification": true,
  "questions": [
    {
      "question": "What material should the bearing be made of?",
      "options": ["Steel (AISI 52100)", "Ceramic (Si3N4)", "Stainless Steel", "Any compatible material"],
      "category": "material"
    }
  ]
}
```

### Submit Clarification Answers
```
POST /api/v1/sessions/{session_id}/clarification
Body: {
  "answers": [
    { "question_id": 0, "selected_option": "Steel (AISI 52100)" }
  ]
}
Response: {
  "needs_more": false,
  "refined_prompt": "...",
  "requirements": { structured requirement object }
}
```

## Search

### Start Search Pipeline
```
POST /api/v1/sessions/{session_id}/search/start
Response: { "status": "searching", "message": "Pipeline started" }
```

### Get Search Results
```
GET /api/v1/sessions/{session_id}/search/results?result_type=direct_product&page=1&per_page=50
Response: {
  "results": [...],
  "total": 120,
  "by_type": {
    "direct_product": 45,
    "potential_seller": 50,
    "form_fill": 25
  }
}
```

## Products

### List Products
```
GET /api/v1/sessions/{session_id}/products?sort_by=match_score&order=desc&min_score=0.5
Response: { "products": [...], "total": 30 }
```

### Get Product Detail
```
GET /api/v1/sessions/{session_id}/products/{product_id}
Response: { full product with seller info, match details, specs }
```

## Sellers

### List Sellers for Session
```
GET /api/v1/sessions/{session_id}/sellers?type=potential_seller&sort_by=reliability_score
Response: { "sellers": [...], "total": 25 }
```

### Get Seller Detail
```
GET /api/v1/sellers/{seller_id}
Response: { full seller profile with reliability breakdown }
```

## Emails

### List Emails
```
GET /api/v1/sessions/{session_id}/emails
Response: { "emails": [...] }
```

### Send Single Email
```
POST /api/v1/sessions/{session_id}/emails/{email_id}/send
Response: { "status": "mock_sent", "sent_at": "..." }
```

### Send All Emails
```
POST /api/v1/sessions/{session_id}/emails/send-all
Response: { "sent_count": 15, "failed_count": 0 }
```

## Forms

### List Form Submissions
```
GET /api/v1/sessions/{session_id}/forms
Response: { "forms": [...] }
```

### Submit Form
```
POST /api/v1/sessions/{session_id}/forms/{form_id}/submit
Response: { "status": "mock_submitted" }
```

## Dashboard

### Get Session Dashboard
```
GET /api/v1/sessions/{session_id}/dashboard
Response: {
  "session": { ... },
  "requirements": { ... },
  "summary": {
    "total_results": 120,
    "products_scraped": 30,
    "sellers_found": 25,
    "emails_sent": 15,
    "forms_detected": 10,
    "top_matches": [ top 5 products by match_score ],
    "avg_reliability": 0.72
  },
  "progress": {
    "search": "completed",
    "classification": "completed",
    "scraping": "in_progress",
    "emailing": "pending",
    "scraping_progress": { "completed": 25, "total": 45 }
  }
}
```

## SSE Stream

### Subscribe to Session Events
```
GET /api/v1/sessions/{session_id}/stream
Headers: Accept: text/event-stream

Events:
  event: status_change
  data: {"status": "searching", "message": "Starting multi-source search..."}

  event: search_progress
  data: {"provider": "gemini", "query_variant": "india_local", "results_found": 10}

  event: classification_complete
  data: {"direct_product": 45, "potential_seller": 50, "form_fill": 25}

  event: scrape_progress
  data: {"completed": 12, "total": 45, "current_url": "https://..."}

  event: product_found
  data: {"product_id": "uuid", "name": "...", "match_score": 0.85, "price": "Rs 1200"}

  event: email_sent
  data: {"email_id": "uuid", "seller_name": "...", "status": "mock_sent"}

  event: pipeline_complete
  data: {"session_id": "uuid", "summary": {...}}

  event: error
  data: {"stage": "scraping", "message": "Failed to scrape ...", "recoverable": true}
```
