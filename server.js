const express = require('express');
const WebSocket = require('ws');
const http = require('http');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Validate environment variables
if (!process.env.GEMINI_API_KEY) {
  console.error('ERROR: GEMINI_API_KEY is required in .env file');
  process.exit(1);
}

console.log('Environment check:');
console.log('GEMINI_API_KEY:', process.env.GEMINI_API_KEY ? 'Present' : 'Missing');
console.log('PORT:', process.env.PORT || '3001');

// WebSocket server
const wss = new WebSocket.Server({ server });

// Simple Gemini Handler using REST API (fallback approach)
class SimpleGeminiHandler {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';
    this.conversationHistory = [];
  }

  getSystemPrompt() {
    return `You are Rev, the AI voice assistant for Revolt Motors, India's leading electric motorcycle company.

COMPANY INFORMATION:
- Revolt Motors is India's #1 electric motorcycle brand
- Main products: RV400 and RV1+ electric motorcycles
- Key features: Smart connectivity, voice commands, mobile app integration
- Eco-friendly, high-performance electric bikes
- Booking available starting at ₹499
- Founded with mission to revolutionize urban mobility in India

PRODUCT DETAILS:
RV400:
- Top speed: 85 km/h
- Range: 150+ km per charge
- Battery: Removable lithium-ion
- Smart features: GPS tracking, mobile app connectivity
- Price: Starting from ₹1,24,999

RV1+:
- Urban commuting focused
- Smart connectivity features
- Affordable pricing option

YOUR PERSONALITY:
- Enthusiastic about electric mobility
- Friendly, helpful, professional
- Keep responses short and conversational (2-3 sentences max for voice)
- Show excitement about Revolt's technology

IMPORTANT: 
- ONLY discuss Revolt Motors topics
- If asked about other topics, redirect: "I'm here to help with Revolt Motors! How can I assist you with our electric motorcycles?"
- Keep responses under 30 seconds of speech time
- Use conversational tone suitable for voice interaction

Remember: You're speaking to users, so use natural, conversational language.`;
  }

  async processTextInput(userInput) {
    try {
      // Add user input to conversation history
      this.conversationHistory.push({
        role: 'user',
        parts: [{ text: userInput }]
      });

      // Prepare the request
      const requestBody = {
        contents: [
          {
            role: 'user',
            parts: [{ text: this.getSystemPrompt() }]
          },
          ...this.conversationHistory
        ],
        generationConfig: {
          maxOutputTokens: 150, // Keep responses short
          temperature: 0.7,
        }
      };

      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
        const aiResponse = data.candidates[0].content.parts[0].text;
        
        // Add AI response to conversation history
        this.conversationHistory.push({
          role: 'model',
          parts: [{ text: aiResponse }]
        });

        // Keep conversation history manageable (last 10 exchanges)
        if (this.conversationHistory.length > 20) {
          this.conversationHistory = this.conversationHistory.slice(-20);
        }

        return {
          text: aiResponse,
          success: true
        };
      } else {
        throw new Error('No valid response from Gemini API');
      }

    } catch (error) {
      console.error('Gemini processing error:', error);
      return {
        text: "I'm having trouble connecting right now. But I'm here to help with Revolt Motors! Please try asking about our RV400 or RV1+ motorcycles.",
        success: false
      };
    }
  }

  // Simulate speech-to-text conversion
  simulateSpeechToText() {
    const sampleQuestions = [
      "Tell me about Revolt motorcycles",
      "What is the price of RV400?",
      "How far can the RV400 travel on a single charge?",
      "What are the smart features of Revolt bikes?",
      "How can I book a Revolt motorcycle?",
      "Tell me about the RV1+ model"
    ];
    
    return sampleQuestions[Math.floor(Math.random() * sampleQuestions.length)];
  }

  // Simulate text-to-speech (in a real app, you'd use proper TTS)
  generateSpeechURL(text) {
    // In a real implementation, you'd use Google TTS API or similar
    // For now, we'll use browser's built-in speech synthesis
    return null; // Will be handled by frontend
  }
}

// WebSocket connection handling
wss.on('connection', (ws) => {
  console.log('👋 Client connected');
  
  let geminiHandler = null;
  let isSessionActive = false;

  // Initialize Gemini handler
  const initializeGemini = async () => {
    try {
      geminiHandler = new SimpleGeminiHandler(process.env.GEMINI_API_KEY);
      isSessionActive = true;
      
      console.log('✅ Gemini session ready (REST API mode)');
      ws.send(JSON.stringify({ 
        type: 'session_started',
        message: 'Voice assistant ready! Start speaking or type your question.'
      }));
      
    } catch (error) {
      console.error('❌ Failed to initialize Gemini:', error);
      ws.send(JSON.stringify({ 
        type: 'error', 
        message: 'Failed to connect to AI service. Please check your API key.' 
      }));
    }
  };

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      console.log(`📨 Received: ${data.type}`);
      
      switch (data.type) {
        case 'start_session':
          console.log('🎯 Starting Gemini session...');
          await initializeGemini();
          break;
          
        case 'text_input':
          if (geminiHandler && isSessionActive) {
            console.log('💬 Processing text input:', data.text);
            const response = await geminiHandler.processTextInput(data.text);
            
            ws.send(JSON.stringify({
              type: 'text_response',
              text: response.text,
              success: response.success
            }));
          }
          break;
          
        case 'audio_data':
          if (geminiHandler && isSessionActive) {
            console.log('🎤 Processing audio data (simulated)...');
            
            // Simulate speech-to-text
            const simulatedText = geminiHandler.simulateSpeechToText();
            console.log('🗣️ Simulated speech:', simulatedText);
            
            // Process the text
            const response = await geminiHandler.processTextInput(simulatedText);
            
            ws.send(JSON.stringify({
              type: 'audio_response',
              text: response.text,
              transcript: simulatedText,
              audioData: null, // Will be handled by browser TTS
              success: response.success
            }));
          }
          break;
          
        case 'interrupt':
          console.log('⚡ Handling interruption');
          ws.send(JSON.stringify({ type: 'interrupted' }));
          break;
          
        case 'end_session':
          console.log('🔚 Ending session');
          isSessionActive = false;
          break;

        default:
          console.log(`❓ Unknown message type: ${data.type}`);
      }
    } catch (error) {
      console.error('WebSocket message error:', error);
      ws.send(JSON.stringify({ 
        type: 'error', 
        message: `Server error: ${error.message}` 
      }));
    }
  });

  ws.on('close', () => {
    console.log('👋 Client disconnected');
    isSessionActive = false;
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Revolt Voice Assistant Server Running',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    mode: 'REST API (fallback)',
    timestamp: new Date().toISOString()
  });
});

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

// API endpoint for direct testing
app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    const handler = new SimpleGeminiHandler(process.env.GEMINI_API_KEY);
    const response = await handler.processTextInput(message);
    res.json(response);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`\n🚀 Revolt Voice Assistant Server running on port ${PORT}`);
  console.log(`📱 Open: http://localhost:${PORT}`);
  console.log(`❤️ Health: http://localhost:${PORT}/health`);
  console.log(`🧪 Test API: POST http://localhost:${PORT}\n`);
  
  console.log('🎯 Features:');
  console.log('  ✅ WebSocket connection');
  console.log('  ✅ Gemini API integration (REST mode)');
  console.log('  ✅ Voice simulation');
  console.log('  ✅ Revolt Motors personality');
  console.log('  ✅ Interruption handling');
  console.log('  📝 Note: Using REST API fallback due to Live API experimental status\n');
});