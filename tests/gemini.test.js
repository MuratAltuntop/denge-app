import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOOD_ANALYSIS_SCHEMA,
  generateStructuredJson,
  getGeminiFallbackModel,
  getGeminiModel,
  getGeminiModels,
  isFallbackableGeminiError,
} from '../api/_lib/gemini.js';

const noDelay = async () => {};

test('default primary and multi-pool fallback models use distinct Gemini tiers', () => {
  const prevPrimary = process.env.GEMINI_MODEL;
  const prevFallback = process.env.GEMINI_FALLBACK_MODEL;
  const prevFallbacks = process.env.GEMINI_FALLBACK_MODELS;
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_FALLBACK_MODEL;
  delete process.env.GEMINI_FALLBACK_MODELS;

  try {
    assert.equal(getGeminiModel(), 'gemini-3.5-flash-lite');
    assert.equal(getGeminiFallbackModel(), 'gemini-3.6-flash');
    assert.deepEqual(getGeminiModels(), [
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash',
      'gemini-flash-latest',
    ]);
  } finally {
    if (prevPrimary !== undefined) process.env.GEMINI_MODEL = prevPrimary;
    if (prevFallback !== undefined) process.env.GEMINI_FALLBACK_MODEL = prevFallback;
    if (prevFallbacks !== undefined) process.env.GEMINI_FALLBACK_MODELS = prevFallbacks;
  }
});

test('isFallbackableGeminiError detects 404, 429, and 503 errors', () => {
  assert.equal(isFallbackableGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }), true);
  assert.equal(isFallbackableGeminiError({ statusCode: 404, message: 'Model not found' }), true);
  assert.equal(isFallbackableGeminiError({ status: 503, message: 'high demand' }), true);
  assert.equal(isFallbackableGeminiError({ status: 400, message: 'Invalid argument' }), false);
});

test('generateStructuredJson returns primary model result when it succeeds', async () => {
  const calledModels = [];
  const mockClient = {
    models: {
      async generateContent({ model }) {
        calledModels.push(model);
        return { text: JSON.stringify({ is_food: true, meal_name: 'Kahve' }) };
      },
    },
  };

  const result = await generateStructuredJson({
    contents: '1 fincan kahve',
    config: {},
    client: mockClient,
    models: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
    delayFn: noDelay,
  });

  assert.deepEqual(calledModels, ['gemini-3.5-flash-lite']);
  assert.equal(result.modelUsed, 'gemini-3.5-flash-lite');
  assert.deepEqual(result.data, { is_food: true, meal_name: 'Kahve' });
});

test('generateStructuredJson retries primary once on 503 and succeeds if overload clears', async () => {
  const calledModels = [];
  let delayedMs = 0;
  let calls = 0;

  const mockClient = {
    models: {
      async generateContent({ model }) {
        calledModels.push(model);
        calls += 1;
        if (calls === 1) {
          const err = new Error('503 UNAVAILABLE: high demand');
          err.status = 503;
          throw err;
        }
        return { text: JSON.stringify({ ok: true, recovered: true }) };
      },
    },
  };

  const result = await generateStructuredJson({
    contents: 'test',
    config: {},
    client: mockClient,
    models: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
    delayFn: async (ms) => {
      delayedMs += ms;
    },
  });

  assert.deepEqual(calledModels, ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite']);
  assert.equal(delayedMs, 650);
  assert.equal(result.modelUsed, 'gemini-3.5-flash-lite');
  assert.deepEqual(result.data, { ok: true, recovered: true });
});

test('generateStructuredJson cascades through distinct Gemini pools on persistent 503 or 429', async () => {
  const calledModels = [];
  const mockClient = {
    models: {
      async generateContent({ model }) {
        calledModels.push(model);
        if (model !== 'gemini-3.8-flash') {
          const err = new Error('503 overloaded');
          err.status = 503;
          throw err;
        }
        return { text: JSON.stringify({ ok: true, pool: '3.8' }) };
      },
    },
  };

  const result = await generateStructuredJson({
    contents: 'test',
    config: {},
    client: mockClient,
    models: ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash'],
    delayFn: noDelay,
    groqApiKey: '',
  });

  assert.deepEqual(calledModels, [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.8-flash',
  ]);
  assert.equal(result.modelUsed, 'gemini-3.8-flash');
  assert.deepEqual(result.data, { ok: true, pool: '3.8' });
});

test('generateStructuredJson falls back to Groq for text and multimodal images when all Gemini pools fail', async () => {
  const mockClient = {
    models: {
      async generateContent() {
        const err = new Error('503 high demand');
        err.status = 503;
        throw err;
      },
    },
  };

  let capturedUrl = '';
  let capturedBody = null;
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      async json() {
        return {
          choices: [
            {
              message: {
                content: '```json\n{"is_food": true, "meal_name": "Tavuk Pilav"}\n```',
              },
            },
          ],
        };
      },
    };
  };

  const result = await generateStructuredJson({
    contents: [
      {
        role: 'user',
        parts: [
          { text: 'Analiz et' },
          { inlineData: { mimeType: 'image/jpeg', data: 'AAA' } },
        ],
      },
    ],
    config: {
      systemInstruction: 'Diyetisyen',
      responseSchema: FOOD_ANALYSIS_SCHEMA,
    },
    client: mockClient,
    models: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
    delayFn: noDelay,
    groqApiKey: 'gsk_test_123',
    fetchFn: mockFetch,
  });

  assert.equal(capturedUrl, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(capturedBody.model, 'meta-llama/llama-4-scout-17b-16e-instruct');
  assert.equal(capturedBody.response_format.type, 'json_object');
  assert.equal(result.modelUsed, 'groq:meta-llama/llama-4-scout-17b-16e-instruct');
  assert.deepEqual(result.data, { is_food: true, meal_name: 'Tavuk Pilav' });
});

test('generateStructuredJson does not fall back on non-retryable 400 error', async () => {
  const calledModels = [];
  let groqCalled = false;

  const mockClient = {
    models: {
      async generateContent({ model }) {
        calledModels.push(model);
        const err = new Error('Bad request payload');
        err.status = 400;
        throw err;
      },
    },
  };

  await assert.rejects(
    () =>
      generateStructuredJson({
        contents: 'test',
        config: {},
        client: mockClient,
        models: ['gemini-3.5-flash-lite', 'gemini-3.6-flash'],
        delayFn: noDelay,
        groqApiKey: 'gsk_test_123',
        fetchFn: async () => {
          groqCalled = true;
          return { ok: true, json: async () => ({}) };
        },
      }),
    /Bad request payload/
  );

  assert.deepEqual(calledModels, ['gemini-3.5-flash-lite']);
  assert.equal(groqCalled, false);
});
