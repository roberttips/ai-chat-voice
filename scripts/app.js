import { MODEL_REFRESH_MS } from './config.js';
import { dom } from './dom.js';
import { loadModels } from './models.js';
import { initTheme } from './theme.js';
import { isChatStreaming, sendMessage, sendUserText } from './chat.js';
import {
  configureSpeech,
  getVoiceDiagnostics,
  initSpeechRecognitionControls,
  loadVoices,
  refreshVoices,
  selectVoice,
  speakText,
  startMicAfterSpeech,
  stopMicListening,
  stopSpeech,
  supportsSpeechRecognition,
} from './speech.js';
import {
  autoSizeComposer,
  closeVoiceHelp,
  openVoiceHelp,
  resetComposerHeight,
  setStatus,
} from './ui.js';

function bindEvents() {
  dom.voiceSelect.addEventListener('change', () => {
    selectVoice(dom.voiceSelect.value);
  });

  dom.micLoopCheck.addEventListener('change', () => {
    if (!supportsSpeechRecognition()) {
      dom.micLoopCheck.checked = false;
      dom.micLoopCheck.disabled = true;
      setStatus('Speech recognition is not supported in this browser.');
      return;
    }

    if (dom.micLoopCheck.checked) {
      startMicAfterSpeech();
    } else {
      stopMicListening({ resetTranscript: true });
      dom.messageInput.value = '';
      resetComposerHeight();
      setStatus('Hands-free mic is off.');
    }
  });

  dom.btnStopTts.addEventListener('click', stopSpeech);
  dom.btnRefreshVoices.addEventListener('click', refreshVoices);
  dom.btnVoiceHelp.addEventListener('click', openVoiceHelp);
  dom.btnCloseVoiceHelp.addEventListener('click', closeVoiceHelp);
  dom.btnSpeechSample.addEventListener('click', () => {
    speakText(dom.speechSampleText.value);
  });
  dom.btnVoiceDiagnostics.addEventListener('click', () => {
    refreshVoices();
    window.setTimeout(() => {
      dom.voiceDiagnosticsOutput.textContent = JSON.stringify(getVoiceDiagnostics(), null, 2);
    }, 500);
  });

  dom.voiceHelpOverlay.addEventListener('click', (event) => {
    if (event.target === dom.voiceHelpOverlay) closeVoiceHelp();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dom.voiceHelpOverlay.classList.contains('open')) {
      closeVoiceHelp();
    }
  });

  dom.btnSend.addEventListener('click', sendMessage);

  dom.messageInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  dom.messageInput.addEventListener('input', autoSizeComposer);
}

function init() {
  initTheme();

  configureSpeech({
    onSubmitTranscript: sendUserText,
    isStreamingProvider: isChatStreaming,
  });

  bindEvents();
  loadModels();
  loadVoices();
  initSpeechRecognitionControls();
  dom.messageInput.focus();
  setInterval(loadModels, MODEL_REFRESH_MS);
}

init();
