/**
 * Core loop: scan unprocessed inbox threads, classify with AI, apply labels,
 * and create reply drafts where a reply is genuinely needed.
 *
 * SAFETY: this script only ADDS labels and CREATES drafts. It never sends,
 * archives, or deletes anything.
 */

/** Trigger entry point — runs every 10 minutes (installed by setup()). */
function processInbox() {
  if (isDailyCapReached_()) {
    Logger.log('Daily API call cap reached (' + CONFIG.DAILY_CALL_CAP + '). Skipping this run.');
    return;
  }

  var threads = GmailApp.search(CONFIG.SEARCH_QUERY, 0, CONFIG.MAX_THREADS_PER_RUN);
  if (threads.length === 0) {
    return;
  }
  Logger.log('Processing ' + threads.length + ' thread(s)...');

  var processedLabel = getOrCreateLabel_(CONFIG.PROCESSED_LABEL);

  threads.forEach(function (thread) {
    if (isDailyCapReached_()) return;
    try {
      processThread_(thread);
    } catch (e) {
      // Log and move on; the thread stays unprocessed and is retried next run.
      Logger.log('ERROR on "' + thread.getFirstMessageSubject() + '": ' + e.message);
      return;
    }
    thread.addLabel(processedLabel);
    Utilities.sleep(CONFIG.SLEEP_BETWEEN_CALLS_MS);
  });
}

/** Classify one thread, label it, and draft a reply if needed. */
function processThread_(thread) {
  var email = summarizeThread_(thread);

  // Tier 1: fast, free-tier-friendly classification
  var result = classify_(CONFIG.TRIAGE_MODEL, email);

  // Tier 2: escalate ambiguous emails to the smarter model
  if (!result || result.confidence < CONFIG.CONFIDENCE_THRESHOLD) {
    Utilities.sleep(CONFIG.SLEEP_BETWEEN_CALLS_MS);
    result = classify_(CONFIG.SMART_MODEL, email) || result;
  }
  if (!result) {
    throw new Error('Classification failed on both models');
  }

  var labelName = CONFIG.CATEGORIES[result.category] || CONFIG.CATEGORIES.low_priority;
  thread.addLabel(getOrCreateLabel_(labelName));
  Logger.log('[' + labelName + '] ' + email.subject);

  if (result.needs_reply && shouldDraftReply_(thread, email)) {
    Utilities.sleep(CONFIG.SLEEP_BETWEEN_CALLS_MS);
    draftReply_(thread, email);
  }
}

/** Run one classification pass and parse the JSON verdict (null on parse failure). */
function classify_(model, email) {
  var system =
    'You are an email triage assistant for a computer science student at the University of ' +
    'Wollongong (Sydney campus) who is also job hunting. Classify the email into exactly one ' +
    'category:\n' +
    '- action_required: needs the user to do something (deadlines, requests, replies expected, forms)\n' +
    '- uni: university-related (course announcements, timetables, campus, SOLS/Moodle) with no action needed\n' +
    '- careers: jobs, internships, applications, recruiters, LinkedIn, career platforms\n' +
    '- finance: banking, bills, receipts, payments, subscriptions\n' +
    '- orders: shopping orders, shipping, delivery updates\n' +
    '- newsletters: newsletters, digests, marketing, promotions\n' +
    '- personal: real humans writing personally (friends, family, direct 1:1 email)\n' +
    '- low_priority: automated noise not worth attention\n\n' +
    'Anything with a deadline or expecting a response is action_required, even if it also fits ' +
    'another category.\n\n' +
    'Respond with JSON only: {"category": "<key>", "confidence": <0.0-1.0>, ' +
    '"needs_reply": <true|false>}\n' +
    'needs_reply is true only when a human sender is waiting on a written response from the user.';

  var user =
    'From: ' + email.from + '\n' +
    'Subject: ' + email.subject + '\n' +
    'Date: ' + email.date + '\n\n' +
    email.body;

  try {
    var parsed = JSON.parse(callGemini(model, system, user, true));
    if (!parsed.category || !(parsed.category in CONFIG.CATEGORIES)) return null;
    parsed.confidence = Number(parsed.confidence) || 0;
    parsed.needs_reply = parsed.needs_reply === true;
    return parsed;
  } catch (e) {
    Logger.log('classify_(' + model + ') failed: ' + e.message);
    return null;
  }
}

/** Draft a reply on the thread (saved as a Gmail draft, never sent). */
function draftReply_(thread, email) {
  var system =
    'Draft a reply on behalf of Seif, a CS student at the University of Wollongong. ' +
    'Voice: concise, polite, professional but not stiff. 2-6 sentences unless the email ' +
    'demands more. Answer what was asked; if information is missing, say what Seif needs ' +
    'to confirm. Start with a greeting using the sender\'s first name if known, and end ' +
    'with:\n\nBest regards,\nSeif\n\n' +
    'Output only the reply body text — no subject line, no commentary.';

  var user =
    'Reply to this email:\n\n' +
    'From: ' + email.from + '\n' +
    'Subject: ' + email.subject + '\n\n' +
    email.body;

  var body;
  try {
    body = callGemini(CONFIG.SMART_MODEL, system, user, false);
  } catch (e) {
    // Smart model busy (e.g. free-tier 503)? The lite model writes a decent draft too.
    Logger.log('SMART_MODEL unavailable for draft, falling back to TRIAGE_MODEL: ' + e.message.slice(0, 120));
    body = callGemini(CONFIG.TRIAGE_MODEL, system, user, false);
  }
  thread.createDraftReply(body);
  thread.addLabel(getOrCreateLabel_(CONFIG.DRAFT_READY_LABEL));
  Logger.log('[✍️ draft created] ' + email.subject);
}

/** Guard rails around reply drafting. */
function shouldDraftReply_(thread, email) {
  // Never reply to no-reply style senders
  for (var i = 0; i < CONFIG.NO_REPLY_PATTERNS.length; i++) {
    if (CONFIG.NO_REPLY_PATTERNS[i].test(email.from)) return false;
  }
  // Don't draft if the last message in the thread is from the user
  var messages = thread.getMessages();
  var lastFrom = messages[messages.length - 1].getFrom();
  var me = Session.getActiveUser().getEmail();
  if (me && lastFrom.indexOf(me) !== -1) return false;
  return true;
}

/** Extract the parts of a thread the AI needs to see. */
function summarizeThread_(thread) {
  var messages = thread.getMessages();
  var last = messages[messages.length - 1];
  return {
    from: last.getFrom(),
    subject: thread.getFirstMessageSubject(),
    date: last.getDate().toString(),
    body: last.getPlainBody().slice(0, CONFIG.BODY_CHAR_LIMIT)
  };
}

/** Get a Gmail label, creating it if missing. */
function getOrCreateLabel_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}
