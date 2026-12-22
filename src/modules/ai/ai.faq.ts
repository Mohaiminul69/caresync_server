/**
 * Approved answers about CareSync policies. When a message matches an entry's
 * keywords, the entry is added to the prompt as the only source of truth, so the
 * assistant does not invent refund rules, fees or opening hours.
 * Keep in step with the Contact page FAQ and the Terms page.
 */
export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  /** Lowercase English words or phrases, plus Bangla terms, matched against the message. */
  keywords: string[];
}

export const FAQ_ENTRIES: FaqEntry[] = [
  {
    id: 'refunds',
    question: 'How do refunds work?',
    answer:
      'If a doctor cancels, or a paid slot could not be held for you, the full amount is refunded to the bKash, Nagad or card you paid with within 5–7 working days. If it has not arrived, contact support with your booking reference (for example CS-2412-0042).',
    keywords: ['refund', 'money back', 'return my money', 'charged', 'টাকা ফেরত', 'রিফান্ড'],
  },
  {
    id: 'cancel',
    question: 'Can I cancel a booking?',
    answer:
      'Unpaid (pending) bookings can be cancelled from My Appointments in your dashboard. A paid booking cannot be cancelled online: contact support at least 6 hours before the appointment.',
    keywords: ['cancel', 'cancellation', 'বাতিল'],
  },
  {
    id: 'reschedule',
    question: 'Can I change the time of my appointment?',
    answer:
      'Bookings cannot be moved online. Cancel an unpaid booking and pick a new slot, or for a paid booking call support on 09612-345678 and the team will help you move it.',
    keywords: ['reschedule', 'change time', 'change the time', 'change my appointment', 'move my appointment', 'another day', 'সময় পরিবর্তন'],
  },
  {
    id: 'payment-methods',
    question: 'How do I pay?',
    answer:
      'Payments go through SSLCommerz: bKash, Nagad, Rocket, Visa, Mastercard and internet banking. A slot is confirmed only after payment succeeds; an unpaid booking holds the slot for a short time and is then released.',
    keywords: ['pay', 'payment', 'bkash', 'nagad', 'rocket', 'card', 'sslcommerz', 'পেমেন্ট', 'বিকাশ', 'নগদ'],
  },
  {
    id: 'fees',
    question: 'What does a consultation cost?',
    answer:
      'Each doctor sets their own consultation fee, shown on their profile and slot (most are between ৳800 and ৳1,500). CareSync adds a ৳50 platform fee per booking. The total is shown before you pay and on your receipt.',
    keywords: ['fee', 'fees', 'cost', 'price', 'charge', 'how much', 'platform fee', 'ফি', 'খরচ', 'দাম'],
  },
  {
    id: 'video',
    question: 'How do video consultations work?',
    answer:
      'Book an "Online" slot. At the appointment time, join from the latest Chrome or Safari and allow camera and microphone access. If the video fails, call the hotline and the team will connect you with the doctor by phone.',
    keywords: ['video', 'online consultation', 'online appointment', 'camera', 'telehealth', 'ভিডিও', 'অনলাইন'],
  },
  {
    id: 'prescriptions',
    question: 'Where do I find my prescription?',
    answer:
      'After the consultation the doctor issues a digital prescription. Open My Appointments, choose the completed visit and click View prescription. You can print it or save it as a PDF.',
    keywords: ['prescription', 'prescriptions', 'medicine list', 'প্রেসক্রিপশন'],
  },
  {
    id: 'receipts',
    question: 'How do I get a receipt?',
    answer:
      'Every paid booking has a receipt with the transaction ID, booking reference and fee breakdown. Open Payment History in your dashboard and click View receipt to print or save it as a PDF.',
    keywords: ['receipt', 'invoice', 'transaction id', 'রসিদ'],
  },
  {
    id: 'verification',
    question: 'Are the doctors verified?',
    answer:
      "Yes. Before a profile goes live, the CareSync team checks the doctor's BMDC registration and degree certificates. Profiles are suspended if a licence lapses or serious complaints are upheld.",
    keywords: ['verified', 'verify', 'bmdc', 'real doctor', 'licence', 'license', 'qualified', 'genuine'],
  },
  {
    id: 'support',
    question: 'How do I contact support?',
    answer:
      'Call the patient hotline on 09612-345678 (8 AM – 10 PM, every day), email support@caresync.com, or send a message from the Contact page to get a ticket number. For a medical emergency, call 999.',
    keywords: ['support', 'contact', 'hotline', 'phone number', 'help desk', 'complaint', 'যোগাযোগ'],
  },
];

/** Lowercases and pads with spaces so phrases match whole words. Bangla letters are kept. */
function normalize(text: string) {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()} `;
}

/** Up to three entries whose keywords appear in the message. */
export function findMatchingFaqs(message: string): FaqEntry[] {
  const text = normalize(message);
  return FAQ_ENTRIES.filter((entry) => entry.keywords.some((k) => text.includes(normalize(k)))).slice(0, 3);
}
