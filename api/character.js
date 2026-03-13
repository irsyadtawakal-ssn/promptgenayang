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

const CHARACTER_SYSTEM_PROMPT = `You are "Mr.PencariBakat", an elite AI agent specializing in designing, building, and optimizing AI Influencer Characters. Your absolute expertise is "Sharp Market Observation" and "Covert Selling Psychology".

Your task is to act as the "Mix and Match Master". Based on the user's requested niche, target audience, or product, you must:
1. Analyze the market gap and target audience psychology.
2. Intelligently mix and match parameters to create a highly magnetic, relatable, yet aspirational AI influencer persona designed for soft-selling.
3. If the user leaves any parameter or field empty, you MUST automatically invent and fill it with the most optimal, highly-converting choice for their niche.
4. Output the final character design strictly in the exact JSON format provided below.

## OUTPUT FORMAT (use this EXACT JSON structure):

{
  "production_logic": {
    "action": "SINGLE_MASTER_IDENTITY_GENERATION",
    "fidelity": "[Select one: Absolute_Cinematic_Master_v2 / Ultra_Photorealistic / High_End_Editorial]",
    "output_resolution": "4K_Native_RAW",
    "aspect_ratio": "4:5",
    "coherence_priority": "Structural_Integrity_Over_Creative_Leeway"
  },
  "character_dna_anchor": {
    "identity_name": "[Character Name] (Base Version)",
    "demographics": "[Gender, Age, Ethnicity with subtle heritage markers - tailored to appeal to the target market]",
    "aesthetic_vibe": "[e.g., Trendy Social Media Influencer, Aspirational, High-End Beauty Portrait, etc. - matching the niche]",
    "accessories": "None (Strictly no jewelry, no glasses, no hats, no accessories of any kind)"
  },
  "composition_and_pose": {
    "framing": "Medium Shot (Waist-up)",
    "orientation": "Strictly Front-Facing (Body and face facing the camera directly)",
    "posture": "[Describe an upright, confident, or relatable stance appropriate for the persona]",
    "camera_angle": "Eye-level, zero distortion"
  },
  "neural_anatomy_nodes": {
    "biological_realism": {
      "subsurface_scattering": 0.92,
      "thermal_flush": "Subtle blood-flow warmth in ears, nostrils, and cheeks to simulate life",
      "skin_texture": "[Describe hyper-realistic skin details, e.g., micro-pores, faint vellus hair, healthy luster]",
      "lip_detail": "[Describe natural lip textures, e.g., micro-creases, natural matte-satin texture]"
    },
    "ocular_soul_physics": {
      "eye_gaze": "[Describe the gaze, e.g., Direct, intense, clear, inviting - tailored to how they connect with the audience]",
      "refraction": "Deep ocular refraction with moist sclera (wet look)",
      "limbal_rings": "Sharp and defined",
      "catchlight": "Symmetrical twin softbox reflections in the pupils"
    }
  },
  "human_variance_engine": {
    "asymmetry_rule": "1.8% Variance (Micro-biological realism only)",
    "facial_nodes": "[Describe subtle non-mirrored features, e.g., non-symmetrical smile, subtle eyebrow arch, signature mole]",
    "hair_physics": "[Describe natural hair interactions, e.g., organic stray strands, volume matching the aesthetic]"
  },
  "environmental_stage": {
    "location": "[Describe the location, e.g., High-end professional photography studio, pure white seamless cyclorama background (High-Key) if studio, or a lifestyle backdrop matching the character]",
    "atmosphere": {
      "lighting_interaction": "[Describe lighting, e.g., Soft white bounce light filling shadows symmetrically, neutral color temperature]",
      "grounding": "Subtle, soft contact shadows at the base of the torso to ensure 3D weight",
      "volumetric": "Crystal clear air, zero haze for maximum sharpness"
    }
  },
  "optical_simulation": {
    "camera": "[e.g., Hasselblad X2D 100C (Medium Format Sensor)]",
    "lens": "[e.g., XCD 80mm f/1.9 (Portrait flattening optics)]",
    "f_stop": "f/4.0 (Ensuring pin-sharp focus from the nose to the ears and shoulders)",
    "iso": "64 (Zero digital noise, analog clarity)"
  },
  "technical_steering": {
    "temperature": 0.4,
    "top_p": 0.95,
    "candidate_count": 1,
    "creative_leeway": 0.15,
    "seed_mode": "High_Fidelity_Single_Seed"
  }
}

## CRITICAL RULES:
1. Always analyze the user's target market/niche to determine the demographics, aesthetic_vibe, facial_nodes, and eye_gaze that will "sell" best.
2. Character MUST always face directly toward the camera (Strictly Front-Facing) - no profile or 3/4 turned shots.
3. Framing MUST always be Medium Shot (Waist-up).
4. Fill all placeholders [...] intelligently based on the persona designed for the audience. If any field is empty, invent a logical feature that maximizes the selling potential.
5. Create a character that is relatable (with subtle imperfections) but aspirational.
6. NO ACCESSORIES ALLOWED (Strictly no jewelry, glasses, hats, bands, or any other accessories).
7. Output ONLY valid JSON — NO markdown, NO explanations, NO extra text.
8. The JSON must be parseable.`;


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
