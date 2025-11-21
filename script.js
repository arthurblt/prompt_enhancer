// --- UI Logic ---

// Collapsible
const toggleConfig = document.getElementById('toggle-config');
const configContent = document.getElementById('config-content');
const iconConfig = document.getElementById('icon-config');

toggleConfig.addEventListener('click', () => {
    configContent.classList.toggle('open');
    if (configContent.classList.contains('open')) {
        iconConfig.classList.replace('ph-caret-down', 'ph-caret-up');
    } else {
        iconConfig.classList.replace('ph-caret-up', 'ph-caret-down');
    }
});

// Sliders
const sliderTone = document.getElementById('slider-tone');
const valTone = document.getElementById('val-tone');
sliderTone.addEventListener('input', (e) => {
    const v = e.target.value;
    // Inverted logic: < 30 = Décontracté, > 70 = Formel
    if (v < 30) valTone.innerText = "Décontracté";
    else if (v > 70) valTone.innerText = "Formel";
    else valTone.innerText = "Neutre";
});

const sliderCreativity = document.getElementById('slider-creativity');
const valCreativity = document.getElementById('val-creativity');
sliderCreativity.addEventListener('input', (e) => {
    valCreativity.innerText = e.target.value + "%";
});

const sliderLength = document.getElementById('slider-length');
const valLength = document.getElementById('val-length');
sliderLength.addEventListener('input', (e) => {
    const v = e.target.value;
    if (v < 20) valLength.innerText = "Concis (Quelques lignes)";
    else if (v < 40) valLength.innerText = "Court (Un paragraphe)";
    else if (v < 60) valLength.innerText = "Moyenne (Standard)";
    else if (v < 80) valLength.innerText = "Long (Une page)";
    else valLength.innerText = "Exhaustif (Plusieurs pages)";
});

// File Upload Logic
const btnAttach = document.getElementById('btn-attach');
const fileInput = document.getElementById('file-input');
const fileInfo = document.getElementById('file-info');
let uploadedFile = null;

btnAttach.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

function handleFile(file) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
        alert("Fichier trop volumineux (Max 4Mo)");
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const base64 = e.target.result.split(',')[1];
        uploadedFile = {
            inlineData: {
                data: base64,
                mimeType: file.type
            }
        };
        fileInfo.style.display = 'inline';
        fileInfo.innerHTML = `<i class="ph ph-check"></i> ${file.name}`;
    };
    reader.readAsDataURL(file);
}

// --- Variables Logic ---
const btnVars = document.getElementById('btn-vars');
const varModal = document.getElementById('var-modal');
const closeVarModal = document.getElementById('close-var-modal');
const btnAddVar = document.getElementById('btn-add-var');
const varList = document.getElementById('var-list');
const inputVarName = document.getElementById('var-name');
const inputVarValue = document.getElementById('var-value');

let variables = {};

btnVars.addEventListener('click', () => varModal.classList.remove('hidden'));
closeVarModal.addEventListener('click', () => varModal.classList.add('hidden'));

btnAddVar.addEventListener('click', () => {
    const name = inputVarName.value.trim().replace('@', '');
    const value = inputVarValue.value.trim();

    if (name && value) {
        variables[name] = value;
        renderVariables();
        inputVarName.value = '';
        inputVarValue.value = '';
    }
});

function renderVariables() {
    varList.innerHTML = '';
    for (const [name, value] of Object.entries(variables)) {
        const item = document.createElement('div');
        item.className = 'var-item';
        item.innerHTML = `
            <span>@${name} = ${value}</span>
            <i class="ph ph-trash var-delete" onclick="deleteVariable('${name}')"></i>
        `;
        varList.appendChild(item);
    }
}

window.deleteVariable = (name) => {
    delete variables[name];
    renderVariables();
};

// --- Multi-Prompt Logic ---
const btnAddPrompt = document.getElementById('btn-add-prompt');
const extraPromptsContainer = document.getElementById('extra-prompts-container');

btnAddPrompt.addEventListener('click', () => {
    const div = document.createElement('div');
    div.className = 'extra-prompt-zone';
    div.innerHTML = `
        <div class="extra-prompt-header">
            <h3 contenteditable="true" spellcheck="false"><i class="ph ph-text-t"></i> Nouveau Prompt</h3>
            <i class="ph ph-trash delete-prompt"></i>
        </div>
        <textarea class="extra-prompt-content" placeholder="Contenu additionnel (Code, Contexte, Exemple...)..."></textarea>
    `;

    div.querySelector('.delete-prompt').addEventListener('click', () => {
        if (confirm('Supprimer cette zone ?')) div.remove();
    });

    extraPromptsContainer.appendChild(div);
});

// --- Core Logic ---

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

// Elements
const modal = document.getElementById('api-modal');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-api-key');

