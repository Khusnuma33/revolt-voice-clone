# Revolt Motors Voice Assistant

A real-time voice interface replicating the Revolt Motors chatbot functionality using Google's Gemini Live API.

## Features

- ✅ Real-time voice conversation with AI
- ✅ Natural interruption handling
- ✅ Low-latency responses (1-2 seconds)
- ✅ Revolt Motors specialized knowledge
- ✅ Multi-language support
- ✅ Server-to-server architecture
- ✅ Clean, responsive web interface


## Quick Start

### Prerequisites

- Node.js 16+ 
- NPM 8+
- Gemini API key from [AI Studio](https://aistudio.google.com)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/revolt-voice-assistant.git
   cd revolt-voice-assistant
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` file:
   ```env
   GEMINI_API_KEY=your_api_key_here
   GEMINI_MODEL=gemini-2.0-flash-live-001
   PORT=3000
   ```

4. **Start the server**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

5. **Open your browser**
   Navigate to `http://localhost:3000`

## API Key Setup

1. Visit [Google AI Studio](https://aistudio.google.com)
2. Create a new project or select existing one
3. Generate an API key
4. Add it to your `.env` file

### Model Selection

**For Development:** Use `gemini-2.0-flash-live-001`
- Higher rate limits
- Good for testing and development

**For Production:** Use `gemini-2.5-flash-preview-native-audio-dialog`
- Better audio quality and performance
- Stricter rate limits on free tier

## Usage

### Starting a Conversation

1. Click the microphone button or press spacebar
2. Start speaking naturally
3. The AI will respond with voice

### Interrupting the AI

- Click "Stop Speaking" button while AI is talking
- Or start speaking - the system supports natural interruptions

### Controls

- **Microphone Button**: Start/stop voice input
- **Stop Speaking**: Interrupt AI response
- **Clear Chat**: Reset conversation
- **Volume Slider**: Adjust response volume

## Project Structure

```
revolt-voice-clone/
├── node_modules/          # Installed dependencies
├── public/                # Frontend files
│   ├── app.js             # Client-side logic
│   ├── index.html         # Main interface
│   └── styles.css         # Stylesheet
├── .env                   # Environment variables
├── gemini-live.js         # Gemini Live API integration
├── server.js              # Main backend server
├── server-working.js      # Alternate/experimental server version
├── package.json           # Dependencies and scripts
├── package-lock.json      # Dependency lock file
└── README.md              # Project documentation

```

## Architecture

### Server-to-Server Design

```
Client Browser ←→ Node.js Server ←→ Gemini Live API
```

- **Frontend**: HTML/JS web interface with WebSocket connection
- **Backend**: Node.js/Express server with WebSocket handling
- **AI Service**: Google Gemini Live API for voice processing

### Key Components

1. **WebSocket Connection**: Real-time bidirectional communication
2. **Audio Processing**: Convert between web audio formats and Gemini's requirements
3. **Interruption Handling**: Native support through Gemini Live API
4. **System Instructions**: Revolt Motors specific AI personality

## Technical Details

### Latency Optimization

- WebSocket for real-time communication
- Streaming audio chunks (100ms intervals)
- Efficient audio format conversion
- Minimal server processing overhead

### Interruption Mechanism

The system supports natural interruptions through:
1. Client-side interruption detection
2. Immediate audio stopping
3. Gemini Live API interruption signal
4. Seamless conversation continuation

### Audio Processing

- **Input**: WebM/Opus from browser → PCM for Gemini
- **Output**: PCM from Gemini → WAV for browser playback
- **Sample Rate**: 16kHz mono for optimal performance

## Troubleshooting

### Common Issues

1. **"Microphone access denied"**
   - Enable microphone permissions in browser
   - Ensure HTTPS for production deployment

2. **"Failed to connect to AI service"**
   - Check your GEMINI_API_KEY in `.env`
   - Verify API key has necessary permissions
   - Check rate limits

3. **Poor audio quality**
   - Check microphone input levels
   - Ensure stable internet connection
   - Try different browser

### Rate Limits

Free tier limits:
- `gemini-2.0-flash-live-001`: 100 requests/day
- `gemini-2.5-flash-preview-native-audio-dialog`: 50 requests/day

For production use, consider upgrading to paid tier.

## Deployment

### Local Development
```bash
npm run dev
```

### Production
```bash
npm start
```

### Environment Variables
```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-2.5-flash-preview-native-audio-dialog
PORT=3001
NODE_ENV=production
```

## Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/new-feature`
3. Commit changes: `git commit -am 'Add new feature'`
4. Push to branch: `git push origin feature/new-feature`
5. Submit pull request

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Acknowledgments

- Google Gemini Live API for voice capabilities
- Revolt Motors for inspiration and benchmark
- WebSocket for real-time communication

---

**Note**: This is a technical demonstration replicating Revolt Motors' voice interface functionality. It is not affiliated with Revolt Motors.
