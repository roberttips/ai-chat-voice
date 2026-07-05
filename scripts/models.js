import { dom } from './dom.js';
import { createOption, setSelectOptions, setStatus } from './ui.js';

export async function loadModels() {
  const previousModel = dom.modelSelect.value;

  try {
    setStatus('Loading models from Ollama...');
    const response = await fetch('/api/tags');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    const models = data.models || [];

    if (models.length === 0) {
      setSelectOptions(dom.modelSelect, 'No models found', []);
      setStatus('No models found. Run: ollama pull llama3.2');
      return;
    }

    const options = models.map((model) => createOption(model.name, model.name));
    setSelectOptions(dom.modelSelect, 'Select a model', options);

    if (models.some((model) => model.name === previousModel)) {
      dom.modelSelect.value = previousModel;
    }

    setStatus(`Loaded ${models.length} model(s). Select one and chat.`);
  } catch (err) {
    setSelectOptions(dom.modelSelect, 'Connection error', []);
    setStatus(`Error: ${err.message}. Is Ollama running?`);
  }
}
