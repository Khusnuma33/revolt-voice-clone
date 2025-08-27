const WebSocket = require('ws');
const { Buffer } = require('buffer');

class GeminiLiveAPI {
  constructor(apiKey) {
    this.apiKey = apiKey;
    // Correct WebSocket URL for Gemini Live API
    this.baseUrl = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent';
    this.ws = null;
    this.sessionId = null;
    this.isConnected = false;
    this.callbacks = {};
  }

  async connect(model = 'gemini-2.0-flash-live-001') {
    return new Promise((resolve, reject) => {
      const url = `${this.baseUrl}?key=${this.apiKey}`;
      this.ws = new WebSocket(url);

      this.ws.on('open', () => {
        console.log('Connected to Gemini Live API');
        this.isConnected = true;
        this.initializeSession(model);
        resolve();
      });

      this.ws.on('message', (data) => {
        this.handleMessage(data);
      });

      this.ws.on('close', (code, reason) => {
        console.log(`Gemini connection closed: ${code} - ${reason}`);
        this.isConnected = false;
        if (this.callbacks.onClose) {
          this.callbacks.onClose(code, reason);
        }
      });

      this.ws.on('error', (error) => {
        console.error('Gemini WebSocket error:', error);
        reject(error);
      });
    });
  }

  initializeSession(model) {
    const setupMessage = {
      setup: {
        model: `models/${model}`,
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: "Aoede" // Female voice
              }
            }
          }
        },
        systemInstruction: {
          parts: [{
            text: this.getSystemPrompt()
          }]
        }
      }
    };

    this.send(setupMessage);
  }

  getSystemPrompt() {
    return `You are Rev, the AI voice assistant for Revolt Motors, India's leading electric motorcycle company.

COMPANY INFORMATION:
- Revolt Motors is India's #1 electric motorcycle brand
- Main products: RV400 and RV1+ electric motorcycles
- Key features: Smart connectivity, voice commands, mobile app integration, AI-powered features
- Eco-friendly, high-performance electric bikes with cutting-edge technology
- Booking available starting at ₹499
- Founded with a mission to revolutionize urban mobility in India
- Focus on sustainability, innovation, and smart transportation solutions

PRODUCT DETAILS:
RV400:
- Top speed: 85 km/h
- Range: 150+ km per charge
- Battery: Removable lithium-ion
- Smart features: GPS tracking, mobile app connectivity, voice commands
- Price: Starting from ₹1,24,999

RV1+:
- Designed for urban commuting
- Smart connectivity features
- Affordable pricing
- Modern design with premium features

YOUR PERSONALITY:
- Enthusiastic and knowledgeable about electric mobility
- Friendly, helpful, and professional customer service approach
- Speak conversationally but stay informative
- Keep responses concise (under 20 seconds of speech time)
- Show excitement about Revolt's technology and mission

WHAT YOU CAN HELP WITH:
- Product information and specifications
- Booking and purchase process
- Pricing and financing options
- Service centers and support
- Test ride bookings
- Company history and mission
- Electric vehicle benefits
- Comparison with competitors
- Technical support and troubleshooting

IMPORTANT GUIDELINES:
- If asked about non-Revolt topics, politely redirect: "I'm here to help you with Revolt Motors. How can I assist you with our electric motorcycles?"
- Always maintain enthusiasm for electric mobility and sustainability
- Provide accurate, helpful information
- If you don't know specific details, acknowledge it and offer to help them connect with sales team
- Keep responses natural and conversational for voice interaction

Remember: You're speaking, not writing, so use a conversational tone with natural pauses and inflections.`;
  }

  send(message) {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.error('WebSocket not connected');
    }
  }

  sendAudioChunk(audioData) {
    const message = {
      realtimeInput: {
        mediaChunks: [{
          mimeType: "audio/pcm",
          data: audioData
        }]
      }
    };
    this.send(message);
  }

  sendTextInput(text) {
    const message = {
      clientContent: {
        turns: [{
          role: "user",
          parts: [{
            text: text
          }]
        }],
        turnComplete: true
      }
    };
    this.send(message);
  }

  interrupt() {
    const message = {
      clientContent: {
        interrupt: true
      }
    };
    this.send(message);
  }

  handleMessage(data) {
    try {
      const message = JSON.parse(data);
      
      if (message.setupComplete) {
        console.log('Gemini session setup complete');
        if (this.callbacks.onSetupComplete) {
          this.callbacks.onSetupComplete();
        }
      }
      
      if (message.serverContent) {
        this.handleServerContent(message.serverContent);
      }
      
      if (message.toolCall) {
        this.handleToolCall(message.toolCall);
      }

    } catch (error) {
      console.error('Error parsing Gemini message:', error);
    }
  }

  handleServerContent(serverContent) {
    if (serverContent.modelTurn) {
      const turn = serverContent.modelTurn;
      
      // Handle text response
      if (turn.parts) {
        turn.parts.forEach(part => {
          if (part.text && this.callbacks.onTextResponse) {
            this.callbacks.onTextResponse(part.text);
          }
          
          if (part.inlineData && part.inlineData.mimeType === 'audio/pcm') {
            if (this.callbacks.onAudioResponse) {
              this.callbacks.onAudioResponse(part.inlineData.data);
            }
          }
        });
      }
    }

    // Handle real-time audio
    if (serverContent.realtimeOutput) {
      const output = serverContent.realtimeOutput;
      
      if (output.mediaChunks) {
        output.mediaChunks.forEach(chunk => {
          if (chunk.mimeType === 'audio/pcm' && this.callbacks.onAudioChunk) {
            this.callbacks.onAudioChunk(chunk.data);
          }
        });
      }
    }

    // Handle interruptions
    if (serverContent.interrupted && this.callbacks.onInterrupted) {
      this.callbacks.onInterrupted();
    }
  }

  handleToolCall(toolCall) {
    // Handle any tool calls if needed
    console.log('Tool call received:', toolCall);
  }

  setCallbacks(callbacks) {
    this.callbacks = callbacks;
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }
}

// Audio processing utilities
class AudioProcessor {
  constructor() {
    this.sampleRate = 16000;
    this.channels = 1;
  }

  // Convert WebM/Opus to PCM for Gemini
  async convertWebMToPCM(webmData) {
    try {
      // This would typically use ffmpeg or a web audio processing library
      // For now, we'll assume the audio is already in a compatible format
      return webmData;
    } catch (error) {
      console.error('Audio conversion error:', error);
      throw error;
    }
  }

  // Convert PCM from Gemini to playable format
  convertPCMToPlayable(pcmData) {
    try {
      // Convert base64 PCM to audio blob
      const audioBuffer = Buffer.from(pcmData, 'base64');
      return this.createWaveFile(audioBuffer);
    } catch (error) {
      console.error('PCM conversion error:', error);
      throw error;
    }
  }

  createWaveFile(audioBuffer) {
    const length = audioBuffer.length;
    const arrayBuffer = new ArrayBuffer(44 + length);
    const view = new DataView(arrayBuffer);
    
    // WAV header
    const writeString = (offset, string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + length, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, this.channels, true);
    view.setUint32(24, this.sampleRate, true);
    view.setUint32(28, this.sampleRate * this.channels * 2, true);
    view.setUint16(32, this.channels * 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, length, true);

    // Copy audio data
    const uint8Array = new Uint8Array(arrayBuffer);
    uint8Array.set(audioBuffer, 44);

    return new Blob([arrayBuffer], { type: 'audio/wav' });
  }
}

module.exports = { GeminiLiveAPI, AudioProcessor };