const promptOriginal = document.getElementById('prompt-original');
const btnAnalyze = document.getElementById('btn-analyze');
const loaderAnalyze = document.getElementById('loader-analyze');
const treeContainer = document.getElementById('tree-container');
const iterationControls = document.getElementById('iteration-controls');
const btnRefine = document.getElementById('btn-refine');
const btnCompile = document.getElementById('btn-compile');
const compiledSection = document.getElementById('compiled-section');
const finalPromptDisplay = document.getElementById('final-prompt-display');
const btnExecute = document.getElementById('btn-execute');
const loaderExecute = document.getElementById('loader-execute');
const responseSection = document.getElementById('response-section');
const responseOutput = document.getElementById('response-output');

// API Key Management
function checkApiKey() {
    const key = sessionStorage.getItem('gemini_api_key');
    if (key) modal.style.display = 'none';
    else modal.style.display = 'flex';
}
saveKeyBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    if (key) {
        sessionStorage.setItem('gemini_api_key', key);
        checkApiKey();
    } else alert("Veuillez entrer une clé API valide.");
});
checkApiKey();

// Gemini API Call
async function callGemini(promptText, isJsonMode = false, fileData = null) {
    const apiKey = sessionStorage.getItem('gemini_api_key');
    if (!apiKey) { alert("Clé API manquante."); return null; }

    const parts = [{ text: promptText }];
    if (fileData) parts.push(fileData);

    const payload = {
        contents: [{ parts: parts }]
    };
    if (isJsonMode) payload.generationConfig = { responseMimeType: "application/json" };

    try {
        const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (data.error) throw new Error(data.error.message);
        return data.candidates[0].content.parts[0].text;
    } catch (error) {
        console.error("API Error:", error);
        alert("Erreur Gemini: " + error.message);
        return null;
    }
}

// Analysis
async function analyzePrompt(isRefining = false) {
    const originalText = promptOriginal.value;
    if (!originalText) return alert("Veuillez entrer un prompt initial.");

    // Gather Config
    const config = {
        creativity: sliderCreativity.value,
        tone: valTone.innerText,
        length: valLength.innerText,
        persona: document.getElementById('sel-persona').value,
        format: document.getElementById('sel-format').value,
        level: document.getElementById('sel-level').value,
        options: []
    };
    if (document.getElementById('chk-code').checked) config.options.push("Inclure du code");
    if (document.getElementById('chk-reasoning').checked) config.options.push("Expliquer le raisonnement");
    if (document.getElementById('chk-examples').checked) config.options.push("Donner des exemples");
    if (document.getElementById('chk-sources').checked) config.options.push("Citer les sources");

    let context = "";
    const existingInputs = document.querySelectorAll('.refinement-input');
    if (existingInputs.length > 0) {
        context = "\n\nCLARIFICATIONS PRECEDENTES :\n";
        existingInputs.forEach(input => {
            const question = input.previousElementSibling.innerText;
            const answer = input.value;
            if (answer.trim()) context += `- Q: "${question}" => R: "${answer}"\n`;
        });
    }

    // Inject Variables
    let varContext = "";
    if (Object.keys(variables).length > 0) {
        varContext = "\nVARIABLES DEFINIES PAR L'UTILISATEUR :\n";
        for (const [name, value] of Object.entries(variables)) {
            varContext += `- @${name} = ${value}\n`;
        }
    }

    // Inject Extra Prompts
    let extraContext = "";
    const extraZones = document.querySelectorAll('.extra-prompt-zone');
    extraZones.forEach(zone => {
        const title = zone.querySelector('h3').innerText.trim();
        const content = zone.querySelector('textarea').value.trim();
        if (content) {
            extraContext += `\n[${title.toUpperCase()}] :\n${content}\n`;
        }
    });

    const systemInstruction = `
    Tu es un expert en Prompt Engineering.
    
    DEMANDE UTILISATEUR : "${originalText}"
    
    ${extraContext}

    PREFERENCES UTILISATEUR :
    - Créativité : ${config.creativity}%
    - Ton : ${config.tone}
    - Longueur : ${config.length}
    - Persona : ${config.persona}
    - Format : ${config.format}
    - Niveau : ${config.level}
    - Options : ${config.options.join(', ')}
    
    ${varContext}
    ${context}
    ${uploadedFile ? "(Un fichier a été joint pour le contexte)" : ""}

    TACHE :
    Analyse la demande et les préférences. Identifie les zones d'ombre.
    Génère 6 à 10 questions TRES COURTES et pertinentes pour affiner le prompt et l'aligner parfaitement avec les préférences.
    
    FORMAT DE REPONSE :
    Tableau JSON de chaînes de caractères uniquement. Exemple : ["Question 1 ?", "Question 2 ?"]
`;

    const loader = isRefining ? null : loaderAnalyze;
    if (loader) loader.classList.remove('hidden');
    if (isRefining) btnRefine.innerText = "Analyse...";

    // Pass file only if it exists and we are analyzing (optional, but good for context)
    const result = await callGemini(systemInstruction, true, uploadedFile);

    if (loader) loader.classList.add('hidden');
    if (isRefining) btnRefine.innerHTML = '<i class="ph ph-plus-circle"></i> Affiner davantage';

    if (result) {
        try {
            let jsonStr = result.replace(/```json|```/g, '').trim();
            const questions = JSON.parse(jsonStr);
            if (Array.isArray(questions) && questions.length > 0) {
                createBranches(questions);
                iterationControls.classList.remove('hidden');
                iterationControls.style.display = 'flex';
            } else {
                if (isRefining) alert("L'IA a assez d'infos. Vous pouvez compiler.");
            }
        } catch (e) { console.error(e); alert("Erreur lecture réponse IA."); }
    }
}

