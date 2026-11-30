import { createMockStt } from './mock.js';
import { createSarvamStt } from './sarvam.js';
import { createOpenAiStt } from './openai.js';

/**
 * createStt({ provider, config, onTranscript(segmentId,text,final,meta), onError(err), onEvent? })
 *   -> { name, pushPcm16k(int16Array), close() }
 */
export function createStt({ provider, config, onTranscript, onError, onEvent }) {
  if (provider === 'sarvam') {
    return createSarvamStt({ apiKey: config.sarvamKey, language: config.sarvamLanguage, url: config.sarvamWsUrl, onTranscript, onError, onEvent });
  }
  if (provider === 'openai') {
    return createOpenAiStt({ apiKey: config.openaiKey, model: config.openaiSttModel, onTranscript, onError });
  }
  return createMockStt();
}
