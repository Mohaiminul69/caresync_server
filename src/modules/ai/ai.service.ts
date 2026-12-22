import { ApiError, GoogleGenAI, ThinkingLevel } from '@google/genai';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { env } from '../../config/env.ts';
import { HttpError } from '../../lib/http-error.ts';
import { dhakaNow } from '../../lib/time.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import { departmentsCollection } from '../department/department.model.ts';
import { doctorsCollection } from '../doctor/doctor.model.ts';
import slotService from '../slot/slot.service.ts';
import { aiChatsCollection, aiUsageCollection, URGENCIES, type AiChat, type AiMessage, type Triage } from './ai.model.ts';
import { systemPrompt } from './ai.prompt.ts';

const MAX_USER_TURNS = 12;
const CALLS_PER_HOUR = 20;

const client = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null;
/** Tried in order; free-tier models are often busy, so a spare keeps the assistant answering. */
const MODELS = [...new Set([env.GEMINI_MODEL, ...env.GEMINI_FALLBACK_MODELS.split(',').map((m) => m.trim()).filter(Boolean)])];
/** Errors worth retrying on another model: model retired (404), rate limit, server error, overloaded, deadline. */
const RETRYABLE = new Set([404, 429, 500, 503, 504]);

function answerSchema(slugs: [string, ...string[]]) {
  return z.object({
    reply: z.string(),
    stage: z.enum(['asking', 'triage', 'not_medical']),
    triage: z
      .object({
        department: z.enum(slugs),
        urgency: z.enum(URGENCIES),
        howSoon: z.string(),
        summary: z.string(),
        redFlags: z.array(z.string()),
        selfCare: z.array(z.string()),
        mode: z.enum(['online', 'in-person', 'either']),
      })
      .nullable(),
  });
}

/** Asks Gemini for the next reply. Returns null when it gave no usable answer (e.g. blocked by safety filters). */
async function askModel(history: AiMessage[]) {
  if (!client) throw new HttpError(503, 'AI_NOT_CONFIGURED', 'The AI assistant is not available right now.');
  const departments = await departmentsCollection.find({}, { projection: { slug: 1, name: 1, blurb: 1 } }).sort({ slug: 1 }).toArray();
  const schema = answerSchema(departments.map((d) => d.slug) as [string, ...string[]]);
  // Gemini takes plain JSON Schema; the $schema marker is left out.
  const jsonSchema: Record<string, unknown> = { ...z.toJSONSchema(schema) };
  delete jsonSchema.$schema;

  let lastError: unknown;
  for (const model of MODELS) {
    try {
      const response = await client.models.generateContent({
        model,
        // Gemini calls the assistant's turns "model".
        contents: history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        config: {
          systemInstruction: systemPrompt(departments),
          // Structured output: the reply must match the schema, so the department is always a real one.
          responseMimeType: 'application/json',
          responseJsonSchema: jsonSchema,
          temperature: 0.6,
          // A little thinking improves judgement; more only adds delay. Gemini 2.x takes a budget instead of a level.
          thinkingConfig: model.startsWith('gemini-2.') ? { thinkingBudget: 512 } : { thinkingLevel: ThinkingLevel.LOW },
          // Also sent to Google as the server-side deadline, so a stuck model gives way to the next one.
          httpOptions: { timeout: 25_000 },
        },
      });
      const parsed = schema.safeParse(JSON.parse(response.text ?? 'null'));
      return parsed.success ? parsed.data : null;
    } catch (err) {
      if (err instanceof SyntaxError) return null;
      if (err instanceof ApiError && RETRYABLE.has(err.status)) {
        // Busy, rate limited or too slow: try the next model.
        console.warn(`Gemini ${model} unavailable (${err.status}), trying the next model`);
        lastError = err;
        continue;
      }
      if (err instanceof ApiError) {
        console.error('Gemini API error', err.status, err.message);
        throw new HttpError(502, 'AI_UNAVAILABLE', 'The assistant could not answer right now. Please try again.');
      }
      throw err;
    }
  }
  console.error('All Gemini models unavailable', lastError instanceof ApiError ? lastError.message : lastError);
  throw new HttpError(503, 'AI_BUSY', 'The assistant is busy. Please try again in a minute.');
}

