'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency, formatDateLong, formatTime } from '@/lib/booking';
import '@/components/booking/booking.css';

interface BookingConfirmation {
  reference: string;
  status: string;
  appointmentDate: string;
  departureHour: number;
  committedHours: number;
  travelHours: number;
  serviceAreaLabel: string;
  totalPrice: number;
  haircutQuantity: number;
  haircutTypeNotes: string | null;
  majorSelections: { name: string; variantLabel: string; price: number; durationHours: number }[];
  customerName: string;
}

function ConfirmationContent() {
  const params = useSearchParams();
  const reference = params.get('ref');
  const [booking, setBooking] = useState<BookingConfirmation | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!reference) {
      setError('No booking reference provided.');
      return;
    }
    fetch(`/api/bookings/${encodeURIComponent(reference)}`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Booking not found.');
        setBooking(data);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load booking.'));
  }, [reference]);

  if (error) {
    return (
      <div className="booking-result booking-result-message">
        <span className="result-mark result-mark-error" aria-hidden="true">!</span>
        <p className="result-eyebrow">BOOKING STATUS</p>
        <h1>{error}</h1>
        <Link href="/book" className="btn btn-primary result-action">
          Book again
        </Link>
      </div>
    );
  }

  if (!booking) {
    return <div className="booking-result booking-result-message"><p className="result-eyebrow">BOOKING STATUS</p><h1>Loading your appointment…</h1></div>;
  }

  const arrivalMin = booking.departureHour * 60 + Math.round(booking.travelHours * 60);
  const completionMin = booking.departureHour * 60 + booking.committedHours * 60;
  const isCancelled = booking.status === 'cancelled';
  const isCompleted = booking.status === 'completed';

  return (
    <div className="booking-result">
      <div className={`result-mark${isCancelled ? ' result-mark-cancelled' : isCompleted ? ' result-mark-completed' : ''}`} aria-hidden="true">
        {isCancelled ? '×' : isCompleted ? '✓' : '✓'}
      </div>
      <p className="result-eyebrow">{isCancelled ? 'BOOKING UPDATE' : 'BOOKING CONFIRMED'}</p>
      <h1>
        {isCancelled
          ? 'This appointment was cancelled'
          : isCompleted
            ? 'Appointment completed'
            : 'Your appointment is booked'}
      </h1>
      <div className="result-reference">Booking reference <strong>{booking.reference}</strong></div>
      <p className="result-intro">
        {isCancelled
          ? 'This booking is no longer active. Please contact Jess if you have any questions.'
          : isCompleted
            ? 'Thank you for choosing JESS Salon at Home.'
            : `Thank you, ${booking.customerName}. Jess will be in contact with you after reviewing your appointment details.`}
      </p>

      <div className="result-detail">
        <div className="result-card-heading">
          <div>
            <span className="result-card-kicker">APPOINTMENT DETAILS</span>
            <h2>Your visit</h2>
          </div>
          <span className={`result-status${isCancelled ? ' is-cancelled' : isCompleted ? ' is-completed' : ''}`}>
            {isCancelled ? 'Cancelled' : isCompleted ? 'Completed' : 'New booking'}
          </span>
        </div>
        <div className="ac-grid">
          <div className="row"><span className="k">Service area</span><span className="v">{booking.serviceAreaLabel}</span></div>
          <div className="row"><span className="k">Date</span><span className="v">{formatDateLong(booking.appointmentDate)}</span></div>
          <div className="row"><span className="k">Departure</span><span className="v">{formatTime(booking.departureHour * 60)}</span></div>
          <div className="row"><span className="k">Estimated arrival</span><span className="v">{formatTime(arrivalMin)}</span></div>
          <div className="row"><span className="k">Estimated completion</span><span className="v">{formatTime(completionMin)}</span></div>
        </div>

        <div className="ac-services">
          <h3>Selected services</h3>
          {booking.haircutQuantity > 0 && (
            <div className="svc"><b>{booking.haircutQuantity} haircut(s)</b>{booking.haircutTypeNotes && <small> · {booking.haircutTypeNotes}</small>}</div>
          )}
          {booking.majorSelections.map((service, index) => (
            <div className="svc" key={index}>
              <b>{service.name}</b>
              <small> · {service.variantLabel} · {formatCurrency(service.price)} · {service.durationHours}h</small>
            </div>
          ))}
        </div>

        <div className="result-total">
          <span>Total service price</span>
          <strong>{formatCurrency(booking.totalPrice)}</strong>
        </div>
      </div>

      <div className="result-actions">
        <Link href="/" className="btn btn-ghost">Back to home</Link>
        <Link href="/services" className="btn btn-ghost">View services</Link>
      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <main className="page-main">
      <Suspense fallback={<div className="booking-result">Loading…</div>}>
        <ConfirmationContent />
      </Suspense>
    </main>
  );
}
