# AIVaiter Integrations Documentation

This document describes the actual integrations, simulated features, and data sources in the AIVaiter prototype.

---

## Actual Integrations (Working)

### 1. Web Speech API (Voice)
- **Status**: Working
- **Technology**: Browser-native Web Speech API
- **Components**: 
  - Speech-to-Text (STT) via `webkitSpeechRecognition` / `SpeechRecognition`
  - Text-to-Speech (TTS) via `speechSynthesis`
- **Languages**: English, Arabic, Hindi, French (via browser voice selection)
- **Limitations**: 
  - Browser-dependent (works best in Chrome/Edge)
  - No custom voice training
  - Uses system default voices
- **Files**: `src/components/chat/ChatWidget.tsx`

### 2. SQLite Database (Local Persistence)
- **Status**: Working
- **Technology**: `better-sqlite3` package
- **Purpose**: Local data persistence for demo
- **Tables**:
  - `bookings` - Reservation requests
  - `orders` - Food orders
  - `order_status_history` - Order status changes
  - `handoff_tasks` - Staff handoff requests
  - `events` - Conversation events for analytics
  - `menu_edits` - Menu modification tracking
- **Location**: `data/aivaiter-demo.db` (created on first run)
- **Files**: `src/lib/db.ts`, `src/app/api/bookings/route.ts`, `src/app/api/orders/route.ts`, `src/app/api/events/route.ts`

### 3. OpenAI GPT-4o-mini (Optional AI Processing)
- **Status**: Optional (requires `OPENAI_API_KEY` environment variable)
- **Technology**: OpenAI API
- **Purpose**: Advanced natural language understanding for chat
- **Usage**:
  - Intent extraction (booking, menu questions)
  - Slot filling (date, time, guests)
  - Conversational memory
- **Fallback**: If API key not configured, uses rule-based fallback logic
- **Files**: `src/app/api/chat/route.ts`

---

## Simulated / Demo Features

### 1. Restaurant Data
- **Status**: Simulated
- **Source**: `src/data/restaurant.ts`
- **Content**:
  - Restaurant name: "AIVaiter Demo Restaurant"
  - Menu items with AED pricing
  - Operating hours
  - Contact information
  - FAQs
- **Note**: All data is fictional for demo purposes

### 2. Booking Availability
- **Status**: Simulated
- **Behavior**: Always returns "available" in demo mode
- **Real Implementation**: Would require integration with restaurant POS/reservation system
- **Current State**: Requests are recorded as "pending" for staff confirmation

### 3. SMS/Email Notifications
- **Status**: Not implemented
- **Placeholder**: Code exists for webhook integration
- **Configuration**: `GOOGLE_SHEET_WEBHOOK_URL` environment variable (optional)
- **Files**: `src/app/api/booking/route.ts`

### 4. Payment Processing
- **Status**: Not implemented
- **Note**: Demo does not process real payments
- **Placeholder**: Deposit summary UI exists for demonstration

### 5. Real-time Kitchen Display System (KDS)
- **Status**: Not implemented
- **Note**: Orders are stored in database but no live KDS view exists yet

### 6. Staff Handoff Inbox
- **Status**: Database table exists, UI not implemented
- **Files**: `src/lib/db.ts` (handoff_tasks table)

---

## Data Sources

### Dashboard Analytics
- **Status**: Mixed (demo data + real database)
- **Demo Data**: 
  - Revenue metrics
  - Growth percentages
  - Customer satisfaction scores
  - Friction insights
- **Real Data**:
  - Bookings from SQLite database (when connected)
  - Events from SQLite database (when connected)
- **Files**: Dashboard components in `src/components/dashboard/`

### Menu Data
- **Status**: Static configuration
- **Source**: `src/data/restaurant.ts`
- **Updates**: Manual edit of configuration file

---

## Third-Party Services (Not Integrated)

### 1. ElevenLabs (Voice)
- **Status**: NOT integrated
- **Note**: Some documentation may mention this, but it is not implemented
- **Actual**: Uses browser-native Web Speech API

### 2. Restaurant POS Systems
- **Status**: NOT integrated
- **Examples**: Toast, Square, Micros, Oracle Simphony
- **Note**: Would require custom integration for production

### 3. Reservation Platforms
- **Status**: NOT integrated
- **Examples**: OpenTable, Resy, Yelp Reservations
- **Note**: Would require API integration for production

### 4. Payment Gateways
- **Status**: NOT integrated
- **Examples**: Stripe, PayPal, Telr (UAE)
- **Note**: Would require PCI compliance for production

---

## Environment Variables

### Optional
- `OPENAI_API_KEY` - For GPT-4o-mini AI processing (fallback to rule-based if not set)
- `GOOGLE_SHEET_WEBHOOK_URL` - For external booking capture (e.g., Zapier, Make.com)

### Not Required
- No paid services required to run the demo
- Works offline with local SQLite database

---

## Production Readiness

### What Works
- Chat interface with menu Q&A
- Reservation request capture
- Local data persistence
- Voice mode (browser-dependent)
- Multilingual support (EN, AR, HI, FR)
- Dashboard with demo data visualization

### What Would Need Integration for Production
- Real restaurant POS system
- Actual reservation availability checking
- Payment processing
- SMS/email notifications
- Real-time KDS for kitchen
- Staff handoff system
- Restaurant-specific menu management
- Analytics from real operational data

### Business Impact Claims
- **Current State**: Prototype only
- **Claims**: No measured business impact (revenue increase, ROI, etc.)
- **Positioning**: "AIVaiter is a restaurant voice and chat concierge prototype designed to answer menu questions, capture reservation requests, and surface useful conversation patterns for staff. Its business impact remains a hypothesis to measure in a restaurant pilot."

---

## Security & Privacy

- Demo data only (no real guest information)
- Local SQLite database (no cloud database)
- No third-party data sharing
- Browser-based voice processing (no cloud voice service)
- GDPR/privacy compliance would need to be addressed for production deployment
