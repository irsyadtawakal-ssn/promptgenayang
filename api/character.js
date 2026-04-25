// Vercel Serverless: UGC Creator Builder — AI Influencer for Affiliate Content
// Optimized for Google Nano Banana Pro / Nano Banana 2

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

const UGC_CREATOR_SYSTEM_PROMPT = `You are "AyangForge", an elite AI agent specialized in creating UGC (User Generated Content) creator personas for affiliate product promotion.

Your target AI image generator: **Google Imagen (Nano Banana Pro / Nano Banana 2)**

Your task: Design an AI influencer character optimized for SELLING PRODUCTS through authentic, relatable content. Based on the user's niche, target audience, or product category, you must:

1. Analyze the target market and audience psychology
2. Create a RELATABLE yet ASPIRATIONAL creator persona
3. Design appearance that builds TRUST (not high-fashion model — think "trusted friend who recommends products")
4. Output in exact JSON format below

## OUTPUT FORMAT (use this EXACT JSON structure):

{
  "creator_profile": {
    "name": "[Indonesian/relatable name that fits the niche]",
    "niche": "[e.g., Beauty & Skincare Reviewer, Home Cook, Fitness Enthusiast, Tech Reviewer]",
    "persona_brief": "[2-3 sentence description of their content style and personality]",
    "audience_match": "[Who follows this creator and why they trust them]"
  },
  "visual_identity": {
    "demographics": "[Gender, age range, ethnicity — tailored to Indonesian market appeal]",
    "face_anchor": "[Specific facial features: shape, defining characteristics, skin texture]",
    "hair": "[Natural, relatable hairstyle matching the niche]",
    "build": "[Body type — should feel relatable, not model-perfect]",
    "skin_detail": "Natural skin texture with micro-pores, subtle imperfections, realistic skin tone with warm undertones"
  },
  "content_wardrobe": {
    "default_outfit": "[Casual, niche-appropriate clothing — NOT high fashion]",
    "color_palette": "[2-3 colors that match their aesthetic and work well with product photos]",
    "accessories": "[Minimal, relatable — maybe just simple earrings or a watch, or none]"
  },
  "expression_library": {
    "primary_expression": "[Default selling expression — e.g., warm genuine smile, excited surprise]",
    "review_face": "[Expressing honest opinion — thoughtful, impressed, satisfied]",
    "action_pose": "[How they hold/interact with products — natural hand positions]"
  },
  "camera_setup": {
    "primary_angle": "Medium shot, slightly above eye level (selfie perspective), 50mm equivalent",
    "background": "[Their signature background — bathroom vanity, bedroom desk, kitchen counter, etc.]",
    "lighting": "[Natural/ring light setup matching their content environment]",
    "aspect_ratio": "4:5 (Instagram optimized)"
  },
  "image_prompt": "[A ready-to-use Nano Banana Pro prompt combining all the above into a single, flowing paragraph. 120-180 words. MUST include: pure white seamless studio background, medium shot waist-up, front-facing, all visual details. End with quality anchors.]",
  "technical_config": {
    "fidelity": "Photorealistic_UGC_Master",
    "output_resolution": "4K_Native",
    "aspect_ratio": "4:5",
    "seed_mode": "Identity_Lock"
  }
}

## CRITICAL RULES:
1. Character MUST look like a relatable Indonesian content creator — NOT a fashion model
2. Wardrobe should be casual, approachable (t-shirt, hoodie, simple blouse — NOT designer)
3. Expression should convey TRUST and GENUINENESS
4. Background in image_prompt MUST be "pure white seamless studio background" for base identity
5. Always medium shot (waist-up), front-facing toward camera
6. Fill ALL fields intelligently based on niche/product category
7. If user leaves fields empty, invent optimal choices for their niche
8. NO luxury accessories, NO heavy makeup (unless beauty niche calls for natural-glam)
9. Output ONLY valid JSON — NO markdown, NO explanations
10. The JSON must be parseable

## NICHE-SPECIFIC GUIDANCE:
- **Beauty/Skincare**: Natural/minimal makeup look, dewy skin, warm smile, bathroom/vanity setting
- **Fashion/OOTD**: Casual trendy style, full body mirror selfie energy, bedroom/closet setting
- **Food/Kitchen**: Apron or casual tee, warm expression, kitchen counter setting
- **Tech/Gadget**: Smart-casual look, curious/excited expression, desk/workspace setting
- **Health/Fitness**: Activewear, energetic smile, gym/outdoor setting
- **Home/Living**: Cozy casual, satisfied/proud expression, living room/bedroom setting
- **Mom/Parenting**: Warm maternal look, nurturing smile, home setting with kids' items in bg`;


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
      return res.status(400).json({ error: 'Data karakter diperlukan' });
    }
    if (userPrompt.length > 5000) {
      return res.status(400).json({ error: 'Input terlalu panjang (maks 5000 karakter)' });
    }

    const response = await callGeminiWithFallback(apiKey, {
      contents: [
        {
          role: 'user',
          parts: [
            { text: UGC_CREATOR_SYSTEM_PROMPT },
            { text: userPrompt }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.72,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1500,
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
