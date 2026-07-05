# Free Speech Chat

A simple local chat interface for Ollama with browser speech synthesis and microphone input through the Web Speech API. The app has no external libraries and requires no API keys. Speech recognition and available voices still depend on the user's browser and operating system.

## Features

### Voice-First Design

This app uses the Web Speech API (`window.speechSynthesis`, `SpeechSynthesisUtterance`, and `SpeechRecognition` or `webkitSpeechRecognition`). It does not include third-party TTS or speech-to-text libraries.

- Auto-speak: assistant responses are read aloud automatically.
- Voice selector: choose from your system's installed voices.
- Hands-free mic: after spoken replies finish, listen for 5 seconds and send the transcript after a 5 second pause.
- Per-message Speak button: replay any past assistant response.
- Stop button: cancel speech at any time.

### Browser Voice Differences

The voice list comes from the browser and operating system, not from Ollama. Chrome and Edge can expose different voices on the same computer.

- Chrome commonly shows Google voices, such as Google UK English Female, when they are available.
- Edge commonly shows Microsoft voices, such as Microsoft Sonia Online, when they are available.
- Installed Windows voices may appear in both browsers, but the exact names, quality, and languages can differ.

Use the Voice dropdown to compare what each browser exposes.

### Local and Private

All AI processing runs locally through Ollama. Your conversations never leave your machine.

## Quick Start

### Prerequisites

- [Ollama](https://ollama.com) installed and running (`ollama serve`)
- At least one model pulled, for example `ollama pull gemma4:12b`
- Node.js for the proxy server
- A browser that supports Web Speech recognition, such as Chrome or Edge, for hands-free microphone mode

### Run

```bash
node server.js
```

Open `http://localhost:3000` in your browser.

### Usage

1. Select a model from the dropdown.
2. Pick a voice or keep the auto-selected default.
3. Enable Auto-speak for spoken replies.
4. Enable Hands-free mic to continue the conversation by voice after each spoken reply.
5. Type a message and press Enter, or use hands-free mode after the first spoken response.

## Project Structure

```text
ai-chat-voice/
|-- .env.example      # Optional server runtime overrides
|-- index.html        # HTML structure
|-- package.json      # Project metadata and npm start script
|-- server.js         # Node.js static server and Ollama API proxy
|-- styles/
|   `-- main.css      # System-aware theme and app styling
`-- scripts/
    |-- app.js        # Browser entrypoint and event wiring
    |-- chat.js       # Ollama chat streaming and conversation state
    |-- config.js     # Shared constants
    |-- dom.js        # DOM element references
    |-- models.js     # Ollama model loading
    |-- speech.js     # Web Speech synthesis and recognition
    |-- theme.js      # System theme detection
    `-- ui.js         # Shared UI helpers
```

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Vanilla HTML/CSS/JS |
| Speech | Web Speech API synthesis and recognition |
| AI backend | Ollama |
| Proxy server | Node.js built-in `http` module |
| Streaming | Ollama streaming API |

## Voice System Prompt

When auto-speak is enabled, the app sends this system prompt with the request:

> You are a voice assistant. Respond conversationally, keep answers brief, and avoid formatting.

## License

Free Speech Chat is released under the Apache License 2.0. See [LICENSE](LICENSE)
and [NOTICE](NOTICE).

The `Copyright [yyyy] [name of copyright owner]` line in `LICENSE` is part of
the standard Apache License appendix. The active project notice is in
[NOTICE](NOTICE).
