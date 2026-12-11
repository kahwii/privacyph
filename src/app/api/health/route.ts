import { NextResponse } from 'next/server';
import { serviceClient } from '@/lib/supabase';

/**
 * Liveness check, and the thing that keeps the database awake.
 *
 * Supabase pauses a free project after a week of too little activity, and a
 * portfolio project is idle for weeks at a time by nature. The failure is
 * quiet and lands at the worst possible moment: the link sits on a resume,
 * nobody opens it for a month, and the first person who does gets a dead
 * site. Not a degraded answer -- no retrieval at all.
 *
 * A scheduled request to this route counts as activity. It reads real rows
 * from both tables and never touches the language model, so keeping the project alive
 * costs no generation quota. See .github/workflows/keepalive.yml.
 *
 * force-dynamic matters: cached at the edge, this would answer without ever
 * reaching Supabase, and would keep nothing awake while reporting that all
 * was well.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const started = Date.now();

  try {
    // Real reads, not a bare count. The first version ran a single
    // head-only count twice a week; every run succeeded and Supabase still
    // warned on 11 December that the project had too little activity to stay
    // awake. Their threshold is unpublished, so this reads actual rows from
    // both tables the app depends on -- still no language model, still cheap.
    const db = serviceClient();
    const [docs, chunks] = await Promise.all([
      db.from('documents').select('short_code, is_current'),
      db.from('chunks').select('id, section_label, content').limit(25),
    ]);

    if (docs.error) throw new Error(docs.error.message);
    if (chunks.error) throw new Error(chunks.error.message);

    const current = (docs.data ?? []).filter((d) => d.is_current).length;

    return NextResponse.json({
      ok: true,
      currentIssuances: current,
      documents: docs.data?.length ?? 0,
      chunksRead: chunks.data?.length ?? 0,
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    // 503 rather than 500: this is the database being unreachable or asleep,
    // which is exactly what the caller is checking for, and it makes a
    // scheduled run fail loudly instead of passing on a JSON error body.
    return NextResponse.json(
      { ok: false, error: (err as Error).message, latencyMs: Date.now() - started },
      { status: 503 }
    );
  }
}
