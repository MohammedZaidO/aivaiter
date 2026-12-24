import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleConciergeMessage } from '@/lib/services/concierge';

const chatSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  lang: z.enum(['en', 'ar', 'hi', 'fr']).optional(),
  tableCode: z.string().trim().max(20).optional(),
  guestName: z.string().trim().max(120).optional(),
  guestPhone: z.string().trim().max(40).optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = chatSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Message is required.' },
        { status: 400 },
      );
    }

    const result = await handleConciergeMessage(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    console.error('Concierge API error:', err);
    return NextResponse.json({ error: 'Failed to process message' }, { status: 500 });
  }
}
