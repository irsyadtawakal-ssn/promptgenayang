// ========================================
// PromptGen AI - Gemini API Integration
// With Vision Analysis & Retry Logic
// ========================================

// All API calls go through /api/* proxy routes
// API key AND system prompts are stored securely server-side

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
                body: JSON.stringify({ userPrompt })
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
        if (msg.includes('API key')) {
            return 'Konfigurasi API bermasalah. Hubungi admin 🔑';
        }
        return msg;
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export for use in app.js
window.GeminiAPI = GeminiAPI;
