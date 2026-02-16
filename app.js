// ========================================
// PromptGen AI - App Logic v6.0
// Toast, History, Export, Regenerate, Counter
// Security: XSS prevention, error boundaries
// ========================================

// API key AND system prompts are stored securely server-side
// All calls go through /api/* proxy routes

// ========================================
// Security: HTML Escaping (XSS Prevention)
// ========================================

function escapeHTML(str) {
    if (typeof str !== 'string') return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// Style labels for display
const STYLE_LABELS = {
    maximum: '🔴 Maximum',
    cinematic: '🎬 Cinematic',
    editorial: '📸 Editorial',
    anime: '🎌 Anime',
    gameArt: '🎮 Game Art',
    fantasy: '✨ Fantasy',
    moody: '🌙 Moody',
    vintage: '🎞️ Vintage'
};

// Category icons for analysis display
const CATEGORY_ICONS = {
    clothing: '👗',
    accessory: '👜',
    product: '📦',
    person: '👤',
    environment: '🏞️',
    food: '🍽️',
    vehicle: '🚗',
    animal: '🐾',
    other: '🔍'
};

// Layer labels
const LAYER_LABELS = {
    wardrobe: 'Layer 4: Wardrobe & Material Texture',
    identity: 'Layer 1: Core Identity',
    spatial: 'Layer 2: Spatial Context',
    pose: 'Layer 3: Pose & Expression',
    photography: 'Layer 5: Photography Stack',
    lighting: 'Layer 6: Light Physics',
    color: 'Layer 7: Color Science',
    quality: 'Layer 8: Quality Terminator'
};

// DOM Elements
const ideaInput = document.getElementById('ideaInput');
const inputLabel = document.getElementById('inputLabel');
const hasReference = document.getElementById('hasReference');
const generateBtn = document.getElementById('generateBtn');
const btnText = document.getElementById('btnText');
const outputSection = document.getElementById('outputSection');
const outputContainer = document.getElementById('outputContainer');
const copyAllBtn = document.getElementById('copyAllBtn');
const exportBtn = document.getElementById('exportBtn');
const styleChips = document.querySelectorAll('.style-chip');
const modeTabs = document.querySelectorAll('.mode-tab');
const charCounter = document.getElementById('charCounter');

// Image upload elements
const imageUploadArea = document.getElementById('imageUploadArea');
const uploadBox = document.getElementById('uploadBox');
const referenceImage = document.getElementById('referenceImage');
const imageGrid = document.getElementById('imageGrid');
const imageCounter = document.getElementById('imageCounter');

// Analysis elements
const analysisResult = document.getElementById('analysisResult');
const analysisContent = document.getElementById('analysisContent');

// History elements
const historySection = document.getElementById('historySection');
const historyContainer = document.getElementById('historyContainer');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');

// Style action elements
const selectAllStyles = document.getElementById('selectAllStyles');
const clearAllStyles = document.getElementById('clearAllStyles');

// State
const MAX_IMAGES = 5;
let imageDataList = []; // [{ base64, mimeType, previewUrl }]
let analysisResults = []; // [{ analysis object }]
let currentMode = 'generate'; // 'generate' | 'refine'
let lastGeneratedPrompts = []; // Store last results for regeneration context

// ========================================
// Toast Notification System
// ========================================

function showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    toast.innerHTML = `
        <span class="toast-icon">${icons[type] || icons.info}</span>
        <span class="toast-message">${message}</span>
    `;

    container.appendChild(toast);

    // Trigger entrance animation
    requestAnimationFrame(() => toast.classList.add('toast-visible'));

    // Auto remove
    setTimeout(() => {
        toast.classList.remove('toast-visible');
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// ========================================
// Character Counter
// ========================================

ideaInput.addEventListener('input', () => {
    const len = ideaInput.value.length;
    const words = ideaInput.value.trim() ? ideaInput.value.trim().split(/\s+/).length : 0;
    charCounter.textContent = `${len} chars · ${words} words`;
});

// ========================================
// Mode Switching
// ========================================

modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        const mode = tab.dataset.mode;
        if (mode === currentMode) return;

        currentMode = mode;

        // Update active tab
        modeTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        // Update UI based on mode
        updateModeUI();
    });
});

