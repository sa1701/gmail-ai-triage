/**
 * Backfill helpers. The regular 10-minute trigger already drains the last
 * 31 days of unprocessed inbox mail on its own (10 threads per run ≈ 60/hour).
 * These functions let you preview the backlog and optionally speed it up.
 */

/** Run first: shows how big the backlog is and how long auto-drain will take. */
function estimateBackfill() {
  var total = 0;
  var start = 0;
  var batch;
  do {
    batch = GmailApp.search(CONFIG.SEARCH_QUERY, start, 100);
    total += batch.length;
    start += 100;
  } while (batch.length === 100 && start < 2000);

  var suffix = (batch.length === 100) ? '+' : '';
  var perHour = CONFIG.MAX_THREADS_PER_RUN * 6; // trigger runs 6x/hour
  Logger.log('Unprocessed threads in the last 31 days: ' + total + suffix);
  Logger.log('Cost to classify: $0.00 (Gemini free tier)');
  Logger.log('Requests needed: ~' + total + '-' + (total * 2) + ' of your ~1,500 free daily requests');
  Logger.log('The 10-minute trigger will drain this automatically in ~' +
    Math.ceil(total / perHour) + ' hour(s). Run runBackfillBatch() repeatedly to go faster.');
}

/** Optional accelerator: processes one batch right now. Re-run until it reports 0. */
function runBackfillBatch() {
  processInbox();
  var remaining = GmailApp.search(CONFIG.SEARCH_QUERY, 0, 100).length;
  Logger.log('Batch done. Roughly ' + remaining + (remaining === 100 ? '+' : '') + ' thread(s) still queued.');
}
