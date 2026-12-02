# 🌌 VisionAI — The Atmik Project: Production Deployment Master Guide

Congratulations, **Atmik**. You are about to deploy **VisionAI**—a high-performance, multimodal neural link. This guide ensures a zero-friction, premium deployment on Vercel with hardened security and optimized performance.

---

## 🏗️ 1. Infrastructure Architecture

```mermaid
graph TD
    A[User Browser] -->|HTTPS| B(Vercel Edge Network)
    B -->|React 19 Frontend| C{VisionAI Application}
    C -->|gRPC/WebSocket| D[Gemini 3.1 Flash Live]
    C -->|Real-time| E[Firebase Auth & Firestore]
    C -->|Edge Functions| F[Vercel API Proxy]
    F -->|Secure Auth| D
```

---

## 🔐 2. Environment Variable Configuration (CRITICAL)

Vercel requires the following variables in **Settings > Environment Variables**. 

> [!IMPORTANT]
> Ensure all `VITE_` variables are enabled for **Production**, **Preview**, and **Development** layers.

| Key | Value Source | Visibility | Role |
| :--- | :--- | :--- | :--- |
| `VITE_API_KEY` | [AI Studio](https://aistudio.google.com) | Public | Gemini Live API Key |
| `VITE_FIREBASE_API_KEY` | [Firebase Console](https://console.firebase.google.com) | Public | Auth Handshake |
| `VITE_FIREBASE_AUTH_DOMAIN` | `[project-id].firebaseapp.com` | Public | Domain Authorization |
| `VITE_FIREBASE_PROJECT_ID` | `[project-id]` | Public | Database Target |
| `VITE_FIREBASE_STORAGE_BUCKET` | `[project-id].appspot.com` | Public | Asset Storage |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `[sender-id]` | Public | Notification ID |
| `VITE_FIREBASE_APP_ID` | `[app-id]` | Public | Client App ID |

---

## 🚀 3. Deployment Execution Phase

### Phase A: Firebase Domain Authorization
To prevent "unauthorized domain" errors during login:
1. Go to **Firebase Console** > **Authentication** > **Settings**.
2. Under **Authorized domains**, add:
   - `your-atmic-vision.vercel.app`
   - `atmic-vision.com` (if you have a custom domain)

### Phase B: Vercel CLI Launch
Execute these commands from the project root:

```powershell
# 1. Install/Update Vercel CLI
npm i -g vercel

# 2. Login as Atmik
vercel login

# 3. Link Project (Follow prompts)
vercel link

# 4. Push to Production
vercel --prod
```

---

## 🛠️ 4. Post-Launch Optimization Checklist

- [ ] **Custom Domain**: Connect your domain in Vercel **Settings > Domains**.
- [ ] **Analytics**: Enable **Vercel Web Analytics** to track usage surges.
- [ ] **Speed Insights**: Monitor the Core Web Vitals to ensure 100/100 performance.
- [ ] **Firewall**: In Vercel, enable the **Vercel Firewall** to mitigate automated bot traffic which can drain your Gemini API credits.

---

## 🛡️ 5. Security & Scaling (Atmik's Vault)

- **Gemini Limits**: Monitor usage at [Google Cloud Console](https://console.cloud.google.com) to prevent unexpected costs.
- **Firebase Rules**: Ensure `firestore.rules` is deployed to restrict unauthorized data reads.
- **Vercel.json**: The current `vercel.json` includes strict CORS headers and rewrites for SPAs. **Do not modify** without testing routing first.

---

> [!TIP]
> **Performance Hack**: If you notice UI lag on low-end devices, adjust `MediaResolution.MEDIA_RESOLUTION_LOW` in `Dashboard.tsx` line 469 for the production build.

**Ready for lift-off.** The VisionAI Core is in your hands, Atmik. 🌌
