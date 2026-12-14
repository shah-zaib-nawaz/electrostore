import { getSession } from '@/server/auth-guard';
import { Conversation } from '@/server/models/Conversation';
import { connectToDatabase } from '@/lib/db';
import { generateCatalogFallbackReply, generateProviderReply } from '@/server/ai/provider';
import { checkRateLimit } from '@/lib/rate-limit';

export const maxDuration = 60;

async function persistAssistantMessage(
  conversationId: string | undefined,
  userId: string | undefined,
  context: any,
  messages: any[],
  text: string
) {
  if (!conversationId) return;
  try {
    await Conversation.findOneAndUpdate(
      { _id: conversationId },
      {
        $set: {
          userId,
          context: context || { lastViewedProducts: [] },
          isActive: true,
        },
        $push: {
          messages: {
            $each: [
              ...messages.slice(-1),
              {
                id: `asst-${Date.now()}`,
                role: 'assistant',
                content: text,
                createdAt: new Date(),
              },
            ],
          },
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.error('Failed to persist conversation history:', err);
  }
}

function createPlainTextStreamResponse(text: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export async function POST(req: Request) {
  const { messages, id: conversationId, context } = await req.json();
  const session = await getSession();

  const rateKey = `chat:${session?.user?.id || req.headers.get('x-forwarded-for') || 'anon'}`;
  const rate = checkRateLimit(rateKey, 20, 60_000);
  if (!rate.allowed) {
    return createPlainTextStreamResponse(
      `Rate limit reached (20 messages/minute). Please wait ${rate.retryAfterSeconds}s before sending another message.`
    );
  }

  await connectToDatabase();

  const lastUserMessage = messages[messages.length - 1]?.content || '';
  const isSimpleGreeting = /^(hi|hello|hey|help|store hours|shipping policy|return policy)/i.test(
    lastUserMessage.trim()
  );

  // Try configured cloud AI providers (OpenAI -> Vercel AI Gateway -> Groq -> Gemini -> OpenRouter) with RAG context
  const providerReply = await generateProviderReply(messages, isSimpleGreeting, session?.user?.id);

  if (providerReply) {
    await persistAssistantMessage(
      conversationId,
      session?.user?.id,
      context,
      messages,
      providerReply.text
    );
    return createPlainTextStreamResponse(providerReply.text);
  }

  // Zero-key / offline fallback powered by live MongoDB product catalog
  const fallbackText = await generateCatalogFallbackReply(lastUserMessage, session?.user?.id);
  await persistAssistantMessage(conversationId, session?.user?.id, context, messages, fallbackText);
  return createPlainTextStreamResponse(fallbackText);
}