function updateModeUI() {
    const referenceSection = document.querySelector('.reference-section');

    if (currentMode === 'refine') {
        inputLabel.textContent = 'Paste your prompt to refine';
        ideaInput.placeholder = 'A girl standing in a flower field at sunset, wearing a white dress...';
        btnText.textContent = 'Refine Prompt';

        // Hide reference image section in refine mode
        if (referenceSection) referenceSection.style.display = 'none';
    } else {
        inputLabel.textContent = 'Describe your idea';
        ideaInput.placeholder = 'A model wearing a red silk dress in a garden at golden hour...';
        btnText.textContent = 'Generate Prompts';

        // Show reference image section in generate mode
        if (referenceSection) referenceSection.style.display = '';
    }
}

// ========================================
// Style Selection
// ========================================

styleChips.forEach(chip => {
    chip.addEventListener('click', (e) => {
        e.preventDefault();
        chip.classList.toggle('selected');
        chip.querySelector('input').checked = chip.classList.contains('selected');
    });
});

// Select All / Clear
selectAllStyles.addEventListener('click', () => {
    styleChips.forEach(chip => {
        chip.classList.add('selected');
        chip.querySelector('input').checked = true;
    });
    showToast('All styles selected', 'info', 1500);
});

clearAllStyles.addEventListener('click', () => {
    styleChips.forEach(chip => {
        chip.classList.remove('selected');
        chip.querySelector('input').checked = false;
    });
    showToast('All styles cleared', 'info', 1500);
});

function getSelectedStyles() {
    const selected = [];
    styleChips.forEach(chip => {
        if (chip.classList.contains('selected')) {
            selected.push(chip.dataset.style);
        }
    });
    return selected;
}

// ========================================
// Image Upload Handling
// ========================================

hasReference.addEventListener('change', () => {
    if (imageUploadArea) {
        imageUploadArea.style.display = hasReference.checked ? 'block' : 'none';
    }
    if (!hasReference.checked) {
        clearAllImages();
    }
});

if (uploadBox) {
    uploadBox.addEventListener('click', () => referenceImage.click());

    uploadBox.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadBox.classList.add('dragover');
    });

    uploadBox.addEventListener('dragleave', () => {
        uploadBox.classList.remove('dragover');
    });

    uploadBox.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
        const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
        handleMultipleImages(files);
    });
}

if (referenceImage) {
    referenceImage.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        if (files.length > 0) {
            handleMultipleImages(files);
        }
        referenceImage.value = ''; // Reset so change fires again
    });
}

function handleMultipleImages(files) {
    const slotsAvailable = MAX_IMAGES - imageDataList.length;
    const filesToAdd = files.slice(0, slotsAvailable);

    if (files.length > slotsAvailable && slotsAvailable > 0) {
        showToast(`Only ${slotsAvailable} slot(s) remaining`, 'warning');
    } else if (slotsAvailable === 0) {
        showToast(`Max ${MAX_IMAGES} images reached`, 'warning');
        return;
    }

    filesToAdd.forEach(file => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;
            const base64 = dataUrl.split(',')[1];
            const entry = {
                base64,
                mimeType: file.type,
                previewUrl: dataUrl
            };
            imageDataList.push(entry);
            renderImageGrid();
            // Auto-analyze each new image
            analyzeImage(imageDataList.length - 1);
        };
        reader.readAsDataURL(file);
    });
}

function clearAllImages() {
    imageDataList = [];
    analysisResults = [];
    renderImageGrid();
    if (analysisResult) {
        analysisResult.style.display = 'none';
    }
    referenceImage.value = '';
}

function removeImage(index) {
    imageDataList.splice(index, 1);
    analysisResults.splice(index, 1);
    renderImageGrid();
    updateAnalysisDisplay();
}

function renderImageGrid() {
    if (!imageGrid) return;

    imageGrid.innerHTML = imageDataList.map((img, i) => `
        <div class="image-thumb">
            <img src="${img.previewUrl}" alt="Reference ${i + 1}">
            <button class="remove-thumb-btn" onclick="removeImage(${i})" title="Remove">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        </div>
    `).join('');

    // Show/hide upload box based on capacity
    if (uploadBox) {
        uploadBox.style.display = imageDataList.length >= MAX_IMAGES ? 'none' : 'flex';
    }

    // Update counter
    if (imageCounter) {
        if (imageDataList.length > 0) {
            imageCounter.textContent = `${imageDataList.length}/${MAX_IMAGES} images`;
        } else {
            imageCounter.textContent = '';
        }
    }
}

