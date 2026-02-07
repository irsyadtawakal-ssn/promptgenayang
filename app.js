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
const imagePreview = document.getElementById('imagePreview');
const previewImg = document.getElementById('previewImg');
const removeImageBtn = document.getElementById('removeImageBtn');

// Analysis elements
const analysisResult = document.getElementById('analysisResult');
const analysisContent = document.getElementById('analysisContent');

// State
let currentImageData = null; // { base64, mimeType }
let currentAnalysis = null;

// ========================================
// Image Upload Handling
// ========================================

hasReference.addEventListener('change', () => {
    if (imageUploadArea) {
        imageUploadArea.style.display = hasReference.checked ? 'block' : 'none';
    }
    if (!hasReference.checked) {
        clearImageState();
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
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            handleImageUpload(file);
        }
    });
}

if (referenceImage) {
    referenceImage.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            handleImageUpload(file);
        }
    });
}

if (removeImageBtn) {
    removeImageBtn.addEventListener('click', () => {
        clearImageState();
    });
}

function clearImageState() {
    previewImg.src = '';
    imagePreview.style.display = 'none';
    uploadBox.style.display = 'flex';
    referenceImage.value = '';
    currentImageData = null;
    currentAnalysis = null;
    if (analysisResult) {
        analysisResult.style.display = 'none';
    }
}

function handleImageUpload(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        const dataUrl = e.target.result;
        previewImg.src = dataUrl;
        imagePreview.style.display = 'block';
        uploadBox.style.display = 'none';

        // Store base64 data for API use
        const base64 = dataUrl.split(',')[1];
        currentImageData = {
            base64: base64,
            mimeType: file.type
        };

        // Reset previous analysis
        currentAnalysis = null;
        if (analysisResult) {
            analysisResult.style.display = 'none';
        }

        // Auto-analyze the image
        analyzeUploadedImage();
    };
    reader.readAsDataURL(file);
}

// ========================================
// Image Analysis
// ========================================

async function analyzeUploadedImage() {
    if (!currentImageData) return;

    // Show loading state
    if (analysisResult) {
        analysisResult.style.display = 'block';
        analysisResult.className = 'analysis-result loading';
        analysisContent.innerHTML = `
            <div class="analysis-loading">
                <span class="analysis-spinner">🔍</span>
                <span>Analyzing image with Gemini Vision...</span>
            </div>
        `;
    }

    try {
        const gemini = new GeminiAPI(GEMINI_API_KEY);
        const analysis = await gemini.analyzeImage(currentImageData.base64, currentImageData.mimeType);
        currentAnalysis = analysis;

        // Display analysis result
        displayAnalysis(analysis);
        console.log('Image analysis:', analysis);
    } catch (error) {
        console.error('Image analysis failed:', error);
        if (analysisResult) {
            analysisResult.className = 'analysis-result error';
            analysisContent.innerHTML = `
                <div class="analysis-error">
                    <span>⚠️ Analysis failed: ${error.message}</span>
                    <button class="retry-analysis-btn" onclick="analyzeUploadedImage()">🔄 Retry</button>
                </div>
            `;
        }
    }
}

function displayAnalysis(analysis) {
    if (!analysisResult || !analysisContent) return;

    const icon = CATEGORY_ICONS[analysis.category] || '🔍';
    const layerLabel = LAYER_LABELS[analysis.layer] || analysis.layer;
    const colorsHTML = analysis.colors && analysis.colors.length > 0
        ? `<div class="analysis-colors">${analysis.colors.map(c => `<span class="color-tag">${c}</span>`).join('')}</div>`
        : '';
    const materialsHTML = analysis.materials && analysis.materials.length > 0
        ? `<div class="analysis-materials">${analysis.materials.map(m => `<span class="material-tag">${m}</span>`).join('')}</div>`
        : '';

    analysisResult.className = 'analysis-result success';
    analysisContent.innerHTML = `
        <div class="analysis-header">
            <span class="analysis-icon">${icon}</span>
            <div class="analysis-info">
                <span class="analysis-category">${analysis.category.charAt(0).toUpperCase() + analysis.category.slice(1)} detected</span>
                <span class="analysis-layer">→ ${layerLabel}</span>
            </div>
        </div>
        <p class="analysis-description">${analysis.description}</p>
        ${colorsHTML}
        ${materialsHTML}
    `;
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

    // If reference image is uploaded but not yet analyzed, analyze first
    if (useReference && currentImageData && !currentAnalysis) {
        generateBtn.innerHTML = '<span class="btn-icon">🔍</span> Analyzing reference image...';
        try {
            const gemini = new GeminiAPI(GEMINI_API_KEY);
            currentAnalysis = await gemini.analyzeImage(currentImageData.base64, currentImageData.mimeType);
            displayAnalysis(currentAnalysis);
        } catch (error) {
            console.error('Analysis failed during generation:', error);
            // Continue without analysis
        }
        generateBtn.innerHTML = '<span class="btn-icon">⏳</span> Generating with AI...';
    }

    // Show loading cards
    selectedStyles.forEach(style => {
        const loadingCard = createLoadingCard(STYLE_LABELS[style]);
        outputContainer.appendChild(loadingCard);
    });

    // Scroll to output
    outputSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Initialize Gemini API with hardcoded key
    const gemini = new GeminiAPI(GEMINI_API_KEY);

    // Generate prompts for each style (pass analysis if available)
    for (let i = 0; i < selectedStyles.length; i++) {
        const style = selectedStyles[i];

        try {
            const prompt = await gemini.generatePrompt(idea, [style], useReference, currentAnalysis);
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
