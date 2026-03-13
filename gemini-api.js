// ========================================
// PromptGen AI - Gemini API Integration
// With Vision Analysis & Retry Logic
// ========================================

// All API calls go through /api/* proxy routes
// API key AND system prompts are stored securely server-side

class GeminiAPI {
    constructor(apiKey) {
        this.apiKey = apiKey || '';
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
                userPrompt,
                imageData: base64Data,
                mimeType,
                apiKey: this.apiKey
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
                const response = await this.callAPIWithRetry('/api/generate', prompt);
                results[style] = response;
            } catch (error) {
                results[style] = `Error: ${this.friendlyError(error.message)}`;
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
                const response = await this.callAPIWithRetry('/api/refine', userPrompt);
                results[style] = response;
            } catch (error) {
                results[style] = `Error: ${this.friendlyError(error.message)}`;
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
    // Character Prompt Generation
    // ========================================

    async generateCharacterPrompt(characterData, styles) {
        const results = {};

        for (const style of styles) {
            const prompt = this.buildCharacterUserPrompt(characterData, style);

            try {
                const rawText = await this.callAPIWithRetry('/api/character', prompt);

                // Parse JSON from CharacterForge
                let parsed = null;
                try {
                    let cleaned = rawText.trim();
                    // Strip markdown fences if present
                    if (cleaned.startsWith('```')) {
                        cleaned = cleaned.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
                    }
                    parsed = JSON.parse(cleaned);
                } catch (e) {
                    // If JSON parsing fails, return raw text
                    parsed = null;
                }

                results[style] = {
                    raw: rawText,
                    parsed: parsed,
                    display: parsed ? this.formatCharacterDNAForDisplay(parsed) : rawText
                };
            } catch (error) {
                results[style] = {
                    raw: `Error: ${this.friendlyError(error.message)}`,
                    parsed: null,
                    display: `Error: ${this.friendlyError(error.message)}`
                };
            }

            if (styles.length > 1) {
                await this.delay(500);
            }
        }

        return results;
    }

    formatCharacterDNAForDisplay(json) {
        if (!json) return '';
        const lines = [];

        const dna = json.character_soul_dna || {};
        const scene = json.scene_environment || {};
        const story = json.atmospheric_storytelling || {};
        const polish = json.cinematic_polish || {};
        const wardrobe = json.wardrobe || {};
        const prod = json.production_directive || {};

        // Build continuous prompt
        const promptParts = [];
        if (dna.identity) promptParts.push(dna.identity);
        if (dna.physical_anchor) {
            const pa = dna.physical_anchor;
            if (pa.hair) promptParts.push(pa.hair);
            if (pa.build) promptParts.push(pa.build);
            if (pa.distinctive) promptParts.push(pa.distinctive);
        }
        if (wardrobe.outfit) promptParts.push(`wearing ${wardrobe.outfit}`);
        if (wardrobe.material_texture) promptParts.push(wardrobe.material_texture);
        if (dna.vibe) promptParts.push(`vibe: ${dna.vibe}`);
        if (dna.emotional_depth) {
            const ed = dna.emotional_depth;
            if (ed.eye_gaze) promptParts.push(`gaze: ${ed.eye_gaze}`);
            if (ed.mouth) promptParts.push(`expression: ${ed.mouth}`);
        }
        if (dna.human_imperfections) {
            const hi = dna.human_imperfections;
            if (hi.skin) promptParts.push(`skin: ${hi.skin}`);
            if (hi.eyes) promptParts.push(`eyes: ${hi.eyes}`);
            if (hi.asymmetry) promptParts.push(hi.asymmetry);
        }
        if (story.pose) promptParts.push(story.pose);
        if (scene.background) promptParts.push(`background: ${scene.background}`);
        if (scene.lighting) promptParts.push(`lighting: ${scene.lighting}`);

        if (story.framing) promptParts.push(story.framing);
        if (story.optics) {
            const o = story.optics;
            promptParts.push(`shot on ${o.lens || '50mm'} ${o.f_stop || 'f/2.0'}, ${o.focus || 'sharp focus'}`);
        }

        if (polish.film_stock) promptParts.push(polish.film_stock);
        if (polish.color_science) promptParts.push(polish.color_science);
        if (prod.fidelity_level) promptParts.push(prod.fidelity_level);
        if (prod.output_resolution) promptParts.push(prod.output_resolution);

        const continuousPrompt = promptParts.filter(p => p && p.trim()).join(", ");

        // Append to lines
        lines.push(`📝 READY PROMPT:\n${continuousPrompt}\n`);
        lines.push(`--- STRUCTURED DETAILS ---`);

        if (dna.identity) lines.push(`👤 ${dna.identity}`);
        if (dna.vibe) lines.push(`✨ Vibe: ${dna.vibe}`);
        if (dna.emotional_depth) {
            const ed = dna.emotional_depth;
            if (ed.eye_gaze) lines.push(`👁️ Gaze: ${ed.eye_gaze}`);
            if (ed.mouth) lines.push(`👄 Expression: ${ed.mouth}`);
            if (ed.soul_marker) lines.push(`💭 "${ed.soul_marker}"`);
        }
        if (dna.physical_anchor) {
            const pa = dna.physical_anchor;
            if (pa.hair) lines.push(`💇 Hair: ${pa.hair}`);
            if (pa.build) lines.push(`🏃 Build: ${pa.build}`);
            if (pa.distinctive) lines.push(`⭐ Distinctive: ${pa.distinctive}`);
        }
        if (dna.human_imperfections) {
            const hi = dna.human_imperfections;
            if (hi.skin) lines.push(`🫧 Skin: ${hi.skin}`);
            if (hi.eyes) lines.push(`🔍 Eyes: ${hi.eyes}`);
            if (hi.asymmetry) lines.push(`↔️ Asymmetry: ${hi.asymmetry}`);
        }
        if (scene.background) lines.push(`🤍 Background: ${scene.background}`);
        if (scene.lighting) lines.push(`💡 Lighting: ${scene.lighting}`);
        if (wardrobe.outfit) lines.push(`👗 Outfit: ${wardrobe.outfit}`);
        if (wardrobe.material_texture) lines.push(`🧵 Fabric: ${wardrobe.material_texture}`);
        if (story.pose) lines.push(`🎭 Pose: ${story.pose}`);
        if (story.framing) lines.push(`📷 Framing: ${story.framing}`);
        if (story.optics) {
            const o = story.optics;
            lines.push(`🔭 Lens: ${o.lens || ''} ${o.f_stop || ''} — ${o.focus || ''}`);
        }
        if (polish.film_stock) lines.push(`🎞️ Film: ${polish.film_stock} · ${polish.color_science || ''}`);
        if (prod.fidelity_level) lines.push(`⚙️ Fidelity: ${prod.fidelity_level} · ${prod.output_resolution || ''}`);

        return lines.join('\n');
    }

    buildCharacterUserPrompt(characterData, style) {
        let prompt = `Generate a ${style.toUpperCase()} style Nano-Banana character DNA for this character:\n\n`;

        const fields = [
            { label: 'Character Idea / Niche', value: characterData.idea },
            { label: 'Gender', value: characterData.gender },
            { label: 'Ethnicity / Heritage', value: characterData.ethnicity },
            { label: 'Age', value: characterData.age },
            { label: 'Hair', value: characterData.hair },
            { label: 'Eyes', value: characterData.eyes },
            { label: 'Body Build', value: characterData.build },
            { label: 'Skin Tone', value: characterData.skinTone },
            { label: 'Distinctive Features', value: characterData.distinctive },
            { label: 'Personality Vibe', value: characterData.vibe },
        ];

        fields.forEach(f => {
            if (f.value && f.value.trim()) {
                prompt += `${f.label}: ${f.value.trim()}\n`;
            }
        });

        prompt += `\nStyle: ${style}\n`;
        prompt += `\nBackground: PURE WHITE SEAMLESS STUDIO (mandatory, do not change)\n`;
        prompt += `\nShot: MEDIUM SHOT — waist-up framing, 50mm lens, f/2.0 (mandatory)\n`;
        prompt += `\nPose: Character MUST face DIRECTLY toward the camera — strictly front-facing, NO 3/4 angle, NO profile, NO looking-away shots\n`;
        prompt += `\nGenerate the complete Nano-Banana DNA JSON for this character. Fill all fields intelligently. Output only valid JSON, no other text.`;
        return prompt;
    }



    // ========================================
    // Shared API Call Logic (Proxy Only)
    // ========================================

    async callAPIWithRetry(endpoint, userPrompt, attempt = 1) {
        try {
            return await this.callAPI(endpoint, userPrompt);
        } catch (error) {
            const isRateLimited = error.message.includes('429') ||
                error.message.includes('exhausted') ||
                error.message.includes('quota') ||
                error.message.includes('rate');

            if (isRateLimited && attempt < this.maxRetries) {
                const waitTime = this.retryDelay * attempt;
                console.log(`⏳ Rate limited. Auto-retrying in ${waitTime / 1000}s... (attempt ${attempt}/${this.maxRetries})`);

                // Dispatch event so UI can show retry status
                window.dispatchEvent(new CustomEvent('api-retry', {
                    detail: { attempt, maxRetries: this.maxRetries, waitMs: waitTime }
                }));

                await this.delay(waitTime);
                return this.callAPIWithRetry(endpoint, userPrompt, attempt + 1);
            }

            throw error;
        }
    }

    async callAPI(endpoint, userPrompt) {
        let response;
        try {
            response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userPrompt, apiKey: this.apiKey })
            });
        } catch (networkError) {
            throw new Error('Network error — check your internet connection');
        }

        let data;
        try {
            data = await response.json();
        } catch (parseError) {
            throw new Error('Server returned an invalid response');
        }

        if (!response.ok) throw new Error(data.error || 'API request failed');
        return data.text;
    }

    // Friendly error messages for users
    friendlyError(msg) {
        if (msg.includes('429') || msg.includes('exhausted') || msg.includes('quota')) {
            return 'API quota habis. Coba lagi dalam 1-2 menit 🕐';
        }
        if (msg.includes('Network error')) {
            return 'Koneksi internet bermasalah. Cek koneksi kamu 📡';
        }
        if (msg.includes('invalid response')) {
            return 'Server sedang bermasalah. Coba lagi nanti 🔧';
        }
        if (msg.includes('API key') || msg.includes('401') || msg.includes('API_KEY_INVALID')) {
            return 'API key tidak valid — klik "Change" di bagian atas untuk mengganti key kamu 🔑';
        }
        return msg;
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export for use in app.js
window.GeminiAPI = GeminiAPI;