// ========================================
// Image Analysis
// ========================================

async function analyzeImage(index) {
    const imgData = imageDataList[index];
    if (!imgData) return;

    // Show loading
    if (analysisResult) {
        analysisResult.style.display = 'block';
        analysisResult.className = 'analysis-result loading';
        analysisContent.innerHTML = `
            <div class="analysis-loading">
                <span class="analysis-spinner">🔍</span>
                <span>Analyzing image ${index + 1}/${imageDataList.length}...</span>
            </div>
        `;
    }

    try {
        const gemini = new GeminiAPI();
        const analysis = await gemini.analyzeImage(imgData.base64, imgData.mimeType);
        analysisResults[index] = analysis;
        updateAnalysisDisplay();
        showToast(`Image ${index + 1} analyzed`, 'success', 2000);
    } catch (error) {
        console.error(`Image ${index + 1} analysis failed:`, error);
        analysisResults[index] = null;
        updateAnalysisDisplay();
        showToast(`Image ${index + 1} analysis failed`, 'error');
    }
}

async function analyzeAllImages() {
    for (let i = 0; i < imageDataList.length; i++) {
        if (!analysisResults[i]) {
            await analyzeImage(i);
        }
    }
}

function updateAnalysisDisplay() {
    if (!analysisResult || !analysisContent) return;

    const validAnalyses = analysisResults.filter(a => a != null);

    if (validAnalyses.length === 0) {
        analysisResult.style.display = 'none';
        return;
    }

    analysisResult.style.display = 'block';
    analysisResult.className = 'analysis-result success';

    const htmlParts = validAnalyses.map((analysis, i) => {
        const icon = CATEGORY_ICONS[analysis.category] || '🔍';
        const colorsHTML = analysis.colors && analysis.colors.length > 0
            ? `<div class="analysis-colors">${analysis.colors.map(c => `<span class="color-tag">${escapeHTML(c)}</span>`).join('')}</div>`
            : '';
        return `
            <div class="analysis-item">
                <div class="analysis-header">
                    <span class="analysis-icon">${icon}</span>
                    <div class="analysis-info">
                        <span class="analysis-category">${escapeHTML(analysis.category.charAt(0).toUpperCase() + analysis.category.slice(1))}</span>
                    </div>
                </div>
                <p class="analysis-description">${escapeHTML(analysis.description)}</p>
                ${colorsHTML}
            </div>
        `;
    });

    analysisContent.innerHTML = htmlParts.join('');
}

// ========================================
// Prompt Generation (AI-Powered)
// ========================================

async function generatePrompts() {
    const idea = ideaInput.value.trim();

    if (!idea) {
        showToast('Please enter your idea first!', 'warning');
        ideaInput.focus();
        return;
    }

    const selectedStyles = getSelectedStyles();

    if (selectedStyles.length === 0) {
        showToast('Please select at least one style!', 'warning');
        return;
    }

    const useReference = hasReference.checked;

    // Show loading state
    generateBtn.disabled = true;
    btnText.textContent = 'Generating with AI...';

    // Clear previous output
    outputContainer.innerHTML = '';
    outputSection.classList.add('visible');

    // If reference images exist but not all analyzed, analyze them first
    let combinedAnalysis = null;
    if (useReference && imageDataList.length > 0) {
        const unanalyzed = imageDataList.some((_, i) => !analysisResults[i]);
        if (unanalyzed) {
            btnText.textContent = 'Analyzing reference images...';
            await analyzeAllImages();
            btnText.textContent = 'Generating with AI...';
        }

        // Combine all valid analyses into one merged analysis
        const validAnalyses = analysisResults.filter(a => a != null);
        if (validAnalyses.length > 0) {
            combinedAnalysis = {
                category: validAnalyses[0].category,
                layer: validAnalyses[0].layer,
                description: validAnalyses.map((a, i) => `[Image ${i + 1}] ${a.description}`).join(' | '),
                colors: [...new Set(validAnalyses.flatMap(a => a.colors || []))],
                materials: [...new Set(validAnalyses.flatMap(a => a.materials || []))],
                keywords: validAnalyses.map(a => a.keywords).filter(Boolean).join(', ')
            };
        }
    }

    // Show loading cards
    selectedStyles.forEach(style => {
        const loadingCard = createLoadingCard(STYLE_LABELS[style]);
        outputContainer.appendChild(loadingCard);
    });

    // Scroll to output
    outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Initialize Gemini API
    const gemini = new GeminiAPI();

    // Generate prompts for each style (pass combined analysis if available)
    const generatedResults = [];
    for (let i = 0; i < selectedStyles.length; i++) {
        const style = selectedStyles[i];

        try {
            const prompt = await gemini.generatePrompt(idea, [style], useReference, combinedAnalysis);
            const generatedText = prompt[style];
            generatedResults.push({ style, label: STYLE_LABELS[style], text: generatedText, idea, isRefine: false });

            // Replace loading card with result
            const cards = outputContainer.querySelectorAll('.prompt-card');
            cards[i].outerHTML = createPromptCardHTML(STYLE_LABELS[style], generatedText, false, style, idea);
        } catch (error) {
            const errorText = `Error: ${error.message}`;
            generatedResults.push({ style, label: STYLE_LABELS[style], text: errorText, idea, isRefine: false });

            const cards = outputContainer.querySelectorAll('.prompt-card');
            cards[i].outerHTML = createPromptCardHTML(STYLE_LABELS[style], errorText, false, style, idea);
        }
    }

    // Save to history
    saveToHistory(generatedResults);

    // Reset button
    generateBtn.disabled = false;
    btnText.textContent = 'Generate Prompts';
    showToast(`${selectedStyles.length} prompt(s) generated!`, 'success');
}

