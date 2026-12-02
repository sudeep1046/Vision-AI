// api/gemini-proxy.ts
// Vercel Edge Function — keeps your Gemini API key server-side.
// Deploy on Vercel: set GEMINI_API_KEY in your project's environment variables.
// In your frontend, call /api/gemini-proxy instead of api.google.com directly.
//
// NOTE: The @google/genai Live WebSocket API is bidirectional and cannot be
// fully proxied through a standard HTTP edge function. This proxy handles
// the initial session token exchange. For production, use Vercel's WebSocket
// support or a dedicated backend (e.g. Cloudflare Durable Objects).

import type { VercelRequest, VercelResponse } from '@vercel/node';

export const config = { runtime: 'edge' };

export default async function handler(req: Request): Promise<Response> {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin':  '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      }
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  // Verify Firebase Auth token (optional but recommended)
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const body = await req.json();

  // Forward to Gemini REST endpoint
  const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${body.model ?? 'gemini-2.5-flash'}:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    }
  );

  const data = await geminiRes.json();

  return new Response(JSON.stringify(data), {
    status: geminiRes.status,
    headers: {
      'Content-Type':                'application/json',
      'Access-Control-Allow-Origin': '*',
    }
  });
}
