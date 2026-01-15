/**
 * DogWonder App Logic
 * Handles API interactions, UI state, and LocalStorage persistence.
 */

// STATE MANAGEMENT
const state = {
    currentImage: null,
    currentBreedLabel: '',
    breedsMap: {}, // Stores breed -> sub-breeds mapping
    history: JSON.parse(localStorage.getItem('dogHistory')) || [],
    theme: localStorage.getItem('theme') || 'light'
};

// DOM ELEMENTS
const elements = {
    themeToggle: document.getElementById('theme-toggle'),
    breedSelect: document.getElementById('breed-select'),
    subBreedSelect: document.getElementById('sub-breed-select'),
    subBreedContainer: document.getElementById('sub-breed-container'),
    newDogBtn: document.getElementById('new-dog-btn'),
    dogImage: document.getElementById('dog-image'),
    loader: document.getElementById('loader'),
    errorMsg: document.getElementById('error-msg'),
    breedNameDisplay: document.getElementById('breed-name-display'),
    downloadBtn: document.getElementById('download-btn'),
    shareBtn: document.getElementById('share-btn'),
    likeBtn: document.getElementById('like-btn'),
    historyContainer: document.getElementById('history-container')
};

// INITIALIZATION
const init = async () => {
    applyTheme(state.theme);
    renderHistory();
    
    try {
        await fetchBreedsList();
    } catch (error) {
        console.error("Failed to load breeds", error);
    }

    // Load last saved image or fetch new
    const savedLastImage = localStorage.getItem('lastDogImage');
    const savedLastBreed = localStorage.getItem('lastDogBreed');
    
    if (savedLastImage) {
        loadImage(savedLastImage, savedLastBreed || 'Chien retrouvé');
    } else {
        fetchDog();
    }

    setupEventListeners();
};

// THEME HANDLING
const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    elements.themeToggle.innerHTML = theme === 'dark' 
        ? '<i class="fa-solid fa-sun_bright"></i>' // Using standard fa-sun if fa-sun-bright unavailable
        : '<i class="fa-solid fa-moon"></i>';
    
    // Fix icon if specific one missing, generic logic:
    if(theme === 'dark') elements.themeToggle.querySelector('i').className = 'fa-solid fa-sun';
};

const toggleTheme = () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', state.theme);
    applyTheme(state.theme);
};

// API INTERACTIONS
const fetchBreedsList = async () => {
    const response = await fetch('https://dog.ceo/api/breeds/list/all');
    const data = await response.json();
    
    if (data.status === 'success') {
        state.breedsMap = data.message;
        populateBreedSelect();
    }
};

const fetchDog = async () => {
    showLoader(true);
    elements.errorMsg.classList.add('hidden');
    elements.dogImage.classList.add('hidden');

    const breed = elements.breedSelect.value;
    const subBreed = elements.subBreedSelect.value;
    
    let url = 'https://dog.ceo/api/breeds/image/random';
    
    if (breed !== 'all') {
        if (subBreed !== 'all' && !elements.subBreedContainer.classList.contains('hidden')) {
            url = `https://dog.ceo/api/breed/${breed}/${subBreed}/images/random`;
        } else {
            url = `https://dog.ceo/api/breed/${breed}/images/random`;
        }
    }

    try {
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.status === 'success') {
            // Determine display name
            let displayName = breed === 'all' ? extractBreedFromUrl(data.message) : breed;
            if (subBreed !== 'all' && breed !== 'all') displayName = `${subBreed} ${displayName}`;
            
            // Format name (capitalize)
            displayName = displayName.split(' ').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');

            loadImage(data.message, displayName);
            addToHistory(data.message, displayName);
            saveLastImage(data.message, displayName);
        } else {
            throw new Error('API Message: ' + data.message);
        }
    } catch (error) {
        console.error(error);
        showLoader(false);
        elements.errorMsg.classList.remove('hidden');
    }
};

// UI HELPERS
const populateBreedSelect = () => {
    // Clear existing except first
    while(elements.breedSelect.options.length > 1) {
        elements.breedSelect.remove(1);
    }

    Object.keys(state.breedsMap).forEach(breed => {
        const option = document.createElement('option');
        option.value = breed;
        option.textContent = breed.charAt(0).toUpperCase() + breed.slice(1);
        elements.breedSelect.appendChild(option);
    });
};

const updateSubBreedSelect = () => {
    const selectedBreed = elements.breedSelect.value;
    const subBreeds = state.breedsMap[selectedBreed];
    
    elements.subBreedSelect.innerHTML = '<option value="all">Toutes les sous-races</option>'; // Reset
    
    if (selectedBreed !== 'all' && subBreeds && subBreeds.length > 0) {
        subBreeds.forEach(sub => {
            const option = document.createElement('option');
            option.value = sub;
            option.textContent = sub.charAt(0).toUpperCase() + sub.slice(1);
            elements.subBreedSelect.appendChild(option);
        });
        elements.subBreedContainer.classList.remove('hidden');
    } else {
        elements.subBreedContainer.classList.add('hidden');
        elements.subBreedSelect.value = 'all';
    }
};

