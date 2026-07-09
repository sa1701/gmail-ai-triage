/**
 * Thin wrapper around the Gemini API (generateContent).
 * Handles auth, retries on 429/5xx, and thought-part filtering.
 */

/**
 * Call Gemini and return the response text.
 * @param {string} model - e.g. CONFIG.TRIAGE_MODEL
 * @param {string} systemText - system instruction
 * @param {string} userText - user content
 * @param {boolean} forceJson - if true, request application/json output
 * @return {string} response text
 */
function callGemini(model, systemText, userText, forceJson) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) {
    throw new Error('GEMINI_API_KEY is not set. Add it under Project Settings -> Script Properties.');
  }

  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent';
  var payload = {
    system_instruction: { parts: [{ text: systemText }] },
    contents: [{ role: 'user', parts: [{ text: userText }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 4096
    }
  };
  if (forceJson) {
    payload.generationConfig.responseMimeType = 'application/json';
  }

  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': key },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  var maxAttempts = 3;
  for (var attempt = 1; attempt <= maxAttempts; attempt++) {
    recordApiCall_();
    var response = UrlFetchApp.fetch(url, options);
    var code = response.getResponseCode();

    if (code === 200) {
      return extractText_(JSON.parse(response.getContentText()));
    }

    // Retry on rate limit / server errors with backoff
    if ((code === 429 || code >= 500) && attempt < maxAttempts) {
      Utilities.sleep(10000 * attempt);
      continue;
    }

    throw new Error('Gemini API error ' + code + ' on ' + model + ': ' +
      response.getContentText().slice(0, 500));
  }
}

/**
 * Pull the answer text out of a generateContent response,
 * skipping any thought parts.
 */
function extractText_(data) {
  var candidate = data.candidates && data.candidates[0];
  if (!candidate || !candidate.content || !candidate.content.parts) {
    throw new Error('Gemini returned no content: ' + JSON.stringify(data).slice(0, 300));
  }
  var text = candidate.content.parts
    .filter(function (p) { return p.text && !p.thought; })
    .map(function (p) { return p.text; })
    .join('');
  if (!text) {
    throw new Error('Gemini returned empty text (finishReason: ' + candidate.finishReason + ')');
  }
  return text.trim();
}
