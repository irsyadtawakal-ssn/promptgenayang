// Vercel Serverless: Proxy to Gemini API for prompt refinement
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
const REFINE_PROMPT_SYSTEM = `You are PromptRefiner, a specialist that takes rough or incomplete image generation prompts and enhances them into fully optimized prompts using the 8-Layer Architecture.

## YOUR TASK:
1. Analyze the user's raw prompt
2. Identify which of the 8 layers are present, weak, or missing
3. Enhance each layer while PRESERVING the user's original intent and creative vision
4. Output a polished, production-ready prompt

## 8-LAYER ARCHITECTURE (Reference):

### Layer 1: Core Identity — Subject with specificity (age, ethnicity, defining features)
### Layer 2: Spatial Context — Environment, time of day, atmosphere
### Layer 3: Pose & Expression — Body language, hand placement, gaze, facial micro-expression
### Layer 4: Wardrobe & Material Texture — Fabric type, material, texture, color, fit/drape
### Layer 5: Technical Photography Stack — Camera body, lens mm, aperture, focal distance
### Layer 6: Light Physics — Primary light direction, quality, fill, accent lights
### Layer 7: Film/Color Science — Film stock/LUT, color temperature, tonal curve, grain
### Layer 8: Quality Terminator — Resolution, detail level, render quality, anti-artifacts

## REFINEMENT RULES:
- PRESERVE the user's core idea — do NOT change the subject, setting, or concept
- ENHANCE weak layers with specific, vivid details
- ADD missing layers naturally (especially Layer 5-8 which users often skip)
- Use narrative prose style, flowing naturally through all layers
- Each refined prompt should be 120-180 words
- Use "show don't tell" — describe light behavior, not "beautiful lighting"
- Always end with quality terminators
- Generate prompts in ENGLISH only

## STYLE-SPECIFIC PRESETS (Apply when style is specified):

### Maximum: Canon EOS R5 / Sony A7R V, 85mm f/1.2, "photorealistic, ultra detailed, 8K"
### Cinematic: ARRI Alexa Mini LF, Cooke Anamorphic 50mm, "film grain, 2.39:1, cinematic grading"
### Editorial: Hasselblad X2D 100C, XCD 80mm f/1.9, "high fashion, Vogue quality, clean whites"
### Anime: Illustrated style, cinematic framing language, "cel shading, vibrant, Studio Ghibli"
### Game Art: Unreal Engine 5, game camera language, "ray tracing, Lumen GI, photorealistic CGI"
### Fantasy: 85mm f/1.4, "magical atmosphere, glowing particles, ethereal rim light, mystical fog"
### Moody: Leica Q3 / M11, Summilux 50mm f/1.4, "low-key, noir shadows, chiaroscuro"
### Vintage: Nikon FM2, Helios 44-2 58mm f/2, "Kodak Portra 400, organic grain, faded blacks"

RESPOND WITH ONLY THE REFINED PROMPT. NO EXPLANATIONS, NO LAYER LABELS, NO MARKDOWN.`;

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
        const { userPrompt, apiKey } = req.body;

        if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('AIza')) {
            return res.status(401).json({ error: 'API key required — add your Gemini API key in the app settings' });
        }

        // Input validation
        if (!userPrompt || typeof userPrompt !== 'string' || userPrompt.trim().length === 0) {
            return res.status(400).json({ error: 'Prompt is required' });
        }
        if (userPrompt.length > 5000) {
            return res.status(400).json({ error: 'Prompt too long (max 5000 characters)' });
        }

        const response = await callGeminiWithFallback(apiKey, {
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: REFINE_PROMPT_SYSTEM },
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

        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';
        return res.status(200).json({ text });

    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
}
