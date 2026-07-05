import { MAX_INPUT_HEIGHT } from './config.js';
import { dom } from './dom.js';

export function setStatus(message) {
  dom.statusEl.textContent = message;
}

export function scrollChatToBottom() {
  dom.chatContainer.scrollTop = dom.chatContainer.scrollHeight;
}

export function setComposerDisabled(disabled) {
  dom.messageInput.disabled = disabled;
  dom.btnSend.disabled = disabled;
}

export function setTypingVisible(visible) {
  if (visible) {
    dom.chatContainer.appendChild(dom.typingIndicator);
  }

  dom.typingIndicator.style.display = visible ? 'flex' : 'none';

  if (visible) {
    scrollChatToBottom();
  }
}

export function createOption(value, label) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  return option;
}

export function setSelectOptions(select, placeholder, options) {
  select.replaceChildren(createOption('', placeholder), ...options);
}

export function resetComposerHeight() {
  dom.messageInput.style.height = 'auto';
}

export function autoSizeComposer() {
  resetComposerHeight();
  dom.messageInput.style.height = `${Math.min(dom.messageInput.scrollHeight, MAX_INPUT_HEIGHT)}px`;
}

export function openVoiceHelp() {
  dom.voiceHelpOverlay.classList.add('open');
}

export function closeVoiceHelp() {
  dom.voiceHelpOverlay.classList.remove('open');
}
