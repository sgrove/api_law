#!/usr/bin/env node
// Translation quality verification script
// Usage: node verify-translations.js --api-key $KEY --model gpt-4o --base-url https://api.openai.com/v1

const fs = require('fs');
const path = require('path');

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--/, '');
    opts[key] = args[i + 1];
  }
  return opts;
}

async function reviewBatch(phrases, apiKey, model, baseUrl) {
  const systemPrompt = `You are a professional translation quality reviewer for a U.S. immigration law firm website. The site owner is Yan Li, an immigration attorney who is a native speaker of Japanese and Chinese (grew up in Japan, born in Shanghai).

Review each translation pair and assess:
1. Accuracy - does it convey the same meaning as English?
2. Idiomaticness - does it sound natural to a native speaker?
3. Context appropriateness - is it right for a law firm website?
4. Formality level - appropriate for professional legal services?

For each phrase, provide concern level ("high", "medium", "low") and a brief comment for both Japanese and Chinese translations. If you have a suggestion for improvement, include it.

Return JSON: { "reviews": [ { "id": "...", "ja_concern": "low|medium|high", "ja_comment": "...", "ja_suggestion": null or "...", "zh_concern": "low|medium|high", "zh_comment": "...", "zh_suggestion": null or "..." } ] }`;

  const userContent = phrases.map(p => ({
    id: p.id, context: p.context, en: p.en, ja: p.ja, zh: p.zh
  }));

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: JSON.stringify(userContent) }
      ]
    })
  });

  const data = await resp.json();
  if (!data.choices?.[0]?.message?.content) {
    console.error('API error:', JSON.stringify(data));
    throw new Error('API call failed');
  }
  return JSON.parse(data.choices[0].message.content);
}

async function main() {
  const opts = parseArgs();
  const apiKey = opts['api-key'] || process.env.OPENAI_API_KEY;
  const model = opts.model || 'gpt-4o';
  const baseUrl = opts['base-url'] || 'https://api.openai.com/v1';

  if (!apiKey) {
    console.error('No API key provided. Use --api-key or set OPENAI_API_KEY');
    process.exit(1);
  }

  const translations = JSON.parse(fs.readFileSync(path.join(__dirname, 'translations.json'), 'utf8'));
  const phrases = translations.phrases;

  console.log(`Reviewing ${phrases.length} translations using ${model}...`);

  const allReviews = [];
  const batchSize = 15;

  for (let i = 0; i < phrases.length; i += batchSize) {
    const batch = phrases.slice(i, i + batchSize);
    console.log(`  Batch ${Math.floor(i/batchSize)+1}/${Math.ceil(phrases.length/batchSize)}...`);

    try {
      const result = await reviewBatch(batch, apiKey, model, baseUrl);
      for (const review of result.reviews) {
        const phrase = phrases.find(p => p.id === review.id);
        if (phrase) {
          allReviews.push({
            id: review.id,
            en: phrase.en,
            ja: phrase.ja,
            zh: phrase.zh,
            ja_concern: review.ja_concern,
            ja_comment: review.ja_comment,
            ja_suggestion: review.ja_suggestion || null,
            zh_concern: review.zh_concern,
            zh_comment: review.zh_comment,
            zh_suggestion: review.zh_suggestion || null
          });
        }
      }
    } catch (e) {
      console.error(`  Error in batch: ${e.message}`);
    }
  }

  // Sort: high first, then medium, then low
  const order = { high: 0, medium: 1, low: 2 };
  allReviews.sort((a, b) => {
    const aMax = Math.min(order[a.ja_concern] || 2, order[a.zh_concern] || 2);
    const bMax = Math.min(order[b.ja_concern] || 2, order[b.zh_concern] || 2);
    return aMax - bMax;
  });

  const output = { reviews: allReviews };
  fs.writeFileSync(path.join(__dirname, 'translation-review.json'), JSON.stringify(output, null, 2));

  // Summary
  const jaCounts = { high: 0, medium: 0, low: 0 };
  const zhCounts = { high: 0, medium: 0, low: 0 };
  allReviews.forEach(r => {
    jaCounts[r.ja_concern] = (jaCounts[r.ja_concern] || 0) + 1;
    zhCounts[r.zh_concern] = (zhCounts[r.zh_concern] || 0) + 1;
  });

  console.log(`\nReview complete! ${allReviews.length} phrases reviewed.`);
  console.log(`Japanese - High: ${jaCounts.high}, Medium: ${jaCounts.medium}, Low: ${jaCounts.low}`);
  console.log(`Chinese  - High: ${zhCounts.high}, Medium: ${zhCounts.medium}, Low: ${zhCounts.low}`);
  console.log('Output: translation-review.json');
}

main().catch(e => { console.error(e); process.exit(1); });
