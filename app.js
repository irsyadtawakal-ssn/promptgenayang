// ========================================
// PromptGen AI - App Logic v4.0
// With Image Analysis + Gemini AI
// ========================================

// Hardcoded API Key (Testing Only)
const GEMINI_API_KEY = 'AIzaSyC5rpUTWBRrAG_KIFbjovPGg9cezMoUt0g';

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
const hasReference = document.getElementById('hasReference');
const generateBtn = document.getElementById('generateBtn');
const outputSection = document.getElementById('outputSection');
const outputContainer = document.getElementById('outputContainer');
const copyAllBtn = document.getElementById('copyAllBtn');
const styleChips = document.querySelectorAll('.style-chip');

// Image upload elements
const imageUploadArea = document.getElementById('imageUploadArea');
const uploadBox = document.getElementById('uploadBox');
const referenceImage = document.getElementById('referenceImage');
const imageGrid = document.getElementById('imageGrid');
const imageCounter = document.getElementById('imageCounter');

// Analysis elements
const analysisResult = document.getElementById('analysisResult');
const analysisContent = document.getElementById('analysisContent');

// State
const MAX_IMAGES = 5;
let imageDataList = []; // [{ base64, mimeType, previewUrl }]
let analysisResults = []; // [{ analysis object }]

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
        const gemini = new GeminiAPI(GEMINI_API_KEY);
        const analysis = await gemini.analyzeImage(imgData.base64, imgData.mimeType);
        analysisResults[index] = analysis;
        updateAnalysisDisplay();
        console.log(`Image ${index + 1} analysis:`, analysis);
    } catch (error) {
        console.error(`Image ${index + 1} analysis failed:`, error);
        analysisResults[index] = null;
        updateAnalysisDisplay();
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
            ? `<div class="analysis-colors">${analysis.colors.map(c => `<span class="color-tag">${c}</span>`).join('')}</div>`
            : '';
        return `
            <div class="analysis-item">
                <div class="analysis-header">
                    <span class="analysis-icon">${icon}</span>
                    <div class="analysis-info">
                        <span class="analysis-category">${analysis.category.charAt(0).toUpperCase() + analysis.category.slice(1)}</span>
                    </div>
                </div>
                <p class="analysis-description">${analysis.description}</p>
                ${colorsHTML}
            </div>
        `;
    });

    analysisContent.innerHTML = htmlParts.join('');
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
// Prompt Generation (AI-Powered)
// ========================================

async function generatePrompts() {
    const idea = ideaInput.value.trim();

    if (!idea) {
        alert('Please enter your idea first!');
        ideaInput.focus();
        return;
    }

    const selectedStyles = getSelectedStyles();

    if (selectedStyles.length === 0) {
        alert('Please select at least one style!');
        return;
    }

    const useReference = hasReference.checked;

    // Show loading state
    generateBtn.disabled = true;
    generateBtn.innerHTML = '<span class="btn-icon">⏳</span> Generating with AI...';

    // Clear previous output
    outputContainer.innerHTML = '';
    outputSection.classList.add('visible');

    // If reference images exist but not all analyzed, analyze them first
    let combinedAnalysis = null;
    if (useReference && imageDataList.length > 0) {
        const unanalyzed = imageDataList.some((_, i) => !analysisResults[i]);
        if (unanalyzed) {
            generateBtn.innerHTML = '<span class="btn-icon">🔍</span> Analyzing reference images...';
            await analyzeAllImages();
            generateBtn.innerHTML = '<span class="btn-icon">⏳</span> Generating with AI...';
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
    const gemini = new GeminiAPI(GEMINI_API_KEY);

    // Generate prompts for each style (pass combined analysis if available)
    for (let i = 0; i < selectedStyles.length; i++) {
        const style = selectedStyles[i];

        try {
            const prompt = await gemini.generatePrompt(idea, [style], useReference, combinedAnalysis);
            const generatedText = prompt[style];

            // Replace loading card with result
            const cards = outputContainer.querySelectorAll('.prompt-card');
            cards[i].outerHTML = createPromptCardHTML(STYLE_LABELS[style], generatedText);
        } catch (error) {
            const cards = outputContainer.querySelectorAll('.prompt-card');
            cards[i].outerHTML = createPromptCardHTML(STYLE_LABELS[style], `Error: ${error.message}`);
        }
    }

    // Reset button
    generateBtn.disabled = false;
    generateBtn.innerHTML = '<span class="btn-icon">✨</span> Generate Prompts';
}

// ========================================
// UI Components
// ========================================

function createLoadingCard(styleLabel) {
    const card = document.createElement('div');
    card.className = 'prompt-card loading';

    card.innerHTML = `
        <div class="prompt-card-header">
            <span class="prompt-style-tag">${styleLabel}</span>
            <div class="prompt-meta">
                <span class="loading-spinner">⏳</span>
            </div>
        </div>
        <p class="prompt-text loading-text">Generating with Gemini AI...</p>
    `;

    return card;
}

function createPromptCardHTML(styleLabel, promptText) {
    const wordCount = promptText.split(/\s+/).length;

    return `
        <div class="prompt-card">
            <div class="prompt-card-header">
                <span class="prompt-style-tag">${styleLabel}</span>
                <div class="prompt-meta">
                    <span class="word-count">${wordCount} words</span>
                    <button class="copy-btn" onclick="copyPrompt(this)">📋 Copy</button>
                </div>
            </div>
            <p class="prompt-text">${promptText}</p>
        </div>
    `;
}

// ========================================
// Copy Functions
// ========================================

function copyPrompt(button) {
    const card = button.closest('.prompt-card');
    const text = card.querySelector('.prompt-text').textContent;

    navigator.clipboard.writeText(text).then(() => {
        button.textContent = '✅ Copied!';
        button.classList.add('copied');

        setTimeout(() => {
            button.textContent = '📋 Copy';
            button.classList.remove('copied');
        }, 2000);
    });
}

function copyAllPrompts() {
    const prompts = [];
    document.querySelectorAll('.prompt-card').forEach(card => {
        const style = card.querySelector('.prompt-style-tag').textContent;
        const text = card.querySelector('.prompt-text').textContent;
        prompts.push(`${style}\n${text}`);
    });

    const allText = prompts.join('\n\n---\n\n');

    navigator.clipboard.writeText(allText).then(() => {
        copyAllBtn.textContent = '✅ Copied All!';

        setTimeout(() => {
            copyAllBtn.textContent = '📋 Copy All';
        }, 2000);
    });
}

// ========================================
// Event Listeners
// ========================================

generateBtn.addEventListener('click', generatePrompts);
copyAllBtn.addEventListener('click', copyAllPrompts);

// Generate on Ctrl+Enter
ideaInput.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
        generatePrompts();
    }
});
