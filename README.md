# AIVaiter - Dubai's Premier AI Hospitality Solution

A premium, market-ready AI concierge platform designed for Dubai's hospitality industry. Transform restaurant operations with intelligent automation that captures reservations, handles multilingual enquiries, and delivers exceptional guest experiences 24/7.

## 🌟 Features

### Core Capabilities
- **Multilingual AI Concierge**: Native support for English, Arabic, Hindi, and Roman-Hindi with automatic language detection
- **24/7 Reservation Capture**: Never miss a booking opportunity, even during peak hours or after-hours
- **Smart Booking Flow**: Intelligently extracts dates, times, and party sizes from natural conversation
- **Voice Interaction**: Browser-based speech-to-text and text-to-speech for hands-free conversations
- **Domain Guardrails**: AI stays focused on restaurant topics, ensuring professional interactions

### Business Features
- **ROI Calculator**: Interactive tool showing potential revenue recovery
- **Live Demo**: Experience the AI concierge in action before committing
- **Integration Ready**: Connects with POS systems, delivery platforms (Talabat, Careem, Deliveroo), and payment gateways
- **Custom Branding**: Fully customizable to match your restaurant's voice and personality
- **Analytics Dashboard**: Track reservations, enquiry volume, and conversion rates

### Premium UI/UX
- **Gilded Noir Design**: Deep charcoal with warm gold accents for luxury hospitality feel
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices
- **Smooth Animations**: Premium micro-interactions and transitions
- **Trust Indicators**: Security badges, certifications, and client testimonials

## 🏙️ Dubai Market Focus

AIVaiter is specifically designed for the UAE hospitality market:
- **Local Currency**: All pricing in AED
- **Regional Integrations**: Talabat, Careem, Deliveroo, UAE payment gateways
- **Cultural Understanding**: Trained on Arabic hospitality traditions and multilingual guest expectations
- **Dubai Office**: Local support and customization services
- **Compliance**: GDPR compliant and UAE data protection regulations

## 💰 Pricing Plans

### Essential Plan - AED 1,499/month
- Custom knowledge base
- 24/7 Reservation capture
- Chat/Voice interaction
- Email lead notifications

### Professional Plan - AED 2,999/month (Recommended)
- Everything in Essential
- Premium storefront page
- Custom domain setup
- SMS status alerts
- Priority 2-hour support

### Enterprise Solution
- POS system integration
- Multi-location network
- Custom API development
- Dedicated account manager

## 🚀 Setup Instructions

**1. Install Dependencies**
```bash
npm install
```

**2. Configure Environment**
```bash
cp .env.example .env.local
```
Inside `.env.local`:
- `OPENAI_API_KEY`: *(Optional)* Add your key to enable GPT fallback for advanced queries
- `GOOGLE_SHEET_WEBHOOK_URL`: *(Optional)* Add a Make.com or Zapier Webhook URL for lead capture

**3. Run Development Server**
```bash
npm run dev
```
Visit `http://localhost:3000` to view the application.

## 🎨 Customization

### Restaurant Configuration
Open `src/data/restaurant.ts` to customize:
- Restaurant name, location, and contact details
- Menu items and pricing (in AED)
- Operating hours and cuisine types
- AI responses and FAQ knowledge base

### Brand Customization
- Update colors in `src/app/globals.css`
- Modify logo and branding in `src/components/layout/Header.tsx`
- Customize footer in `src/components/layout/Footer.tsx`

## 📊 ROI Calculator

The built-in ROI calculator helps you demonstrate value to clients:
- Input monthly reservation volume
- Set average order value
- Adjust missed call rate
- See projected revenue recovery and ROI percentage

## 🔧 Integrations

AIVaiter integrates with:
- **POS Systems**: Lightspeed, Toast, Square, Clover, Micros
- **Delivery Platforms**: Talabat, Careem, Deliveroo, Uber Eats
- **Payment Gateways**: Stripe, Telr, Checkout.com, Network International
- **Communication**: WhatsApp Business, SMS, Email, Telegram

## 📞 Contact

**AIVaiter Dubai**
- Address: Business Bay, Dubai, UAE
- Phone: +971 50 123 4567
- Email: hello@aivaiter.ae
- Website: www.aivaiter.ae

## 🏆 Success Stories

Our platform is trusted by 50+ Dubai venues including:
- Al-Fakhr Grill (Downtown Dubai)
- The Royal Arabian (Dubai Marina)
- Spice Souk (Business Bay)

## 🔒 Security & Compliance

- GDPR compliant
- 256-bit encryption
- UAE data protection compliant
- 99.9% uptime guarantee
- 30-day money-back guarantee

## 📱 Tech Stack

- **Framework**: Next.js 16 with React 19
- **Styling**: Tailwind CSS 4
- **Animations**: Framer Motion
- **Icons**: Lucide React
- **TypeScript**: Full type safety

## 📄 License

Proprietary software. All rights reserved © 2026 AIVaiter.
