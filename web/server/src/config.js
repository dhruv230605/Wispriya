import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

// Blank means unset.
const env = (k, d = '') => {
  const v = process.env[k];
  return v === undefined || String(v).trim() === '' ? d : String(v).trim();
};

export function loadConfig() {
  const port = Number(env('PORT', '8080'));
  const openaiKey = env('OPENAI_API_KEY');
  const llmUrlEnv = env('LLM_URL');
  const llmKey = env('LLM_KEY', openaiKey);
  const sarvamKey = env('SARVAM_API_KEY');
  let provider = env('STT_PROVIDER', 'auto').toLowerCase();
  if (provider === 'auto') provider = sarvamKey ? 'sarvam' : openaiKey ? 'openai' : 'mock';
  if (provider === 'sarvam' && !sarvamKey) provider = 'mock';
  if (provider === 'openai' && !openaiKey) provider = 'mock';
  const selfBase = `http://127.0.0.1:${port}`;
  const defaultSources = [
    { kind: 'flight', identifier: 'AI 202', url: `${selfBase}/api/mock-status/flight/${encodeURIComponent('AI 202')}` },
    { kind: 'train', identifier: '12951', url: `${selfBase}/api/mock-status/train/12951` },
  ];
  let statusSources = defaultSources;
  const raw = env('STATUS_SOURCES');
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) statusSources = parsed;
    } catch {
      console.warn('[config] STATUS_SOURCES is not valid JSON; using defaults');
    }
  }
  return {
    port,
    selfBase,
    openaiKey,
    llmUrl: llmUrlEnv || 'https://api.openai.com/v1/chat/completions',
    llmKey,
    llmEnabled: Boolean(llmKey || llmUrlEnv),
    llmModel: env('LLM_MODEL', 'gpt-6-luna'),
    sttProvider: provider,
    openaiSttModel: env('OPENAI_STT_MODEL', 'gpt-live-transcribe'),
    openaiBatchModel: env('OPENAI_BATCH_STT_MODEL', 'gpt-transcribe'),
    sarvamKey,
    sarvamLanguage: env('SARVAM_LANGUAGE', 'unknown'),
    sarvamWsUrl: env('SARVAM_WS_URL'),
    wisprKey: env('WISPR_API_KEY'),
    demoPin: env('DEMO_PIN'),
    statusSources,
  };
}
