# Warsh Recitation Transcription Interface

A professional web-based workspace for transcribing "Warsh an Nafi'" Quranic recitation using a fine-tuned Whisper model.

## Features

- **High-Accuracy Transcription**: Powered by a fine-tuned Whisper model with optimized decoding (`num_beams=8`).
- **Real-Time Visualization**: Frequency-domain audio visualizer built with Canvas.
- **Audio Management**: 
  - Real-time microphone recording.
  - File upload support (`.mp3`, `.wav`, `.webm`).
  - Audio download capability for recordings.
- **Industrial UI**: Premium "Obsidian & Gold" theme with side-panel navigation and responsive grid layout.
- **Performance Intelligence**: Real-time tracking of RTF (Real-Time Factor) and Latency.

## Project Structure

- `backend/`: FastAPI server handling inference and audio processing.
- `frontend/`: Vite + React + TypeScript application with Tailwind CSS.

## Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- **FFmpeg**: Required for audio decoding (especially for MP3 and compressed formats).

## Setup Instructions

### 1. Model Placement
The application expects the fine-tuned Whisper model to be located in a directory named `model` at the same level as the root project folder:
```
.
├── model/                  # <--- Place model here (config.json, model.safetensors, etc.)
└── warsh-transcription-app/ # (This repository)
```

### 2. Backend Setup
```bash
cd backend
pip install -r requirements.txt
python main.py
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

## Shortcuts
- **Space**: Start/Stop recording.

---
© 2026 Quranic ASR Systems
