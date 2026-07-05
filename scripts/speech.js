import {
  MIC_INITIAL_LISTEN_MS,
  MIC_SILENCE_MS,
  VOICE_LOAD_MAX_ATTEMPTS,
  VOICE_LOAD_RETRY_MS,
} from './config.js';
import { dom } from './dom.js';
import {
  autoSizeComposer,
  resetComposerHeight,
  setSelectOptions,
  setStatus,
} from './ui.js';

const state = {
  voices: [],
  selectedVoice: null,
  activeUtterance: null,
  recognition: null,
  isMicListening: false,
  micSessionActive: false,
  micSubmitted: false,
  micFinalTranscript: '',
  micInterimTranscript: '',
  micInitialTimer: null,
  micSilenceTimer: null,
  micCountdownTimer: null,
  micCountdownDeadline: 0,
  voiceRetryTimer: null,
  voiceRetryAttempts: 0,
};

let onTranscriptSubmit = () => {};
let isStreaming = () => false;

export function configureSpeech({ onSubmitTranscript, isStreamingProvider }) {
  onTranscriptSubmit = onSubmitTranscript;
  isStreaming = isStreamingProvider;
}

export function supportsSpeechSynthesis() {
  return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function getSpeechRecognitionConstructor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function supportsSpeechRecognition() {
  return Boolean(getSpeechRecognitionConstructor());
}

function clearTimer(timerName) {
  clearTimeout(state[timerName]);
  state[timerName] = null;
}

function updateMicCountdown() {
  const remainingMs = Math.max(0, state.micCountdownDeadline - Date.now());
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  dom.micCountdown.textContent = `${remainingSeconds}s`;

  if (remainingMs <= 0) {
    clearInterval(state.micCountdownTimer);
    state.micCountdownTimer = null;
  }
}

function startMicCountdown(durationMs) {
  clearInterval(state.micCountdownTimer);
  state.micCountdownDeadline = Date.now() + durationMs;
  dom.micCountdown.hidden = false;
  updateMicCountdown();
  state.micCountdownTimer = setInterval(updateMicCountdown, 250);
}

function hideMicCountdown() {
  clearInterval(state.micCountdownTimer);
  state.micCountdownTimer = null;
  state.micCountdownDeadline = 0;
  dom.micCountdown.hidden = true;
}

function scheduleVoiceRetry() {
  if (state.voiceRetryAttempts >= VOICE_LOAD_MAX_ATTEMPTS || state.voiceRetryTimer) return;

  state.voiceRetryAttempts += 1;
  state.voiceRetryTimer = setTimeout(() => {
    state.voiceRetryTimer = null;
    populateVoices();
  }, VOICE_LOAD_RETRY_MS);
}

function sortVoices(voices) {
  return [...voices].sort((a, b) => {
    const englishOrder = Number(!a.lang.startsWith('en')) - Number(!b.lang.startsWith('en'));
    return englishOrder || a.name.localeCompare(b.name);
  });
}

function pickPreferredVoice(voices) {
  const preferredNames = [
    'google uk english female',
    'microsoft sonia',
    'microsoft sonia online',
  ];

  return voices.find((voice) => {
    const name = voice.name.toLowerCase();
    return preferredNames.some((preferredName) => name.includes(preferredName));
  }) || voices.find((voice) => voice.lang.startsWith('en')) || null;
}

function populateVoices() {
  if (!supportsSpeechSynthesis()) {
    setSelectOptions(dom.voiceSelect, 'Speech not supported', []);
    dom.voiceSelect.disabled = true;
    dom.btnStopTts.disabled = true;
    return;
  }

  const voices = sortVoices(window.speechSynthesis.getVoices());
  state.voices = voices;

  if (voices.length === 0) {
    setSelectOptions(dom.voiceSelect, 'No voices available', []);
    scheduleVoiceRetry();
    return;
  }

  const previousVoiceName = state.selectedVoice?.name || dom.voiceSelect.value;
  const voiceOptions = voices.map((voice) => {
    const option = document.createElement('option');
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})`;
    return option;
  });

  setSelectOptions(dom.voiceSelect, 'Select a voice', voiceOptions);

  const restoredVoice = voices.find((voice) => voice.name === previousVoiceName);
  state.selectedVoice = restoredVoice || pickPreferredVoice(voices);

  if (state.selectedVoice) {
    dom.voiceSelect.value = state.selectedVoice.name;
  }

  scheduleVoiceRetry();
}

export function loadVoices() {
  if (!supportsSpeechSynthesis()) return;

  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', populateVoices);
  } else {
    window.speechSynthesis.onvoiceschanged = populateVoices;
  }

  dom.voiceSelect.addEventListener('focus', populateVoices);
  dom.voiceSelect.addEventListener('click', populateVoices);
  populateVoices();
}

export function refreshVoices() {
  state.voiceRetryAttempts = 0;
  clearTimer('voiceRetryTimer');
  populateVoices();
}

export function getVoiceDiagnostics() {
  const voices = supportsSpeechSynthesis() ? window.speechSynthesis.getVoices() : [];
  const options = [...dom.voiceSelect.options].map((option) => option.textContent);
  const userAgent = navigator.userAgent;
  const browser =
    userAgent.includes('Edg/') ? 'Edge' :
    userAgent.includes('Chrome/') ? 'Chrome' :
    userAgent.includes('Safari/') ? 'Safari' :
    'Unknown';

  return {
    browser,
    speechSynthesisSupported: supportsSpeechSynthesis(),
    voiceCount: voices.length,
    dropdownOptionCount: options.length,
    selectedVoice: dom.voiceSelect.value || null,
    dropdownOptions: options,
    rawVoices: voices.map((voice) => ({
      name: voice.name,
      lang: voice.lang,
      default: voice.default,
      localService: voice.localService,
      voiceURI: voice.voiceURI,
    })),
  };
}

export function selectVoice(name) {
  state.selectedVoice = state.voices.find((voice) => voice.name === name) || null;
}

export function initSpeechRecognitionControls() {
  if (supportsSpeechRecognition()) return;
  dom.micLoopCheck.checked = false;
  dom.micLoopCheck.disabled = true;
}

function finishSpeech(utterance) {
  if (state.activeUtterance !== utterance) return;
  state.activeUtterance = null;
  dom.btnStopTts.disabled = true;
  startMicAfterSpeech();
}

export function speakText(text) {
  if (!text.trim() || !supportsSpeechSynthesis()) return;

  stopMicListening({ resetTranscript: true });
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = state.selectedVoice;
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  utterance.onend = () => finishSpeech(utterance);
  utterance.onerror = () => finishSpeech(utterance);

  state.activeUtterance = utterance;
  dom.btnStopTts.disabled = false;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeech() {
  if (!supportsSpeechSynthesis()) return;
  window.speechSynthesis.cancel();
  state.activeUtterance = null;
  dom.btnStopTts.disabled = true;
}

function resetMicTranscript() {
  state.micFinalTranscript = '';
  state.micInterimTranscript = '';
}

function getMicTranscript() {
  return `${state.micFinalTranscript} ${state.micInterimTranscript}`.replace(/\s+/g, ' ').trim();
}

function showMicTranscriptInComposer() {
  dom.messageInput.value = getMicTranscript();
  autoSizeComposer();
}

function createRecognition() {
  if (!supportsSpeechRecognition()) return null;
  const SpeechRecognition = getSpeechRecognitionConstructor();
  const recognition = new SpeechRecognition();

  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onstart = () => {
    state.isMicListening = true;
    setStatus('Listening for speech...');
  };

  recognition.onresult = (event) => {
    state.micInterimTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const transcript = event.results[i][0].transcript.trim();
      if (!transcript) continue;

      if (event.results[i].isFinal) {
        state.micFinalTranscript = `${state.micFinalTranscript} ${transcript}`.trim();
      } else {
        state.micInterimTranscript = `${state.micInterimTranscript} ${transcript}`.trim();
      }
    }

    const transcript = getMicTranscript();
    if (!transcript) return;

    showMicTranscriptInComposer();
    clearTimer('micInitialTimer');
    scheduleMicSubmit();
    setStatus(`Listening: ${transcript}`);
  };

  recognition.onerror = (event) => {
    if (event.error === 'no-speech') {
      return;
    }

    stopMicListening({ resetTranscript: false });
    setStatus(`Microphone error: ${event.error}`);
  };

  recognition.onend = () => {
    state.isMicListening = false;

    if (shouldKeepMicOpen()) {
      startRecognition();
      return;
    }

    if (state.micSessionActive && !getMicTranscript()) {
      stopMicListening({ resetTranscript: true });
      setStatus('Ready');
    }
  };

  return recognition;
}

function ensureRecognition() {
  if (!state.recognition) {
    state.recognition = createRecognition();
  }
  return state.recognition;
}

function shouldKeepMicOpen() {
  return (
    dom.micLoopCheck.checked &&
    state.micSessionActive &&
    !state.micSubmitted &&
    !isStreaming() &&
    !state.activeUtterance &&
    Boolean(getMicTranscript())
  );
}

function startRecognition() {
  const recognition = ensureRecognition();
  if (!recognition || state.isMicListening) return;

  try {
    recognition.start();
  } catch (err) {
    if (err.name !== 'InvalidStateError') {
      setStatus(`Microphone error: ${err.message}`);
    }
  }
}

function scheduleMicSubmit() {
  clearTimer('micSilenceTimer');
  startMicCountdown(MIC_SILENCE_MS);
  state.micSilenceTimer = setTimeout(() => {
    submitMicTranscript();
  }, MIC_SILENCE_MS);
}

export function stopMicListening({ resetTranscript = false } = {}) {
  state.micSessionActive = false;
  clearTimer('micInitialTimer');
  clearTimer('micSilenceTimer');
  hideMicCountdown();

  if (resetTranscript) {
    resetMicTranscript();
  }

  if (state.recognition && state.isMicListening) {
    try {
      state.recognition.stop();
    } catch {
      state.isMicListening = false;
    }
  }
}

export function startMicAfterSpeech() {
  if (
    !dom.micLoopCheck.checked ||
    !supportsSpeechRecognition() ||
    isStreaming() ||
    state.activeUtterance
  ) {
    return;
  }

  resetMicTranscript();
  state.micSubmitted = false;
  state.micSessionActive = true;
  clearTimer('micInitialTimer');
  clearTimer('micSilenceTimer');

  state.micInitialTimer = setTimeout(() => {
    if (!getMicTranscript()) {
      stopMicListening({ resetTranscript: true });
      setStatus('No speech heard. Ready.');
    }
  }, MIC_INITIAL_LISTEN_MS);

  startMicCountdown(MIC_INITIAL_LISTEN_MS);
  startRecognition();
}

function submitMicTranscript() {
  const transcript = getMicTranscript();
  if (!transcript) {
    stopMicListening({ resetTranscript: true });
    return;
  }

  state.micSubmitted = true;
  stopMicListening({ resetTranscript: true });
  dom.messageInput.value = '';
  resetComposerHeight();
  setStatus('Sending voice input...');
  onTranscriptSubmit(transcript);
}
