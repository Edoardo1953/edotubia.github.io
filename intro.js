// Supported Currencies and metadata
const currencies = [
    { code: 'EUR', name: 'Euro', symbol: '€', flag: 'eu' },
    { code: 'USD', name: 'Dollaro americano', symbol: '$', flag: 'us' },
    { code: 'HKD', name: 'Dollaro di Hong Kong', symbol: 'HK$', flag: 'hk' },
    { code: 'BRL', name: 'Real brasiliano', symbol: 'R$', flag: 'br' },
    { code: 'GBP', name: 'Lira sterlina', symbol: '£', flag: 'gb' }
];

// App State
let baseCurrency = 'EUR';
let baseAmountStr = '1';
let isInitialState = true;
let ratesCache = {}; // Cache to avoid over-fetching: { baseCode: { targetCode: rate } }

// DOM Elements
const currencyListEl = document.getElementById('currencyList');
const baseCodeEl = document.getElementById('baseCode');
const baseNameEl = document.getElementById('baseName');
const baseAmountDisplayEl = document.getElementById('baseAmountDisplay');
const baseSymbolEl = document.getElementById('baseSymbol');
const baseFlagEl = document.querySelector('.base-row .flag-icon-circle');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    updateBaseCurrencyDisplay();
    await fetchAndRenderRates();
    setupNumpad();
}

function updateBaseCurrencyDisplay() {
    const curr = currencies.find(c => c.code === baseCurrency);
    if (!curr) return;

    baseCodeEl.textContent = curr.code;
    baseNameEl.textContent = curr.name;
    baseSymbolEl.textContent = curr.symbol;
    baseFlagEl.innerHTML = `<span class="fi fi-${curr.flag}"></span>`;
    
    // Format the base amount string appropriately (with commas for decimal)
    let displayStr = baseAmountStr;
    if(displayStr === '') displayStr = '0';
    
    // Add thousands separators to the integer part of the user input
    let parts = displayStr.split(',');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    
    baseAmountDisplayEl.textContent = parts.join(',');
}

async function fetchAndRenderRates() {
    // Determine which targets to fetch
    const targets = currencies.map(c => c.code).filter(c => c !== baseCurrency);
    const targetStr = targets.join(',');

    try {
        const response = await fetch(`https://api.frankfurter.app/latest?from=${baseCurrency}&to=${targetStr}`);
        if(response.ok) {
            const data = await response.json();
            ratesCache[baseCurrency] = data.rates;
            renderCurrencyList();
        } else {
            console.error("API error", response.status);
            currencyListEl.innerHTML = `<li class="loading-state">Errore nel caricamento dei tassi. Riprova più tardi.</li>`;
        }
    } catch (e) {
        console.error("Fetch error", e);
        currencyListEl.innerHTML = `<li class="loading-state">Errore di rete.</li>`;
    }
}

function renderCurrencyList() {
    currencyListEl.innerHTML = '';
    
    const currentRates = ratesCache[baseCurrency] || {};
    
    // Convert baseAmount string (with comma) to proper float
    let baseAmountNum = parseFloat(baseAmountStr.replace(',', '.'));
    if(isNaN(baseAmountNum)) baseAmountNum = 0;

    currencies.forEach(curr => {
        if(curr.code === baseCurrency) return; // Skip base currency in the list

        const rate = currentRates[curr.code] || 0;
        const calculatedAmount = baseAmountNum * rate;

        const li = document.createElement('li');
        li.className = 'currency-row';
        li.dataset.code = curr.code;
        
        li.innerHTML = `
            <div class="curr-left">
                <div class="flag-icon-circle">
                    <span class="fi fi-${curr.flag}"></span>
                </div>
            </div>
            <div class="curr-middle">
                <span class="curr-code">${curr.code}</span>
                <span class="curr-name">${curr.name}</span>
            </div>
            <div class="curr-right">
                <span class="curr-amount">${formatCalculatedAmount(calculatedAmount)}</span>
                <span class="curr-symbol">${curr.symbol}</span>
            </div>
        `;

        li.addEventListener('click', () => {
            setAsBaseCurrency(curr.code);
        });

        currencyListEl.appendChild(li);
    });
}

function formatCalculatedAmount(val) {
    if(val === 0) return '0,0000';
    // Format to 4 decimal places locally with custom separator logic
    const num = Number(val);
    const parts = num.toFixed(4).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return parts.join(',');
}

function setAsBaseCurrency(newCode) {
    if(newCode === baseCurrency) return;
    
    baseCurrency = newCode;
    baseAmountStr = '1'; // Reset amount to 1 when changing base currency (similar to reference app behavior)
    isInitialState = true;
    
    updateBaseCurrencyDisplay();
    // Render immediately with a loader or fetch directly
    currencyListEl.innerHTML = `<li class="loading-state">Aggiornamento... <i class="fa-solid fa-spinner fa-spin"></i></li>`;
    fetchAndRenderRates();
}

// Numpad Logic
function setupNumpad() {
    const keys = document.querySelectorAll('.numpad-grid button[data-key]');
    keys.forEach(btn => {
        btn.addEventListener('click', () => {
            handleNumpadInput(btn.dataset.key);
        });
    });
}

function handleNumpadInput(key) {
    if(key === 'AC') {
        baseAmountStr = '1'; // Reset to 1 (or 0, depending on preference, 1 makes more sense for FX)
        isInitialState = true;
    } 
    else if (key === 'DEL') {
        if(baseAmountStr.length > 1) {
            baseAmountStr = baseAmountStr.slice(0, -1);
            isInitialState = false;
        } else {
            baseAmountStr = '0';
            isInitialState = true;
        }
    }
    else if (key === ',') {
        isInitialState = false;
        if(!baseAmountStr.includes(',')) {
            baseAmountStr += ',';
        }
    }
    else {
        // Number key
        if(isInitialState) {
            baseAmountStr = key; // Overwrite initial 1 on first type
            isInitialState = false;
        } else {
            // Prevent leading zeros unless followed by a comma
            if(baseAmountStr === '0') {
                baseAmountStr = key;
            } else if(baseAmountStr.length < 12) {
                baseAmountStr += key;
            }
        }
    }
    
    updateBaseCurrencyDisplay();
    renderCurrencyList(); // Recalculate and re-render without fetching since we have rates
}
