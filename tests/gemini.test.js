import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateStructuredJson,
  getGeminiFallbackModel,
  getGeminiModel,
  isFallbackableGeminiError,
} from '../api/_lib/gemini.js';

test('default primary and fallback models use resilient Flash-Lite choices', () => {
  const prevPrimary = process.env.GEMINI_MODEL;
  const prevFallback = process.env.GEMINI_FALLBACK_MODEL;
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_FALLBACK_MODEL;

  try {
    assert.equal(getGeminiModel(), 'gemini-3.5-flash-lite');
    assert.equal(getGeminiFallbackModel(), 'gemini-flash-lite-latest');
  } finally {
    if (prevPrimary !== undefined) process.env.GEMINI_MODEL = prevPrimary;
    if (prevFallback !== undefined) process.env.GEMINI_FALLBACK_MODEL = prevFallback;
  }
});

test('isFallbackableGeminiError detects 404, 429, and 503 errors', () => {
  assert.equal(isFallbackableGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }), true);
  assert.equal(isFallbackableGeminiError({ statusCode: 404, message: 'Model not found' }), true);
  assert.equal(isFallbackableGeminiError({ status: 503, message: 'Service unavailable' }), true);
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
    models: ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
  });

  assert.deepEqual(calledModels, ['gemini-3.5-flash-lite']);
  assert.equal(result.modelUsed, 'gemini-3.5-flash-lite');
  assert.deepEqual(result.data, { is_food: true, meal_name: 'Kahve' });
});

test('generateStructuredJson automatically falls back on 429, 404, and 503', async () => {
  for (const status of [429, 404, 503]) {
    const calledModels = [];
    const mockClient = {
      models: {
        async generateContent({ model }) {
          calledModels.push(model);
          if (model === 'gemini-3.5-flash-lite') {
            const err = new Error(`Error ${status}`);
            err.status = status;
            throw err;
          }
          return { text: JSON.stringify({ ok: true, status }) };
        },
      },
    };

    const result = await generateStructuredJson({
      contents: 'test',
      config: {},
      client: mockClient,
      models: ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
    });

    assert.deepEqual(calledModels, ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest']);
    assert.equal(result.modelUsed, 'gemini-flash-lite-latest');
    assert.deepEqual(result.data, { ok: true, status });
  }
});

test('generateStructuredJson does not fall back on non-retryable 400 error', async () => {
  const calledModels = [];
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
        models: ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'],
      }),
    /Bad request payload/
  );

  assert.deepEqual(calledModels, ['gemini-3.5-flash-lite']);
});
