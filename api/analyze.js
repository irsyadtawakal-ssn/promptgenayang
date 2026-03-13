// Vercel Serverless: Proxy to Gemini Vision API for image analysis
// API key AND system prompts are stored securely server-side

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

// CORS: Only allow requests from own domain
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

// System prompt - hidden from client
const IMAGE_ANALYSIS_SYSTEM = `You are an expert visual analyzer for AI image generation prompts.

Analyze the uploaded image and return a JSON object with these fields:

{
  "category": "one of: clothing, accessory, product, person, environment, food, vehicle, animal, other",
  "layer": "the matching 8-Layer prompt layer: wardrobe, identity, spatial, pose, photography, lighting, color, quality",
  "description": "A rich, detailed description optimized for image generation prompts. Include: type, color, material, texture, pattern, fit/shape, notable details. Use vivid, specific language. 30-60 words.",
  "colors": ["array of 2-4 dominant colors using descriptive names like 'deep burgundy' not just 'red'"],
  "materials": ["array of 1-3 materials/textures detected"],
  "keywords": "5-8 comma-separated keywords for prompt enhancement"
}

## Category → Layer Mapping:
- clothing/accessory → "wardrobe" (Layer 4: Wardrobe & Material Texture)
- person/face → "identity" (Layer 1: Core Identity)
- environment/landscape/interior → "spatial" (Layer 2: Spatial Context)
- product/food/vehicle/animal/other → "wardrobe" (incorporate as held item or context)

## Rules:
- Be EXTREMELY specific about materials and textures (e.g., "brushed cotton twill" not just "cotton")
- Describe colors with nuance (e.g., "warm honey brown with amber undertones" not just "brown")
- For clothing: always mention fit, drape, and construction details
- RESPOND WITH ONLY THE JSON. No markdown, no explanation, no code fences.`;

export default async function handler(req, res) {
    setCorsHeaders(req, res);

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Rate limiting
    if (applyRateLimit(req, res)) return;

    try {
        const { userPrompt, imageData, mimeType, apiKey } = req.body;

        if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('AIza')) {
            return res.status(401).json({ error: 'API key required — add your Gemini API key in the app settings' });
        }

        // Input validation
        if (!userPrompt || typeof userPrompt !== 'string') {
            return res.status(400).json({ error: 'Prompt is required' });
        }
        if (!imageData || typeof imageData !== 'string') {
            return res.status(400).json({ error: 'Image data is required' });
        }
        if (!mimeType || !mimeType.startsWith('image/')) {
            return res.status(400).json({ error: 'Valid image MIME type is required' });
        }
        // Limit image size (~10MB base64)
        if (imageData.length > 14_000_000) {
            return res.status(400).json({ error: 'Image too large (max 10MB)' });
        }

        const response = await callGeminiWithFallback(apiKey, {
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: IMAGE_ANALYSIS_SYSTEM },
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
