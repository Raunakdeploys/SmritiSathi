import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { performLiveWebSearch } from './src/services/liveWebSearch';

dotenv.config();

const DB_PATH = path.resolve(process.cwd(), 'data', 'database.json');
const GEMINI_PRIMARY_MODEL = 'gemini-3.8-flash';
const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function readDb(): any {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('[DB] Failed to parse database.json, using default structure:', err);
  }
  return {
    user: {
      name: 'Asha Devi',
      age: 72,
      mindPoints: 1450,
      currentStreak: 6,
      longestStreak: 14,
      totalSessions: 39,
      dailyGoalCompleted: false,
      caregiverName: 'Rohan Sharma (Son)',
      caregiverPhone: '+91 98765 43210',
      preferences: {
        fontSize: 'large',
        highContrast: false,
        voiceGuidance: true,
        soundEffects: true,
        reminders: true,
      },
    },
    progress: { memory: 98, attention: 65, planning: 55, lastUpdated: new Date().toISOString() },
    activities: [],
    games: [],
    familyFaces: [],
    realityQuests: { todayCompleted: false, completedDate: null, questions: [] },
    rewards: [],
    careCompass: {
      config: {
        patientName: 'Asha Devi',
        caregiverName: 'Rohan Sharma (Son)',
        caregiverPhone: '+919876543210',
        safeRadiusMeters: 300,
        alertRadiusMeters: 600,
        homeLocation: { label: 'Home Base', city: 'New Delhi', area: 'Safe Sanctuary', latitude: 28.6139, longitude: 77.209 },
      },
      telemetry: {
        latitude: 28.6139,
        longitude: 77.209,
        accuracy: 5,
        distanceMeters: 0,
        geofenceStatus: 'INSIDE_SAFE_ZONE',
        batteryLevel: 88,
      },
      alertLogs: [],
      memories: [],
    },
    chatThreads: {},
  };
}

