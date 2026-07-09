/**
 * One-time setup. Run setup() from the editor after adding GEMINI_API_KEY
 * to Script Properties. Safe to re-run — it won't duplicate labels or triggers.
 */
function setup() {
  // 1. Validate the API key and both models with a tiny ping.
  //    A 503 just means Google's free-tier pool is momentarily busy — warn and
  //    continue, since runtime calls retry on their own.
  ['TRIAGE_MODEL', 'SMART_MODEL'].forEach(function (which) {
    var model = CONFIG[which];
    try {
      var reply = callGemini(model, 'Reply with the single word: ok', 'ping', false);
      Logger.log('✅ ' + which + ' (' + model + ') responded: ' + reply.slice(0, 40));
    } catch (e) {
      if (e.message.indexOf(' 503 ') !== -1 || e.message.indexOf('UNAVAILABLE') !== -1) {
        Logger.log('⚠️ ' + which + ' (' + model + ') is busy right now (503 — temporary on Google\'s side). Continuing setup.');
      } else {
        throw e; // real problems (bad key, wrong model name) should still stop setup
      }
    }
  });

  // 2. Create all labels
  Object.keys(CONFIG.CATEGORIES).forEach(function (key) {
    getOrCreateLabel_(CONFIG.CATEGORIES[key]);
  });
  getOrCreateLabel_(CONFIG.PROCESSED_LABEL);
  getOrCreateLabel_(CONFIG.DRAFT_READY_LABEL);
  Logger.log('✅ Labels created');

  // 3. Install the 10-minute trigger (replacing any existing one)
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'processInbox') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('processInbox').timeBased().everyMinutes(10).create();
  Logger.log('✅ Trigger installed: processInbox every 10 minutes');

  Logger.log('Setup complete. Run estimateBackfill() to preview the backlog, ' +
    'or just wait — the trigger takes it from here.');
}

/** Emergency stop: removes the trigger. Labels and drafts are left untouched. */
function pause() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'processInbox') ScriptApp.deleteTrigger(t);
  });
  Logger.log('Paused. Run setup() to resume.');
}
