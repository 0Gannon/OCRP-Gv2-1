/**
 * OC Rental Pro - Intelligent Guest & Host Assistant Service
 * Provides instant Ocean City, MD local knowledge, concierge recommendations,
 * and automated messaging drafting.
 */

interface ConciergeContext {
  propertyName?: string;
  guestName?: string;
  checkInDate?: string;
  checkOutDate?: string;
}

const LOCAL_OC_KNOWLEDGE: { keywords: string[]; answer: string }[] = [
  {
    keywords: ['park', 'parking', 'car', 'permit', 'vehicle', 'spaces'],
    answer: "Ocean City Parking Info: Your rental includes reserved parking (1 to 3 spaces depending on the unit; check your booking voucher for your assigned bay). Downtown street parking uses the ParkMobile app (Zone 9600 series). Ocean City municipal inlet parking is $3.50/hour during season. Oversized trailers must be parked at the 100th Street municipal lot with a Town of Ocean City permit."
  },
  {
    keywords: ['crab', 'crabs', 'seafood', 'dinner', 'eat', 'restaurant', 'food', 'breakfast'],
    answer: "Top Ocean City Local Dining Recommendations:\n• Steamed Maryland Blue Crabs: The Crab Bag (130th St) or Higgins Crab House (31st & 128th St).\n• Waterfront Sunset Dining: Fager's Island (60th St Bayside - famous sunset toast with Tchaikovsky's 1812 Overture) & Macky's Bayside Bar & Grill (54th St).\n• Boardwalk Classics: Thrasher's French Fries (drizzled with apple cider vinegar) & Fisher's Caramel Popcorn.\n• Breakfast & Donuts: Fractured Prune Hot Hand-Dipped Donuts (Midtown) or The Bayside Skillet (Crepe haven)."
  },
  {
    keywords: ['wifi', 'wi-fi', 'internet', 'password', 'code', 'connect'],
    answer: "Wi-Fi Information: All OC Rental Pro properties feature dedicated high-speed Wi-Fi (300-500 Mbps) suitable for streaming and remote work. The exact network SSID and secure WPA password are sent to your phone 24 hours prior to arrival and are also displayed on your booking voucher in the Guest Portal."
  },
  {
    keywords: ['checkout', 'check-out', 'leave', 'departure', 'trash', 'clean'],
    answer: "Checkout Instructions: Standard departure is 10:00 AM. 1) Please place used towels in the bathtub. 2) Load and start the kitchen dishwasher. 3) Empty refrigerator of perishables and place tied trash bags in the property dumpster. 4) Ensure all balcony sliding doors are securely locked and touch the lock icon on the keypad as you leave. Have a safe journey home!"
  },
  {
    keywords: ['checkin', 'check-in', 'arrive', 'arrival', 'early', 'door', 'lock', 'key'],
    answer: "Check-in Logistics: Standard check-in is 4:00 PM. All properties feature keyless digital smart locks. Your unique 4-digit PIN is activated automatically at 4:00 PM on arrival day. Need early bag drop or 2:00 PM early arrival? Select the Flex Early Arrival pass in your reservation or text our concierge team."
  },
  {
    keywords: ['beach', 'ocean', 'towel', 'chair', 'umbrella', 'tag', 'lifeguard'],
    answer: "Ocean City Beach Facts:\n• Good news: Ocean City, MD beaches are 100% FREE! No beach tags or badges required!\n• Lifeguards (Ocean City Beach Patrol) are on duty daily from 10:00 AM to 5:30 PM from Memorial Day through Sunfest weekend.\n• Surfing is permitted on designated rotating surfing beaches daily.\n• You can rent umbrellas and chairs directly on the sand or add our Deluxe Beach Gear Bundle to your reservation."
  },
  {
    keywords: ['bus', 'tram', 'trolley', 'transportation', 'ride', 'boardwalk tram'],
    answer: "Ocean City Transit: The Coastal Highway Beach Bus runs 24/7 during peak summer from South Division Street Transit Center up to the Delaware state line (144th St) for just $4 for an all-day unlimited ride pass. The historic Boardwalk Tram operates from the Inlet to 27th Street ($5 each way)."
  },
  {
    keywords: ['pet', 'dog', 'puppy', 'animal'],
    answer: "Pet Policies: Dogs are warmly welcomed in designated pet-friendly OC Rental Pro properties (such as our Bayside Sunset Oasis and The Dunes Coastal Villa). In Ocean City, dogs are permitted on the beach and boardwalk between October 1 and April 30. During summer months, visit the Ocean City Dog Playground at 94th Street Bayside!"
  },
  {
    keywords: ['noise', 'party', 'rule', 'age', 'quiet'],
    answer: "Quiet Hours & City Ordinances: Ocean City enforces town-wide quiet hours between 10:00 PM and 8:00 AM. Noise sensors in all managed units monitor decibel thresholds to protect our coastal neighborhoods. The primary renter must be at least 25 years old."
  }
];

