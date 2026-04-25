// ========================================
// PromptGen Buat Ayang - Main App Logic
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    // --- Elements ---
    const apiKeyInput = document.getElementById('apiKeyInput');
    const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
    const changeApiKeyBtn = document.getElementById('changeApiKeyBtn');
    const toggleKeyVisibilityBtn = document.getElementById('toggleKeyVisibility');
    const apiKeyExpanded = document.getElementById('apiKeyExpanded');
    const apiKeyCompact = document.getElementById('apiKeyCompact');

    const modeTabs = document.querySelectorAll('.mode-tab');
    const productSection = document.getElementById('productSection');
    const creatorSection = document.getElementById('creatorSection');
    const sceneSection = document.getElementById('sceneSection');
    const styleSection = document.getElementById('styleSection');
    const referenceSection = document.getElementById('referenceSection');

    const ideaInput = document.getElementById('ideaInput');
    const charCounter = document.getElementById('charCounter');
    const catChips = document.querySelectorAll('.cat-chip');

    const hasReferenceToggle = document.getElementById('hasReference');
    const imageUploadArea = document.getElementById('imageUploadArea');
    const uploadBox = document.getElementById('uploadBox');
    const referenceImageInput = document.getElementById('referenceImage');
    const imageGrid = document.getElementById('imageGrid');
    const imageCounter = document.getElementById('imageCounter');
    const analysisResult = document.getElementById('analysisResult');
    const analysisContent = document.getElementById('analysisContent');

    const styleChips = document.querySelectorAll('.style-chip');
    const selectAllStylesBtn = document.getElementById('selectAllStyles');
    const clearAllStylesBtn = document.getElementById('clearAllStyles');

    const generateBtn = document.getElementById('generateBtn');
    const btnText = document.getElementById('btnText');
    const outputSection = document.getElementById('outputSection');
    const outputContainer = document.getElementById('outputContainer');
    const copyAllBtn = document.getElementById('copyAllBtn');
    const exportBtn = document.getElementById('exportBtn');

    const historySection = document.getElementById('historySection');
    const historyContainer = document.getElementById('historyContainer');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');

    // --- State ---
    let currentMode = 'product'; // 'product', 'creator', 'scene'
    let geminiAPI = null;
    let uploadedImages = [];
    const maxImages = 5;
    let currentAnalysis = null;
    let appHistory = [];

    // --- Init ---
    initAPIKey();
    loadHistory();
    setupEventListeners();

    // --- API Key Management ---
    function initAPIKey() {
        const savedKey = localStorage.getItem('promptgen_api_key_v3');
        if (savedKey) {
            apiKeyInput.value = savedKey;
            geminiAPI = new window.GeminiAPI(savedKey);
            showCompactKey();
        }
        
        apiKeyInput.addEventListener('input', () => {
            saveApiKeyBtn.disabled = apiKeyInput.value.trim().length === 0;
        });

        saveApiKeyBtn.addEventListener('click', () => {
            const key = apiKeyInput.value.trim();
            if (key) {
                localStorage.setItem('promptgen_api_key_v3', key);
                geminiAPI = new window.GeminiAPI(key);
                showCompactKey();
                showToast('API Key tersimpan!', 'success');
            }
        });

        changeApiKeyBtn.addEventListener('click', () => {
            apiKeyExpanded.style.display = 'block';
            apiKeyCompact.style.display = 'none';
        });

        toggleKeyVisibilityBtn.addEventListener('click', () => {
            if (apiKeyInput.type === 'password') {
                apiKeyInput.type = 'text';
                toggleKeyVisibilityBtn.textContent = '🙈';
            } else {
                apiKeyInput.type = 'password';
                toggleKeyVisibilityBtn.textContent = '👁';
            }
        });
    }

    function showCompactKey() {
        apiKeyExpanded.style.display = 'none';
        apiKeyCompact.style.display = 'flex';
    }

    // --- Mode Switching ---
    function setupEventListeners() {
        modeTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                modeTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                currentMode = tab.dataset.mode;
                
                productSection.style.display = currentMode === 'product' ? 'block' : 'none';
                creatorSection.style.display = currentMode === 'creator' ? 'block' : 'none';
                sceneSection.style.display = currentMode === 'scene' ? 'block' : 'none';
                
                styleSection.style.display = currentMode === 'creator' ? 'none' : 'block';
                referenceSection.style.display = currentMode === 'product' ? 'block' : 'none';

                if(currentMode === 'product') btnText.textContent = 'Buat Prompt Produk';
                else if(currentMode === 'creator') btnText.textContent = 'Buat Persona Kreator';
                else if(currentMode === 'scene') btnText.textContent = 'Buat Scene Prompt';
            });
        });

        // Product Input
        ideaInput.addEventListener('input', () => {
            charCounter.textContent = \`\${ideaInput.value.length} karakter\`;
            if (ideaInput.value.length > 5000) charCounter.style.color = 'var(--error)';
            else charCounter.style.color = 'var(--text-muted)';
        });

        catChips.forEach(chip => {
            chip.addEventListener('click', (e) => {
                e.preventDefault();
                catChips.forEach(c => c.classList.remove('selected'));
                chip.classList.add('selected');
                chip.querySelector('input').checked = true;
            });
        });

        // Styles
        styleChips.forEach(chip => {
            chip.addEventListener('click', (e) => {
                e.preventDefault();
                const checkbox = chip.querySelector('input');
                checkbox.checked = !checkbox.checked;
                if (checkbox.checked) chip.classList.add('selected');
                else chip.classList.remove('selected');
            });
        });

        selectAllStylesBtn.addEventListener('click', () => {
            styleChips.forEach(chip => {
                chip.querySelector('input').checked = true;
                chip.classList.add('selected');
            });
        });

        clearAllStylesBtn.addEventListener('click', () => {
            styleChips.forEach(chip => {
                chip.querySelector('input').checked = false;
                chip.classList.remove('selected');
            });
        });

        // Reference Toggle
        hasReferenceToggle.addEventListener('change', () => {
            imageUploadArea.style.display = hasReferenceToggle.checked ? 'block' : 'none';
            if (!hasReferenceToggle.checked) {
                analysisResult.style.display = 'none';
                currentAnalysis = null;
            }
        });

        // Generate
        generateBtn.addEventListener('click', handleGenerate);
        
        // Export & Copy
        copyAllBtn.addEventListener('click', copyAllOutput);
        exportBtn.addEventListener('click', exportOutput);
        clearHistoryBtn.addEventListener('click', () => {
            if(confirm('Hapus semua riwayat?')) {
                appHistory = [];
                saveHistory();
                renderHistory();
            }
        });

        // Image Upload
        uploadBox.addEventListener('click', () => referenceImageInput.click());
        referenceImageInput.addEventListener('change', handleFileSelect);
        
        // Drag & Drop
        uploadBox.addEventListener('dragover', (e) => { e.preventDefault(); uploadBox.classList.add('dragover'); });
        uploadBox.addEventListener('dragleave', () => uploadBox.classList.remove('dragover'));
        uploadBox.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadBox.classList.remove('dragover');
            if (e.dataTransfer.files.length) handleFileSelect({ target: { files: e.dataTransfer.files } });
        });
        
        // Retry events
        window.addEventListener('api-retry', (e) => {
            showToast(\`Rate limit: Mencoba lagi (\${e.detail.attempt}/\${e.detail.maxRetries})...\`, 'warning');
        });
    }

    // --- Image Handling ---
    async function handleFileSelect(e) {
        const files = Array.from(e.target.files);
        if (!files.length) return;

        const remainingSlots = maxImages - uploadedImages.length;
        const toProcess = files.slice(0, remainingSlots);

        for (const file of toProcess) {
            if (file.size > 10 * 1024 * 1024) {
                showToast(\`File \${file.name} terlalu besar (maks 10MB)\`, 'error');
                continue;
            }
            try {
                const base64 = await toBase64(file);
                uploadedImages.push({ file, base64, url: URL.createObjectURL(file) });
            } catch (err) {
                showToast(\`Gagal baca \${file.name}\`, 'error');
            }
        }
        
        renderImageGrid();
        
        // Auto analyze if first image
        if (uploadedImages.length > 0 && !currentAnalysis && geminiAPI) {
            analyzeProductImage(uploadedImages[0]);
        }
        
        referenceImageInput.value = '';
    }

    function renderImageGrid() {
        imageGrid.innerHTML = '';
        uploadedImages.forEach((img, index) => {
            const thumb = document.createElement('div');
            thumb.className = 'image-thumb';
            thumb.innerHTML = \`<img src="\${img.url}"><button class="remove-thumb-btn" data-index="\${index}">✕</button>\`;
            imageGrid.appendChild(thumb);
        });
        
        document.querySelectorAll('.remove-thumb-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = parseInt(e.currentTarget.dataset.index);
                uploadedImages.splice(idx, 1);
                if(uploadedImages.length === 0) {
                    currentAnalysis = null;
                    analysisResult.style.display = 'none';
                }
                renderImageGrid();
            });
        });
        
        uploadBox.style.display = uploadedImages.length >= maxImages ? 'none' : 'flex';
        imageCounter.textContent = \`\${uploadedImages.length} / \${maxImages} gambar\`;
    }

    function toBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = error => reject(error);
        });
    }

    async function analyzeProductImage(imgObj) {
        if (!geminiAPI) return;
        
        analysisResult.style.display = 'block';
        analysisResult.className = 'analysis-result loading';
        analysisContent.innerHTML = \`
            <div class="analysis-loading">
                <span class="analysis-spinner">⏳</span>
                <span>Menganalisis produk untuk UGC...</span>
            </div>
        \`;

        try {
            const desc = ideaInput.value.trim() || 'Analyze this product image';
            const analysis = await geminiAPI.analyzeImage(imgObj.base64, imgObj.file.type, desc);
            
            if (analysis) {
                currentAnalysis = analysis;
                analysisResult.className = 'analysis-result success';
                
                let html = \`
                    <div class="analysis-header">
                        <span class="analysis-icon">📦</span>
                        <div>
                            <div class="analysis-category">\${analysis.product_type}</div>
                        </div>
                    </div>
                    <div class="analysis-description">
                        \${analysis.packaging}
                    </div>
                \`;
                
                if (analysis.colors && analysis.colors.length) {
                    html += '<div class="analysis-colors">';
                    analysis.colors.forEach(c => html += \`<span class="color-tag">\${c}</span>\`);
                    html += '</div>';
                }
                analysisContent.innerHTML = html;
            } else {
                throw new Error("Format JSON analisis tidak valid");
            }
        } catch (error) {
            currentAnalysis = null;
            analysisResult.className = 'analysis-result error';
            analysisContent.innerHTML = \`
                <div style="display:flex; justify-content:space-between; align-items:center; color:var(--error); font-size:0.8rem;">
                    <span>⚠️ \${geminiAPI.friendlyError(error.message)}</span>
                    <button id="retryAnalysisBtn" class="style-action-btn">Coba Lagi</button>
                </div>
            \`;
            document.getElementById('retryAnalysisBtn').addEventListener('click', () => {
                analyzeProductImage(uploadedImages[0]);
            });
        }
    }

    // --- Generate Logic ---
    async function handleGenerate() {
        if (!geminiAPI) {
            showToast('Silakan masukkan Gemini API Key dulu!', 'error');
            document.getElementById('apiKeySection').classList.add('key-error');
            setTimeout(() => document.getElementById('apiKeySection').classList.remove('key-error'), 1000);
            return;
        }

        const btnOriginalText = btnText.textContent;
        generateBtn.disabled = true;
        btnText.textContent = 'Menghasilkan...';
        outputContainer.innerHTML = '';
        outputSection.classList.remove('visible');

        try {
            if (currentMode === 'product') {
                const idea = ideaInput.value.trim();
                if (!idea) throw new Error('Deskripsi produk tidak boleh kosong');
                
                const category = document.querySelector('.cat-chip.selected input').value;
                const selectedStyles = Array.from(document.querySelectorAll('.style-chip.selected'))
                    .map(chip => chip.dataset.style);
                
                if (selectedStyles.length === 0) throw new Error('Pilih minimal 1 tipe konten');
                
                renderSkeletons(selectedStyles.length);
                const results = await geminiAPI.generateProductPrompt(idea, category, selectedStyles, hasReferenceToggle.checked, currentAnalysis);
                renderResults(results, idea, 'product');
                
            } else if (currentMode === 'creator') {
                const creatorData = {
                    idea: document.getElementById('charIdea').value.trim(),
                    ethnicity: document.getElementById('charEthnicity').value.trim(),
                    age: document.getElementById('charAge').value.trim(),
                    gender: document.getElementById('charGender').value,
                    hair: document.getElementById('charHair').value.trim(),
                    build: document.getElementById('charBuild').value,
                    vibe: document.getElementById('charVibe').value.trim()
                };
                
                if (!creatorData.idea && !creatorData.ethnicity && !creatorData.age) {
                    throw new Error('Isi setidaknya niche atau satu detail kreator');
                }
                
                renderSkeletons(1);
                const result = await geminiAPI.generateCreatorPrompt(creatorData);
                renderCreatorResult(result, creatorData.idea || 'Custom Creator');
                
            } else if (currentMode === 'scene') {
                const sceneData = {
                    product: document.getElementById('sceneProduct').value.trim(),
                    person: document.getElementById('scenePerson').value.trim(),
                    context: document.getElementById('sceneContext').value.trim(),
                    action: document.getElementById('sceneAction').value.trim()
                };
                
                if (!sceneData.product || !sceneData.person || !sceneData.context) {
                    throw new Error('Produk, Kreator, dan Konteks wajib diisi');
                }
                
                const selectedStyles = Array.from(document.querySelectorAll('.style-chip.selected'))
                    .map(chip => chip.dataset.style);
                
                if (selectedStyles.length === 0) throw new Error('Pilih minimal 1 tipe konten');
                
                renderSkeletons(selectedStyles.length);
                const results = await geminiAPI.generateScenePrompt(sceneData, selectedStyles);
                renderResults(results, sceneData.product, 'scene');
            }
            
            showToast('Selesai! ✨', 'success');
        } catch (error) {
            showToast(error.message, 'error');
            outputSection.classList.remove('visible');
        } finally {
            generateBtn.disabled = false;
            btnText.textContent = btnOriginalText;
        }
    }

    function renderSkeletons(count) {
        outputSection.classList.add('visible');
        outputContainer.innerHTML = '';
        for (let i = 0; i < count; i++) {
            const skel = document.createElement('div');
            skel.className = 'prompt-card loading';
            skel.innerHTML = \`
                <div class="prompt-card-header">
                    <div class="skeleton-loader"></div>
                </div>
                <div class="skeleton-text">
                    <div class="skeleton-line" style="width: 100%"></div>
                    <div class="skeleton-line" style="width: 90%"></div>
                    <div class="skeleton-line" style="width: 95%"></div>
                    <div class="skeleton-line" style="width: 60%"></div>
                </div>
            \`;
            outputContainer.appendChild(skel);
        }
    }

    function renderResults(results, sourcePrompt, type) {
        outputContainer.innerHTML = '';
        const timestamp = new Date().toISOString();
        
        for (const [style, text] of Object.entries(results)) {
            const isError = text.startsWith('Error');
            const card = document.createElement('div');
            card.className = isError ? 'prompt-card' : 'prompt-card refined';
            
            const words = isError ? 0 : text.split(/\\s+/).filter(w => w.length > 0).length;
            
            card.innerHTML = \`
                <div class="prompt-card-header">
                    <div class="prompt-style-wrapper">
                        <span class="prompt-style-tag">\${getStyleLabel(style)}</span>
                        \${!isError ? '<span class="refine-badge">UGC OPTIMIZED</span>' : ''}
                    </div>
                    <div class="prompt-meta">
                        \${!isError ? \`<span class="word-count">\${words} kata</span>\` : ''}
                        <button class="copy-btn" data-text="\${escapeHTML(text)}">Salin</button>
                    </div>
                </div>
                <div class="prompt-text">\${isError ? \`<span style="color:var(--error)">\${escapeHTML(text)}</span>\` : escapeHTML(text)}</div>
            \`;
            outputContainer.appendChild(card);
            
            if (!isError) {
                addToHistory({ type, style: getStyleLabel(style), source: sourcePrompt, result: text, time: timestamp });
            }
        }
        setupCopyButtons(outputContainer);
    }

    function renderCreatorResult(result, sourcePrompt) {
        outputContainer.innerHTML = '';
        const card = document.createElement('div');
        card.className = 'prompt-card character';
        
        const isError = result.raw.startsWith('Error');
        
        if (isError) {
            card.innerHTML = \`
                <div class="prompt-card-header">
                    <span class="prompt-style-tag">KREATOR</span>
                </div>
                <div class="prompt-text" style="color:var(--error)">\${escapeHTML(result.raw)}</div>
            \`;
        } else if (result.parsed) {
            const p = result.parsed;
            const promptText = p.image_prompt || '';
            const words = promptText.split(/\\s+/).filter(w => w.length > 0).length;
            
            card.innerHTML = \`
                <div class="prompt-card-header">
                    <div class="prompt-style-wrapper">
                        <span class="prompt-style-tag">KREATOR</span>
                        <span class="character-badge">\${escapeHTML(p.creator_profile?.niche || 'UGC CREATOR')}</span>
                    </div>
                    <div class="prompt-meta">
                        <span class="word-count">\${words} kata</span>
                        <button class="copy-btn" data-text="\${escapeHTML(promptText)}">Salin Prompt</button>
                    </div>
                </div>
                <div class="prompt-text" style="margin-bottom:1rem; font-weight:500;">\${escapeHTML(promptText)}</div>
                <div style="border-top:1px dashed var(--border); padding-top:1rem; margin-top:1rem;">
                    <div style="font-size:0.7rem; font-weight:700; color:var(--text-muted); margin-bottom:0.5rem; text-transform:uppercase;">DNA Profiling JSON</div>
                    <div class="character-dna-display">\${escapeHTML(JSON.stringify(p, null, 2))}</div>
                </div>
            \`;
            addToHistory({ type: 'creator', style: 'Kreator', source: sourcePrompt, result: promptText, data: p, time: new Date().toISOString() });
        } else {
            // Fallback raw text
            card.innerHTML = \`
                <div class="prompt-card-header">
                    <span class="prompt-style-tag">KREATOR (RAW)</span>
                    <button class="copy-btn" data-text="\${escapeHTML(result.raw)}">Salin</button>
                </div>
                <div class="prompt-text">\${escapeHTML(result.raw)}</div>
            \`;
        }
        outputContainer.appendChild(card);
        setupCopyButtons(outputContainer);
    }

    function getStyleLabel(key) {
        const map = {
            'igFeed': 'IG Feed', 'tiktok': 'TikTok', 'carousel': 'Carousel',
            'marketplace': 'Marketplace', 'selfie': 'Selfie', 'beforeAfter': 'Before/After',
            'unboxing': 'Unboxing', 'lifestyle': 'Lifestyle'
        };
        return map[key] || key;
    }

    // --- History & Utils ---
    function addToHistory(item) {
        appHistory.unshift(item);
        if (appHistory.length > 30) appHistory.pop();
        saveHistory();
        renderHistory();
    }

    function saveHistory() { localStorage.setItem('promptgen_history_v3', JSON.stringify(appHistory)); }
    
    function loadHistory() {
        const saved = localStorage.getItem('promptgen_history_v3');
        if (saved) {
            try { appHistory = JSON.parse(saved); } catch (e) { appHistory = []; }
        }
        renderHistory();
    }

    function renderHistory() {
        if (appHistory.length === 0) {
            historySection.style.display = 'none';
            return;
        }
        historySection.style.display = 'block';
        historyContainer.innerHTML = '';
        
        appHistory.forEach((item) => {
            const card = document.createElement('div');
            card.className = 'history-card';
            
            const d = new Date(item.time);
            const timeStr = \`\${d.getDate()}/\${d.getMonth()+1} \${d.getHours()}:\${d.getMinutes().toString().padStart(2,'0')}\`;
            
            let label = item.type === 'creator' ? '🧬 Kreator' : (item.type === 'scene' ? '🎬 Scene' : '📦 Produk');
            
            card.innerHTML = \`
                <div class="history-card-header">
                    <span class="history-mode">\${label}</span>
                    <span class="history-time">\${timeStr}</span>
                </div>
                <div class="history-idea">\${escapeHTML(item.source).substring(0, 80)}\${item.source.length > 80 ? '...' : ''}</div>
                <div class="history-prompt">
                    <span class="history-prompt-style">\${item.style}</span>
                    <div class="history-prompt-text">\${escapeHTML(item.result)}</div>
                    <button class="copy-btn" data-text="\${escapeHTML(item.result)}">Salin Prompt</button>
                </div>
            \`;
            historyContainer.appendChild(card);
        });
        setupCopyButtons(historyContainer);
    }

    function setupCopyButtons(container) {
        container.querySelectorAll('.copy-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const text = e.target.dataset.text;
                try {
                    await navigator.clipboard.writeText(text);
                    const orig = e.target.textContent;
                    e.target.textContent = 'Tersalin!';
                    e.target.classList.add('copied');
                    setTimeout(() => {
                        e.target.textContent = orig;
                        e.target.classList.remove('copied');
                    }, 2000);
                } catch (err) {
                    showToast('Gagal menyalin', 'error');
                }
            });
        });
    }

    async function copyAllOutput() {
        const textToCopy = Array.from(outputContainer.querySelectorAll('.prompt-card'))
            .map(card => {
                const tag = card.querySelector('.prompt-style-tag')?.textContent || '';
                const text = card.querySelector('.copy-btn')?.dataset.text || '';
                return \`### \${tag}\\n\${text}\\n\`;
            }).join('\\n');
            
        if (!textToCopy) return showToast('Tidak ada yang bisa disalin', 'error');
        
        try {
            await navigator.clipboard.writeText(textToCopy);
            showToast('Semua berhasil disalin!', 'success');
        } catch (err) {
            showToast('Gagal menyalin semua', 'error');
        }
    }

    function exportOutput() {
        const textToExport = Array.from(outputContainer.querySelectorAll('.prompt-card'))
            .map(card => {
                const tag = card.querySelector('.prompt-style-tag')?.textContent || '';
                const text = card.querySelector('.copy-btn')?.dataset.text || '';
                return \`### \${tag}\\n\${text}\\n\`;
            }).join('\\n');
            
        if (!textToExport) return showToast('Tidak ada hasil untuk diexport', 'error');
        
        const blob = new Blob([textToExport], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = \`UGC_Prompts_\${new Date().getTime()}.txt\`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, tag => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
        }[tag]));
    }

    function showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = \`toast toast-\${type}\`;
        
        let icon = 'ℹ️';
        if (type === 'success') icon = '✅';
        if (type === 'error') icon = '⚠️';
        if (type === 'warning') icon = '⚡';
        
        toast.innerHTML = \`<span class="toast-icon">\${icon}</span><span class="toast-message">\${message}</span>\`;
        container.appendChild(toast);
        
        requestAnimationFrame(() => toast.classList.add('toast-visible'));
        
        setTimeout(() => {
            toast.classList.remove('toast-visible');
            toast.classList.add('toast-exit');
            setTimeout(() => {
                if(container.contains(toast)) container.removeChild(toast);
            }, 300);
        }, 3000);
    }
});
