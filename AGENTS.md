# Repository Guidance

Free Speech Chat is a local browser demo for Ollama chat plus browser-native
speech synthesis and speech recognition.

## Architecture

- `server.js` serves static files and proxies `/api/*` requests to Ollama.
- `index.html` contains the app shell.
- `styles/main.css` contains the responsive theme and system-theme styling.
- `scripts/app.js` is the browser entrypoint and event wiring.
- `scripts/chat.js` owns chat streaming and in-browser conversation state.
- `scripts/speech.js` owns Web Speech API voice loading, TTS, microphone
  recognition, and hands-free countdown behavior.
- `scripts/models.js` loads available Ollama models.
- `scripts/theme.js` syncs the browser theme with the Windows app theme when
  available.
- `scripts/ui.js`, `scripts/dom.js`, and `scripts/config.js` hold shared helpers,
  DOM references, and constants.

## Local Runtime

- Keep the app dependency-free unless a real need appears.
- Do not add cloud AI or speech dependencies; the demo is local Ollama plus
  browser Web Speech APIs.
- Browser voice lists are environment-specific. Chrome, Edge, and automation
  browsers can expose different voices.
- Generated local artifacts, logs, and automation output should stay ignored.

## Validation

Use these checks after code changes:

```powershell
node --check .\server.js
Get-ChildItem .\scripts\*.js | ForEach-Object { node --check $_.FullName }
```

For a local smoke test:

```powershell
node server.js
```

Open:

```text
http://localhost:3000
```
