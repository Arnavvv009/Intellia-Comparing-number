// ──────────────────────────────────────────────────
// Local Audio Narration Engine
// Uses only local audio files from audioMap
// ──────────────────────────────────────────────────

import { audioMap as importedAudioMap } from './audioMap.js';

let currentQueue = null;   // active narration queue id
let isSpeaking = false;
let currentAudio = null;   // Active HTMLAudioElement for local audio
let playId = 0;            // Counter to prevent delayed playback

let audioMap = importedAudioMap || {};

console.log('[Audio Engine] Initialized. audioMap entries:', Object.keys(audioMap).length);
console.log('[Audio Engine] Sample audioMap entries:', Object.keys(audioMap).slice(0, 3));

let globalMuted = false;

export function setAudioMuted(muted) {
  globalMuted = muted;
  if (muted) {
    stopNarration();
  }
}

export function isAudioMuted() {
  return globalMuted;
}

const ELEVENLABS_API_KEY = import.meta.env.VITE_ELEVENLABS_API_KEY || 'sk_0af55b573c54fe31387443150c45624fed865ccc914cd486';
const ELEVENLABS_VOICE_ID = import.meta.env.VITE_ELEVENLABS_VOICE_ID || 'Xb7hH8MSUJpSbSDYk0k2';

const elevenLabsCache = new Map();

/**
 * Format math symbols and phrases for proper speech pronunciation
 */
export function formatTextForSpeech(text) {
  if (!text) return '';
  return String(text)
    .replace(/(\d+)\s*>\s*(\d+)/g, '$1 is greater than $2')
    .replace(/(\d+)\s*<\s*(\d+)/g, '$1 is less than $2')
    .replace(/(\d+)\s*=\s*(\d+)/g, '$1 is equal to $2')
    .replace(/\s+>\s+/g, ' is greater than ')
    .replace(/\s+<\s+/g, ' is less than ')
    .replace(/\s+=\s+/g, ' is equal to ')
    .replace(/≠/g, ' is not equal to ')
    .replace(/≥/g, ' is greater than or equal to ')
    .replace(/≤/g, ' is less than or equal to ')
    .replace(/0–200|0-200/g, '0 to 200')
    .replace(/\?/g, '?');
}

export async function fetchElevenLabsAudioUrl(rawText) {
  const text = formatTextForSpeech(rawText);
  if (!text || !ELEVENLABS_API_KEY) return null;

  if (elevenLabsCache.has(text)) {
    return elevenLabsCache.get(text);
  }

  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_API_KEY
      },
      body: JSON.stringify({
        text: text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75
        }
      })
    });

    if (!response.ok) {
      console.warn(`[Audio] ElevenLabs API error (${response.status}): fallback to browser speech`);
      return null;
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    elevenLabsCache.set(text, url);
    return url;
  } catch (err) {
    console.warn(`[Audio] ElevenLabs fetch failed:`, err);
    return null;
  }
}

export async function getAudioUrl(text, style) {
  // Check local audioMap first
  if (audioMap && audioMap[text]) {
    const url = audioMap[text];
    console.log(`[Audio] Found local audio: "${text.substring(0, 50)}..." → ${url}`);
    return url;
  }

  // Next try ElevenLabs TTS
  const elevenUrl = await fetchElevenLabsAudioUrl(text);
  if (elevenUrl) {
    return elevenUrl;
  }

  console.log(`[Audio] No audio file/ElevenLabs for: "${text.substring(0, 50)}..."`);
  return null;
}

function speakFallbackBrowser(text) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis || globalMuted) {
      resolve();
      return;
    }
    const formatted = formatTextForSpeech(text);
    const utterance = new SpeechSynthesisUtterance(formatted);
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

// ─── Core: speak a single text ──────────────────
export function speak(text, enabled = true, style = 'statement') {
  return new Promise(async (resolve) => {
    if (!enabled || !text || globalMuted) {
      resolve();
      return;
    }

    playId++;
    const currentPlayId = playId;
    isSpeaking = true;

    try {
      console.log(`[Audio] Speaking (${style}): "${text.substring(0, 50)}..."`);
      const audioUrl = await getAudioUrl(text, style);

      // Check if playback was cancelled while fetching
      if (currentPlayId !== playId || globalMuted) {
        console.log(`[Audio] Playback cancelled, skipping`);
        isSpeaking = false;
        resolve();
        return;
      }

      // If we have an audio URL (local or ElevenLabs), play it
      if (audioUrl) {
        if (currentAudio) {
          currentAudio.pause();
          currentAudio.currentTime = 0;
        }

        currentAudio = new Audio(audioUrl);

        currentAudio.onended = () => {
          console.log(`[Audio] Audio ended`);
          isSpeaking = false;
          resolve();
        };
        
        currentAudio.onerror = async (e) => {
          console.warn(`[Audio] HTMLAudio error, falling back to Web Speech:`, e);
          await speakFallbackBrowser(text);
          isSpeaking = false;
          resolve();
        };

        await currentAudio.play().catch(async () => {
          await speakFallbackBrowser(text);
          isSpeaking = false;
          resolve();
        });
      } else {
        // Fallback to browser speech synthesis
        await speakFallbackBrowser(text);
        isSpeaking = false;
        resolve();
      }

    } catch (error) {
      console.error(`[Audio] Error in speak():`, error);
      isSpeaking = false;
      resolve();
    }
  });
}