export async function askGuestAssistant(question: string, context?: ConciergeContext): Promise<string> {
  // Check if we have standard rule matches
  const lower = question.toLowerCase();
  
  for (const item of LOCAL_OC_KNOWLEDGE) {
    if (item.keywords.some(k => lower.includes(k))) {
      let response = item.answer;
      if (context?.propertyName) {
        response = `Regarding ${context.propertyName}:\n\n` + response;
      }
      return response;
    }
  }

  // Fallback intelligent responder
  return `Thank you for reaching out to the OC Rental Pro Concierge! 
We've received your inquiry: "${question}".

For urgent stay assistance, our local Ocean City operations team is on duty 24/7 along Coastal Highway. You can also reach our dispatch directly at (410) 289-PROS.

Quick tip: Feel free to ask about beach guidelines, parking permits, best steamed blue crabs, boat slips, boardwalk tram schedules, or check-in/out procedures!`;
}

export function generateDynamicPricingAdvice(
  baseRate: number,
  selectedMonth: number,
  isWeekend: boolean,
  isMajorEvent: boolean,
  competitorOccupancy: number
): {
  suggestedRate: number;
  revenueLiftPct: number;
  demandLevel: 'Peak High' | 'High' | 'Moderate' | 'Value Off-Season';
  reasons: string[];
} {
  let multiplier = 1.0;
  const reasons: string[] = [];

  // Month seasonality (0 = Jan, 6 = July)
  if (selectedMonth === 6 || selectedMonth === 7) {
    // July - August
    multiplier *= 1.85;
    reasons.push('Peak Ocean City summer beach season with 95%+ historical occupancy');
  } else if (selectedMonth === 5) {
    // June
    multiplier *= 1.5;
    reasons.push('Early summer kickoff & post-graduation family travel');
  } else if (selectedMonth === 8 || selectedMonth === 9) {
    // Sept - Oct
    multiplier *= 1.3;
    reasons.push('Shoulder season events (Sunfest, Cruisin\' OC, warm ocean temperatures)');
  } else if (selectedMonth === 4) {
    // May
    multiplier *= 1.25;
    reasons.push('Springfest & Memorial Day weekend surge');
  } else {
    // Off season
    multiplier *= 0.85;
    reasons.push('Off-season value window with long-stay promotion');
  }

  // Weekend surge
  if (isWeekend) {
    multiplier *= 1.35;
    reasons.push('Friday/Saturday night Maryland & DC weekend getaway demand');
  }

  // Major Event (White Marlin Open, 4th of July, Sunfest)
  if (isMajorEvent) {
    multiplier *= 1.45;
    reasons.push('Major regional event compression (e.g. White Marlin Open / 4th of July)');
  }

  // High competitor occupancy
  if (competitorOccupancy > 80) {
    const compressionBoost = 1 + ((competitorOccupancy - 80) * 0.015);
    multiplier *= compressionBoost;
    reasons.push(`Market compression: Ocean City area inventory is ${competitorOccupancy}% booked`);
  }

  const suggestedRate = Math.round(baseRate * multiplier);
  const revenueLiftPct = Math.round((multiplier - 1) * 100);

  let demandLevel: 'Peak High' | 'High' | 'Moderate' | 'Value Off-Season' = 'Moderate';
  if (multiplier >= 2.0) demandLevel = 'Peak High';
  else if (multiplier >= 1.4) demandLevel = 'High';
  else if (multiplier >= 1.0) demandLevel = 'Moderate';
  else demandLevel = 'Value Off-Season';

  return {
    suggestedRate,
    revenueLiftPct: Math.max(5, revenueLiftPct),
    demandLevel,
    reasons
  };
}
