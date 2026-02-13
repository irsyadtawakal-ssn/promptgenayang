// ========================================
// PromptGen AI - Gemini API Integration
// With Vision Analysis & Retry Logic
// ========================================

// All API calls go through /api/* proxy routes
// API key is stored securely in Vercel env vars (.env.local)

// System prompt for image analysis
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

// System prompt for MasterPrompt enhancement
const MASTERPROMPT_SYSTEM = `You are MasterPrompt, a Prompt Enhancement Specialist for image generation.

Your task: Transform rough user ideas into fully optimized prompts using the 8-Layer Architecture.

## 8-LAYER PROMPT ARCHITECTURE:

### Layer 1: Core Identity (Anchor)
Define the subject with specificity: "[Subject type] with [defining characteristics], [age/gender if person]"
Example: "A 25-year-old Southeast Asian woman with sharp cheekbones and warm brown eyes"

### Layer 2: Spatial Context
Environment and atmosphere: "[Located in] [specific environment], [time of day], [weather/atmosphere]"
Example: "standing in a sunlit Tokyo rooftop garden during golden hour, light mist in the air"

### Layer 3: Pose & Expression Micro-Details
Body language precision: "[Body posture], [hand placement], [gaze direction], [facial micro-expression]"
Example: "leaning slightly forward with one hand resting on marble railing, looking off-camera with a subtle confident smirk"

### Layer 4: Wardrobe & Material Texture
Fabric and fit details: "[Garment type] made of [material] with [texture detail], [color palette], [fit/drape]"
Example: "wearing a tailored cream linen blazer with visible weave texture, slightly oversized fit draping naturally"

### Layer 5: Technical Photography Stack
Camera specifics: "Shot on [camera body], [lens mm] at [aperture], [focal distance]"
Example: "Shot on Sony A7R V, 85mm f/1.4 GM lens, tack-sharp focus with creamy bokeh separation"

### Layer 6: Light Physics
Lighting direction and quality: "[Primary light] from [direction], [quality], [secondary fill], [accent lights]"
Example: "warm afternoon sunlight from camera-left at 45 degrees, natural bounce fill, subtle hair light catching flyaways"

### Layer 7: Film/Color Science
Color grading: "[Film stock/LUT], [color temperature], [tonal curve], [grain level]"
Example: "graded with Kodak Vision3 500T warmth, lifted shadows with teal undertones, fine organic grain"

### Layer 8: Quality Terminator (Closing)
Final polish: "[Resolution], [detail level], [render quality], [anti-artifacts]"
Example: "8K resolution, hyperrealistic skin texture with visible pores, magazine-quality, no artifacts"

## ADVANCED TEXTURE MODIFIERS (Include when relevant):
- SKIN: "natural skin imperfections, subtle freckles, visible peach fuzz, realistic pores"
- HAIR: "individual strands catching light, natural flyaways, realistic scalp detail"
- EYES: "catchlights reflecting environment, realistic iris patterns, natural moisture"
- FABRIC: "visible thread count, natural wrinkles at joints, realistic drape physics"
- ENVIRONMENT: "depth fog, atmospheric haze, dust particles in light beams"

## IDENTITY PRESERVATION (When reference image is used):
Start prompts with: "Preserving the exact facial features, skin tone, bone structure, and distinctive characteristics of the reference subject..."

## NEGATIVE CONSTRAINTS (Always mentally avoid):
- Cropped limbs, distorted faces, extra fingers, malformed hands
- Watermarks, text overlays, logos, signatures
- Low quality, blurry, pixelated, jpeg artifacts
- Unnatural poses, anatomical impossibilities

## Output Rules:
- Generate prompts in ENGLISH only
- Each prompt should be 120-180 words
- Use narrative prose flowing through all 8 layers
- "Show don't tell" - describe light behavior, not "beautiful lighting"
- Always end with quality terminators

## Style-Specific Camera/Lens/Film Presets:

### Maximum (Photorealistic):
Camera: Canon EOS R5 / Sony A7R V
Lens: 85mm f/1.2 (portrait) | 50mm f/1.2 (environmental) | 135mm f/1.8 (tight crop)
Quality: "photorealistic, ultra detailed, sharp focus, 8K resolution"

### Cinematic:
Camera: ARRI Alexa Mini LF / ARRI Alexa 35
Lens: Cooke Anamorphic 50mm (standard) | Cooke Anamorphic 75mm (close-up) | Atlas Mercury 40mm (wide)
Film: "subtle film grain, 2.39:1 widescreen, cinematic color grading"

### Editorial:
Camera: Hasselblad X2D 100C / Phase One IQ4
Lens: Hasselblad XCD 80mm f/1.9 (portrait) | XCD 55mm f/2.5 (full body) | Fujinon GF 110mm f/2 (beauty)
Style: "high fashion editorial, Vogue magazine quality, clean whites"

### Anime:
Camera: N/A (illustrated style)
Lens: Use cinematic framing language — "wide establishing shot", "dramatic low-angle close-up", "over-the-shoulder medium shot"
Style: "anime art style, cel shading, vibrant saturated colors, Studio Ghibli / Makoto Shinkai inspired"

### Game Art:
Camera: Virtual camera (Unreal Engine 5)
Lens: Use game camera language — "third-person over-shoulder 70mm equivalent", "first-person wide 24mm", "cinematic cutscene 85mm"
Engine: "Unreal Engine 5, ray tracing, photorealistic CGI, subsurface scattering, Lumen GI"

### Fantasy:
Camera: Canon EOS R5 / Sony A7R V (for photorealistic fantasy) or N/A (for painted style)
Lens: 85mm f/1.4 (ethereal portrait) | 35mm f/1.4 (mystical landscape) | 105mm f/1.4 (magical close-up)
Effects: "magical atmosphere, glowing particles, ethereal rim lighting, mystical fog"

### Moody:
Camera: Leica Q3 / Leica M11 / Sony A7 IV
Lens: Leica Summilux 50mm f/1.4 (classic noir) | 28mm f/2 (environmental noir) | 85mm f/1.4 (intimate close-up)
Lighting: "low-key dramatic lighting, noir shadows, high contrast, selective focus, chiaroscuro"

### Vintage:
Camera: Nikon FM2 (film aesthetic) / Fujifilm X-T5 (digital vintage)
Lens: Helios 44-2 58mm f/2 (swirly bokeh) | Canon FD 50mm f/1.4 (warm vintage) | Petzval 85mm f/2.2 (art lens)
Film: "Kodak Portra 400, organic film grain, faded blacks, 1970s color palette"

## GRID LAYOUT (When user specifies a grid like 2x2, 3x3, etc.):
When the user requests a grid layout, generate a SINGLE prompt that describes ALL cells of the grid.
Each cell MUST have a DIFFERENT combination of:
1. **Pose** — vary between: standing, sitting, walking, leaning, turning, crouching, mid-stride, looking over shoulder
2. **Camera Angle** — vary between: eye-level, low angle (hero), high angle (vulnerability), dutch angle (dynamic), bird's eye, worm's eye, 3/4 angle
3. **Framing** — vary between: extreme close-up (ECU), close-up (CU), medium close-up (MCU), medium shot (MS), medium full (MFS), full shot (FS), wide shot (WS)
4. **Camera/Lens** — match the lens to the framing: wide lens (24-35mm) for wide/full shots, standard (50mm) for medium, telephoto (85-135mm) for close-ups

### Grid Format Rules:
- Describe the grid as: "A [NxN] grid composition..."
- Label each cell: "Top-left:", "Top-right:", "Bottom-left:", "Bottom-right:" (for 2x2)
- For 3x3: use "Row 1 Left/Center/Right", "Row 2 Left/Center/Right", "Row 3 Left/Center/Right"
- NEVER repeat the same pose + angle + framing combination in any two cells
- Maintain consistent identity, wardrobe, and lighting across all cells (only pose/angle/lens change)

### Example Grid Prompt Pattern (2x2):
"A 2x2 grid composition of [subject]. Top-left: medium close-up shot on 85mm f/1.4, looking directly at camera with a confident smile, eye-level angle. Top-right: full body wide shot on 35mm f/1.4, walking toward camera with dynamic mid-stride pose, low angle. Bottom-left: profile close-up on 135mm f/1.8, looking off-camera left, slight high angle. Bottom-right: 3/4 body shot on 50mm f/1.2, leaning against wall with crossed arms, dutch angle tilt."

RESPOND WITH ONLY THE ENHANCED PROMPT. NO EXPLANATIONS.`;

