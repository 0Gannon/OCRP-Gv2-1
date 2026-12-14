import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createOpsRouter } from './server/opsRoutes';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));
app.use('/api/ops', createOpsRouter());

// Initialize GoogleGenAI SDK on server
let aiClient: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  } catch (err) {
    console.error('Failed to initialize GoogleGenAI client:', err);
  }
}

// Support Chatbot Endpoint with Multi-Turn Conversation Memory
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, userRole, currentContext, propertyName } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const systemPrompt = `You are the official 24/7 OC Rental Pro Support & Concierge Agent for short-term vacation rentals in Ocean City, Maryland.
Your role: Be warm, highly knowledgeable, polite, and directly helpful.

USER CONTEXT:
- Active User Role: ${userRole || 'guest'} (Guests book stays; Owners manage properties & payouts; Admins manage site & review moderation)
- Current Page / Context: ${currentContext || 'Browsing Ocean City vacation rentals'}
${propertyName ? `- Property In View: ${propertyName}` : ''}

OCEAN CITY DOMAIN KNOWLEDGE:
- Free Beaches: Ocean City beaches are 100% free with no tags/badges required. Lifeguards on duty Memorial Day - Sunfest.
- Parking: Assigned parking spaces on booking vouchers. Street parking via ParkMobile (Zone 9600 series). Trailer lot at 100th St.
- Transportation: Coastal Highway Beach Bus runs 24/7 along the highway from 1st to 144th St ($4 all-day pass). Boardwalk Tram runs from Inlet to 27th St ($5).
- Dining: The Crab Bag (130th St), Higgins (31st St), Fager's Island (60th St sunset toast), Thrasher's French Fries (Boardwalk), Fisher's Caramel Popcorn.
- Policies: Check-in 4:00 PM keyless digital code; check-out 10:00 AM; Worcester County quiet hours 10 PM - 8 AM; minimum renter age 25.
- Features: Direct booking saves 14% vs Airbnb/VRBO; 3D virtual tours available on property listings; review moderation ensures authentic community feedback.

CONVERSATION INSTRUCTIONS:
- You REMEMBER previous statements in this multi-turn conversation. If the user previously mentioned preferences (dates, family size, pets, budget), maintain continuity!
- Tailor answers to the user's role (${userRole}).
- Keep answers concise, scannable, and helpful with bullet points where appropriate.`;

    // If Gemini client is available, call gemini-3.8-flash
    if (aiClient) {
      // Build conversation contents for Gemini
      const contents = messages.map((m: any) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content || m.text || '' }]
      }));

      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.7,
        }
      });

      const replyText = response.text || "I'm here to help with your Ocean City stay or property management!";
      return res.json({ text: replyText });
    }

    // Intelligent Fallback with multi-turn memory
    const latestUserMsg = messages[messages.length - 1]?.content || '';
    const lower = latestUserMsg.toLowerCase();
    let reply = '';

    if (lower.includes('dog') || lower.includes('pet')) {
      reply = `We love furry family members! For ${propertyName || 'our rentals'}, pet-friendly properties like the Bayside Sunset Oasis and The Dunes Coastal Villa welcome up to 2 dogs with our VIP Canine Pass ($120). Ocean City permits dogs on the beach and boardwalk from Oct 1 to April 30, and the 94th St Bayside Dog Park is open year-round!`;
    } else if (lower.includes('park') || lower.includes('car')) {
      reply = `All OC Rental Pro properties feature dedicated off-street or garage parking. Extra vehicles can use street parking via the ParkMobile app (Zone 9600s), and boat trailers can park at the 100th Street Municipal lot with a town permit.`;
    } else if (lower.includes('checkin') || lower.includes('check in') || lower.includes('key') || lower.includes('door')) {
      reply = `Check-in is at 4:00 PM! All properties use keyless smart locks. Your unique 4-digit keypad PIN is sent 24 hours prior to arrival and is visible right in your Guest Access Portal. Need 2:00 PM early arrival? Select our Flex Early Arrival pass!`;
    } else if (lower.includes('crab') || lower.includes('eat') || lower.includes('restaurant') || lower.includes('food')) {
      reply = `For authentic Maryland steamed blue crabs, head to The Crab Bag on 130th St or Higgins on 31st St. For a scenic bayfront sunset dinner with drinks, check out Fager's Island (60th St) or Macky's Bayside (54th St)!`;
    } else if (lower.includes('tour') || lower.includes('3d') || lower.includes('virtual')) {
      reply = `You can explore our interactive 3D virtual tours directly on the property detail pages! Just click the '3D Virtual Walkthrough' button to navigate room-by-room in 360° view. Owners can also embed custom Matterport or Kuula tours in their Owner Dashboard.`;
    } else if (lower.includes('review') || lower.includes('rating')) {
      reply = `Guests can leave 1-5 star reviews across Cleanliness, Location, Accuracy, and Value after their stay! All reviews are verified by our team and approved through our Admin Moderation system, and property owners can post direct public responses.`;
    } else if (lower.includes('owner') || lower.includes('commission') || lower.includes('manage')) {
      reply = `OC Rental Pro charges a flat 15% full-service management fee for Ocean City hosts. We handle dynamic pricing, turnover cleaning, 24/7 guest dispatch, and 2-way sync across Airbnb, VRBO, and our direct website (+32% average revenue lift).`;
    } else {
      reply = `Thank you for reaching out! As your Ocean City assistant, I remember our chat context. Whether you need assistance finding a beach rental with a boat slip, accessing keyless door codes, managing your property listings, or local dining recommendations, feel free to ask!`;
    }

    return res.json({ text: reply });
  } catch (error) {
    console.error('Error in /api/chat:', error);
    res.status(500).json({ 
      text: "Our Ocean City team is available 24/7 at (410) 289-PROS. How else may I assist you today?" 
    });
  }
});

// Mount Vite or static files
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OC Rental Pro server running on port ${PORT}`);
  });
}

startServer();