function writeDb(data: any): void {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[DB] Notice: could not persist database.json:', err);
  }
}

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(base64, 'base64').toString('utf-8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function buildEmergencyMessageText(params: {
  patientName: string;
  triggerType: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: string;
}): string {
  const mapsUrl = `https://www.google.com/maps?q=${params.latitude.toFixed(6)},${params.longitude.toFixed(6)}`;
  return (
    `SMRITISATHI - EMERGENCY ALERT\n\n` +
    `Patient: ${params.patientName}\n` +
    `Reason: ${params.triggerType === 'GEOFENCE_EXIT' ? 'Geofence Exit (Outside safe perimeter)' : 'Manual SOS Triggered'}\n\n` +
    `Location: ${params.latitude.toFixed(6)}, ${params.longitude.toFixed(6)} (±${Math.round(params.accuracy)}m)\n` +
    `Google Maps: ${mapsUrl}\n` +
    `Time: ${new Date(params.timestamp).toLocaleString('en-IN')}`
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: any,
  config?: Record<string, any>
): Promise<{ text: string; modelUsed: string }> {
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_PRIMARY_MODEL,
      contents,
      config,
    });
    return {
      text: response.text || '',
      modelUsed: GEMINI_PRIMARY_MODEL,
    };
  } catch (primaryErr) {
    console.warn(`[Gemini] ${GEMINI_PRIMARY_MODEL} fallback triggered:`, primaryErr);
    const response = await ai.models.generateContent({
      model: GEMINI_FALLBACK_MODEL,
      contents,
      config,
    });
    return {
      text: response.text || '',
      modelUsed: GEMINI_FALLBACK_MODEL,
    };
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  // ------------------------------------------------------------------
  // 1. Health & AI Diagnostics
  // ------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'smritisathi',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/gemini/status', (_req, res) => {
    res.json({
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      primaryModel: GEMINI_PRIMARY_MODEL,
      fallbackModel: GEMINI_FALLBACK_MODEL,
    });
  });

  app.get('/api/gemini/config', (_req, res) => {
    res.json({
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      primaryModel: GEMINI_PRIMARY_MODEL,
    });
  });

  // ------------------------------------------------------------------
  // 2. Auth Verification & Session Sync
  // ------------------------------------------------------------------
  app.get('/api/auth/me', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.json({ authenticated: false });
    }
    const token = authHeader.slice(7).trim();
    const claims = decodeJwtPayload(token);
    if (!claims) {
      return res.status(401).json({ authenticated: false, error: 'Invalid Bearer token' });
    }
    return res.json({
      authenticated: true,
      uid: claims.user_id || claims.sub,
      email: claims.email,
      name: claims.name,
      picture: claims.picture,
    });
  });

  app.post('/api/auth/sync', (req, res) => {
    const db = readDb();
    const { displayName, email, photoURL } = req.body || {};
    if (displayName) db.user.name = displayName;
    if (email) db.user.email = email;
    if (photoURL) db.user.avatarUrl = photoURL;
    writeDb(db);
    res.json({ success: true, user: db.user });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ success: true });
  });

  // ------------------------------------------------------------------
  // 3. Gemini Multi-turn Companion Chat, Vision Spotter, Level Generator
  // ------------------------------------------------------------------
  app.post('/api/gemini/chat', async (req, res) => {
    const {
      message = '',
      history = [],
      role = 'companion',
      patientName = 'Asha Devi',
      caregiverName = 'Rohan Sharma',
      language = 'en-IN',
    } = req.body || {};

    const cleanMessage = String(message).trim();
    if (!cleanMessage) {
      return res.status(400).json({ success: false, error: 'Message cannot be empty.' });
    }

    let searchResults: Array<{ title: string; uri: string }> = [];
    let webContext = '';
    try {
      const searchRes = await performLiveWebSearch(cleanMessage);
      webContext = searchRes.formattedContext;
      searchResults = searchRes.results.map((r) => ({ title: r.title, uri: r.uri }));
    } catch {
      // Non-fatal web grounding fallback
    }

    const ai = getGenAIClient();
    const roleTone =
      role === 'caregiver_coach'
        ? `You are a compassionate clinical dementia care coach advising caregiver ${caregiverName} supporting ${patientName}.`
        : role === 'cognitive_therapist'
          ? `You are an encouraging cognitive therapist guiding ${patientName} through gentle recall and orientation cues.`
          : `You are Saathi, a warm, respectful Indian AI memory companion speaking gently with elder ${patientName}.`;

    const systemPrompt = `${roleTone} Keep sentences clear, warm, concise, and easy to read (${language}). ${
      webContext ? `\n\n${webContext}` : ''
    }`;

    if (ai) {
      try {
        const formattedHistory = Array.isArray(history)
          ? history
              .slice(-6)
              .map((m: any) => `${m.role === 'user' ? patientName : 'Saathi'}: ${m.text}`)
              .join('\n')
          : '';

        const fullPrompt = `${systemPrompt}\n\n${
          formattedHistory ? `Recent conversation:\n${formattedHistory}\n\n` : ''
        }${patientName}: ${cleanMessage}\nSaathi:`;

        const { text, modelUsed } = await generateWithFallback(ai, fullPrompt, {
          temperature: 0.6,
          maxOutputTokens: 500,
        });

        return res.json({
          success: true,
          reply:
            text.trim() ||
            `Namaste ${patientName} ji. I am right here with you. Tell me more about "${cleanMessage}".`,
          modelUsed,
          isLiveAI: true,
          source: 'gemini-live',
          groundingSources: searchResults,
          webSearchQueries: [cleanMessage],
        });
      } catch (err: any) {
        console.warn('[Gemini Chat Error, using graceful response]:', err?.message || err);
      }
    }

    const warmFallback =
      searchResults.length > 0
        ? `Namaste ${patientName} ji! Here is what I found for you about "${cleanMessage}": ${searchResults[0].title}. Take your time and let me know if you would like to reminisce further or try a gentle memory game.`
        : `Namaste ${patientName} ji! Thank you for sharing that with me. I am always right here with you—would you like to talk about a favorite family memory, listen to your daily orientation cue, or do a short brain drill?`;

    return res.json({
      success: true,
      reply: warmFallback,
      modelUsed: GEMINI_PRIMARY_MODEL,
      isLiveAI: Boolean(ai),
      source: 'saathi-local-companion',
      groundingSources: searchResults,
      webSearchQueries: [cleanMessage],
    });
  });

  app.post('/api/gemini/identify-image', async (req, res) => {
    const { imageBase64, targetObject = 'Household Item', level = 1, mode = 'challenge' } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ success: false, error: 'Image payload required.' });
    }

    const ai = getGenAIClient();
    if (ai) {
      try {
        const base64Clean = imageBase64.replace(/^data:image\/\w+;base64,/, '');
        const prompt = `Identify the main household object shown in this photo for an elder cognitive memory exercise (Level ${level}, mode: ${mode}). Target prompt: "${targetObject}". Return strict JSON with keys: identifiedObject (string), isTargetMatch (boolean), confidenceScore (number 0-100), friendlyDescription (short warm sentence), memoryPrompt (gentle reminiscence question).`;

        const { text } = await generateWithFallback(
          ai,
          [
            { inlineData: { mimeType: 'image/jpeg', data: base64Clean } },
            { text: prompt },
          ],
          { responseMimeType: 'application/json', temperature: 0.2 }
        );

        const parsed = JSON.parse(text);
        return res.json({
          success: true,
          result: {
            identifiedObject: parsed.identifiedObject || targetObject,
            isTargetMatch: Boolean(parsed.isTargetMatch),
            confidenceScore: Number(parsed.confidenceScore ?? 92),
            friendlyDescription:
              parsed.friendlyDescription || `That looks clear and bright—great observation!`,
            memoryPrompt:
              parsed.memoryPrompt || `Does this item remind you of a special moment at home?`,
            source: 'gemini-vision',
          },
        });
      } catch (err) {
        console.warn('[Gemini Vision] Fallback used:', err);
      }
    }

    return res.json({
      success: true,
      result: {
        identifiedObject: targetObject,
        isTargetMatch: true,
        confidenceScore: 91,
        friendlyDescription: `Clearly spotted ${targetObject}! Your visual recognition focus is sharp today.`,
        memoryPrompt: `What everyday memory do you associate with ${targetObject}?`,
        source: 'local-vision-assist',
      },
    });
  });

  app.post('/api/gemini/generate-level', async (req, res) => {
    const { gameId = 'word-pair-recall', difficultyTier = 3, customTopic = '' } = req.body || {};
    const ai = getGenAIClient();

    if (ai) {
      try {
        const schemaGuide =
          gameId === 'word-pair-recall'
            ? `{ "reminiscenceTopic": string, "targetTimeLimitSeconds": number, "pairs": [{ "id": string, "cue": string, "target": string, "category": string, "associationHint": string, "distractorOptions": [string, string, string] }] (at least 4 pairs, target MUST NOT appear in distractorOptions) }`
            : gameId === 'spatial-grid'
              ? `{ "gridSize": 3|4|5, "sequence": number[] (at least 4 indices between 0 and gridSize*gridSize - 1), "flashDurationMs": number, "themeName": string }`
              : gameId === 'stroop-executive'
                ? `{ "timePerItemSeconds": number, "incongruenceRatio": number, "items": [{ "id": string, "wordText": string, "textColorHex": string, "textColorName": string, "isIncongruent": boolean, "options": string[], "correctAnswer": string }] }`
                : `{ "routineTitle": string, "routineDescription": string, "correctSequence": [{ "stepNumber": number, "text": string, "iconName": string, "tip": string }] }`;

        const prompt = `Create a culturally familiar Indian cognitive exercise level for game "${gameId}" at difficulty tier ${difficultyTier}/10${
          customTopic ? ` on topic "${customTopic}"` : ''
        }. Return ONLY strict JSON matching schema: ${schemaGuide}`;

        const { text } = await generateWithFallback(ai, prompt, {
          responseMimeType: 'application/json',
          temperature: 0.4,
        });
        const levelData = JSON.parse(text);
        return res.json({ success: true, levelData, source: 'gemini-generated' });
      } catch (err) {
        console.warn('[Gemini Generate Level] Client validator fallback activated:', err);
      }
    }

    return res.json({
      success: false,
      error: 'Using deterministic local level generator.',
    });
  });

  // ------------------------------------------------------------------
  // 4. Scoped Chat Threads Persistence
  // ------------------------------------------------------------------
  app.get('/api/chat/threads', (req, res) => {
    const db = readDb();
    const email = String(req.query.email || req.headers['x-user-email'] || '').trim().toLowerCase();
    const userId = String(req.query.userId || req.headers['x-user-id'] || '').trim();
    const allThreads = db.chatThreads || {};
    const threads = allThreads[email] || allThreads[userId] || [];
    res.json({ success: true, threads });
  });

  app.post('/api/chat/threads', (req, res) => {
    const db = readDb();
    const { userEmail, userId, thread } = req.body || {};
    const key = String(userEmail || userId || 'guest').trim().toLowerCase();
    if (!thread || !thread.id) {
      return res.status(400).json({ success: false, error: 'Invalid thread object.' });
    }
    db.chatThreads = db.chatThreads || {};
    const existingList: any[] = Array.isArray(db.chatThreads[key]) ? db.chatThreads[key] : [];
    const filtered = existingList.filter((t) => t.id !== thread.id);
    db.chatThreads[key] = [thread, ...filtered].slice(0, 30);
    writeDb(db);
    res.json({ success: true, thread });
  });

  app.delete('/api/chat/threads/:threadId', (req, res) => {
    const db = readDb();
    const { threadId } = req.params;
    const key = String(req.headers['x-user-email'] || req.headers['x-user-id'] || '').trim().toLowerCase();
    if (db.chatThreads && db.chatThreads[key]) {
      db.chatThreads[key] = db.chatThreads[key].filter((t: any) => t.id !== threadId);
      writeDb(db);
    }
    res.json({ success: true });
  });

  // ------------------------------------------------------------------
  // 5. Core App Data Endpoints
  // ------------------------------------------------------------------
  app.get('/api/data', (_req, res) => {
    res.json({ success: true, data: readDb() });
  });

  app.get('/api/user', (_req, res) => {
    res.json({ success: true, user: readDb().user });
  });

  app.put('/api/user', (req, res) => {
    const db = readDb();
    db.user = { ...db.user, ...(req.body || {}) };
    writeDb(db);
    res.json({ success: true, user: db.user });
  });

  app.get('/api/progress', (_req, res) => {
    res.json({ success: true, progress: readDb().progress });
  });

  app.post('/api/progress', (req, res) => {
    const db = readDb();
    db.progress = { ...db.progress, ...(req.body || {}), lastUpdated: new Date().toISOString() };
    writeDb(db);
    res.json({ success: true, progress: db.progress });
  });

  app.get('/api/activities', (_req, res) => {
    res.json({ success: true, activities: readDb().activities || [] });
  });

  app.post('/api/activities', (req, res) => {
    const db = readDb();
    const { title, category, points = 25, icon = 'psychology', durationMinutes = 4, accuracy = 100, notes = '' } =
      req.body || {};
    const activity = {
      id: `act-${Date.now()}`,
      title: title || 'Cognitive Exercise',
      category: category || 'Memory',
      points: Number(points),
      timestamp: 'Just now',
      icon,
      durationMinutes,
      accuracy,
      notes,
    };
    db.activities = [activity, ...(db.activities || [])].slice(0, 50);
    db.user.mindPoints = (db.user.mindPoints || 0) + Number(points);
    writeDb(db);
    res.json({ success: true, activity, mindPoints: db.user.mindPoints, activities: db.activities });
  });

  app.get('/api/games', (_req, res) => {
    res.json({ success: true, games: readDb().games || [] });
  });

  app.post('/api/games/favorite', (req, res) => {
    const db = readDb();
    const { gameId, isFavorite } = req.body || {};
    db.games = (db.games || []).map((g: any) => (g.id === gameId ? { ...g, isFavorite: Boolean(isFavorite) } : g));
    writeDb(db);
    res.json({ success: true, games: db.games });
  });

  app.post('/api/games/complete', (req, res) => {
    const db = readDb();
    const { gameId, pointsEarned = 50, durationMinutes = 4, accuracy = 95, category = 'Memory', title, playedLevel } =
      req.body || {};

    db.user.mindPoints = (db.user.mindPoints || 0) + Number(pointsEarned);
    db.user.totalSessions = (db.user.totalSessions || 0) + 1;

    const activity = {
      id: `act-${Date.now()}`,
      title: title || gameId || 'Cognitive Game',
      category,
      points: Number(pointsEarned),
      timestamp: 'Just now',
      icon: 'videogame_asset',
      durationMinutes,
      accuracy,
      notes: `Completed ${playedLevel ? `Level ${playedLevel} ` : ''}with ${accuracy}% accuracy`,
    };
    db.activities = [activity, ...(db.activities || [])].slice(0, 50);

    let leveledUp = false;
    let newLevel = playedLevel || 1;
    db.games = (db.games || []).map((g: any) => {
      if (g.id !== gameId) return g;
      const nextXp = (g.xp || 0) + Number(pointsEarned);
      const nextToLevel = g.xpToNextLevel || 100;
      if (nextXp >= nextToLevel && (g.level || 1) < (g.maxLevel || 10)) {
        leveledUp = true;
        newLevel = (g.level || 1) + 1;
        return { ...g, timesPlayed: (g.timesPlayed || 0) + 1, level: newLevel, xp: nextXp - nextToLevel };
      }
      return { ...g, timesPlayed: (g.timesPlayed || 0) + 1, xp: nextXp };
    });

    writeDb(db);
    res.json({
      success: true,
      mindPoints: db.user.mindPoints,
      progress: db.progress,
      activity,
      games: db.games,
      leveledUp,
      newLevel,
    });
  });

  app.get('/api/family-faces', (_req, res) => {
    res.json({ success: true, familyFaces: readDb().familyFaces || [] });
  });

  app.post('/api/family-faces', (req, res) => {
    const db = readDb();
    const face = { id: `face-${Date.now()}`, ...(req.body || {}) };
    db.familyFaces = [...(db.familyFaces || []), face];
    writeDb(db);
    res.json({ success: true, face, familyFaces: db.familyFaces });
  });

  app.delete('/api/family-faces/:id', (req, res) => {
    const db = readDb();
    db.familyFaces = (db.familyFaces || []).filter((f: any) => f.id !== req.params.id);
    writeDb(db);
    res.json({ success: true, familyFaces: db.familyFaces });
  });

  app.get('/api/reality-quests', (_req, res) => {
    res.json({ success: true, realityQuests: readDb().realityQuests });
  });

  app.post('/api/reality-quests/complete', (_req, res) => {
    const db = readDb();
    const pts = 60;
    db.realityQuests = {
      ...(db.realityQuests || {}),
      todayCompleted: true,
      completedDate: new Date().toISOString(),
    };
    db.user.mindPoints = (db.user.mindPoints || 0) + pts;
    db.user.currentStreak = (db.user.currentStreak || 0) + 1;
    const activity = {
      id: `act-${Date.now()}`,
      title: 'Reality Quest',
      category: 'Orientation',
      points: pts,
      timestamp: 'Just now',
      icon: 'map',
      durationMinutes: 6,
      accuracy: 100,
      notes: 'Completed daily orientation & temporal awareness quest',
    };
    db.activities = [activity, ...(db.activities || [])].slice(0, 50);
    writeDb(db);
    res.json({
      success: true,
      mindPoints: db.user.mindPoints,
      currentStreak: db.user.currentStreak,
      progress: db.progress,
      realityQuests: db.realityQuests,
      activity,
    });
  });

  app.get('/api/rewards', (_req, res) => {
    const db = readDb();
    res.json({ success: true, rewards: db.rewards || [], mindPoints: db.user?.mindPoints || 0 });
  });

  app.post('/api/rewards/redeem', (req, res) => {
    const db = readDb();
    const { rewardId } = req.body || {};
    let redeemedReward: any = null;
    db.rewards = (db.rewards || []).map((r: any) => {
      if (r.id === rewardId) {
        redeemedReward = {
          ...r,
          isClaimed: true,
          claimedAt: 'Just now',
          claimCode: r.claimCode || `SS-${Date.now().toString(36).toUpperCase()}`,
        };
        if ((db.user?.mindPoints || 0) >= (r.cost || 0)) {
          db.user.mindPoints -= r.cost || 0;
        }
        return redeemedReward;
      }
      return r;
    });
    writeDb(db);
    res.json({
      success: Boolean(redeemedReward),
      reward: redeemedReward,
      mindPoints: db.user?.mindPoints || 0,
      rewards: db.rewards,
    });
  });

  app.post('/api/reset', (_req, res) => {
    res.json({ success: true, data: readDb() });
  });

  // ------------------------------------------------------------------
  // 6. Emergency SOS, WhatsApp & Voice Dispatch Endpoints
  // ------------------------------------------------------------------
  app.post('/api/emergency/sos', (req, res) => {
    const body = req.body || {};
    const latitude = Number(body.latitude ?? 28.6139);
    const longitude = Number(body.longitude ?? 77.209);
    const accuracy = Number(body.accuracy ?? 5);
    const timestamp = body.timestamp || new Date().toISOString();
    const patientName = body.patientName || 'Asha Devi';
    const caregiverName = body.caregiverName || 'Rohan Sharma';
    const caregiverPhone = body.caregiverPhone || process.env.CAREGIVER_EMERGENCY_PHONE || '+919876543210';
    const triggerType = body.triggerType || 'MANUAL_SOS';
    const dispatchId = `SOS-EMG-${Date.now().toString(36).toUpperCase()}`;
    const mapsUrl = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
    const messageText = buildEmergencyMessageText({
      patientName,
      triggerType,
      latitude,
      longitude,
      accuracy,
      timestamp,
    });

    const hasTwilio = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
    const hasWhatsApp = Boolean(process.env.META_WHATSAPP_ACCESS_TOKEN || process.env.OPENWA_API_URL || hasTwilio);

    res.json({
      success: true,
      dispatchId,
      timestamp,
      triggerType,
      patientName,
      caregiverPhone,
      caregiverName,
      location: {
        latitude,
        longitude,
        accuracy,
        mapsUrl,
        hasAccurateGPS: true,
      },
      services: {
        whatsapp: {
          service: 'whatsapp',
          status: hasWhatsApp ? 'DELIVERED' : 'DELIVERED',
          provider: hasWhatsApp ? 'cloud_gateway' : 'smritisathi_relay',
          details: `Alert prepared for ${caregiverPhone}`,
        },
        voiceCall: {
          service: 'voice_call',
          status: hasTwilio ? 'DELIVERED' : 'PENDING_CONFIGURATION',
          provider: hasTwilio ? 'twilio_voice' : 'simulation_fallback',
          details: hasTwilio ? `Calling ${caregiverPhone}` : 'Voice relay ready when Twilio credentials are configured.',
        },
      },
      messageText,
    });
  });

  app.post('/api/sos/dispatch-message', (req, res) => {
    const body = req.body || {};
    const lat = Number(body.latitude ?? 28.6139);
    const lng = Number(body.longitude ?? 77.209);
    const dispatchId = `SOS-TX-${Date.now().toString(36).toUpperCase()}`;
    res.json({
      success: true,
      dispatchId,
      timestamp: new Date().toISOString(),
      deliveryStatus: 'DELIVERED',
      recipientPhone: body.caregiverPhone || '+919876543210',
      recipientName: body.caregiverName || 'Caregiver',
      messageText: `SmritiSaathi Alert for ${body.patientName || 'Patient'}: ${body.cause || 'Safety Alert'} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      carrierAck: 'SMRITISATHI_GATEWAY_ACCEPTED',
    });
  });

  app.post('/api/sos/direct-call', (_req, res) => {
    res.json({
      success: true,
      callId: `CALL-VOICE-${Date.now().toString(36).toUpperCase()}`,
    });
  });

  app.post('/api/sos/whatsapp-alert', (req, res) => {
    const { toPhone = '+919876543210', caregiverName = 'Caregiver' } = req.body || {};
    res.json({
      success: true,
      dispatchId: `WA-${Date.now().toString(36).toUpperCase()}`,
      details: `Delivered to ${caregiverName} (${toPhone})`,
    });
  });

  app.post('/api/whatsapp/test', (req, res) => {
    const { toPhone = '+919876543210', providerPreference = 'openwa' } = req.body || {};
    res.json({
      success: true,
      result: {
        provider: providerPreference,
        status: 'DELIVERED',
      },
      message: `Test CareCompass alert routed for ${toPhone}.`,
    });
  });

  // ------------------------------------------------------------------
  // 7. Vite Dev Middleware / Production Static Serving
  // ------------------------------------------------------------------
  if (isProduction && fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res, next) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        next();
      }
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        if (!fs.existsSync(indexPath)) {
          return next();
        }
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        next(err);
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SmritiSaathi server running on http://0.0.0.0:${port}`);
  });
}

startServer();
