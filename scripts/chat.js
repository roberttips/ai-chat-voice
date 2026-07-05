import { VOICE_SYSTEM_PROMPT } from './config.js';
import { dom } from './dom.js';
import { speakText, stopMicListening } from './speech.js';
import {
  resetComposerHeight,
  scrollChatToBottom,
  setComposerDisabled,
  setStatus,
  setTypingVisible,
} from './ui.js';

const state = {
  conversation: [],
  isStreaming: false,
};

export function isChatStreaming() {
  return state.isStreaming;
}

function createSpeakButton(text) {
  const button = document.createElement('button');
  button.className = 'speak-btn';
  button.type = 'button';
  button.textContent = 'Speak';
  button.addEventListener('click', () => speakText(text));
  return button;
}

function appendSpeakControl(messageEl, text) {
  if (!text.trim()) return;
  messageEl.appendChild(document.createElement('br'));
  messageEl.appendChild(createSpeakButton(text));
}

function addMessage(role, content = '') {
  const messageEl = document.createElement('div');
  messageEl.className = `message ${role}`;
  messageEl.textContent = content;

  if (role === 'assistant') {
    appendSpeakControl(messageEl, content);
  }

  dom.chatContainer.appendChild(messageEl);
  scrollChatToBottom();
  return messageEl;
}

function buildRequestMessages() {
  if (!dom.ttsAutoCheck.checked) {
    return state.conversation;
  }

  return [
    { role: 'system', content: VOICE_SYSTEM_PROMPT },
    ...state.conversation,
  ];
}

function getContentFromLine(line) {
  if (!line.trim()) return '';
  const chunk = JSON.parse(line);
  return chunk.message?.content || '';
}

async function readStreamingResponse(response, onContent) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      try {
        onContent(getContentFromLine(line));
      } catch {
        // Keep reading; partial or non-JSON lines can arrive during streaming.
      }
    }
  }

  if (buffer.trim()) {
    try {
      onContent(getContentFromLine(buffer));
    } catch {
      // Ignore any trailing incomplete JSON.
    }
  }
}

async function requestChatCompletion(model, onContent) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: buildRequestMessages(),
      stream: true,
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} - ${response.statusText}`);
  }

  await readStreamingResponse(response, onContent);
}

export async function sendUserText(text) {
  if (state.isStreaming) {
    setStatus('Already streaming, please wait...');
    return;
  }

  const model = dom.modelSelect.value;
  if (!model) {
    setStatus('Please select a model first.');
    return;
  }

  state.isStreaming = true;
  setComposerDisabled(true);
  stopMicListening({ resetTranscript: true });

  addMessage('user', text);
  state.conversation.push({ role: 'user', content: text });

  const assistantMsgEl = addMessage('assistant');
  let fullResponse = '';

  try {
    setTypingVisible(true);
    setStatus('Streaming response...');

    await requestChatCompletion(model, (content) => {
      if (!content) return;
      fullResponse += content;
      assistantMsgEl.textContent = fullResponse;
      scrollChatToBottom();
    });

    state.conversation.push({ role: 'assistant', content: fullResponse });
    appendSpeakControl(assistantMsgEl, fullResponse);

    if (dom.ttsAutoCheck.checked && fullResponse.trim()) {
      speakText(fullResponse);
    }

    setStatus('Ready');
  } catch (err) {
    console.error('sendMessage error:', err);
    setStatus(`Error: ${err.message}`);

    if (fullResponse) {
      assistantMsgEl.textContent = `${fullResponse}\n\n[Connection interrupted]`;
      state.conversation.push({ role: 'assistant', content: fullResponse });
    } else {
      assistantMsgEl.remove();
    }
  } finally {
    setTypingVisible(false);
    setComposerDisabled(false);
    state.isStreaming = false;
    dom.messageInput.focus();
  }
}

export async function sendMessage() {
  const text = dom.messageInput.value.trim();
  if (!text) return;

  dom.messageInput.value = '';
  resetComposerHeight();
  await sendUserText(text);
}
