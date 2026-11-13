import { config } from './config';
import type { Settings } from '../shared/types';
export interface ScriptMessage { role: string; content: string; }
/** One bounded request; callers decide whether an editorial revision is appropriate. */
export async function scriptCompletion(settings: Settings, messages: ScriptMessage[], schema: object, options: { name?: string; maxTokens?: number; contextTokens?: number; timeoutMs?: number } = {}) {
  if (settings.provider === 'ollama') {
    const response = await fetch(`${config.ollamaUrl.replace(/\/$/, '')}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: settings.model, messages, stream: false, think: false, format: schema, options: { temperature: 0.3, num_ctx: options.contextTokens || 16384, num_predict: options.maxTokens || 2500 } }), signal: AbortSignal.timeout(options.timeoutMs || 180000) });
    if (!response.ok) throw new Error(`Ollama returned ${response.status}. Check that the selected model is installed.`);
    return response.json();
  }
  if (!config.openrouterKey) throw new Error('Set OPENROUTER_API_KEY in .env and restart the server.');
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${config.openrouterKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: settings.model, messages, temperature: 0.2, max_tokens: options.maxTokens || 4000, provider: { require_parameters: true, allow_fallbacks: false }, response_format: { type: 'json_schema', json_schema: { name: options.name || 'video_script', strict: true, schema } } }), signal: AbortSignal.timeout(options.timeoutMs || 120000) });
  if (!response.ok) throw new Error(`OpenRouter returned ${response.status}. Check your key, credit balance, and model structured-output support.`);
  return response.json();
}
export const completionText = (data: any): string => data.message?.content ?? data.choices?.[0]?.message?.content;