// ─── Narration Segment Types ────────────────────
// Each segment is an object: { text, style, pause }
//   text:  string to speak
//   style: one of SPEECH_STYLES keys
//   pause: ms to wait AFTER this segment (thinking pause, etc.)

/**
 * Build a narration segment.
 * @param {string} text - What to say
 * @param {string} style - Speech style key
 * @param {number} pause - Pause in ms after speaking (default 400)
 */
export function seg(text, style = 'statement', pause = 400) {
  return { text, style, pause };
}

// Shorthand helpers for common segment types (reduced pauses for faster flow)
export const say = (text, pause = 0) => seg(text, 'statement', pause);
export const ask = (text, pause = 0) => seg(text, 'question', pause);
export const cheer = (text, pause = 0) => seg(text, 'encouragement', pause);
export const emphasize = (text, pause = 0) => seg(text, 'emphasis', pause);
export const think = (text, pause = 0) => seg(text, 'thinking', pause);
export const celebrate = (text, pause = 0) => seg(text, 'celebration', pause);
export const instruct = (text, pause = 0) => seg(text, 'instruction', pause);
export const pause = (ms = 0) => seg('', 'statement', ms); // silent pause

/**
 * Preload all audio for a sequence of segments so there is zero latency when playing.
 */
export function preloadNarration(segments) {
  if (!segments || globalMuted) return;
  segments.forEach(seg => {
    if (seg.text && seg.text.trim()) {
      getAudioUrl(seg.text, seg.style).catch(() => { });
    }
  });
}

// ─── Narrate: play a sequence of segments ───────
/**
 * Speak a sequence of narration segments with natural pauses.
 * Returns a cancel function. Calling it stops the narration mid-way.
 *
 * @param {Array} segments - Array of segment objects from seg()/say()/ask()/etc.
 * @param {boolean} enabled - Whether audio is enabled
 * @returns {{ cancel: Function, promise: Promise }}
 */
export function narrate(segments, enabled = true) {
  const queueId = Symbol('narration');
  currentQueue = queueId;
  let cancelled = false;

  console.log(`[Narration] Starting with ${segments?.length || 0} segments, enabled=${enabled}`);

  const cancel = () => {
    cancelled = true;
    if (currentQueue === queueId) {
      window.speechSynthesis?.cancel();
      isSpeaking = false;
      currentQueue = null;
    }
  };

  const promise = (async () => {
    if (!enabled || !segments || segments.length === 0 || globalMuted) {
      console.log(`[Narration] Skipped: enabled=${enabled}, globalMuted=${globalMuted}, segments=${segments?.length || 0}`);
      return;
    }

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      if (cancelled || currentQueue !== queueId || globalMuted) {
        console.log(`[Narration] Interrupted at segment ${i}`);
        return;
      }

      // PRELOAD the next segment in the background to eliminate loading latency!
      if (i + 1 < segments.length) {
        const nextSeg = segments[i + 1];
        if (nextSeg.text && nextSeg.text.trim()) {
          // Fire and forget preload (the promise is cached)
          getAudioUrl(nextSeg.text, nextSeg.style).catch(console.error);
        }
      }

      // Speak the text (skip if empty — used for silent pauses)
      if (segment.text && segment.text.trim()) {
        console.log(`[Narration] Segment ${i}/${segments.length}: "${segment.text.substring(0, 40)}..." (${segment.style})`);
        await speak(segment.text, true, segment.style);
      }

      // Wait the pause duration
      if (segment.pause > 0 && !cancelled && currentQueue === queueId && !globalMuted) {
        console.log(`[Narration] Pause ${segment.pause}ms`);
        await new Promise(r => setTimeout(r, segment.pause));
      }
    }
    console.log(`[Narration] Complete`);
  })();

  return { cancel, promise };
}

// ─── Stop all narration ─────────────────────────
export function stopNarration() {
  playId++; // Invalidate any pending audio fetches
  currentQueue = null;
  
  // Stop current audio element
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  
  isSpeaking = false;
  console.log('[Audio] All narration stopped');
}

// ─── Simple tone generation using AudioContext ──
let audioCtx = null;
function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

export function playTone(frequency, duration = 200) {
  if (globalMuted) return;
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration / 1000);
  } catch (e) { /* silent fallback */ }
}

export const sounds = {
  correct: () => { playTone(523, 150); setTimeout(() => playTone(659, 150), 150); setTimeout(() => playTone(784, 200), 300); },
  wrong: () => { playTone(220, 300); },
  badge: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 200), i * 150)); },
  click: () => playTone(440, 80),
  streak: () => { playTone(880, 100); setTimeout(() => playTone(1100, 150), 100); },
  frogHop: () => playTone(660, 100),
};

// ─── DIAGNOSTICS ────────────────────────────────
export function getAudioStatus() {
  return {
    audioMapSize: Object.keys(audioMap).length,
    audioMapSample: Object.keys(audioMap).slice(0, 3),
    cacheSize: elevenLabsCache.size,
    isSpeaking,
    currentQueue: currentQueue ? 'active' : 'inactive',
    apiKeySet: !!import.meta.env.VITE_ELEVENLABS_API_KEY,
  };
}

export function testAudioPlayback() {
  console.log('[Audio Test] Status:', getAudioStatus());
  const testText = "Welcome to Comparing Numbers! Get ready for a fun adventure with numbers!";
  console.log(`[Audio Test] Testing with: "${testText}"`);
  speak(testText, true, 'celebration').then(() => {
    console.log('[Audio Test] Playback complete');
  }).catch(err => {
    console.error('[Audio Test] Playback failed:', err);
  });
}