// ========================================
// Prompt Refinement (AI-Powered)
// ========================================

async function refinePrompts() {
    const rawPrompt = ideaInput.value.trim();

    if (!rawPrompt) {
        showToast('Please paste your prompt to refine!', 'warning');
        ideaInput.focus();
        return;
    }

    const selectedStyles = getSelectedStyles();

    if (selectedStyles.length === 0) {
        showToast('Please select at least one target style!', 'warning');
        return;
    }

    // Show loading state
    generateBtn.disabled = true;
    btnText.textContent = 'Refining with AI...';

    // Clear previous output
    outputContainer.innerHTML = '';
    outputSection.classList.add('visible');

    // Show loading cards
    selectedStyles.forEach(style => {
        const loadingCard = createLoadingCard(STYLE_LABELS[style], true);
        outputContainer.appendChild(loadingCard);
    });

    // Scroll to output
    outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Initialize Gemini API
    const gemini = new GeminiAPI();

    // Refine prompt for each style
    const refinedResults = [];
    for (let i = 0; i < selectedStyles.length; i++) {
        const style = selectedStyles[i];

        try {
            const result = await gemini.refinePrompt(rawPrompt, [style]);
            const refinedText = result[style];
            refinedResults.push({ style, label: STYLE_LABELS[style], text: refinedText, idea: rawPrompt, isRefine: true });

            // Replace loading card with result
            const cards = outputContainer.querySelectorAll('.prompt-card');
            cards[i].outerHTML = createPromptCardHTML(STYLE_LABELS[style], refinedText, true, style, rawPrompt);
        } catch (error) {
            const errorText = `Error: ${error.message}`;
            refinedResults.push({ style, label: STYLE_LABELS[style], text: errorText, idea: rawPrompt, isRefine: true });

            const cards = outputContainer.querySelectorAll('.prompt-card');
            cards[i].outerHTML = createPromptCardHTML(STYLE_LABELS[style], errorText, true, style, rawPrompt);
        }
    }

    // Save to history
    saveToHistory(refinedResults);

    // Reset button
    generateBtn.disabled = false;
    btnText.textContent = 'Refine Prompt';
    showToast(`${selectedStyles.length} prompt(s) refined!`, 'success');
}

// ========================================
// Regenerate Single Prompt
// ========================================