/** Up to three verified doctors from the department, with their next open slot. */
async function suggestDoctors(triage: Triage) {
  const doctors = await doctorsCollection
    .find({ status: 'verified', department: triage.department })
    .sort({ rating: -1, reviewCount: -1, _id: 1 })
    .limit(8)
    .toArray();
  const today = dhakaNow().date;
  const withSlots = await Promise.all(
    doctors.map(async (d) => {
      const slots = await slotService.availability(d, today, 7);
      const open = slots.filter((s) => s.available && (triage.mode === 'either' || s.mode === triage.mode));
      return { doctor: d, next: open[0] ?? slots.find((s) => s.available) ?? null };
    })
  );
  return withSlots
    .sort((a, b) => Number(Boolean(b.next)) - Number(Boolean(a.next)))
    .slice(0, 3)
    .map(({ doctor: d, next }) => ({
      slug: d.slug,
      name: d.name,
      image: d.image,
      department: d.department,
      specialty: d.specialty,
      area: d.area,
      city: d.city,
      fee: d.fee,
      rating: d.rating,
      reviewCount: d.reviewCount,
      nextSlot: next ? { date: next.date, startTime: next.startTime, mode: next.mode } : null,
    }));
}

const view = async (chat: AiChat) => ({
  id: chat._id!.toHexString(),
  title: chat.title,
  updatedAt: chat.updatedAt,
  messages: await Promise.all(
    chat.messages.map(async (m) => ({
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
      triage: m.triage ?? null,
      // Looked up fresh, so slots and availability are current when an old chat is reopened.
      doctors: m.triage ? await suggestDoctors(m.triage) : [],
    }))
  ),
});

async function findOwnChat(user: AuthUser, id: string) {
  const chat = ObjectId.isValid(id) ? await aiChatsCollection.findOne({ _id: new ObjectId(id), userId: user.id }) : null;
  if (!chat) throw new HttpError(404, 'CHAT_NOT_FOUND', 'This conversation could not be found.');
  return chat;
}

const chat = async (user: AuthUser, input: { chatId?: string; message: string }) => {
  if (!client) throw new HttpError(503, 'AI_NOT_CONFIGURED', 'The AI assistant is not available right now.');
  const existing = input.chatId ? await findOwnChat(user, input.chatId) : null;
  if (existing && existing.messages.filter((m) => m.role === 'user').length >= MAX_USER_TURNS) {
    throw new HttpError(409, 'CHAT_TOO_LONG', 'This health check is long enough. Start a new one to continue.');
  }
  const since = new Date(Date.now() - 3_600_000);
  if ((await aiUsageCollection.countDocuments({ userId: user.id, createdAt: { $gte: since } })) >= CALLS_PER_HOUR) {
    throw new HttpError(429, 'AI_LIMIT', 'You have reached the hourly limit for the assistant. Please try again later.');
  }

  const now = new Date();
  const userMessage: AiMessage = { role: 'user', content: input.message, createdAt: now };
  const history = [...(existing?.messages ?? []), userMessage];
  await aiUsageCollection.insertOne({ userId: user.id, createdAt: now });
  const answer = await askModel(history);

  const assistant: AiMessage = answer
    ? { role: 'assistant', content: answer.reply, triage: answer.stage === 'triage' ? answer.triage : null, createdAt: new Date() }
    : {
        role: 'assistant',
        content: 'I can’t help with that here. If you feel unwell or unsafe, please call 999 or speak to a doctor.',
        triage: null,
        createdAt: new Date(),
      };

  let saved: AiChat;
  if (existing) {
    await aiChatsCollection.updateOne(
      { _id: existing._id },
      { $push: { messages: { $each: [userMessage, assistant] } }, $set: { updatedAt: assistant.createdAt } }
    );
    saved = { ...existing, messages: [...history, assistant], updatedAt: assistant.createdAt };
  } else {
    const title = input.message.length > 48 ? `${input.message.slice(0, 45).trimEnd()}…` : input.message;
    const doc: AiChat = { userId: user.id, title, messages: [userMessage, assistant], createdAt: now, updatedAt: assistant.createdAt };
    const { insertedId } = await aiChatsCollection.insertOne(doc);
    saved = { ...doc, _id: insertedId };
  }

  const last = (await view({ ...saved, messages: [assistant] })).messages[0]!;
  return { chatId: saved._id!.toHexString(), title: saved.title, message: last };
};

const listChats = async (user: AuthUser) => {
  const chats = await aiChatsCollection
    .find({ userId: user.id }, { projection: { title: 1, updatedAt: 1 } })
    .sort({ updatedAt: -1 })
    .limit(10)
    .toArray();
  return chats.map((c) => ({ id: c._id.toHexString(), title: c.title, updatedAt: c.updatedAt }));
};

const getChat = async (user: AuthUser, id: string) => view(await findOwnChat(user, id));

const deleteChat = async (user: AuthUser, id: string) => {
  const chat = await findOwnChat(user, id);
  await aiChatsCollection.deleteOne({ _id: chat._id });
};

export default { chat, listChats, getChat, deleteChat, enabled: () => Boolean(client) };