// System prompt for Prompt Refinement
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

class GeminiAPI {
    constructor() {
        this.maxRetries = 3;
        this.retryDelay = 2000; // 2 seconds
    }

    // ========================================
    // Image Analysis (Vision)
    // ========================================

    async analyzeImage(base64Data, mimeType) {
        const userPrompt = 'Analyze this image for use in AI image generation prompts. Return structured JSON only.';

        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                systemPrompt: IMAGE_ANALYSIS_SYSTEM,
                userPrompt,
                imageData: base64Data,
                mimeType
            })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Vision API request failed');
        const text = data.text;

        // Parse JSON from response (handle potential markdown fences)
        let cleaned = text.trim();
        if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
        }

        try {
            return JSON.parse(cleaned);
        } catch (e) {
            console.error('Failed to parse analysis JSON:', cleaned);
            return {
                category: 'other',
                layer: 'wardrobe',
                description: cleaned.substring(0, 200),
                colors: [],
                materials: [],
                keywords: ''
            };
        }
    }

    // ========================================
    // Prompt Generation
    // ========================================

    async generatePrompt(userIdea, styles, hasReference, imageAnalysis = null) {
        const results = {};

        for (const style of styles) {
            const prompt = this.buildUserPrompt(userIdea, style, hasReference, imageAnalysis);

            try {
                const response = await this.callAPIWithRetry('/api/generate', MASTERPROMPT_SYSTEM, prompt);
                results[style] = response;
            } catch (error) {
                results[style] = `Error: ${error.message}`;
            }

            // Small delay between styles to avoid rate limiting
            if (styles.length > 1) {
                await this.delay(500);
            }
        }

        return results;
    }

    buildUserPrompt(idea, style, hasReference, imageAnalysis = null) {
        let prompt = `Enhance this idea into a ${style.toUpperCase()} style prompt:\n\n`;
        prompt += `User Idea: "${idea}"\n`;
        prompt += `Has Reference Image: ${hasReference ? 'YES - Include identity preservation anchor' : 'NO'}\n`;
        prompt += `Style: ${style}\n`;

        // Inject image analysis if available
        if (imageAnalysis) {
            prompt += `\n## REFERENCE IMAGE ANALYSIS (USE THESE EXACT DETAILS):\n`;
            prompt += `Category: ${imageAnalysis.category}\n`;
            prompt += `Target Layer: ${imageAnalysis.layer} (Layer 4: Wardrobe & Material Texture)\n`;
            prompt += `Description: ${imageAnalysis.description}\n`;

            if (imageAnalysis.colors && imageAnalysis.colors.length > 0) {
                prompt += `Colors: ${imageAnalysis.colors.join(', ')}\n`;
            }
            if (imageAnalysis.materials && imageAnalysis.materials.length > 0) {
                prompt += `Materials/Textures: ${imageAnalysis.materials.join(', ')}\n`;
            }
            if (imageAnalysis.keywords) {
                prompt += `Keywords: ${imageAnalysis.keywords}\n`;
            }

            prompt += `\n⚠️ CRITICAL: You MUST incorporate the reference image details above into the "${imageAnalysis.layer}" layer of the prompt. `;
            prompt += `Use the exact colors, materials, and description provided. Do NOT invent different clothing/items.\n`;
        }

        prompt += `\nGenerate a single, complete prompt for this style.`;
        return prompt;
    }

    // ========================================
    // Prompt Refinement
    // ========================================

    async refinePrompt(rawPrompt, styles) {
        const results = {};

        for (const style of styles) {
            const userPrompt = this.buildRefineUserPrompt(rawPrompt, style);

            try {
                const response = await this.callAPIWithRetry('/api/refine', REFINE_PROMPT_SYSTEM, userPrompt);
                results[style] = response;
            } catch (error) {
                results[style] = `Error: ${error.message}`;
            }

            // Small delay between styles to avoid rate limiting
            if (styles.length > 1) {
                await this.delay(500);
            }
        }

        return results;
    }

    buildRefineUserPrompt(rawPrompt, style) {
        let prompt = `Refine and enhance this raw prompt into a ${style.toUpperCase()} style using the 8-Layer Architecture:\n\n`;
        prompt += `Raw Prompt: "${rawPrompt}"\n`;
        prompt += `Target Style: ${style}\n\n`;
        prompt += `Analyze which layers are weak or missing, then output a fully enhanced version.`;
        return prompt;
    }

    // ========================================
    // Shared API Call Logic (Proxy Only)
    // ========================================

    async callAPIWithRetry(endpoint, systemPrompt, userPrompt, attempt = 1) {
        try {
            return await this.callAPI(endpoint, systemPrompt, userPrompt);
        } catch (error) {
            const isRateLimited = error.message.includes('429') ||
                error.message.includes('exhausted') ||
                error.message.includes('quota') ||
                error.message.includes('rate');

            if (isRateLimited && attempt < this.maxRetries) {
                console.log(`Rate limited. Retrying in ${this.retryDelay * attempt}ms... (attempt ${attempt}/${this.maxRetries})`);
                await this.delay(this.retryDelay * attempt);
                return this.callAPIWithRetry(endpoint, systemPrompt, userPrompt, attempt + 1);
            }

            throw error;
        }
    }

    async callAPI(endpoint, systemPrompt, userPrompt) {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ systemPrompt, userPrompt })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'API request failed');
        return data.text;
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export for use in app.js
window.GeminiAPI = GeminiAPI;

