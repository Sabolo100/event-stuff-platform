export type IntakeSessionStatus = "active" | "completed" | "abandoned";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface EquipmentItem {
  name: string;
  quantity: number;
  notes?: string;
}

export interface EventBrief {
  // Contact
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientCompany?: string;

  // Event details
  eventName: string;
  eventType: string; // wedding, corporate, gala, conference, etc.
  eventDate: string; // ISO date
  eventEndDate?: string;
  guestCount: number;

  // Venue
  venueName: string;
  venueAddress: string;
  venueFloor?: string;
  hasCargoLift: boolean | null;
  isOutdoor: boolean;
  venueNotes?: string;

  // Equipment
  equipment: EquipmentItem[];

  // Logistics
  deliveryDate?: string;
  deliveryTime?: string;
  pickupDate?: string;
  pickupTime?: string;
  setupRequired: boolean;

  // Billing
  billingCompany?: string;
  billingTaxNumber?: string;
  billingAddress?: string;

  // Extras
  specialRequirements?: string;
  budget?: string;
}

export interface IntakeSession {
  id: string;
  session_token: string;
  client_name: string | null;
  client_email: string | null;
  client_phone: string | null;
  client_company: string | null;
  status: IntakeSessionStatus;
  messages: ChatMessage[];
  brief: EventBrief | null;
  created_at: string;
  completed_at: string | null;
}