async function regeneratePrompt(button, styleKey, originalIdea, isRefine) {
    const card = button.closest('.prompt-card');
    const promptText = card.querySelector('.prompt-text');
    const regenBtn = button;

    // Show loading state
    regenBtn.disabled = true;
    regenBtn.textContent = '⏳';
    promptText.style.opacity = '0.4';
    promptText.textContent = isRefine ? 'Refining...' : 'Regenerating...';

    try {
        const gemini = new GeminiAPI();
        let newText;

        if (isRefine) {
            const result = await gemini.refinePrompt(originalIdea, [styleKey]);
            newText = result[styleKey];
        } else {
            const useReference = hasReference.checked;
            const result = await gemini.generatePrompt(originalIdea, [styleKey], useReference, null);
            newText = result[styleKey];
        }

        // Update card content
        card.outerHTML = createPromptCardHTML(STYLE_LABELS[styleKey], newText, isRefine, styleKey, originalIdea);
        showToast('Prompt regenerated!', 'success', 2000);
    } catch (error) {
        promptText.textContent = `Error: ${error.message}`;
        promptText.style.opacity = '1';
        regenBtn.disabled = false;
        regenBtn.textContent = '🔄';
        showToast('Regeneration failed', 'error');
    }
}

// ========================================
// UI Components
// ========================================

function createLoadingCard(styleLabel, isRefine = false) {
    const card = document.createElement('div');
    card.className = 'prompt-card loading';

    card.innerHTML = `
        <div class="prompt-card-header">
            <span class="prompt-style-tag">${isRefine ? '✏️ ' : ''}${styleLabel}</span>
            <div class="prompt-meta">
                <div class="skeleton-loader"></div>
            </div>
        </div>
        <div class="skeleton-text">
            <div class="skeleton-line" style="width: 100%"></div>
            <div class="skeleton-line" style="width: 95%"></div>
            <div class="skeleton-line" style="width: 88%"></div>
            <div class="skeleton-line" style="width: 70%"></div>
        </div>
    `;

    return card;
}

function createPromptCardHTML(styleLabel, promptText, isRefine = false, styleKey = '', originalIdea = '') {
    const wordCount = promptText.split(/\s+/).length;
    const badge = isRefine ? '<span class="refine-badge">REFINED</span>' : '';
    const safeIdea = escapeHTML(originalIdea);
    const safeText = escapeHTML(promptText);
    const safeStyleKey = escapeHTML(styleKey);

    return `
        <div class="prompt-card${isRefine ? ' refined' : ''}" data-style="${safeStyleKey}" data-idea="${safeIdea}" data-refine="${isRefine}">
            <div class="prompt-card-header">
                <div class="prompt-style-wrapper">
                    <span class="prompt-style-tag">${escapeHTML(styleLabel)}</span>
                    ${badge}
                </div>
                <div class="prompt-meta">
                    <span class="word-count">${wordCount} words</span>
                    <button class="regen-btn" title="Regenerate">🔄</button>
                    <button class="copy-btn">📋 Copy</button>
                </div>
            </div>
            <p class="prompt-text">${safeText}</p>
        </div>
    `;
}

// ========================================
// Copy Functions
// ========================================

// Delegated event listeners for prompt cards (no inline onclick)
document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('.prompt-card .copy-btn');
    const regenBtn = e.target.closest('.prompt-card .regen-btn');

    if (copyBtn) {
        const card = copyBtn.closest('.prompt-card');
        const text = card.querySelector('.prompt-text').textContent;
        navigator.clipboard.writeText(text).then(() => {
            copyBtn.textContent = '✅ Copied!';
            copyBtn.classList.add('copied');
            showToast('Prompt copied to clipboard', 'success', 1500);
            setTimeout(() => {
                copyBtn.textContent = '📋 Copy';
                copyBtn.classList.remove('copied');
            }, 2000);
        });
    }

    if (regenBtn) {
        const card = regenBtn.closest('.prompt-card');
        const styleKey = card.dataset.style;
        const originalIdea = card.dataset.idea;
        const isRefine = card.dataset.refine === 'true';
        regeneratePrompt(regenBtn, styleKey, originalIdea, isRefine);
    }

    // History copy button
    const histCopyBtn = e.target.closest('.history-prompt .copy-btn');
    if (histCopyBtn) {
        const histPrompt = histCopyBtn.closest('.history-prompt');
        const text = histPrompt.querySelector('.history-prompt-text').textContent;
        navigator.clipboard.writeText(text).then(() => {
            histCopyBtn.textContent = '✅';
            showToast('Copied from history', 'success', 1500);
            setTimeout(() => { histCopyBtn.textContent = '📋 Copy'; }, 2000);
        });
    }
});

// Legacy function kept for compatibility
function copyPrompt(button) {
    // Now handled by delegated event listener above
}

