/**
 * Central configuration. Everything tunable lives here.
 * The Gemini API key lives in Script Properties (never in code):
 *   Project Settings -> Script Properties -> GEMINI_API_KEY
 */
var CONFIG = {
  // --- Models (Gemini API free tier) ---
  // Tier 1: cheap/fast classification. Tier 2: ambiguous emails + reply drafts.
  TRIAGE_MODEL: 'gemini-3.1-flash-lite',
  SMART_MODEL: 'gemini-flash-latest',

  // --- Tiering ---
  CONFIDENCE_THRESHOLD: 0.7, // below this, re-classify with SMART_MODEL

  // --- Categories -> Gmail label names ---
  CATEGORIES: {
    action_required: '⚡ Action Required',
    uni: '🎓 Uni',
    careers: '💼 Careers',
    finance: '🧾 Finance',
    orders: '📦 Orders',
    newsletters: '📰 Newsletters',
    personal: '👤 Personal',
    low_priority: '🗑 Low Priority'
  },

  // Bookkeeping labels (ASCII so they work in Gmail search queries)
  PROCESSED_LABEL: 'ai/processed',
  DRAFT_READY_LABEL: '✍️ Draft Ready',

  // --- Scope ---
  // Only look at inbox mail from the last 31 days. The recurring trigger
  // drains the 30-day backlog automatically, then keeps up with new mail.
  SEARCH_QUERY: 'in:inbox -label:ai/processed newer_than:31d',

  // --- Throughput / rate limiting (free tier is ~10-15 requests/min) ---
  MAX_THREADS_PER_RUN: 10,
  SLEEP_BETWEEN_CALLS_MS: 6500,

  // --- Budget guard ---
  DAILY_CALL_CAP: 1000, // free tier allows ~1,500/day; stay well under

  // --- Input limits ---
  BODY_CHAR_LIMIT: 1500,

  // Never draft replies to senders matching these patterns
  NO_REPLY_PATTERNS: [/no-?reply/i, /donotreply/i, /notifications?@/i, /mailer-daemon/i]
};
