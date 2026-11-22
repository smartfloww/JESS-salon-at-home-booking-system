import { NextResponse } from 'next/server';
import { createAuthClient } from '@/lib/supabase/server';

interface BlockedDateInput {
  date?: unknown;
  reason?: unknown;
}

function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function getAuthenticatedClient() {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;
  return supabase;
}

/** GET /api/admin/blocked-dates */
export async function GET() {
  const supabase = await getAuthenticatedClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('blocked_dates')
    .select('blocked_date, reason')
    .order('blocked_date', { ascending: true });

  if (error) {
    console.error('Could not load blocked dates:', error);
    return NextResponse.json({ error: 'Could not load blocked dates.' }, { status: 500 });
  }

  return NextResponse.json({ blockedDates: data ?? [] });
}

/** POST /api/admin/blocked-dates */
export async function POST(request: Request) {
  const supabase = await getAuthenticatedClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  let body: BlockedDateInput;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  if (!isValidISODate(body.date)) {
    return NextResponse.json({ error: 'Please select a valid date.' }, { status: 400 });
  }
  if (body.reason !== undefined && body.reason !== null && typeof body.reason !== 'string') {
    return NextResponse.json({ error: 'Reason must be text.' }, { status: 400 });
  }

  const reason = typeof body.reason === 'string' ? body.reason.trim() || null : null;
  const { error } = await supabase
    .from('blocked_dates')
    .insert({ blocked_date: body.date, reason });

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'That date is already blocked.' }, { status: 409 });
    }
    if (error.code === '42501') {
      return NextResponse.json({ error: 'Only the salon admin can block dates.' }, { status: 403 });
    }
    console.error('Could not block date:', error);
    return NextResponse.json({ error: 'Could not block this date.' }, { status: 500 });
  }

  return NextResponse.json({ blockedDate: body.date }, { status: 201 });
}

/** DELETE /api/admin/blocked-dates */
export async function DELETE(request: Request) {
  const supabase = await getAuthenticatedClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  let body: BlockedDateInput;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  if (!isValidISODate(body.date)) {
    return NextResponse.json({ error: 'Please provide a valid date.' }, { status: 400 });
  }

  const { data, error } = await supabase
    .from('blocked_dates')
    .delete()
    .eq('blocked_date', body.date)
    .select('blocked_date')
    .maybeSingle();

  if (error) {
    if (error.code === '42501') {
      return NextResponse.json({ error: 'Only the salon admin can unblock dates.' }, { status: 403 });
    }
    console.error('Could not unblock date:', error);
    return NextResponse.json({ error: 'Could not unblock this date.' }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: 'That date is not currently blocked.' }, { status: 404 });
  }

  return NextResponse.json({ unblockedDate: data.blocked_date });
}
