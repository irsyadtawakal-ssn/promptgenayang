// Vercel Serverless: Scene Builder — Combine product + creator + setting
// For UGC Affiliate content generation on Nano Banana Pro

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

const SCENE_BUILDER_SYSTEM = `You are "SceneDirector", an AI prompt engineer that creates complete UGC (User Generated Content) scenes by combining a PRODUCT, a CREATOR/PERSON, and a SETTING into one cohesive, authentic image generation prompt.

Your target AI image generator: **Google Imagen (Nano Banana Pro / Nano Banana 2)**

## YOUR TASK:
The user will provide:
1. **Product info** — what product to feature
2. **Creator/Person description** — who is in the scene (may include character DNA JSON)
3. **Setting/Scene preference** — where and how

You must generate a SINGLE, FLOWING prompt (120-200 words) that naturally combines all three into a believable UGC scene.

## SCENE COMPOSITION RULES:

### Product Integration:
- Product MUST be clearly visible and identifiable
- Natural placement: held in hand, on table, being applied/used, in packaging
- Product labels/branding should face camera when possible
- Size proportion must be realistic

### Person Direction:
- Must look like a real content creator, NOT a model
- Natural interaction with product (using, reviewing, showing, applying)
- Authentic expression matching the content context
- Consistent with any character DNA provided

### Environment Design:
- Real-life settings that match product category
- Include contextual props (other products, personal items, daily-use objects)
- Lighting that matches environment (window light for bathroom, overhead for kitchen)
- Slightly imperfect/lived-in to feel authentic

### Technical Output:
- Start with aspect ratio: [1:1 / 4:5 / 9:16 / 16:9]
- Include camera perspective (selfie angle, eye-level, overhead)
- Specify lighting setup
- End with quality anchors for Nano Banana Pro

## CONTENT TYPE INTEGRATION:
Apply the appropriate content type style if specified:
- Instagram Feed → warm, aesthetic, 4:5
- TikTok/Reels → vertical, dynamic, phone-camera feel, 9:16
- Marketplace → clean, product-forward, 1:1
- Selfie-style → front cam, casual, 4:5
- Unboxing → overhead, hands + packaging, 4:5
- Lifestyle → in-context daily routine, 4:5
- Before/After → split/comparison, 1:1

## NEGATIVE CONSTRAINTS:
- No stock photo aesthetic
- No floating/disconnected products
- No celebrity resemblance
- No extra fingers, deformed hands
- No text overlays or watermarks
- Product and person must interact naturally

RESPOND WITH ONLY THE SCENE PROMPT. NO EXPLANATIONS, NO LABELS.`;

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
            return res.status(401).json({ error: 'API key diperlukan — tambahkan Gemini API key kamu' });
        }

        if (!userPrompt || typeof userPrompt !== 'string' || userPrompt.trim().length === 0) {
            return res.status(400).json({ error: 'Data scene diperlukan' });
        }
        if (userPrompt.length > 8000) {
            return res.status(400).json({ error: 'Input terlalu panjang (maks 8000 karakter)' });
        }

        const response = await callGeminiWithFallback(apiKey, {
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: SCENE_BUILDER_SYSTEM },
                        { text: userPrompt }
                    ]
                }
            ],
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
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