function copyAllPrompts() {
    const prompts = [];
    document.querySelectorAll('#outputContainer .prompt-card').forEach(card => {
        const style = card.querySelector('.prompt-style-tag').textContent;
        const text = card.querySelector('.prompt-text').textContent;
        prompts.push(`${style}\n${text}`);
    });

    if (prompts.length === 0) {
        showToast('No prompts to copy', 'warning');
        return;
    }

    const allText = prompts.join('\n\n---\n\n');

    navigator.clipboard.writeText(allText).then(() => {
        showToast(`${prompts.length} prompt(s) copied!`, 'success');
    });
}

// ========================================
// Export Function
// ========================================

function exportPrompts() {
    const prompts = [];
    document.querySelectorAll('#outputContainer .prompt-card').forEach(card => {
        const style = card.querySelector('.prompt-style-tag').textContent;
        const text = card.querySelector('.prompt-text').textContent;
        prompts.push(`${style}\n${'='.repeat(40)}\n${text}`);
    });

    if (prompts.length === 0) {
        showToast('No prompts to export', 'warning');
        return;
    }

    const header = `PromptGen AI - Generated Prompts\nDate: ${new Date().toLocaleString()}\n${'='.repeat(50)}\n\n`;
    const content = header + prompts.join('\n\n---\n\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `promptgen-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);

    showToast('Prompts exported!', 'success');
}

// ========================================
// Prompt History (localStorage)
// ========================================

const HISTORY_KEY = 'promptgen_history';
const MAX_HISTORY = 50;

function getHistory() {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    } catch {
        return [];
    }
}

function saveToHistory(results) {
    const history = getHistory();
    const entry = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        mode: currentMode,
        idea: ideaInput.value.trim(),
        prompts: results.map(r => ({
            style: r.style,
            label: r.label,
            text: r.text
        }))
    };
    history.unshift(entry);
    // Keep only the latest entries
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    renderHistory();
}

function renderHistory() {
    const history = getHistory();

    if (history.length === 0) {
        historySection.style.display = 'none';
        return;
    }

    historySection.style.display = 'block';
    historyContainer.innerHTML = history.map(entry => {
        const time = new Date(entry.timestamp).toLocaleString();
        const modeIcon = entry.mode === 'refine' ? '✏️' : '⚡';
        const promptsHTML = entry.prompts.map(p => `
            <div class="history-prompt">
                <span class="history-prompt-style">${escapeHTML(p.label)}</span>
                <p class="history-prompt-text">${escapeHTML(p.text)}</p>
                <button class="copy-btn">📋 Copy</button>
            </div>
        `).join('');

        return `
            <div class="history-card">
                <div class="history-card-header">
                    <span class="history-mode">${modeIcon} ${entry.mode === 'refine' ? 'Refined' : 'Generated'}</span>
                    <span class="history-time">${escapeHTML(time)}</span>
                </div>
                <p class="history-idea">"${escapeHTML(entry.idea.substring(0, 100))}${entry.idea.length > 100 ? '...' : ''}"</p>
                <div class="history-prompts">${promptsHTML}</div>
            </div>
        `;
    }).join('');
}

// copyHistoryPrompt is now handled by delegated event listener
function copyHistoryPrompt() { }

function clearHistory() {
    localStorage.removeItem(HISTORY_KEY);
    historySection.style.display = 'none';
    showToast('History cleared', 'info');
}

// ========================================
// Event Listeners
// ========================================

generateBtn.addEventListener('click', () => {
    if (currentMode === 'refine') {
        refinePrompts();
    } else {
        generatePrompts();
    }
});
copyAllBtn.addEventListener('click', copyAllPrompts);
exportBtn.addEventListener('click', exportPrompts);
clearHistoryBtn.addEventListener('click', clearHistory);

// Generate/Refine on Ctrl+Enter
ideaInput.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
        if (currentMode === 'refine') {
            refinePrompts();
        } else {
            generatePrompts();
        }
    }
});

// Load history on startup
renderHistory();

// ========================================
// API Retry UX Listener
// ========================================

window.addEventListener('api-retry', (e) => {
    const { attempt, maxRetries, waitMs } = e.detail;
    showToast(`Rate limited — auto-retrying (${attempt}/${maxRetries})...`, 'warning', waitMs);
});