const loadImage = (url, label) => {
    state.currentImage = url;
    state.currentBreedLabel = label;
    
    showLoader(true);
    elements.errorMsg.classList.add('hidden');
    
    // Create a temporary image object to preload
    const tempImg = new Image();
    tempImg.src = url;
    tempImg.onload = () => {
        elements.dogImage.src = url;
        elements.breedNameDisplay.textContent = label;
        
        showLoader(false);
        elements.dogImage.classList.remove('hidden');
        elements.dogImage.classList.add('loaded');
        
        // Reset animation class for re-trigger (optional technique, but simple remove/add loaded works for simple transitions)
        // Better: Wait a tick
        requestAnimationFrame(() => {
             elements.dogImage.classList.add('loaded');
        });
    };
    tempImg.onerror = () => {
        showLoader(false);
        elements.errorMsg.classList.remove('hidden');
    };
};

const showLoader = (show) => {
    if (show) {
        elements.loader.classList.remove('hidden');
        elements.dogImage.classList.remove('loaded'); // Prepare for entry animation
        elements.dogImage.style.opacity = '0';
    } else {
        elements.loader.classList.add('hidden');
        elements.dogImage.style.opacity = ''; // Let CSS handle loaded class
    }
};

const extractBreedFromUrl = (url) => {
    // url pattern: https://images.dog.ceo/breeds/breedname-subbreed/image.jpg
    try {
        const part = url.split('/breeds/')[1].split('/')[0];
        // Clean up dashes (usually breed-subbreed)
        return part.replace('-', ' ');
    } catch (e) {
        return 'Chien Mystère';
    }
};

// HISTORY & STORAGE
const addToHistory = (url, label) => {
    // Prevent duplicates at the top of the stack
    if (state.history.length > 0 && state.history[0].url === url) return;

    state.history.unshift({ url, label });
    if (state.history.length > 6) {
        state.history.pop();
    }
    
    localStorage.setItem('dogHistory', JSON.stringify(state.history));
    renderHistory();
};

const saveLastImage = (url, label) => {
    localStorage.setItem('lastDogImage', url);
    localStorage.setItem('lastDogBreed', label);
};

const renderHistory = () => {
    elements.historyContainer.innerHTML = '';
    state.history.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `<img src="${item.url}" alt="${item.label}" loading="lazy">`;
        div.onclick = () => {
            loadImage(item.url, item.label);
            saveLastImage(item.url, item.label);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        elements.historyContainer.appendChild(div);
    });
};

// UTILITIES
const downloadImage = async () => {
    if (!state.currentImage) return;
    
    try {
        const response = await fetch(state.currentImage);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `dog-wonder-${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        
        // Visual Feedback
        showTooltip(elements.downloadBtn, "Téléchargé !");
    } catch (e) {
        showTooltip(elements.downloadBtn, "Erreur...");
    }
};

const shareImage = () => {
    if (!state.currentImage) return;
    navigator.clipboard.writeText(state.currentImage).then(() => {
        showTooltip(elements.shareBtn, "Lien copié !");
    });
};

const showTooltip = (btn, text) => {
    const original = btn.getAttribute('data-tooltip');
    btn.setAttribute('data-tooltip', text);
    setTimeout(() => {
        btn.setAttribute('data-tooltip', original);
    }, 2000);
};

// EVENT LISTENERS
const setupEventListeners = () => {
    elements.newDogBtn.addEventListener('click', fetchDog);
    elements.breedSelect.addEventListener('change', () => {
        updateSubBreedSelect();
        // Optional: Auto fetch when breed changes? 
        // User might want to browse sub-breeds first. Let's not auto-fetch immediately unless desired.
        // But usually interactive apps update immediately. Let's do it.
        fetchDog();
    });
    
    elements.subBreedSelect.addEventListener('change', fetchDog);
    
    elements.themeToggle.addEventListener('click', toggleTheme);
    
    elements.downloadBtn.addEventListener('click', downloadImage);
    elements.shareBtn.addEventListener('click', shareImage);
    
    elements.likeBtn.addEventListener('click', () => {
        elements.likeBtn.querySelector('i').classList.toggle('fa-solid'); // It's already solid, let's toggle color
        elements.likeBtn.style.color = elements.likeBtn.style.color ? '' : '#ec4899';
        // Mock functionality
    });
};

// RUN
document.addEventListener('DOMContentLoaded', init);
