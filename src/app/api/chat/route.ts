import { NextResponse } from "next/server";
import { chatbotFaqs, restaurantConfig } from "@/data/restaurant";

/* ──────────────────── Language Detection ──────────────────── */
const ARABIC_RE = /[\u0600-\u06FF]/;
const FRENCH_HINTS = [
  "bonjour","salut","merci","au revoir","s'il vous plaît","oui","non","menu","commander",
  "réserver","table","heure","prix","combien","je voudrais","pour moi"
];

function detectLangFromText(t: string) {
  if (ARABIC_RE.test(t)) return "ar";
  const low = (t || "").toLowerCase();
  if (FRENCH_HINTS.some(h => low.includes(h))) return "fr";
  return "en";
}

/* ──────────────────── Date/Time Parsing with Asia/Dubai ──────────────────── */
function parseRelativeDate(input: string): string {
  const now = new Date();
  const dubaiOffset = 4; // UTC+4 for Dubai (no DST)
  
  // Get current Dubai time
  const dubaiNow = new Date(now.getTime() + dubaiOffset * 60 * 60 * 1000);
  
  const lower = input.toLowerCase().trim();
  
  if (lower === "tomorrow" || lower === "tmrw") {
    const tomorrow = new Date(dubaiNow);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  }
  
  if (lower === "today") {
    return dubaiNow.toISOString().split('T')[0];
  }
  
  // Try parsing specific date formats
  const dateMatch = input.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (dateMatch) {
    return `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
  }
  
  // If not a relative date, return as-is (will be validated later)
  return input;
}

function parseTime(input: string): string {
  const lower = input.toLowerCase().trim();
  
  // Match "2 PM", "2:00 PM", "14:00", "2pm"
  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (timeMatch) {
    let hours = parseInt(timeMatch[1]);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
    const meridiem = timeMatch[3]?.toLowerCase();
    
    if (meridiem === 'pm' && hours !== 12) {
      hours += 12;
    } else if (meridiem === 'am' && hours === 12) {
      hours = 0;
    }
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }
  
  return input;
}

function formatDateForDisplay(dateStr: string, timeStr: string): string {
  const date = new Date(dateStr);
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };
  const dateDisplay = date.toLocaleDateString('en-US', options);
  return `${dateDisplay} at ${timeStr} Dubai time`;
}

/* ──────────────────── Types & State ──────────────────── */
type Journey = "reservation" | "preorder" | "table_order" | "general" | null;
type BookingState = "COLLECTING_DETAILS" | "REVIEWING_DETAILS" | "COLLECTING_CONTACT" | "SUBMITTING" | "PENDING_CONFIRMATION" | "CONFIRMED" | "FAILED" | "CANCELLED";

interface ChatSession {
  journey: Journey;
  booking: {
    date: string;
    time: string;
    guests: number | null;
    specialRequest: string;
    name: string;
    phone: string;
  };
  bookingState: BookingState;
  cart: { id: string; name: string; quantity: number }[];
  tableId: string | null;
  conversationHistory: { role: string; content: string }[];
}

/* ──────────────────── OpenAI Integration ──────────────────── */
async function processWithOpenAI(message: string, session: ChatSession, lang: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  let langInstruction = "Respond in English.";
  if (lang === "fr") langInstruction = "Respond in French.";
  if (lang === "ar") langInstruction = "Respond in Arabic.";

  // Build the system prompt
  let contextStr = `Current Journey: ${session.journey || "general"}\n`;
  if (session.tableId) contextStr += `Table Mode: Active (Table ${session.tableId})\n`;
  if (session.booking.date || session.booking.time || session.booking.guests) {
    contextStr += `Booking Context: ${JSON.stringify(session.booking)}\n`;
  }
  if (session.cart.length > 0) {
    contextStr += `Cart Context: ${JSON.stringify(session.cart)}\n`;
  }
  if (session.conversationHistory && session.conversationHistory.length > 0) {
    contextStr += `Recent Conversation:\n${session.conversationHistory.slice(-6).map(m => `${m.role}: ${m.content}`).join('\n')}\n`;
  }

  // Provide menu for ordering
  const menuStr = restaurantConfig.fullMenu.map(c => 
    `${c.category}: ` + c.items.map(i => `${i.name} (ID: ${i.id}, ${i.price})`).join(", ")
  ).join("\n");

  const systemPrompt = `You are AIVaiter, a premium AI concierge for ${restaurantConfig.name} in ${restaurantConfig.city}.
Timings: ${restaurantConfig.timings}. Cuisines: ${restaurantConfig.cuisine}.
${langInstruction}
Keep responses concise, warm, and hospitable (max 2-3 sentences).

Context:
${contextStr}

Current Booking State: ${session.bookingState}
Booking Details Collected: ${JSON.stringify(session.booking)}

Menu (for ordering):
${menuStr}

CRITICAL BOOKING FLOW RULES:
1. STATE MACHINE: Follow this exact flow:
   - COLLECTING_DETAILS: Ask for missing date, time, or guests. Do NOT ask for what you already have.
   - REVIEWING_DETAILS: When date, time, and guests are collected, show summary and ask for confirmation. Example: "Certainly. I have a request for 2 guests on Wednesday at 2:00 PM Dubai time. Should I proceed?"
   - COLLECTING_CONTACT: After guest confirms details, ask for name and phone. Example: "What name and mobile number should I put on the reservation?"
   - SUBMITTING: After contact details are collected, submit the booking request.
   - PENDING_CONFIRMATION: Inform guest the request is recorded and pending staff confirmation. Do NOT say the table is confirmed.

2. MEMORY: NEVER re-ask for date, time, or guests if they are already in the Booking Details. Only ask for what is missing.

3. CONFIRMATION REQUIRED: Do NOT submit a booking until the guest explicitly confirms the details (says "yes", "confirm", "proceed", etc.). Do not auto-confirm.

4. NO FABRICATION: Never invent guest names, change times, or fabricate availability. Use exact values provided.

5. TABLE MODE: If 'Table Mode' is active, DO NOT ask for reservations. Focus on taking food orders.

6. PREORDERS: Only allow preordering after reservation details are confirmed OR in Table Mode.

7. ACCURACY: Always use EXACT values from Context. Never hallucinate different numbers.

8. MENU QUESTIONS: If guest asks about menu during booking, answer from menu data, then return to booking flow if helpful.`;

  const tools = [
    {
      type: "function",
      function: {
        name: "update_booking",
        description: "Updates the current reservation details. Call this IMMEDIATELY even if the user only provides partial information (e.g. just the date or just the guests). Do NOT wait for all details.",
        parameters: {
          type: "object",
          properties: {
            date: { type: "string", description: "The date of the reservation (e.g. 'Tomorrow', 'Friday', '2023-12-01')" },
            time: { type: "string", description: "The time of the reservation (e.g. '8 PM', '20:00')" },
            guests: { type: "number", description: "Number of people" },
            specialRequest: { type: "string", description: "Any special requests or occasions" }
          }
        }
      }
    },
    {
      type: "function",
      function: {
        name: "update_cart",
        description: "Updates the food cart. Provide the TOTAL desired quantity for each item (not just the increment). If an item already exists, its quantity will be set to this new value. Do NOT call this for order confirmation; only call it for adding/changing items.",
        parameters: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string", description: "The exact ID of the item from the menu (e.g. 'sig_1')" },
                  name: { type: "string", description: "The name of the item" },
                  quantity: { type: "number", description: "The quantity to add" }
                },
                required: ["id", "name", "quantity"]
              }
            }
          },
          required: ["items"]
        }
      }
    }
  ];

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message }
        ],
        tools: tools as any,
        tool_choice: "auto",
        temperature: 0.2,
      }),
    });
    const data = await response.json();
    return data.choices?.[0]?.message;
  } catch (err) {
    console.error("OpenAI Error:", err);
    return null;
  }
}

/* ──────────────────── Main Handler ──────────────────── */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { message, lang: reqLang } = body;
    const session: ChatSession = body.session || {
      journey: "general",
      booking: { date: "", time: "", guests: null, specialRequest: "", name: "", phone: "" },
      bookingState: "COLLECTING_DETAILS",
      cart: [],
      tableId: null,
      conversationHistory: []
    };

    const lMessage = message.toLowerCase().trim();
    const lang = reqLang || detectLangFromText(message);
    const isHindi = lang === "hi" || lang === "hi_latn";
    const isUrdu = lang === "ur";

    // 1. Try OpenAI for advanced parsing and conversational memory
    const aiMessage = await processWithOpenAI(message, session, lang);
    
    if (aiMessage) {
      let updatedSession = { ...session };
      let replyText = aiMessage.content || "";

      // Handle function calls
      if (aiMessage.tool_calls && aiMessage.tool_calls.length > 0) {
        for (const tool of aiMessage.tool_calls) {
          if (tool.function.name === "update_booking") {
            const args = JSON.parse(tool.function.arguments);
            updatedSession.journey = "reservation";
            
            // Parse and normalize date/time
            if (args.date && args.date.trim() !== "") {
              updatedSession.booking.date = parseRelativeDate(args.date);
            }
            if (args.time && args.time.trim() !== "") {
              updatedSession.booking.time = parseTime(args.time);
            }
            if (args.guests) updatedSession.booking.guests = args.guests;
            if (args.specialRequest && args.specialRequest.trim() !== "") updatedSession.booking.specialRequest = args.specialRequest;
            
            // Update state based on what's collected
            const hasDetails = updatedSession.booking.date && updatedSession.booking.time && updatedSession.booking.guests;
            const hasContact = updatedSession.booking.name && updatedSession.booking.phone;
            
            if (hasDetails && !hasContact) {
              updatedSession.bookingState = "REVIEWING_DETAILS";
            } else if (hasDetails && hasContact) {
              updatedSession.bookingState = "SUBMITTING";
            } else {
              updatedSession.bookingState = "COLLECTING_DETAILS";
            }
            
            // If all details collected, show summary for confirmation
            if (hasDetails && !hasContact && session.bookingState !== "REVIEWING_DETAILS") {
              const displayDate = formatDateForDisplay(updatedSession.booking.date, updatedSession.booking.time);
              replyText = `Certainly. I have a request for ${updatedSession.booking.guests} guests on ${displayDate}. Should I proceed?`;
            }
          }
          if (tool.function.name === "update_cart") {
            // Guard: Preorder is only allowed if Table Mode is active OR booking has a date
            if (!session.tableId && !updatedSession.booking.date) {
               replyText = isHindi ? "प्री-ऑर्डर करने से पहले कृपया अपनी टेबल बुक करें।" : isUrdu ? "پری آرڈر کرنے سے پہلے براہ کرم اپنی ٹیبل بک کریں۔" : "Please confirm your table reservation before placing a pre-order.";
               continue;
            }

            const args = JSON.parse(tool.function.arguments);
            updatedSession.journey = session.tableId ? "table_order" : "preorder";
            
            // Merge cart
            const newCart = [...updatedSession.cart];
            let addedStr: string[] = [];
            let total = 0;
            args.items.forEach((newItem: any) => {
              const existing = newCart.find(i => i.id === newItem.id);
               if (existing) {
                  existing.quantity = newItem.quantity;
               } else {
                 newCart.push(newItem);
              }
              addedStr.push(`${newItem.quantity}x ${newItem.name}`);
            });
            updatedSession.cart = newCart;

            // Calculate new total
            newCart.forEach(item => {
               const price = restaurantConfig.fullMenu.flatMap(c => c.items).find(i => i.id === item.id)?.numericPrice || 0;
               total += price * item.quantity;
            });

            const addedText = addedStr.join(", ");
            if (session.tableId) {
               replyText = isHindi ? `मैंने आपके टेबल के लिए ${addedText} जोड़ दिया है। कुल बिल AED ${total} है। क्या कुछ और चाहिए?` : isUrdu ? `میں نے آپ کی ٹیبل کے لیے ${addedText} شامل کر دیا ہے۔ کل بل AED ${total} ہے۔ کچھ اور چاہیے؟` : `I've added ${addedText} to your table's order. Your subtotal is AED ${total}. Would you like anything else?`;
            } else {
               replyText = isHindi ? `प्री-ऑर्डर में ${addedText} जोड़ा गया। नया कुल: AED ${total}।` : isUrdu ? `پری آرڈر میں ${addedText} شامل کیا گیا۔ نیا کل: AED ${total}۔` : `Added ${addedText} to your pre-order. Your new subtotal is AED ${total}.`;
            }
          }
        }
      }

      // Handle confirmation response (yes/confirm/proceed)
      const confirmKeywords = ["yes", "confirm", "proceed", "okay", "sure", "that's correct", "correct"];
      const isConfirmation = confirmKeywords.some(k => lMessage.includes(k));
      
      if (isConfirmation && session.bookingState === "REVIEWING_DETAILS") {
        updatedSession.bookingState = "COLLECTING_CONTACT";
        replyText = "What name and mobile number should I put on the reservation?";
        return NextResponse.json({
          reply: replyText,
          lang,
          session: updatedSession
        });
      }
      
      // Handle name/phone collection
      if (session.bookingState === "COLLECTING_CONTACT") {
        // Try to extract name (simple heuristic: first word that looks like a name)
        const words = message.trim().split(/\s+/);
        const potentialName = words[0];
        const potentialPhone = message.match(/[\d\s\+\-\(\)]{10,}/)?.[0] || "";
        
        if (potentialName && potentialName.length > 1) {
          updatedSession.booking.name = potentialName;
        }
        if (potentialPhone) {
          updatedSession.booking.phone = potentialPhone.replace(/[^\d\+]/g, '');
        }
        
        // If we have both name and phone, submit the booking
        if (updatedSession.booking.name && updatedSession.booking.phone) {
          updatedSession.bookingState = "SUBMITTING";
          
          // Submit to database
          try {
            const bookingResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/bookings`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: updatedSession.booking.name,
                phone: updatedSession.booking.phone,
                date: updatedSession.booking.date,
                time: updatedSession.booking.time,
                guests: updatedSession.booking.guests,
                specialRequest: updatedSession.booking.specialRequest
              })
            });
            const bookingData = await bookingResponse.json();
            
            if (bookingData.success) {
              updatedSession.bookingState = "PENDING_CONFIRMATION";
              const displayDate = formatDateForDisplay(updatedSession.booking.date, updatedSession.booking.time);
              replyText = `Thank you, ${updatedSession.booking.name}. Your request for ${updatedSession.booking.guests} guests on ${displayDate} has been recorded (Ref: ${bookingData.reference}). Our team will contact you shortly to confirm the reservation.`;
            } else {
              updatedSession.bookingState = "FAILED";
              replyText = "I apologize, but there was an issue recording your request. Please try again or call us directly.";
            }
          } catch (error) {
            console.error("Booking submission error:", error);
            updatedSession.bookingState = "FAILED";
            replyText = "I apologize, but there was an issue recording your request. Please try again or call us directly.";
          }
        } else {
          // Ask for missing information
          if (!updatedSession.booking.name) {
            replyText = "May I have your name for the reservation?";
          } else if (!updatedSession.booking.phone) {
            replyText = "And your mobile number?";
          }
        }
        
        return NextResponse.json({
          reply: replyText,
          lang,
          session: updatedSession
        });
      }

      return NextResponse.json({
        reply: replyText,
        lang,
        session: updatedSession
      });
    }

    // 2. Fallback Logic (if OpenAI is not configured or fails)
    
    // Helper function to extract booking info from message
    const extractBookingInfo = (msg: string, currentSession: ChatSession) => {
      const updatedSession = { ...currentSession };
      updatedSession.journey = "reservation";
      if (updatedSession.journey !== "reservation") {
        updatedSession.bookingState = "COLLECTING_DETAILS";
      }
      
      // Extract guests - more flexible: look for number followed by guest-related words OR standalone small numbers in booking context
      const guestMatch = msg.match(/(\d+|two|one|three|four|five|six|seven|eight|nine|ten)\s*(guest|people|person|peoples?)/i);
      if (guestMatch && !updatedSession.booking.guests) {
        const num = guestMatch[1].toLowerCase();
        const guestNum = num === "two" ? 2 : num === "one" ? 1 : num === "three" ? 3 : num === "four" ? 4 : num === "five" ? 5 : num === "six" ? 6 : num === "seven" ? 7 : num === "eight" ? 8 : num === "nine" ? 9 : num === "ten" ? 10 : parseInt(num) || 2;
        updatedSession.booking.guests = guestNum;
      } else {
        // Try standalone number (1-20) in booking context, but exclude time patterns
        const standaloneNumMatch = msg.match(/\b(\d{1,2})\b/);
        if (standaloneNumMatch && !updatedSession.booking.guests) {
          const num = parseInt(standaloneNumMatch[1]);
          // Only treat as guest count if it's a reasonable party size (1-20) and not followed by time indicators
          if (num >= 1 && num <= 20) {
            // Check if this number is part of a time pattern (e.g., "2:00", "2 PM")
            const isTimePattern = msg.match(new RegExp(`\\b${num}\\s*(:\\d{2}|am|pm)`, 'i'));
            if (!isTimePattern) {
              updatedSession.booking.guests = num;
            }
          }
        }
      }
      
      // Extract date
      if ((msg.includes("tomorrow") || msg.includes("tmrw")) && !updatedSession.booking.date) {
        updatedSession.booking.date = parseRelativeDate("tomorrow");
      } else if (msg.includes("today") && !updatedSession.booking.date) {
        updatedSession.booking.date = parseRelativeDate("today");
      }
      
      // Extract time
      const timeMatch = msg.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
      if (timeMatch && !updatedSession.booking.time) {
        updatedSession.booking.time = parseTime(timeMatch[0]);
      }
      
      return updatedSession;
    };
    
    // Handle confirmation response
    const confirmKeywords = ["yes", "confirm", "proceed", "okay", "sure", "that's correct", "correct"];
    const isConfirmation = confirmKeywords.some(k => lMessage.includes(k));
    
    if (isConfirmation && session.bookingState === "REVIEWING_DETAILS") {
      const updatedSession = { ...session, bookingState: "COLLECTING_CONTACT" as const };
      return NextResponse.json({
        reply: "What name and mobile number should I put on the reservation?",
        lang,
        session: updatedSession
      });
    }
    
    // Handle name/phone collection
    if (session.bookingState === "COLLECTING_CONTACT") {
      const words = message.trim().split(/\s+/);
      const potentialPhone = message.match(/[\d\s\+\-\(\)]{10,}/)?.[0] || "";
      
      const updatedSession = { ...session };
      
      // Extract name - exclude common words and look for proper names
      const commonWords = ["that", "this", "it", "my", "your", "the", "a", "an", "is", "are", "was", "were", "and", "or", "but", "so", "for", "with", "at", "on", "in", "to", "from", "by", "about", "number", "mobile", "phone", "call", "name"];
      let potentialName = "";
      
      // Handle patterns like "The name is X" or "My name is X"
      const namePattern = message.match(/(?:the|my)\s+name\s+is\s+([a-zA-Z]+)/i);
      if (namePattern && namePattern[1]) {
        potentialName = namePattern[1];
      } else {
        // Try to find a word that's not a common word and not a number
        for (const word of words) {
          const cleanWord = word.replace(/[^\w\s]/gi, '');
          if (cleanWord.length > 1 && !commonWords.includes(cleanWord.toLowerCase()) && !/^\d+$/.test(cleanWord)) {
            potentialName = cleanWord;
            break;
          }
        }
      }
      
      if (potentialName && !updatedSession.booking.name) {
        updatedSession.booking.name = potentialName;
      }
      if (potentialPhone && !updatedSession.booking.phone) {
        updatedSession.booking.phone = potentialPhone.replace(/[^\d\+]/g, '');
      }
      
      let replyText = "";
      if (updatedSession.booking.name && updatedSession.booking.phone) {
        updatedSession.bookingState = "SUBMITTING";
        // Submit to database
        try {
          const bookingResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: updatedSession.booking.name,
              phone: updatedSession.booking.phone,
              date: updatedSession.booking.date,
              time: updatedSession.booking.time,
              guests: updatedSession.booking.guests,
              specialRequest: updatedSession.booking.specialRequest
            })
          });
          const bookingData = await bookingResponse.json();
          
          if (bookingData.success) {
            updatedSession.bookingState = "PENDING_CONFIRMATION";
            const displayDate = formatDateForDisplay(updatedSession.booking.date, updatedSession.booking.time);
            replyText = `Thank you, ${updatedSession.booking.name}. Your request for ${updatedSession.booking.guests} guests on ${displayDate} has been recorded (Ref: ${bookingData.reference}). Our team will contact you shortly to confirm the reservation.`;
            // Reset booking details for next request
            updatedSession.booking = { date: "", time: "", guests: null, specialRequest: "", name: "", phone: "" };
            updatedSession.journey = "general";
          } else {
            updatedSession.bookingState = "FAILED";
            replyText = "I apologize, but there was an issue recording your request. Please try again or call us directly.";
          }
        } catch (error) {
          console.error("Booking submission error:", error);
          updatedSession.bookingState = "FAILED";
          replyText = "I apologize, but there was an issue recording your request. Please try again or call us directly.";
        }
      } else {
        if (!updatedSession.booking.name) {
          replyText = "May I have your name for the reservation?";
        } else if (!updatedSession.booking.phone) {
          replyText = "And your mobile number?";
        }
      }
      
      return NextResponse.json({
        reply: replyText,
        lang,
        session: updatedSession
      });
    }
    
    // Check if this is a booking-related message
    const reserveWords = ["book","reserve","reservation","table","seat","booking"];
    const orderWords = ["order", "biryani", "briyani", "biriyani", "briyani", "plate", "food", "dish", "menu", "meal", "lunch", "dinner", "breakfast", "snack", "want", "get", "like", "need", "have"];
    const isOrderRequest = orderWords.some(w => lMessage.includes(w));
    const isBookingRequest = (reserveWords.some(w => lMessage.includes(w)) && !isOrderRequest) || session.journey === "reservation" || session.bookingState === "COLLECTING_DETAILS";
    
    if (isBookingRequest) {
      const updatedSession = extractBookingInfo(lMessage, session);
      
      // Check what's missing and ask for it
      const hasDate = !!updatedSession.booking.date;
      const hasTime = !!updatedSession.booking.time;
      const hasGuests = !!updatedSession.booking.guests;
      
      if (hasDate && hasTime && hasGuests) {
        updatedSession.bookingState = "REVIEWING_DETAILS";
        const displayDate = formatDateForDisplay(updatedSession.booking.date, updatedSession.booking.time);
        return NextResponse.json({
          reply: `Certainly. I have a request for ${updatedSession.booking.guests} guests on ${displayDate}. Should I proceed?`,
          lang,
          session: updatedSession
        });
      }
      
      // Ask for missing information
      let missing = [];
      if (!hasDate) missing.push("date");
      if (!hasTime) missing.push("time");
      if (!hasGuests) missing.push("number of guests");
      
      const missingStr = missing.join(" and ");
      return NextResponse.json({
        reply: lang === "fr" ? `Je peux vous aider avec ça. Quelle ${missingStr} recherchez-vous?` : lang === "ar" ? `يمكنني المساعدة في ذلك. ما ${missingStr} الذي تبحث عنه؟` : `I can help with that. What ${missingStr} are you looking for?`,
        lang,
        session: updatedSession,
        triggerBooking: true
      });
    }

    // Order confirmation - check this before booking flow to avoid conflicts
    if (confirmKeywords.some(k => lMessage.includes(k)) && session.cart.length > 0) {
      const total = session.cart.reduce((sum: number, item: any) => sum + (parseInt(item.price.replace(/\D/g, '')) || 0) * item.quantity, 0);
      return NextResponse.json({
        reply: lang === "fr" ? `✅ Commande confirmée!\n\nTotal: AED ${total}\n\nVotre commande sera prête sous 30-45 minutes. Merci!` : lang === "ar" ? `✅ تم تأكيد الطلب!\n\nالمجموع: AED ${total}\n\nسيكون طلبك جاهزاً خلال 30-45 دقيقة. شكراً لك!` : `✅ Order confirmed!\n\nTotal: AED ${total}\n\nYour order will be ready in 30-45 minutes. Thank you!`,
        lang,
        session: { ...session, cart: [] } // Clear cart after confirmation
      });
    }

    // Handle "use previous data" request for orders
    const previousDataKeywords = ["use previous data", "use previous", "same as before", "same data", "previous booking", "last booking"];
    if (previousDataKeywords.some(k => lMessage.includes(k)) && isOrderRequest) {
      // Check conversation history for recent booking
      const recentBooking = session.conversationHistory?.slice(-10).reverse().find(m => 
        m.content.includes("recorded") && m.content.includes("Ref:")
      );
      
      if (recentBooking) {
        // Extract the booking details from the confirmation message
        const updatedSession = { ...session };
        updatedSession.journey = "preorder";
        // The booking was already submitted, so we just acknowledge and proceed with order
        return NextResponse.json({
          reply: "I'll use your previous reservation details for this order. What would you like to order from our menu?",
          lang,
          session: updatedSession,
          triggerMenu: true
        });
      } else {
        return NextResponse.json({
          reply: "I don't have a recent booking on file. Could you please let me know the date and time for your order?",
          lang,
          session
        });
      }
    }
    
    // Check for specific menu item queries with fuzzy matching
    for (const category of restaurantConfig.fullMenu) {
      for (const item of category.items) {
        const itemName = item.name.toLowerCase();
        const messageWords = lMessage.split(/\s+/);
        
        // Check if any significant words from the item name appear in the message
        const itemWords = itemName.split(/\s+/).filter(w => w.length > 3);
        const matchCount = itemWords.filter(w => lMessage.includes(w)).length;
        
        // If at least one significant word matches, consider it a match
        if (matchCount > 0 || lMessage.includes(itemName) || lMessage.includes(item.id.toLowerCase())) {
          return NextResponse.json({
            reply: `${item.name} - ${item.desc}\n\nPrice: ${item.price}\n${item.isVeg ? "🟢 Vegetarian" : item.isNonVeg ? "🔴 Non-Vegetarian" : ""}\n\nWould you like to add this to your order?`,
            lang,
            session,
            triggerItem: item.id
          });
        }
      }
    }

    // Menu-related queries
    const menuKeywords = ["menu", "food", "dish", "cuisine", "what do you serve", "eat", "dinner", "lunch", "items", "full menu"];
    if (menuKeywords.some(k => lMessage.includes(k))) {
      const categories = restaurantConfig.fullMenu.map(c => c.category).join(", ");
      return NextResponse.json({
        reply: `We serve an exquisite array of ${restaurantConfig.cuisine}. Our menu includes: ${categories}. Would you like to see our starters, main course, biryani, or desserts?`,
        lang,
        session,
        triggerMenu: true
      });
    }

    // Specific category queries
    const startersKeywords = ["starter", "appetizer", "kebab", "tikka", "snack"];
    if (startersKeywords.some(k => lMessage.includes(k))) {
      const starters = restaurantConfig.fullMenu.find(c => c.category === "Starters")?.items.map(i => i.name).join(", ") || "";
      return NextResponse.json({
        reply: `Our starters include: ${starters}. All are freshly prepared with authentic spices.`,
        lang,
        session
      });
    }

    const mainCourseKeywords = ["main course", "main", "curry", "paneer", "chicken", "lamb"];
    if (mainCourseKeywords.some(k => lMessage.includes(k))) {
      const mainCourse = restaurantConfig.fullMenu.find(c => c.category === "Main Course")?.items.map(i => i.name).join(", ") || "";
      return NextResponse.json({
        reply: `Our main course features: ${mainCourse}. Each dish is prepared with traditional recipes.`,
        lang,
        session
      });
    }

    const biryaniKeywords = ["biryani", "rice", "pulao"];
    if (biryaniKeywords.some(k => lMessage.includes(k))) {
      const biryani = restaurantConfig.fullMenu.find(c => c.category === "Biryani & Rice")?.items.map(i => i.name).join(", ") || "";
      return NextResponse.json({
        reply: `Our biryani selection: ${biryani}. Our Royal Biryani is the signature dish.`,
        lang,
        session
      });
    }

    // Basic FAQ fallback
    let bestMatch: typeof chatbotFaqs[0] | null = null;
    let maxMatches = 0;
    for (const faq of chatbotFaqs) {
      let matches = 0;
      for (const keyword of faq.keywords) {
        if (lMessage.includes(keyword)) matches++;
      }
      if (matches > maxMatches) { maxMatches = matches; bestMatch = faq; }
    }

    if (bestMatch && maxMatches > 0) {
      return NextResponse.json({ reply: bestMatch.answer, lang, session, triggerBooking: bestMatch.triggerBooking });
    }

    // Ultimate fallback - more natural and conversational
    const fallbackResponses = [
      "I'd be happy to help! Would you like to make a reservation, see our menu, or ask about our timings?",
      "How can I assist you today? I can help with reservations, menu details, or any questions about our restaurant.",
      "Welcome! What brings you in today? I can help with bookings, menu information, or anything else you need."
    ];
    const randomResponse = fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)];
    
    return NextResponse.json({
      reply: randomResponse,
      lang,
      session
    });

  } catch (error) {
    console.error("Chat API Error:", error);
    return NextResponse.json({ reply: "Sorry, something went wrong. Please try again." }, { status: 500 });
  }
}
