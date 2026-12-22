// Synthetic sample data for Friction Insights panel
// This is DEMO DATA only - not real visitor data

export const SYNTHETIC_SAMPLE = true;

export const frictionData = {
  // KPI Metrics
  kpi: {
    sessions: 142,
    avgDuration: 94, // seconds
    handoffRate: 18, // percentage
    selfServed: 74, // percentage
  },

  // Language Distribution
  languageDistribution: [
    { lang: "EN", percentage: 45, label: "English" },
    { lang: "AR", percentage: 28, label: "Arabic" },
    { lang: "FR", percentage: 18, label: "French" },
    { lang: "ES", percentage: 6, label: "Spanish" },
    { lang: "DE", percentage: 3, label: "German" },
  ],

  // Unanswered / Low-Confidence Topics
  unansweredTopics: [
    { topic: "Delivery areas", count: 24, category: "Operations" },
    { topic: "Allergen information", count: 18, category: "Menu" },
    { topic: "Party room capacity", count: 15, category: "Events" },
    { topic: "Halal certification", count: 12, category: "Menu" },
    { topic: "Corporate discounts", count: 10, category: "Pricing" },
    { topic: "Parking availability", count: 8, category: "Facilities" },
    { topic: "Kids menu options", count: 7, category: "Menu" },
    { topic: "Takeaway packaging", count: 5, category: "Operations" },
  ],

  // Human Handoff Triggers
  handoffTriggers: [
    { reason: "Complex dietary restrictions", count: 22, priority: "high" },
    { reason: "Large group booking (20+)", count: 19, priority: "high" },
    { reason: "Custom menu requests", count: 15, priority: "medium" },
    { reason: "Payment issues", count: 12, priority: "high" },
    { reason: "Complaint handling", count: 8, priority: "medium" },
    { reason: "Special occasion requests", count: 6, priority: "low" },
  ],

  // Language Coverage Gaps
  languageGaps: [
    { lang: "EN", coverage: 95, status: "good", missingTopics: [] },
    { lang: "AR", coverage: 72, status: "partial", missingTopics: ["Delivery areas", "Party room capacity"] },
    { lang: "FR", coverage: 58, status: "partial", missingTopics: ["Allergen info", "Corporate discounts", "Parking"] },
    { lang: "ES", coverage: 35, status: "low", missingTopics: ["Menu items", "Pricing", "Events"] },
    { lang: "DE", coverage: 28, status: "low", missingTopics: ["Full menu", "Booking process", "Contact"] },
  ],

  // Top Clicked Links/Actions
  topActions: [
    { action: "View full menu", count: 67, type: "menu" },
    { action: "Book a table", count: 54, type: "booking" },
    { action: "View prices", count: 42, type: "pricing" },
    { action: "Contact restaurant", count: 31, type: "contact" },
    { action: "View location", count: 28, type: "location" },
    { action: "Order food", count: 23, type: "ordering" },
  ],

  // Suggested Actions
  suggestedActions: [
    { priority: "high", action: "Add allergen information to menu items for all languages" },
    { priority: "high", action: "Translate delivery area information into Arabic and French" },
    { priority: "medium", action: "Add party room capacity details to FAQ" },
    { priority: "medium", action: "Improve Spanish menu coverage (currently 35%)" },
    { priority: "low", action: "Add parking information to location section" },
  ],
};
