<div align="center">
  <img width="1200" alt="VisionAI Sentinel Header" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
  
  # 👁️ VisionAI Sentinel
  ### The Next-Generation Multimodal AI OS
  
  [![Vercel Deployment](https://img.shields.io/badge/Deployed-Vercel-black?style=for-the-badge&logo=vercel)](https://visionai-sentinel.vercel.app)
  [![React 19](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)](https://react.dev)
  [![Gemini 3.1 Flash](https://img.shields.io/badge/Engine-Gemini_3.1-8E75C2?style=for-the-badge&logo=google-gemini)](https://ai.google.dev)
</div>

---

## 🚀 Overview
**VisionAI Sentinel** is a high-performance, low-latency multimodal AI companion designed to bridge the gap between human perception and artificial intelligence. By leveraging the **Gemini 3.1 Flash Live** engine, it processes real-time video and audio streams simultaneously to provide an immersive, context-aware co-pilot experience.

## ✨ Key Features
- **⚡ Neural Link (Live Stream)**: Zero-latency bidirectional streaming using WebSockets.
- **🖼️ Visual Intelligence**: Real-time camera feed analysis (1 FPS frame extraction).
- **🔊 Spatial Audio**: High-fidelity 16kHz PCM audio processing with queue-managed playback.
- **💡 Portrait Studio Light**: Adaptive screen illumination to enhance facial visibility for the AI.
- **🎭 Multi-Persona Engine**: Switch between Fitness Coach, Chef, Tutor, and Designer modes.
- **⚖️ Usage Governance**: Built-in 30-minute daily free limit with atomic Firestore tracking.

## 🛠️ Technology Stack
- **Frontend**: React 19, TypeScript, Vite.
- **Styling**: Vanilla CSS + Framer Motion (for high-fidelity animations).
- **Backend (Serverless)**: Vercel Edge Functions (API Proxying).
- **Persistence**: Firebase Firestore (Usage limits & Transcripts).
- **AI**: Gemini Multimodal Live API (@google/genai).

---

## 🏗️ Deployment on Vercel
VisionAI Sentinel is optimized for **Vercel** and requires no separate backend server. The `api/` directory contains Edge Functions that handle secure API proxying.

### 1. Environment Variables
You must set the following variables in the Vercel Dashboard:

| Key | Value |
| :--- | :--- |
| `GEMINI_API_KEY` | Your Google AI Studio API Key |
| `VITE_API_KEY` | (Client-side) Google AI Studio API Key |
| `VITE_FIREBASE_API_KEY` | Your Firebase Web API Key |
| `VITE_FIREBASE_AUTH_DOMAIN` | e.g., `project-id.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Your Firebase Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | e.g., `project-id.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_ID` | From Firebase settings |
| `VITE_FIREBASE_APP_ID` | From Firebase settings |

### 2. Deployment Steps
1. Push your code to a GitHub repository.
2. Import the project into Vercel.
3. Add the Environment Variables listed above.
4. Deployment will complete automatically within ~60 seconds.

---

## 💻 Local Development
1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env.local` and add your keys.
4. Launch the dev server:
   ```bash
   npm run dev
   ```

---

<div align="center">
  <p>Built with ❤️ by the <b>Atmik Project</b> Team</p>
  <p><i>Proprietary Visual Intelligence Engine. All rights reserved. 2026.</i></p>
</div>
