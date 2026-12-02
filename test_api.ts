
import { GoogleGenAI, Modality } from '@google/genai';
import fs from 'node:fs';
import path from 'node:path';

// Manual .env parsing
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8');
    content.split('\n').forEach(line => {
        const [key, value] = line.split('=');
        if (key && value) {
            process.env[key.trim()] = value.trim();
        }
    });
}

async function testLive() {
    const apiKey = process.env.VITE_API_KEY;
    if (!apiKey) {
        console.error("No API KEY found");
        return;
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = 'models/gemini-3.1-flash-live-preview';

    console.log(`Testing connection to ${model}...`);

    try {
        const session = await ai.live.connect({
            model,
            config: {
                responseModalities: [Modality.AUDIO],
            },
            callbacks: {
                onopen: () => {
                    console.log("SUCCESS: Connection opened!");
                    process.exit(0);
                },
                onmessage: (m) => {
                    console.log("MESSAGE received:", m);
                },
                onerror: (e: any) => {
                    console.error("FAILURE: Error event:", e);
                    process.exit(1);
                },
                onclose: (e: any) => {
                    console.log("CLOSED: Reason:", e.reason);
                    process.exit(1);
                }
            }
        });

        // Keep alive for 5 seconds to see if it opens
        setTimeout(() => {
            console.log("TIMEOUT: Connection never opened.");
            process.exit(1);
        }, 5000);

    } catch (error) {
        console.error("CRITICAL: Exception during connect:", error);
        process.exit(1);
    }
}

testLive();
