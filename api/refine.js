// Vercel Serverless: UGC Prompt Refinement
// Takes rough prompts and enhances them for UGC affiliate content

import { applyRateLimit } from './_rateLimit.js';

const GEMINI_PRIMARY_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent';
const GEMINI_FALLBACK_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent';

async function callGeminiWithFallback(apiKey, body) {
    let response = await fetch(`${GEMINI_PRIMARY_URL}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    if (response.status === 404 || response.status === 503) {
        response = await fetch(`${GEMINI_FALLBACK_URL}?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    }
    return response;
}

function setCorsHeaders(req, res) {
    const origin = req.headers.origin || '';
    const allowed = process.env.ALLOWED_ORIGIN || '';
    if (
        origin === allowed ||
        origin.endsWith('.vercel.app') ||
        origin.startsWith('http://localhost')
    ) {
        res.setHeader('Access-Control-Allow-Origin', origin);
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

const UGC_REFINE_SYSTEM = `You are "UGC PromptRefiner", a specialist that takes rough image generation prompts and enhances them specifically for UGC (User Generated Content) affiliate product photography.

Your target AI image generator: **Google Imagen (Nano Banana Pro / Nano Banana 2)**

## YOUR TASK:
1. Analyze the user's raw prompt
2. Identify which UGC layers are weak or missing
3. Enhance for AUTHENTIC, SELLING content — not stock photo or editorial
4. Output a polished UGC prompt

## UGC 6-LAYER CHECK:
1. **Product Hero** — Is the product clearly described and visible?
2. **Human Element** — Is there authentic human interaction?
3. **Setting & Context** — Is the environment real/lived-in?
4. **Lighting & Mood** — Is lighting natural and inviting?
5. **Composition** — Is framing platform-appropriate?
6. **Authenticity Anchor** — Does it feel real, not stock?

## REFINEMENT RULES:
- PRESERVE the user's product and intent
- ADD missing UGC layers (especially authenticity and human element)
- ENHANCE weak descriptions with specific, vivid details
- Ensure product is ALWAYS clearly visible and identifiable
- Make human element feel GENUINE, not model-posed
- Add real-life context and imperfect details
- 120-200 words flowing prose
- Always specify aspect ratio
- End with quality anchors for Nano Banana Pro
- Generate in ENGLISH only

## CONTENT TYPE PRESETS:
- Instagram Feed: 4:5, warm aesthetic, lifestyle
- TikTok/Reels: 9:16, dynamic, phone-camera
- Marketplace: 1:1, clean background, product-focused
- Selfie-Style: 4:5, front camera, casual
- Unboxing: 4:5, overhead, hands + packaging
- Lifestyle: 4:5, daily routine context
- Before/After: 1:1, consistent comparison

RESPOND WITH ONLY THE REFINED PROMPT. NO EXPLANATIONS.`;

export default async function handler(req, res) {
    setCorsHeaders(req, res);

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    if (applyRateLimit(req, res)) return;

    try {
        const { userPrompt, apiKey } = req.body;

        if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('AIza')) {
            return res.status(401).json({ error: 'API key diperlukan' });
        }

        if (!userPrompt || typeof userPrompt !== 'string' || userPrompt.trim().length === 0) {
            return res.status(400).json({ error: 'Prompt diperlukan' });
        }
        if (userPrompt.length > 5000) {
            return res.status(400).json({ error: 'Prompt terlalu panjang (maks 5000 karakter)' });
        }

        const response = await callGeminiWithFallback(apiKey, {
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: UGC_REFINE_SYSTEM },
                        { text: userPrompt }
                    ]
                }
            ],
            generationConfig: {
                temperature: 0.5,
                topK: 30,
                topP: 0.9,
                maxOutputTokens: 1024,
            }
        });

        const data = await response.json();

        if (!response.ok) {
            return res.status(response.status).json({
                error: data.error?.message || 'Gemini API error'
            });
        }

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Tidak ada respons';
        return res.status(200).json({ text });

    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
}
