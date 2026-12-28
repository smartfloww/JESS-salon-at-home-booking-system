import { NextResponse } from 'next/server';
import { createBooking } from '@/lib/booking-server';
import { isSupabaseConfigured } from '@/lib/env';
import { getManilaDateTime } from '@/lib/booking';
import type { BookingSelection } from '@/lib/booking';

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Online booking is unavailable. Please contact JESS directly.' },
      { status: 503 },
    );
  }

  let body: BookingSelection & {
    customerName: string;
    customerEmail: string;
    customerMobile: string;
    serviceAddress: string;
    appointmentDate: string;
    departureHour: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const required = [
    'customerName', 'customerEmail', 'customerMobile', 'serviceAddress',
    'appointmentDate', 'departureHour', 'serviceAreaId',
  ] as const;
  for (const field of required) {
    if (body[field] === undefined || String(body[field]).trim() === '') {
      return NextResponse.json({ error: `Missing field: ${field}.` }, { status: 400 });
    }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.customerEmail)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }
  const mobileDigits = body.customerMobile.replace(/[^\d]/g, '');
  if (mobileDigits.length < 7 || mobileDigits.length > 15) {
    return NextResponse.json({ error: 'Please enter a valid mobile number.' }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.appointmentDate)) {
    return NextResponse.json({ error: 'Invalid appointment date.' }, { status: 400 });
  }
  const appointment = new Date(`${body.appointmentDate}T00:00:00.000Z`);
  if (Number.isNaN(appointment.getTime()) || appointment.toISOString().slice(0, 10) !== body.appointmentDate) {
    return NextResponse.json({ error: 'Invalid appointment date.' }, { status: 400 });
  }

  const manilaNow = getManilaDateTime();
  if (body.appointmentDate < manilaNow.date) {
    return NextResponse.json({ error: 'Appointment date cannot be in the past.' }, { status: 400 });
  }
  const departureHour = Number(body.departureHour);
  if (!Number.isInteger(departureHour) || departureHour < 8 || departureHour > 18) {
    return NextResponse.json({ error: 'Invalid departure time.' }, { status: 400 });
  }
  if (body.appointmentDate === manilaNow.date && departureHour * 60 <= manilaNow.minutes) {
    return NextResponse.json(
      { error: 'Please choose a departure time that has not passed in Manila time.' },
      { status: 422 },
    );
  }

  try {
    const result = await createBooking({
      haircutQuantity: Number(body.haircutQuantity) || 0,
      haircutTypeNotes: body.haircutTypeNotes,
      majorSelections: Array.isArray(body.majorSelections) ? body.majorSelections : [],
      serviceAreaId: body.serviceAreaId,
      customerName: body.customerName,
      customerEmail: body.customerEmail,
      customerMobile: body.customerMobile,
      serviceAddress: body.serviceAddress,
      appointmentDate: body.appointmentDate,
      departureHour,
    });
    if (!result.ok || !result.booking) {
      return NextResponse.json({ error: result.error }, { status: 422 });
    }
    return NextResponse.json({ bookingReference: result.booking.reference });
  } catch (error) {
    console.error('Could not create booking:', error);
    return NextResponse.json({ error: 'Could not save this booking. Please try again.' }, { status: 500 });
  }
}
