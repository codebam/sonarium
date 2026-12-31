/*
 * Cloudflare Turnstile challenge dialog used by Monochrome playback.
 *
 * Kept separate from the API client so the HTML builder and color sanitizer
 * can be tested without an Android WebView.
 */

package com.sonarium.app.monochrome

internal object MonochromeChallenge {
  const val URL = "https://monochrome.st/challenge"
  const val ORIGIN = "https://monochrome.st"

  // The hosted challenge only posts Turnstile state to parent origins in
  // its allowlist (tauri://localhost, http://tauri.localhost,
  // https://tauri.localhost). Use the https tauri origin so messages are
  // delivered while staying on a separate scheme/origin from the app's
  // http://tauri.localhost webview.
  const val BASE_ORIGIN = "https://tauri.localhost"
  const val BASE_URL = "$BASE_ORIGIN/"
  const val BASE_HOST = "tauri.localhost"

  const val BRIDGE_NAME = "SonariumChallenge"
  const val ATTEMPT_TIMEOUT_MS = 8_000
  const val MAX_LOAD_RETRIES = 2

  data class Theme(
    val background: String,
    val foreground: String,
    val muted: String,
    val border: String,
    val buttonBackground: String,
    val buttonForeground: String,
  )

  val defaultTheme =
    Theme(
      background = "#1d1b1e",
      foreground = "#f2f2f2",
      muted = "#b7b7bf",
      border = "#3a3a42",
      buttonBackground = "#26242a",
      buttonForeground = "#f2f2f2",
    )

  private val colorPattern = Regex("^[#a-zA-Z0-9(),.%\\s-]+$")

  fun sanitizeColor(value: String?, fallback: String): String {
    val trimmed = value?.trim().orEmpty()
    if (
      trimmed.isEmpty() ||
      trimmed.length > 80 ||
      !trimmed.matches(colorPattern)
    ) {
      return fallback
    }
    return trimmed
  }

  fun buildHtml(theme: Theme): String =
    """
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>
          html, body {
            margin: 0;
            background: transparent;
            color: ${theme.foreground};
            font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
          }
          .card {
            position: relative;
            overflow: hidden;
            box-sizing: border-box;
            padding: 20px;
            border-radius: 18px;
            background: ${theme.background};
            border: 1px solid ${theme.border};
            color: ${theme.foreground};
          }
          .progress {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            overflow: hidden;
            background: ${theme.border};
          }
          .progress::after {
            content: "";
            display: block;
            width: 42%;
            height: 100%;
            background: ${theme.foreground};
            animation: progress-slide 1.35s ease-in-out infinite;
          }
          @keyframes progress-slide {
            0% { transform: translateX(-110%); }
            100% { transform: translateX(340%); }
          }
          .title { font-size: 17px; font-weight: 650; }
          .hint {
            margin-top: 8px;
            min-height: 2.9em;
            font-size: 13px;
            line-height: 1.45;
            color: ${theme.muted};
          }
          iframe {
            display: block;
            width: 100%;
            height: 82px;
            margin-top: 10px;
            border: 0;
            background: transparent;
          }
          button {
            margin-top: 12px;
            width: 100%;
            min-height: 44px;
            padding: 11px 14px;
            border-radius: 12px;
            border: 1px solid ${theme.border};
            background: ${theme.buttonBackground};
            color: ${theme.buttonForeground};
            font-size: 14px;
            touch-action: manipulation;
          }
          .actions {
            display: flex;
            gap: 8px;
            margin-top: 12px;
          }
          .actions button {
            flex: 1;
            margin-top: 0;
          }
          [hidden] { display: none !important; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="progress" id="progress" aria-hidden="true"></div>
          <div class="title">One-time playback check</div>
          <div class="hint" id="status" aria-live="polite">
            Verifying you are human…
          </div>
          <iframe
            id="check"
            src="$URL"
            title="Monochrome playback check"
            allow="private-state-token-issuance; private-state-token-redemption"
          ></iframe>
          <div class="actions">
            <button id="retry" type="button" hidden>Try again</button>
            <button type="button" onclick="SonariumChallenge.onCancel()">Cancel</button>
          </div>
        </div>
        <script>
          var statusEl = document.getElementById('status');
          var frame = document.getElementById('check');
          var retryEl = document.getElementById('retry');
          var progressEl = document.getElementById('progress');
          var retries = 0;
          var settled = false;
          var interactive = false;
          var attemptTimer = null;
          var setStatus = function (text) {
            statusEl.textContent = text;
          };
          var clearAttemptTimer = function () {
            if (attemptTimer !== null) {
              clearTimeout(attemptTimer);
              attemptTimer = null;
            }
          };
          var failAttempt = function () {
            if (settled) return;
            clearAttemptTimer();
            interactive = false;
            if (retries < $MAX_LOAD_RETRIES) {
              retries += 1;
              setStatus('The check did not load. Retrying…');
              frame.src = '$URL';
              armAttemptTimer();
            } else {
              progressEl.hidden = true;
              setStatus('The check could not load.');
              retryEl.hidden = false;
              // The retry panel waits for the user; do not let the native load
              // deadline close the dialog while they decide.
              SonariumChallenge.onInteractive();
            }
          };
          var armAttemptTimer = function () {
            clearAttemptTimer();
            // Do not leave the progress bar spinning forever if the iframe
            // never reports a Turnstile state.
            attemptTimer = setTimeout(failAttempt, $ATTEMPT_TIMEOUT_MS);
          };
          var startCheck = function () {
            clearAttemptTimer();
            interactive = false;
            retryEl.hidden = true;
            progressEl.hidden = false;
            setStatus('Verifying you are human…');
            frame.src = '$URL';
            armAttemptTimer();
          };
          window.addEventListener('message', function (event) {
            if (event.origin !== '$ORIGIN') return;
            var data = event.data;
            if (!data || data.type !== 'monochrome-challenge') return;
            if (settled) return;
            if (data.state === 'interactive') {
              interactive = true;
              clearAttemptTimer();
              setStatus('Complete the check below to continue.');
              SonariumChallenge.onInteractive();
            } else if (data.state === 'idle') {
              setStatus('Verifying you are human…');
              if (!interactive) armAttemptTimer();
            } else if (data.state === 'done' && typeof data.token === 'string') {
              if (settled) return;
              settled = true;
              clearAttemptTimer();
              progressEl.hidden = true;
              setStatus('Starting playback…');
              SonariumChallenge.onToken(data.token);
            } else if (data.state === 'error') {
              // Turnstile failures are often transient; reload twice before
              // showing the retry action instead of leaving a dead dialog.
              failAttempt();
            }
          });
          retryEl.addEventListener('click', function () {
            retries = 0;
            settled = false;
            interactive = false;
            startCheck();
          });
          frame.addEventListener('load', function () {
            // Some Turnstile failures never report through postMessage.
            setTimeout(function () {
              if (statusEl.textContent !== 'Verifying you are human…') return;
              setStatus('Still checking… This can take a few seconds.');
            }, 4000);
          });
        </script>
      </body>
    </html>
    """.trimIndent()
}
