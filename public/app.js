class MultilingualVoiceInterface {
    constructor() {
        this.isListening = false;
        this.isSpeaking = false;
        this.isConnected = false;
        this.recognition = null;
        this.ws = null;
        this.currentUtterance = null;
        this.currentLanguage = 'en-US';
        this.interruptionDetector = null;

        // Language configurations
        this.languages = {
            'en-US': { code: 'EN', name: 'English', voice: 'en-US' },
            'hi-IN': { code: 'हि', name: 'Hindi', voice: 'hi-IN' },
            'mr-IN': { code: 'मर', name: 'Marathi', voice: 'hi-IN' }, // Fallback to Hindi voice
            'gu-IN': { code: 'ગુ', name: 'Gujarati', voice: 'hi-IN' }, // Fallback to Hindi voice
            'pa-IN': { code: 'ਪੰ', name: 'Punjabi', voice: 'hi-IN' }, // Fallback to Hindi voice
            'bn-IN': { code: 'বা', name: 'Bengali', voice: 'hi-IN' }, // Fallback to Hindi voice
            'ta-IN': { code: 'த', name: 'Tamil', voice: 'hi-IN' } // Fallback to Hindi voice
        };

        // Get UI elements
        this.voiceButton = document.getElementById('voiceButton');
        this.status = document.getElementById('status');
        this.languageSelect = document.getElementById('languageSelect');
        this.languageIndicator = document.getElementById('languageIndicator');
        this.connectionStatus = document.getElementById('connectionStatus');
        this.transcriptDisplay = document.getElementById('transcriptDisplay');
        this.clearBtn = document.getElementById('clearBtn');
        this.interruptBtn = document.getElementById('interruptBtn');

        this.init();
    }

    async init() {
        this.log('Initializing Multilingual Voice Interface...');
        
        // Check browser support
        if (!this.checkBrowserSupport()) {
            return;
        }

        // Initialize speech recognition
        this.initializeSpeechRecognition();
        
        // Bind events
        this.bindEvents();
        
        // Connect to WebSocket server
        await this.connectToServer();
        
        this.updateStatus('Ready to connect - Click microphone to start');
        this.updateLanguageIndicator();
    }

    checkBrowserSupport() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            this.updateStatus('Speech recognition not supported in this browser');
            this.showError('Please use Chrome, Edge, or Safari for voice features');
            return false;
        }
        
        if (!('speechSynthesis' in window)) {
            this.updateStatus('Text-to-speech not supported');
            this.showError('Text-to-speech not available in this browser');
            return false;
        }
        
        return true;
    }

    initializeSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        
        this.recognition.continuous = false;
        this.recognition.interimResults = true; // Enable interim results for better UX
        this.recognition.lang = this.currentLanguage;

        this.recognition.onstart = () => {
            this.isListening = true;
            this.updateStatus('Listening... Speak now!');
            this.voiceButton.classList.add('listening');
            this.transcriptDisplay.classList.remove('hidden');
            this.transcriptDisplay.textContent = 'Listening...';
            this.log('Speech recognition started');
        };

        this.recognition.onresult = (event) => {
            let transcript = '';
            let isFinal = false;

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                transcript += result[0].transcript;
                if (result.isFinal) {
                    isFinal = true;
                }
            }

            // Update transcript display
            this.transcriptDisplay.textContent = transcript || 'Listening...';

            if (isFinal) {
                this.log(`Speech recognized: "${transcript}"`);
                this.processUserSpeech(transcript);
            }
        };

        this.recognition.onerror = (event) => {
            this.log(`Speech recognition error: ${event.error}`);
            this.handleSpeechError(event.error);
        };

        this.recognition.onend = () => {
            this.isListening = false;
            this.voiceButton.classList.remove('listening');
            if (!this.isSpeaking) {
                this.updateStatus('Ready - Click microphone to speak again');
                this.transcriptDisplay.classList.add('hidden');
            }
            this.log('Speech recognition ended');
        };
    }

    async connectToServer() {
        const wsUrl = `ws://${window.location.host}`;
        this.log(`Connecting to WebSocket server: ${wsUrl}`);
        this.connectionStatus.classList.add('connecting');
        
        try {
            this.ws = new WebSocket(wsUrl);
            
            this.ws.onopen = () => {
                this.isConnected = true;
                this.connectionStatus.classList.remove('connecting');
                this.connectionStatus.classList.add('connected');
                this.log('✅ Connected to server');
                this.updateStatus('Connected! Click microphone to start talking');
                
                // Start session with current language
                this.ws.send(JSON.stringify({ 
                    type: 'start_session',
                    language: this.currentLanguage 
                }));
            };
            
            this.ws.onmessage = (event) => {
                const data = JSON.parse(event.data);
                this.handleServerMessage(data);
            };
            
            this.ws.onclose = () => {
                this.isConnected = false;
                this.connectionStatus.classList.remove('connected', 'connecting');
                this.log('❌ Disconnected from server');
                this.updateStatus('Disconnected - Refresh page to reconnect');
            };
            
            this.ws.onerror = (error) => {
                this.log(`WebSocket error: ${error}`);
                this.connectionStatus.classList.remove('connecting');
                this.updateStatus('Connection error - Check if server is running');
            };
            
        } catch (error) {
            this.log(`Failed to connect: ${error}`);
            this.connectionStatus.classList.remove('connecting');
            this.updateStatus('Cannot connect to server');
        }
    }

    bindEvents() {
        // Voice button - main interaction
        this.voiceButton.addEventListener('click', () => {
            if (!this.isConnected) {
                this.updateStatus('Not connected to server');
                return;
            }
            
            if (this.isListening) {
                this.stopListening();
            } else if (this.isSpeaking) {
                this.interrupt();
            } else {
                this.startListening();
            }
        });

        // Language selector
        this.languageSelect.addEventListener('change', (e) => {
            this.currentLanguage = e.target.value;
            this.updateLanguageIndicator();
            if (this.recognition) {
                this.recognition.lang = this.currentLanguage;
            }
            this.log(`Language changed to: ${this.languages[this.currentLanguage].name}`);
            
            // Notify server of language change
            if (this.ws && this.isConnected) {
                this.ws.send(JSON.stringify({ 
                    type: 'language_change',
                    language: this.currentLanguage 
                }));
            }
        });

        // Control buttons
        this.clearBtn.addEventListener('click', () => {
            this.clearConversation();
        });

        this.interruptBtn.addEventListener('click', () => {
            this.interrupt();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && e.target === document.body) {
                e.preventDefault();
                if (!this.isListening && this.isConnected) {
                    this.startListening();
                }
            }
            if (e.code === 'Escape') {
                this.interrupt();
                this.stopListening();
            }
            // Language shortcuts
            if (e.altKey && e.code >= 'Digit1' && e.code <= 'Digit7') {
                const langIndex = parseInt(e.code.charAt(5)) - 1;
                const languages = Object.keys(this.languages);
                if (languages[langIndex]) {
                    this.languageSelect.value = languages[langIndex];
                    this.languageSelect.dispatchEvent(new Event('change'));
                }
            }
        });

        // Space bar release
        document.addEventListener('keyup', (e) => {
            if (e.code === 'Space' && e.target === document.body) {
                e.preventDefault();
                if (this.isListening) {
                    this.stopListening();
                }
            }
        });

        // Listen for interruption during speech
        document.addEventListener('keydown', (e) => {
            if (this.isSpeaking && (e.code === 'Space' || e.code === 'Enter')) {
                this.interrupt();
                if (e.code === 'Space') {
                    setTimeout(() => this.startListening(), 100);
                }
            }
        });
    }

    async startListening() {
        if (!this.recognition || this.isListening) return;
        
        // Stop any ongoing speech
        if (this.isSpeaking) {
            this.interrupt();
            // Small delay to ensure speech is stopped
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        try {
            // Request microphone permission
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop());
            
            this.recognition.start();
            this.log('Starting speech recognition...');
        } catch (error) {
            this.log(`Microphone access denied: ${error}`);
            this.showError('Microphone access required. Please allow microphone permissions.');
            this.updateStatus('Microphone access denied');
        }
    }

    stopListening() {
        if (this.recognition && this.isListening) {
            this.recognition.stop();
        }
    }

    interrupt() {
        if (this.isSpeaking) {
            speechSynthesis.cancel();
            this.isSpeaking = false;
            this.voiceButton.classList.remove('speaking');
            this.log('Speech interrupted');
            
            // Send interrupt signal to server
            if (this.ws && this.isConnected) {
                this.ws.send(JSON.stringify({ type: 'interrupt' }));
            }
            
            this.updateStatus('Interrupted - Ready for input');
        }
    }

    processUserSpeech(transcript) {
        this.updateStatus('Processing your request...');
        this.transcriptDisplay.textContent = `You said: "${transcript}"`;
        this.log(`Processing: "${transcript}"`);
        
        // Send to server for processing
        if (this.ws && this.isConnected) {
            this.ws.send(JSON.stringify({ 
                type: 'text_input', 
                text: transcript,
                language: this.currentLanguage
            }));
        }
    }

    handleServerMessage(data) {
        this.log(`Server response: ${data.type}`);
        
        switch (data.type) {
            case 'session_started':
                this.updateStatus('Session started! Ready to chat');
                break;
                
            case 'text_response':
                if (data.success) {
                    this.speak(data.text);
                } else {
                    this.showError('Server processing error');
                }
                break;
                
            case 'audio_response':
                if (data.success) {
                    this.log(`AI Response: ${data.text}`);
                    this.transcriptDisplay.textContent = `Rev: "${data.text}"`;
                    this.speak(data.text);
                }
                break;
                
            case 'interrupted':
                this.updateStatus('Interrupted - Ready for new input');
                break;
                
            case 'error':
                this.showError(data.message);
                break;
        }
    }

    speak(text) {
        if (speechSynthesis.speaking) {
            speechSynthesis.cancel();
        }
        
        const utterance = new SpeechSynthesisUtterance(text);
        const langConfig = this.languages[this.currentLanguage];
        utterance.lang = langConfig.voice;
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        
        // Try to find a voice that matches the language
        const voices = speechSynthesis.getVoices();
        const matchingVoice = voices.find(voice => 
            voice.lang.startsWith(langConfig.voice.split('-')[0])
        );
        if (matchingVoice) {
            utterance.voice = matchingVoice;
        }
        
        utterance.onstart = () => {
            this.isSpeaking = true;
            this.voiceButton.classList.add('speaking');
            this.updateStatus('Rev is speaking... (Click to interrupt)');
            this.log(`Speaking: "${text}"`);
            
            // Set up interruption detection during speech
            this.setupInterruptionDetection();
        };
        
        utterance.onend = () => {
            this.isSpeaking = false;
            this.voiceButton.classList.remove('speaking');
            this.updateStatus('Ready - Click microphone to speak');
            this.transcriptDisplay.classList.add('hidden');
            this.log('Finished speaking');
            this.clearInterruptionDetection();
        };
        
        utterance.onerror = (event) => {
            this.isSpeaking = false;
            this.voiceButton.classList.remove('speaking');
            this.log(`Speech synthesis error: ${event.error}`);
            this.updateStatus('Speech error - Ready to try again');
            this.clearInterruptionDetection();
        };
        
        this.currentUtterance = utterance;
        speechSynthesis.speak(utterance);
    }

    setupInterruptionDetection() {
        // Enhanced interruption detection - listen for any click or key press while speaking
        this.clearInterruptionDetection();
        
        const interruptHandler = (e) => {
            if (this.isSpeaking) {
                e.preventDefault();
                e.stopPropagation();
                this.interrupt();
                
                // If it was a space key or click on voice button, start listening
                if (e.code === 'Space' || e.target === this.voiceButton) {
                    setTimeout(() => this.startListening(), 100);
                }
            }
        };

        this.interruptionDetector = {
            keydown: interruptHandler,
            click: interruptHandler
        };

        document.addEventListener('keydown', this.interruptionDetector.keydown, true);
        document.addEventListener('click', this.interruptionDetector.click, true);
    }

    clearInterruptionDetection() {
        if (this.interruptionDetector) {
            document.removeEventListener('keydown', this.interruptionDetector.keydown, true);
            document.removeEventListener('click', this.interruptionDetector.click, true);
            this.interruptionDetector = null;
        }
    }

    handleSpeechError(error) {
        this.isListening = false;
        this.voiceButton.classList.remove('listening');
        
        let message = 'Speech recognition error';
        let status = 'Error - Try again';
        
        switch (error) {
            case 'no-speech':
                message = 'No speech detected. Please try speaking clearly.';
                status = 'No speech detected - Try again';
                break;
            case 'network':
                message = 'Network error. Check your internet connection.';
                status = 'Network error';
                break;
            case 'not-allowed':
                message = 'Microphone access denied. Please allow microphone permissions.';
                status = 'Microphone access denied';
                break;
            case 'audio-capture':
                message = 'Microphone not available. Check your audio settings.';
                status = 'Microphone not available';
                break;
            default:
                message = `Speech recognition error: ${error}`;
                break;
        }
        
        this.log(message);
        this.updateStatus(status);
        this.transcriptDisplay.classList.add('hidden');
    }

    clearConversation() {
        this.log('Clearing conversation');
        this.transcriptDisplay.classList.add('hidden');
        this.updateStatus('Conversation cleared - Ready to start fresh');
        
        // Send clear signal to server
        if (this.ws && this.isConnected) {
            this.ws.send(JSON.stringify({ type: 'clear_conversation' }));
        }
    }

    updateStatus(message) {
        this.status.textContent = message;
        this.status.className = 'status';
    }

    showError(message) {
        this.status.textContent = message;
        this.status.className = 'status error';
        this.log(`Error: ${message}`);
    }

    showSuccess(message) {
        this.status.textContent = message;
        this.status.className = 'status success';
        this.log(`Success: ${message}`);
    }

    updateLanguageIndicator() {
        const langConfig = this.languages[this.currentLanguage];
        this.languageIndicator.textContent = langConfig.code;
        this.log(`Language indicator updated to: ${langConfig.code} (${langConfig.name})`);
    }

    log(message) {
        const timestamp = new Date().toLocaleTimeString();
        console.log(`[${timestamp}] ${message}`);
    }

    // Utility method to get available voices
    getAvailableVoices() {
        const voices = speechSynthesis.getVoices();
        this.log('Available voices:');
        voices.forEach((voice, index) => {
            this.log(`${index}: ${voice.name} (${voice.lang}) - ${voice.localService ? 'Local' : 'Network'}`);
        });
        return voices;
    }

    // Method to test speech synthesis
    testSpeech(text = "Hello, this is a test of the speech synthesis system.") {
        this.log(`Testing speech synthesis with: "${text}"`);
        this.speak(text);
    }

    // Method to get current status
    getStatus() {
        return {
            isListening: this.isListening,
            isSpeaking: this.isSpeaking,
            isConnected: this.isConnected,
            currentLanguage: this.currentLanguage,
            languageName: this.languages[this.currentLanguage].name
        };
    }
}

// Wait for voices to be loaded before initializing
let voiceInterface;

// Initialize when voices are ready
function initializeInterface() {
    if (speechSynthesis.getVoices().length > 0) {
        voiceInterface = new MultilingualVoiceInterface();
    } else {
        // Wait a bit more for voices to load
        setTimeout(initializeInterface, 100);
    }
}

// Handle voices changed event
speechSynthesis.addEventListener('voiceschanged', () => {
    if (!voiceInterface) {
        initializeInterface();
    }
});

// Initialize immediately if voices are already available
document.addEventListener('DOMContentLoaded', () => {
    // Small delay to ensure everything is loaded
    setTimeout(initializeInterface, 100);
});

// Make interface globally available for debugging
window.voiceInterface = voiceInterface;