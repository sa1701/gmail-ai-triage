/**
 * Daily API-call budget guard. The Gemini free tier allows ~1,500 requests/day;
 * we stop at CONFIG.DAILY_CALL_CAP to leave headroom. Counter auto-resets when
 * the date changes.
 */

function recordApiCall_() {
  var props = PropertiesService.getScriptProperties();
  var today = todayKey_();
  var stored = props.getProperty('BUDGET_DATE');
  var count = (stored === today) ? Number(props.getProperty('BUDGET_COUNT') || 0) : 0;
  props.setProperty('BUDGET_DATE', today);
  props.setProperty('BUDGET_COUNT', String(count + 1));
}

function isDailyCapReached_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('BUDGET_DATE') !== todayKey_()) return false;
  return Number(props.getProperty('BUDGET_COUNT') || 0) >= CONFIG.DAILY_CALL_CAP;
}

/** Run manually to see today's API usage. */
function showBudget() {
  var props = PropertiesService.getScriptProperties();
  var date = props.getProperty('BUDGET_DATE');
  var count = (date === todayKey_()) ? props.getProperty('BUDGET_COUNT') : '0';
  Logger.log('API calls today: ' + (count || 0) + ' / ' + CONFIG.DAILY_CALL_CAP + ' (cost: $0.00 — free tier)');
}

function todayKey_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
