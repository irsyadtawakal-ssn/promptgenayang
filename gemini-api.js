// ========================================
// PromptGen Buat Ayang - Gemini API Proxy Logic
// ========================================

class GeminiAPI {
    constructor(apiKey) {
        this.apiKey = apiKey || '';
        this.maxRetries = 3;
        this.retryDelay = 2000;
    }

    async analyzeImage(base64Data, mimeType, productDesc) {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userPrompt: productDesc || 'Analyze this product',
                imageData: base64Data,
                mimeType,
                apiKey: this.apiKey
            })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Vision API failed');
        let cleaned = data.text.trim();
        if (cleaned.startsWith('\`\`\`')) {
            cleaned = cleaned.replace(/\`\`\`json?\n?/g, '').replace(/\`\`\`/g, '').trim();
        }
        try {
            return JSON.parse(cleaned);
        } catch (e) {
            console.error('Failed to parse analysis JSON:', cleaned);
            return null;
        }
    }

    async generateProductPrompt(idea, category, styles, hasReference, analysis = null) {
        const results = {};
        for (const style of styles) {
            let prompt = \`Enhance this product idea into a \${style.toUpperCase()} style UGC prompt:\\n\\n\`;
            prompt += \`Product Idea: "\${idea}"\\n\`;
            prompt += \`Category: \${category}\\n\`;
            prompt += \`Content Style: \${style}\\n\`;

            if (analysis) {
                prompt += \`\\n## PRODUCT REFERENCE DETAILS:\\n\`;
                prompt += \`Type: \${analysis.product_type}\\n\`;
                prompt += \`Packaging: \${analysis.packaging}\\n\`;
                if(analysis.brand_name) prompt += \`Brand: \${analysis.brand_name}\\n\`;
                if(analysis.colors) prompt += \`Colors: \${analysis.colors.join(', ')}\\n\`;
                if(analysis.materials) prompt += \`Materials: \${analysis.materials.join(', ')}\\n\`;
                prompt += \`\\nUse these exact details for the Product Hero layer.\\n\`;
            }

            try {
                const response = await this.callAPIWithRetry('/api/generate', prompt);
                results[style] = response;
            } catch (error) {
                results[style] = \`Error: \${this.friendlyError(error.message)}\`;
            }
            if (styles.length > 1) await this.delay(500);
        }
        return results;
    }

    async generateCreatorPrompt(creatorData) {
        let prompt = \`Generate UGC Creator Builder DNA for this profile:\\n\\n\`;
        const fields = [
            { label: 'Niche', value: creatorData.idea },
            { label: 'Gender', value: creatorData.gender },
            { label: 'Etnis', value: creatorData.ethnicity },
            { label: 'Umur', value: creatorData.age },
            { label: 'Rambut', value: creatorData.hair },
            { label: 'Postur Tubuh', value: creatorData.build },
            { label: 'Vibe', value: creatorData.vibe }
        ];
        fields.forEach(f => {
            if (f.value && f.value.trim()) prompt += \`\${f.label}: \${f.value.trim()}\\n\`;
        });

        try {
            const rawText = await this.callAPIWithRetry('/api/character', prompt);
            let parsed = null;
            try {
                let cleaned = rawText.trim();
                if (cleaned.startsWith('\`\`\`')) cleaned = cleaned.replace(/\`\`\`json?\n?/g, '').replace(/\`\`\`/g, '').trim();
                parsed = JSON.parse(cleaned);
            } catch (e) {
                parsed = null;
            }
            return { raw: rawText, parsed: parsed };
        } catch (error) {
            return { raw: \`Error: \${this.friendlyError(error.message)}\`, parsed: null };
        }
    }

    async generateScenePrompt(sceneData, styles) {
        const results = {};
        for (const style of styles) {
            let prompt = \`Combine these into a \${style.toUpperCase()} style UGC scene prompt:\\n\\n\`;
            prompt += \`Product: "\${sceneData.product}"\\n\`;
            prompt += \`Creator/Person: "\${sceneData.person}"\\n\`;
            prompt += \`Setting/Context: "\${sceneData.context}"\\n\`;
            if (sceneData.action) prompt += \`Action: "\${sceneData.action}"\\n\`;
            prompt += \`Content Style: \${style}\\n\`;

            try {
                const response = await this.callAPIWithRetry('/api/scene', prompt);
                results[style] = response;
            } catch (error) {
                results[style] = \`Error: \${this.friendlyError(error.message)}\`;
            }
            if (styles.length > 1) await this.delay(500);
        }
        return results;
    }

    async callAPIWithRetry(endpoint, userPrompt, attempt = 1) {
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userPrompt, apiKey: this.apiKey })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'API request failed');
            return data.text;
        } catch (error) {
            const isRateLimited = error.message.includes('429') || error.message.includes('exhausted') || error.message.includes('quota');
            if (isRateLimited && attempt < this.maxRetries) {
                const waitTime = this.retryDelay * attempt;
                window.dispatchEvent(new CustomEvent('api-retry', { detail: { attempt, maxRetries: this.maxRetries, waitMs: waitTime } }));
                await this.delay(waitTime);
                return this.callAPIWithRetry(endpoint, userPrompt, attempt + 1);
            }
            throw error;
        }
    }

    friendlyError(msg) {
        if (msg.includes('429') || msg.includes('quota')) return 'Kuota API habis. Tunggu sebentar ya! 🕐';
        if (msg.includes('Network error') || msg.includes('fetch')) return 'Cek koneksi internet kamu 📡';
        if (msg.includes('API key') || msg.includes('401')) return 'API key salah/belum diisi 🔑';
        return msg;
    }

    delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
}

window.GeminiAPI = GeminiAPI;
