// Vercel Serverless: Product Image Analysis for UGC Affiliate Content
// Analyzes uploaded product images for prompt enhancement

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

const PRODUCT_ANALYSIS_SYSTEM = `You are an expert product visual analyzer for UGC (User Generated Content) affiliate marketing prompts.

Analyze the uploaded product image and return a JSON object optimized for generating UGC-style product content.

{
  "product_type": "e.g., skincare serum, wireless earbuds, protein shake, lipstick, kitchen gadget",
  "brand_visible": true/false,
  "brand_name": "detected brand name or 'unknown'",
  "category": "one of: beauty, fashion, food, tech, health, home, baby, pet, other",
  "packaging": "Detailed description of packaging: shape, color, material, size, label design",
  "key_features": ["array of 2-4 visible product features or selling points"],
  "colors": ["array of 2-4 dominant product colors using descriptive names"],
  "materials": ["array of 1-3 packaging materials/textures"],
  "suggested_angles": ["array of 3-4 UGC content angles, e.g., 'hand-held close-up', 'flat lay with daily items', 'in-use application', 'unboxing reveal'"],
  "suggested_settings": ["array of 2-3 ideal UGC settings, e.g., 'bathroom vanity', 'kitchen counter', 'desk setup'"],
  "prompt_keywords": "8-10 comma-separated keywords for UGC prompt enhancement"
}

## Analysis Rules:
- Focus on PRODUCT attributes that matter for UGC content creation
- Describe packaging with enough detail to recreate in AI image generation
- Suggest UGC-style content angles (not editorial/studio angles)
- Settings should be real-life, lived-in environments
- Colors should be precise (e.g., "soft matte pink" not just "pink")
- RESPOND WITH ONLY THE JSON. No markdown, no explanation, no code fences.`;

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
        const { userPrompt, imageData, mimeType, apiKey } = req.body;

        if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('AIza')) {
            return res.status(401).json({ error: 'API key diperlukan' });
        }

        if (!userPrompt || typeof userPrompt !== 'string') {
            return res.status(400).json({ error: 'Prompt diperlukan' });
        }
        if (!imageData || typeof imageData !== 'string') {
            return res.status(400).json({ error: 'Data gambar diperlukan' });
        }
        if (!mimeType || !mimeType.startsWith('image/')) {
            return res.status(400).json({ error: 'Tipe MIME gambar yang valid diperlukan' });
        }
        if (imageData.length > 14_000_000) {
            return res.status(400).json({ error: 'Gambar terlalu besar (maks 10MB)' });
        }

        const response = await callGeminiWithFallback(apiKey, {
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: PRODUCT_ANALYSIS_SYSTEM },
                        {
                            inlineData: {
                                mimeType: mimeType,
                                data: imageData
                            }
                        },
                        { text: userPrompt }
                    ]
                }
            ],
            generationConfig: {
                temperature: 0.3,
                topK: 20,
                topP: 0.8,
                maxOutputTokens: 512,
            }
        });

        const data = await response.json();

        if (!response.ok) {
            return res.status(response.status).json({
                error: data.error?.message || 'Vision API error'
            });
        }

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return res.status(200).json({ text });

    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
}
