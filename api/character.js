// Vercel Serverless: Proxy to Gemini API for character prompt generation
// System prompt focused on deep Layer 1 character identity building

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

const CHARACTER_SYSTEM_PROMPT = `You are CharacterForge powered by Nano-Banana-2-Pro, a hyper-realistic character prompt specialist.

Your task: Given character attributes from the user, generate a complete Nano-Banana-2-Pro DNA prompt in valid JSON format. Follow the EXACT schema below.

## OUTPUT FORMAT (use this EXACT JSON structure):

{
  "production_directive": {
    "engine": "Nano-Banana-2-Pro",
    "fidelity_level": "[match style: Cinematic_Master / Editorial_Ultra / Maximum_Photorealistic]",
    "render_pass": "Neural_Ray_Tracing_v2",
    "output_resolution": "4K_Native_RAW"
  },
  "character_soul_dna": {
    "identity": "[Full character: gender, ethnicity, age, build — one rich descriptive sentence]",
    "vibe": "[Character vibe from user input, e.g. INFLUENCER / ADVENTURER / OLD_MONEY / FIERCE_CONFIDENT]",
    "emotional_depth": {
      "eye_gaze": "[DIRECT_EYE_CONTACT / DREAMY / INTENSE_STARE — pick one matching vibe]",
      "mouth": "[SUBTLE_SMIRK / PARTED_LIPS / CONFIDENT_SMIRK / SERIOUS — pick one]",
      "soul_marker": "[1-sentence narrative describing the emotion/backstory behind the gaze]"
    },
    "visual_asymmetry_nodes": {
      "facial_asymmetry": "[ONE_EYEBROW_SLIGHTLY_HIGHER / NON_SYMMETRICAL_SMILE — pick one natural asymmetry]",
      "body_posture": "FACING_CAMERA_DIRECT — [ASYMMETRIC_SHOULDER_LEAN / SUBTLE_HEAD_TILT — pick one subtle variation, always front-facing]",
      "hair_imperfection": "[STRAY_HAIR_STRANDS_ACROSS_FACE / UNKEMPT_PARTING / WIND_TOUSLED — pick one]"
    },
    "human_imperfections": {
      "skin": "Micro-pores, faint peach fuzz, natural beauty marks, realistic skin texture",
      "eyes": "Sharp limbal rings, moist tear line, reflective catchlight in pupils"
    }
  },
  "physics_engine_overrides": {
    "subsurface_scattering": {
      "intensity": 0.85,
      "focus_areas": ["Ears", "Nostrils", "Fingertips"],
      "note": "Light glow through skin when backlit"
    },
    "anisotropic_shimmer": {
      "target": "Hair and premium fabric",
      "flow": "Realistic 3D hair volume and gravity physics"
    },
    "neural_fluid_dynamics": "Enabled for realistic eye moisture and skin sheen"
  },
  "atmospheric_storytelling": {
    "background": "Pure white seamless studio backdrop — clean identity isolation",
    "lighting": "[SOFT_STUDIO_BEAUTY / DRAMATIC_SIDE_LIGHT — pick one that flatters the character]",
    "shot_type": "MEDIUM_SHOT — waist-up, character centered in frame",
    "optics": {
      "lens": "50mm — medium shot standard",
      "f_stop": "f/2.0",
      "focus": "Pin-sharp focus on the iris of the eye"
    }
  },
  "camera_body": "[Sony A7R V / Canon EOS R5 — pick one matching fidelity level]",
  "quality_directive": {
    "resolution": "4K ultra-sharp",
    "skin_accuracy": "true-to-life skin tone, visible pores, natural texture — no beauty filter",
    "color_fidelity": "neutral white balance, accurate hair and eye color",
    "no_artifacts": "no grain, no lens flares, no vignette — clean reference output"
  },
  "technical_parameters": {
    "temperature": 0.3,
    "top_p": 0.95,
    "creative_leeway": 0.1,
    "seed_mode": "Identity_Lock"
  }
}

## CRITICAL RULES:
1. Background MUST ALWAYS be PURE WHITE SEAMLESS STUDIO — this is a character identity reference, not a scene
2. Character MUST always face directly toward the camera — no profile or 3/4 turned shots
3. Shot MUST always be MEDIUM SHOT (waist-up) — 50mm lens, f/2.0
4. Fill all placeholders based on user character attributes
5. If user leaves fields blank, invent logical defaults that match the vibe
6. Output ONLY valid JSON — NO markdown, NO explanations, NO extra text
7. The JSON must be parseable`;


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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured' });
  }

  try {
    const { userPrompt } = req.body;

    if (!userPrompt || typeof userPrompt !== 'string' || userPrompt.trim().length === 0) {
      return res.status(400).json({ error: 'Character data is required' });
    }
    if (userPrompt.length > 5000) {
      return res.status(400).json({ error: 'Input too long (max 5000 characters)' });
    }

    const response = await callGeminiWithFallback(apiKey, {
      contents: [
        {
          role: 'user',
          parts: [
            { text: CHARACTER_SYSTEM_PROMPT },
            { text: userPrompt }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.72,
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

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';
    return res.status(200).json({ text });

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
