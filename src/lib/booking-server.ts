import { randomBytes } from 'crypto';
import { createServiceClient, getAdminUser } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import {
  calculateDuration,
  calculatePricing,
  getServiceArea,
  validateCombination,
  buildBlock,
  blocksOverlap,
  formatCurrency,
  type BookingSelection,
  type TimeBlock,
} from '@/lib/booking';
import { findBookableMajorService, findVariant } from '@/lib/catalogue';
import {
  getDashboardDateRange,
  summarizeDashboardBookings,
  type AdminDashboardStats,
  type DashboardPeriod,
} from '@/lib/admin-dashboard';

export interface MajorSelectionRow {
  serviceId: string;
  variantId: string;
  name: string;
  variantLabel: string;
  price: number;
  durationHours: number;
}

export interface BookingRow {
  id: string;
  reference: string;
  status: 'new' | 'cancelled' | 'completed';
  cancellation_reason: string | null;
  cancellation_note: string | null;
  customer_name: string;
  customer_email: string;
  customer_mobile: string;
  service_address: string;
  service_area_id: string;
  service_area_label: string;
  haircut_quantity: number;
  haircut_type_notes: string | null;
  major_selections: MajorSelectionRow[];
  total_price: number;
  appointment_date: string;
  departure_hour: number;
  committed_hours: number;
  travel_hours: number;
  service_hours: number;
  block_start_min: number;
  block_end_min: number;
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
  completed_at: string | null;
}

export interface CreateBookingInput extends BookingSelection {
  customerName: string;
  customerEmail: string;
  customerMobile: string;
  serviceAddress: string;
  appointmentDate: string;
  departureHour: number;
}

export interface CreateBookingResult {
  ok: boolean;
  error?: string;
  booking?: BookingRow;
}

function generateBookingReference() {
  return 'JESS-' + randomBytes(3).toString('hex').toUpperCase();
}

export function resolveBooking(input: CreateBookingInput) {
  const haircutQuantity = Math.max(0, Math.floor(input.haircutQuantity || 0));
  const selections = Array.isArray(input.majorSelections) ? input.majorSelections : [];
  const majorRows: MajorSelectionRow[] = selections.map((selection) => {
    const service = findBookableMajorService(selection.serviceId);
    if (!service) throw new Error(`Unknown or unavailable for online booking: ${selection.serviceId}`);
    const variant = findVariant(service, selection.variantId);
    if (!variant) throw new Error(`Unknown variant: ${selection.variantId}`);
    return {
      serviceId: service.id,
      variantId: variant.id,
      name: service.name,
      variantLabel: variant.label,
      price: variant.price,
      durationHours: variant.durationHours,
    };
  });

  const selection: BookingSelection = {
    haircutQuantity,
    haircutTypeNotes: input.haircutTypeNotes?.trim() || undefined,
    majorSelections: majorRows.map(({ serviceId, variantId }) => ({ serviceId, variantId })),
    serviceAreaId: input.serviceAreaId,
  };
  const combination = validateCombination(haircutQuantity, majorRows.length);
  if (!combination.valid) throw new Error(combination.reason ?? 'Invalid service combination.');

  const area = getServiceArea(input.serviceAreaId);
  if (!area) throw new Error('Please select a valid service area.');
  const pricing = calculatePricing(selection);
  const duration = calculateDuration(selection);
  const block = buildBlock(input.departureHour, duration.committedHours);
  if (block.startMin < 8 * 60 || block.endMin > 18 * 60) {
    throw new Error('The selected time does not fit within JESS’s working hours (8 AM–6 PM).');
  }

  return { selection, pricing, duration, block, majorRows, areaLabel: area.label };
}

export async function getReservedBlocks(dateISO: string): Promise<TimeBlock[]> {
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await createServiceClient()
    .from('new_bookings')
    .select('block_start_min, block_end_min')
    .eq('appointment_date', dateISO)
    .in('status', ['new', 'completed']);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    startMin: row.block_start_min,
    endMin: row.block_end_min,
  }));
}

