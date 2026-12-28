import { NextResponse } from 'next/server';
import { getBookingByReference } from '@/lib/booking-server';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id: reference } = await context.params;
  if (!reference) {
    return NextResponse.json({ error: 'Missing booking reference.' }, { status: 400 });
  }

  try {
    const booking = await getBookingByReference(reference);
    if (!booking) return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });

    return NextResponse.json({
      reference: booking.reference,
      status: booking.status,
      appointmentDate: booking.appointment_date,
      departureHour: booking.departure_hour,
      committedHours: booking.committed_hours,
      travelHours: booking.travel_hours,
      serviceHours: booking.service_hours,
      serviceAreaLabel: booking.service_area_label,
      totalPrice: booking.total_price,
      haircutQuantity: booking.haircut_quantity,
      haircutTypeNotes: booking.haircut_type_notes,
      majorSelections: booking.major_selections,
      cancellationReason: booking.cancellation_reason,
      customerName: booking.customer_name,
    });
  } catch (error) {
    console.error('Could not load booking confirmation:', error);
    return NextResponse.json({ error: 'Could not load booking.' }, { status: 500 });
  }
}
