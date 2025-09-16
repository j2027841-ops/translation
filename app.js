class TranslatorApp {
    constructor() {
        this.isArabicSource = true;
        this.history = JSON.parse(localStorage.getItem('translationHistory') || '[]');
        this.autoTranslateEnabled = false;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadSettings();
        this.renderHistory();
        this.setupAutoTranslate();
    }

    setupEventListeners() {
        const sourceText = document.getElementById('sourceText');
        sourceText.addEventListener('input', () => {
            if (this.autoTranslateEnabled) {
                this.debounceTranslation();
            }
        });

        // Voice input on mobile
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            this.setupVoiceInput();
        }
    }

    setupVoiceInput() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        this.recognition.lang = this.isArabicSource ? 'ar-SA' : 'en-US';
        this.recognition.continuous = false;
        this.recognition.interimResults = false;

        this.recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            document.getElementById('sourceText').value = transcript;
            if (this.autoTranslateEnabled) {
                this.translateText();
            }
        };

        this.recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
        };
    }

    switchLanguages() {
        this.isArabicSource = !this.isArabicSource;
        const sourceLang = document.getElementById('sourceLang');
        const targetLang = document.getElementById('targetLang');
        
        if (this.isArabicSource) {
            sourceLang.innerHTML = '<span>العربية</span><i class="fas fa-exchange-alt"></i>';
            targetLang.innerHTML = '<span>English</span>';
        } else {
            sourceLang.innerHTML = '<span>English</span><i class="fas fa-exchange-alt"></i>';
            targetLang.innerHTML = '<span>العربية</span>';
        }

        // Swap text
        const sourceText = document.getElementById('sourceText');
        const targetText = document.getElementById('targetText');
        const temp = sourceText.value;
        sourceText.value = targetText.textContent === 'الترجمة ستظهر هنا...' ? '' : targetText.textContent;
        targetText.innerHTML = temp ? `<p>${temp}</p>` : '<p class="placeholder">الترجمة ستظهر هنا...</p>';
    }

    async translateText() {
        const sourceText = document.getElementById('sourceText').value.trim();
        if (!sourceText) return;

        this.showLoading(true);

        try {
            // Using Google Translate API (free version)
            const response = await axios.post('https://translate.googleapis.com/translate_a/single', null, {
                params: {
                    client: 'gtx',
                    sl: this.isArabicSource ? 'ar' : 'en',
                    tl: this.isArabicSource ? 'en' : 'ar',
                    dt: 't',
                    q: sourceText
                }
            });

            const translatedText = response.data[0].map(item => item[0]).join('');
            this.displayTranslation(translatedText);
            this.saveToHistory(sourceText, translatedText);
        } catch (error) {
            console.error('Translation error:', error);
            this.displayTranslation('عذراً، حدث خطأ في الترجمة. يرجى المحاولة مرة أخرى.');
        } finally {
            this.showLoading(false);
        }
    }

    displayTranslation(text) {
        const targetText = document.getElementById('targetText');
        targetText.innerHTML = `<p>${text}</p>`;
    }

    saveToHistory(original, translated) {
        if (!document.getElementById('saveHistory').checked) return;

        const historyItem = {
            id: Date.now(),
            original,
            translated,
            fromLang: this.isArabicSource ? 'ar' : 'en',
            toLang: this.isArabicSource ? 'en' : 'ar',
            timestamp: new Date().toISOString()
        };

        this.history.unshift(historyItem);
        if (this.history.length > 50) this.history = this.history.slice(0, 50);
        
        localStorage.setItem('translationHistory', JSON.stringify(this.history));
        this.renderHistory();
    }

    renderHistory() {
        const historyList = document.getElementById('historyList');
        historyList.innerHTML = '';

        this.history.slice(0, 5).forEach(item => {
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            historyItem.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start;">
                    <div style="flex: 1;">
                        <p style="font-size: 14px; color: #666; margin-bottom: 5px;">${item.original}</p>
                        <p style="font-size: 14px; color: #333;">${item.translated}</p>
                    </div>
                    <button onclick="app.deleteHistoryItem(${item.id})" style="background: none; border: none; color: #e53e3e; cursor: pointer;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            historyItem.onclick = (e) => {
                if (e.target.closest('button')) return;
                this.loadFromHistory(item);
            };
            historyList.appendChild(historyItem);
        });
    }

    loadFromHistory(item) {
        document.getElementById('sourceText').value = item.original;
        this.displayTranslation(item.translated);
        this.isArabicSource = item.fromLang === 'ar';
        this.updateLanguageUI();
    }

    deleteHistoryItem(id) {
        this.history = this.history.filter(item => item.id !== id);
        localStorage.setItem('translationHistory', JSON.stringify(this.history));
        this.renderHistory();
    }

    clearText() {
        document.getElementById('sourceText').value = '';
        this.displayTranslation('');
    }

    async pasteText() {
        try {
            const text = await navigator.clipboard.readText();
            document.getElementById('sourceText').value = text;
            if (this.autoTranslateEnabled) {
                this.translateText();
            }
        } catch (error) {
            console.error('Failed to read clipboard:', error);
        }
    }

    copyTranslation() {
        const targetText = document.getElementById('targetText').textContent;
        if (targetText && targetText !== 'الترجمة ستظهر هنا...') {
            navigator.clipboard.writeText(targetText);
            this.showToast('تم نسخ الترجمة!');
        }
    }

    speakSource() {
        const text = document.getElementById('sourceText').value;
        if (text && 'speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = this.isArabicSource ? 'ar-SA' : 'en-US';
            speechSynthesis.speak(utterance);
        }
    }

    speakTarget() {
        const text = document.getElementById('targetText').textContent;
        if (text && text !== 'الترجمة ستظهر هنا...' && 'speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = this.isArabicSource ? 'en-US' : 'ar-SA';
            speechSynthesis.speak(utterance);
        }
    }

    shareTranslation() {
        const original = document.getElementById('sourceText').value;
        const translated = document.getElementById('targetText').textContent;
        
        if (translated && translated !== 'الترجمة ستظهر هنا...') {
            const shareText = `${original}\n\n${translated}`;
            
            if (navigator.share) {
                navigator.share({
                    title: 'ترجمة من مترجم برو',
                    text: shareText
                });
            } else {
                navigator.clipboard.writeText(shareText);
                this.showToast('تم نسخ النص الأصلي والترجمة!');
            }
        }
    }

    toggleSettings() {
        const modal = document.getElementById('settingsModal');
        modal.style.display = modal.style.display === 'block' ? 'none' : 'block';
    }

    toggleDarkMode() {
        const isDark = document.getElementById('darkMode').checked;
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        localStorage.setItem('darkMode', isDark);
    }

    toggleAutoTranslate() {
        this.autoTranslateEnabled = document.getElementById('autoTranslate').checked;
        localStorage.setItem('autoTranslate', this.autoTranslateEnabled);
    }

    toggleSaveHistory() {
        const saveHistory = document.getElementById('saveHistory').checked;
        localStorage.setItem('saveHistory', saveHistory);
        if (!saveHistory) {
            this.history = [];
            localStorage.removeItem('translationHistory');
            this.renderHistory();
        }
    }

    setupAutoTranslate() {
        this.debounceTranslation = this.debounce(() => {
            if (this.autoTranslateEnabled && document.getElementById('sourceText').value.trim()) {
                this.translateText();
            }
        }, 1000);
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    loadSettings() {
        const darkMode = localStorage.getItem('darkMode') === 'true';
        const autoTranslate = localStorage.getItem('autoTranslate') === 'true';
        const saveHistory = localStorage.getItem('saveHistory') !== 'false';

        document.getElementById('darkMode').checked = darkMode;
        document.getElementById('autoTranslate').checked = autoTranslate;
        document.getElementById('saveHistory').checked = saveHistory;

        if (darkMode) {
            document.documentElement.setAttribute('data-theme', 'dark');
        }

        this.autoTranslateEnabled = autoTranslate;
    }

    showLoading(show) {
        document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
    }

    showToast(message) {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: #333;
            color: white;
            padding: 12px 24px;
            border-radius: 25px;
            font-size: 14px;
            z-index: 10000;
            animation: slideUp 0.3s ease;
        `;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    updateLanguageUI() {
        const sourceLang = document.getElementById('sourceLang');
        const targetLang = document.getElementById('targetLang');
        
        if (this.isArabicSource) {
            sourceLang.innerHTML = '<span>العربية</span><i class="fas fa-exchange-alt"></i>';
            targetLang.innerHTML = '<span>English</span>';
        } else {
            sourceLang.innerHTML = '<span>English</span><i class="fas fa-exchange-alt"></i>';
            targetLang.innerHTML = '<span>العربية</span>';
        }
    }
}

// Initialize app
const app = new TranslatorApp();

// Global functions for HTML onclick
function switchLanguages() { app.switchLanguages(); }
function translateText() { app.translateText(); }
function clearText() { app.clearText(); }
function pasteText() { app.pasteText(); }
function speakSource() { app.speakSource(); }
function speakTarget() { app.speakTarget(); }
function copyTranslation() { app.copyTranslation(); }
function shareTranslation() { app.shareTranslation(); }
function toggleSettings() { app.toggleSettings(); }
function toggleDarkMode() { app.toggleDarkMode(); }
function toggleAutoTranslate() { app.toggleAutoTranslate(); }
function toggleSaveHistory() { app.toggleSaveHistory(); }