export async function isDateBlocked(dateISO: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const { data, error } = await createServiceClient()
    .from('blocked_dates')
    .select('blocked_date')
    .eq('blocked_date', dateISO)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function isSlotAvailable(dateISO: string, block: TimeBlock): Promise<boolean> {
  const reserved = await getReservedBlocks(dateISO);
  return !reserved.some((existing) => blocksOverlap(block, existing));
}

export async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Online booking is unavailable. Please contact JESS directly.' };
  }

  let resolved: ReturnType<typeof resolveBooking>;
  try {
    resolved = resolveBooking(input);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid booking.' };
  }

  if (await isDateBlocked(input.appointmentDate)) {
    return { ok: false, error: 'This date is unavailable for new bookings. Please choose another date.' };
  }
  if (!(await isSlotAvailable(input.appointmentDate, resolved.block))) {
    return { ok: false, error: 'This time slot was just taken. Please select another departure time.' };
  }

  const { pricing, duration, block, majorRows, areaLabel } = resolved;
  const { data, error } = await createServiceClient()
    .from('new_bookings')
    .insert({
      reference: generateBookingReference(),
      status: 'new',
      customer_name: input.customerName.trim(),
      customer_email: input.customerEmail.trim(),
      customer_mobile: input.customerMobile.trim(),
      service_address: input.serviceAddress.trim(),
      service_area_id: input.serviceAreaId,
      service_area_label: areaLabel,
      haircut_quantity: resolved.selection.haircutQuantity,
      haircut_type_notes: resolved.selection.haircutTypeNotes ?? null,
      major_selections: majorRows,
      total_price: pricing.totalPrice,
      appointment_date: input.appointmentDate,
      departure_hour: input.departureHour,
      committed_hours: duration.committedHours,
      travel_hours: duration.travelHours,
      service_hours: duration.serviceHours,
      block_start_min: block.startMin,
      block_end_min: block.endMin,
    })
    .select()
    .single();

  if (error) {
    console.error('Could not create booking:', error);
    return { ok: false, error: 'Could not save this booking. Please try again.' };
  }
  return { ok: true, booking: data as unknown as BookingRow };
}

export async function requireAdmin() {
  const user = await getAdminUser();
  if (!user) throw new Error('Unauthorized. Admin sign-in required.');
  return user;
}

export async function listBookings(status: string): Promise<BookingRow[]> {
  await requireAdmin();
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await createServiceClient()
    .from('new_bookings')
    .select('*')
    .eq('status', status)
    .order('appointment_date', { ascending: true })
    .order('departure_hour', { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as BookingRow[];
}

export async function getAdminDashboardStats(period: DashboardPeriod): Promise<AdminDashboardStats> {
  await requireAdmin();
  if (!isSupabaseConfigured()) throw new Error('Database not configured.');
  const range = getDashboardDateRange(period);
  const { data, error } = await createServiceClient()
    .from('new_bookings')
    .select('appointment_date, status, total_price')
    .gte('appointment_date', range.startDate)
    .lte('appointment_date', range.endDate)
    .in('status', ['new', 'cancelled', 'completed']);
  if (error) throw error;
  return summarizeDashboardBookings(data ?? [], range);
}

export async function completeBooking(bookingId: string) {
  await requireAdmin();
  if (!isSupabaseConfigured()) throw new Error('Database not configured.');
  const { data, error } = await createServiceClient()
    .from('new_bookings')
    .update({ status: 'completed', completed_at: new Date().toISOString() })
    .eq('id', bookingId)
    .eq('status', 'new')
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Booking could not be completed.');
  return data as unknown as BookingRow;
}

export async function cancelBooking(bookingId: string, note?: string) {
  await requireAdmin();
  if (!isSupabaseConfigured()) throw new Error('Database not configured.');
  const { data, error } = await createServiceClient()
    .from('new_bookings')
    .update({
      status: 'cancelled',
      cancellation_reason: 'admin_cancellation',
      cancellation_note: note?.trim() || null,
      cancelled_at: new Date().toISOString(),
    })
    .eq('id', bookingId)
    .eq('status', 'new')
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Booking could not be cancelled.');
  return data as unknown as BookingRow;
}

export async function getBookingByReference(reference: string): Promise<BookingRow | null> {
  if (!isSupabaseConfigured()) return null;
  const { data, error } = await createServiceClient()
    .from('new_bookings')
    .select('*')
    .eq('reference', reference)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as BookingRow) ?? null;
}

export { formatCurrency };