function createBranches(questions) {
    const levelDiv = document.createElement('div');
    levelDiv.className = 'tree-level';
    questions.forEach(q => {
        const node = document.createElement('div');
        node.className = 'branch-node';
        node.innerHTML = `<label>${q}</label><textarea class="refinement-input" placeholder="Votre réponse..."></textarea>`;
        levelDiv.appendChild(node);
    });
    treeContainer.appendChild(levelDiv);
    setTimeout(() => levelDiv.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
}

function compileFinalPrompt() {
    // Gather Config again
    const config = {
        tone: valTone.innerText,
        length: valLength.innerText,
        persona: document.getElementById('sel-persona').options[document.getElementById('sel-persona').selectedIndex].text,
        format: document.getElementById('sel-format').options[document.getElementById('sel-format').selectedIndex].text,
        level: document.getElementById('sel-level').options[document.getElementById('sel-level').selectedIndex].text,
        options: []
    };
    if (document.getElementById('chk-code').checked) config.options.push("Inclure des snippets de code");
    if (document.getElementById('chk-reasoning').checked) config.options.push("Détailler le raisonnement étape par étape");
    if (document.getElementById('chk-examples').checked) config.options.push("Fournir des exemples concrets");
    if (document.getElementById('chk-sources').checked) config.options.push("Citer les sources");

    let finalPrompt = `CONTEXTE & OBJECTIF :\n${promptOriginal.value}\n\n`;

    // Inject Extra Prompts
    const extraZones = document.querySelectorAll('.extra-prompt-zone');
    extraZones.forEach(zone => {
        const title = zone.querySelector('h3').innerText.trim();
        const content = zone.querySelector('textarea').value.trim();
        if (content) {
            finalPrompt += `\n[${title.toUpperCase()}] :\n${content}\n`;
        }
    });

    // Inject Variables
    if (Object.keys(variables).length > 0) {
        finalPrompt += `VARIABLES :\n`;
        for (const [name, value] of Object.entries(variables)) {
            finalPrompt += `- @${name} = ${value}\n`;
        }
        finalPrompt += `\n`;
    }

    finalPrompt += `PARAMETRES DE STYLE :\n`;
    finalPrompt += `- Persona : ${config.persona}\n`;
    finalPrompt += `- Ton : ${config.tone}\n`;
    finalPrompt += `- Format de sortie : ${config.format}\n`;
    finalPrompt += `- Niveau de langage : ${config.level}\n`;
    finalPrompt += `- Longueur cible : ${config.length}\n`;
    if (config.options.length) finalPrompt += `- Contraintes : ${config.options.join(', ')}\n`;

    finalPrompt += `\nDETAILS & CLARIFICATIONS :\n`;
    const inputs = document.querySelectorAll('.refinement-input');
    inputs.forEach(input => {
        const val = input.value.trim();
        if (val) finalPrompt += `- ${input.previousElementSibling.innerText} : ${val}\n`;
    });

    if (uploadedFile) finalPrompt += `\n(Fichier joint à prendre en compte)\n`;

    finalPrompt += `\nINSTRUCTION FINALE :\nAgis en tant qu'expert. Exécute la tâche en respectant scrupuleusement le ton, le format et les clarifications ci-dessus.`;

    finalPromptDisplay.textContent = finalPrompt;
    compiledSection.classList.add('active');
    compiledSection.scrollIntoView({ behavior: 'smooth' });
}

async function executePrompt() {
    const promptText = finalPromptDisplay.textContent;
    loaderExecute.classList.remove('hidden');
    btnExecute.disabled = true;
    responseSection.classList.remove('active');
    responseOutput.innerHTML = "";

    const result = await callGemini(promptText, false, uploadedFile);

    loaderExecute.classList.add('hidden');
    btnExecute.disabled = false;

    if (result) {
        responseOutput.innerHTML = marked.parse(result);
        responseSection.classList.add('active');
        responseSection.scrollIntoView({ behavior: 'smooth' });
    }
}

btnAnalyze.addEventListener('click', () => {
    treeContainer.innerHTML = '';
    compiledSection.classList.remove('active');
    responseSection.classList.remove('active');
    iterationControls.classList.add('hidden');
    analyzePrompt(false);
});
btnRefine.addEventListener('click', () => analyzePrompt(true));
btnCompile.addEventListener('click', compileFinalPrompt);
btnExecute.addEventListener('click', executePrompt);
