/**
 * JESS Salon at Home — business-logic unit tests.
 *
 * Pure tests for the booking rules (service combinations, pricing,
 * scheduling). No database, no network, no mocks of external services.
 *
 * Run with:  npm test
 * (which runs `tsx --test tests/booking.test.ts`)
 */

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  validateCombination,
  calculatePricing,
  haircutTotal,
  serviceHours,
  calculateDuration,
  roundUpToHour,
  getDepartureSlots,
  getManilaDateTime,
  buildBlock,
  blocksOverlap,
  formatCurrency,
  formatTime,
  toISODate,
  type BookingSelection,
  type TimeBlock,
} from '../src/lib/booking';
import {
  BOOKABLE_MAJOR_CATEGORIES,
  BOOKABLE_MAJOR_SERVICES,
  HAIRCUT_GROUPS,
  HAIRCUT_PROMOS,
  MAJOR_CATEGORIES,
  MAJOR_SERVICES,
  findBookableMajorService,
  findMajorService,
  findVariant,
  SERVICE_AREAS,
} from '../src/lib/catalogue';
import {
  getDashboardDateRange,
  summarizeDashboardBookings,
} from '../src/lib/admin-dashboard';
import { resolveBooking } from '../src/lib/booking-server';

function sel(haircutQuantity: number, majorIds: [string, string][]): BookingSelection {
  return {
    haircutQuantity,
    majorSelections: majorIds.map(([serviceId, variantId]) => ({ serviceId, variantId })),
    serviceAreaId: 'metro-manila',
  };
}

test('catalogue matches the approved service names and booking availability', () => {
  assert.deepEqual(HAIRCUT_GROUPS.flatMap((group) => group.services), [
    'Classic Haircut',
    'Modern Haircut',
    'Pixie Cut',
    'Bob Cut',
    'Bixie Cut',
    'Wolf Cut',
    'Layered Cut',
    'Curtain Bangs',
    'Haircut for Busy Moms',
    "Kids' Haircut",
    'Haircut for Busy Professionals',
    'Haircut for Senior Citizens',
    'Haircut for Basketball Players',
    'Haircut for Persons with Disabilities (PWD)',
    'Haircut for Persons with Special Needs',
  ]);
  assert.deepEqual(HAIRCUT_PROMOS, [
    { name: 'Haircut promo', details: 'For 10 people', price: 3000 },
    { name: 'Event haircut promo', details: 'For 20–30 people', price: 5000 },
  ]);
  assert.deepEqual(MAJOR_CATEGORIES.map((category) => category.title), [
    'Toupee Haircut & Hairstyling',
    'Hair Coloring',
    'Hair Treatments',
  ]);
  assert.deepEqual(MAJOR_CATEGORIES.flatMap((category) => category.services), [
    'Haircut and Hairstyling for Toupee Hair',
    'Hair Blending',
    'Basic Hair Color',
    'Fashion Hair Color w/Treatment',
    'Highlights w/ Toner',
    'Highlights, Toner w/ Deep Treatment',
    'Hair Color Correction',
    'Hot Oil Treatment',
    'Hair Mask Treatment',
    'Brazilian / Botox / Keratin',
    'Collagen Treatment',
  ]);
  assert.deepEqual(BOOKABLE_MAJOR_CATEGORIES.flatMap((category) => category.services), [
    'Haircut and Hairstyling for Toupee Hair',
    'Hair Blending',
    'Basic Hair Color',
    'Fashion Hair Color w/Treatment',
    'Highlights w/ Toner',
    'Highlights, Toner w/ Deep Treatment',
    'Hot Oil Treatment',
    'Hair Mask Treatment',
    'Collagen Treatment',
  ]);
  assert.equal(BOOKABLE_MAJOR_SERVICES.length, 9);
  assert.equal(findBookableMajorService('hair-color-correction'), undefined);
  assert.equal(findBookableMajorService('brazilian-botox-keratin'), undefined);
  assert.ok(findMajorService('hair-color-correction'));
});

test('catalogue prices and durations match the approved price tables', () => {
  const expected: Record<string, [string, number, number][]> = {
    'basic-hair-color': [
      ['Roots Regrowth', 1500, 2], ['Short', 2000, 3], ['Medium', 2500, 3],
      ['Long', 3000, 4], ['Extra Long', 3500, 4], ['Super Long', 4000, 4],
    ],
    'fashion-color': [
      ['Roots Regrowth', 4999, 5], ['Short', 5500, 5], ['Medium', 6000, 6],
      ['Long', 6500, 7], ['Extra Long', 7000, 7], ['Super Long', 7500, 7],
    ],
    'highlights-with-toner': [
      ['Roots Regrowth', 2500, 4], ['Short', 3000, 4], ['Medium', 3500, 5],
      ['Long', 4000, 5], ['Extra Long', 5000, 6], ['Super Long', 6000, 6],
    ],
    'highlights-toner-deep-treatment': [
      ['Roots Regrowth', 3500, 5], ['Short', 4000, 6], ['Medium', 5000, 7],
      ['Long', 6000, 7], ['Extra Long', 7000, 7], ['Super Long', 8000, 7],
    ],
    'hot-oil-treatment': [
      ['Roots Regrowth', 500, 2], ['Short', 1000, 2], ['Medium', 1500, 2],
      ['Long', 2000, 3], ['Extra Long', 2300, 3], ['Super Long', 2500, 3],
    ],
    'hair-mask-treatment': [
      ['Roots Regrowth', 1500, 2], ['Short', 2000, 2], ['Medium', 2500, 2],
      ['Long', 3000, 3], ['Extra Long', 3500, 3], ['Super Long', 4000, 3],
    ],
    'collagen-treatment': [
      ['Roots Regrowth', 3500, 3], ['Short', 4000, 3], ['Medium', 5000, 4],
      ['Long', 5500, 5], ['Extra Long', 6000, 6], ['Super Long', 7000, 6],
    ],
  };
  for (const [serviceId, variants] of Object.entries(expected)) {
    const service = findMajorService(serviceId);
    assert.ok(service, `Missing finalized service ${serviceId}`);
    assert.deepEqual(
      service.variants.map(({ label, price, durationHours }) => [label, price, durationHours]),
      variants,
      `${service.name} variants should match the approved menu`,
    );
  }
  assert.deepEqual(findMajorService('hair-color-correction')?.priceRange, [2500, 7000]);
});

/* ------------------------------------------------------------------ */
/* Combination rules                                                   */
/* ------------------------------------------------------------------ */

test('combination: 1-5 haircuts alone are allowed', () => {
  for (let n = 1; n <= 5; n++) {
    assert.equal(validateCombination(n, 0).valid, true, `${n} haircuts should be allowed`);
  }
});

test('combination: 6 haircuts are not allowed', () => {
  const r = validateCombination(6, 0);
  assert.equal(r.valid, false);
  assert.match(r.reason ?? '', /5 haircuts|larger groups/i);
});

test('combination: 1 haircut + 1 major is allowed', () => {
  assert.equal(validateCombination(1, 1).valid, true);
});

test('combination: 1 haircut + 2 majors is NOT allowed', () => {
  const r = validateCombination(1, 2);
  assert.equal(r.valid, false);
});

test('combination: 2 major services alone are allowed', () => {
  assert.equal(validateCombination(0, 2).valid, true);
});

test('combination: 3 major services are NOT allowed', () => {
  const r = validateCombination(0, 3);
  assert.equal(r.valid, false);
});

test('combination: 2 haircuts + 1 major is NOT allowed', () => {
  const r = validateCombination(2, 1);
  assert.equal(r.valid, false);
});

test('combination: empty selection is not valid', () => {
  assert.equal(validateCombination(0, 0).valid, false);
});

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

test('pricing: haircut total uses first-person + additional model', () => {
  assert.equal(haircutTotal(1), 999);
  assert.equal(haircutTotal(2), 1499); // 999 + 500
  assert.equal(haircutTotal(3), 1999); // 999 + 500 + 500
  assert.equal(haircutTotal(5), 2999);
  assert.equal(haircutTotal(0), 0);
});

test('pricing: haircuts reserve 500 per person', () => {
  const s = sel(3, []); // 3 haircuts
  const p = calculatePricing(s);
  assert.equal(p.reservationFee, 1500); // 3 * 500
  assert.equal(p.totalPrice, 1999);
  assert.equal(p.remainingBalance, 1999 - 1500);
});

test('pricing: major services below 1500 reserve 500 each', () => {
  const s = sel(0, [
    ['hair-blending', 'standard'],
    ['hair-blending', 'standard'],
  ]);
  const p = calculatePricing(s);
  assert.equal(p.majorTotal, 2000);
  assert.equal(p.reservationFee, 1000);
  assert.equal(p.remainingBalance, 1000);
});

test('pricing: 1 haircut + 1 major service', () => {
  const svc = findMajorService('basic-hair-color')!;
  const variant = findVariant(svc, 'medium')!; // 2500, 3h
  const s: BookingSelection = {
    haircutQuantity: 1,
    majorSelections: [{ serviceId: svc.id, variantId: variant.id }],
    serviceAreaId: 'metro-manila',
  };
  const p = calculatePricing(s);
  assert.equal(p.haircutTotal, 999);
  assert.equal(p.majorTotal, 2500);
  assert.equal(p.totalPrice, 3499);
  assert.equal(p.reservationFee, 500 + 1500); // 2000
  assert.equal(p.remainingBalance, 3499 - 2000);
});

test('pricing: 2 major services alone', () => {
  const a = findMajorService('basic-hair-color')!;
  const av = findVariant(a, 'medium')!; // 2500, 3h
  const b = findMajorService('hair-blending')!;
  const bv = findVariant(b, 'standard')!; // 1000, 1h
  const s: BookingSelection = {
    haircutQuantity: 0,
    majorSelections: [
      { serviceId: a.id, variantId: av.id },
      { serviceId: b.id, variantId: bv.id },
    ],
    serviceAreaId: 'cavite',
  };
  const p = calculatePricing(s);
  assert.equal(p.totalPrice, 2500 + 1000);
  assert.equal(p.reservationFee, 1500 + 500);
  assert.equal(p.remainingBalance, 3500 - 2000);
});

test('pricing: the same major service can be selected twice', () => {
  const service = findMajorService('hair-blending')!;
  const variant = findVariant(service, 'standard')!;
  const selection: BookingSelection = {
    haircutQuantity: 0,
    majorSelections: [
      { serviceId: service.id, variantId: variant.id },
      { serviceId: service.id, variantId: variant.id },
    ],
    serviceAreaId: 'metro-manila',
  };
  const pricing = calculatePricing(selection);
  assert.equal(pricing.majorTotal, variant.price * 2);
  assert.equal(pricing.reservationFee, 1000);
  assert.equal(serviceHours(selection), variant.durationHours * 2);
});

/* ------------------------------------------------------------------ */
/* Duration & scheduling                                               */
/* ------------------------------------------------------------------ */

test('duration: service hours = haircut hours + major hours', () => {
  const svc = findMajorService('hot-oil-treatment')!;
  const v = findVariant(svc, 'medium')!; // 2h
  const s: BookingSelection = {
    haircutQuantity: 1,
    majorSelections: [{ serviceId: svc.id, variantId: v.id }],
    serviceAreaId: 'metro-manila',
  };
  assert.equal(serviceHours(s), 1 + 2); // 1h haircut + 2h treatment
});

test('roundUpToHour rounds 2.5 -> 3 and 5 -> 5', () => {
  assert.equal(roundUpToHour(2.5), 3);
  assert.equal(roundUpToHour(5), 5);
  assert.equal(roundUpToHour(0.1), 1);
  assert.equal(roundUpToHour(7), 7);
});

test('duration: committed hours = ceil(service + travel)', () => {
  // 1h haircut + 1.5h travel metro manila = 2.5 -> 3h
  const s1: BookingSelection = {
    haircutQuantity: 1,
    majorSelections: [],
    serviceAreaId: 'metro-manila',
  };
  const d1 = calculateDuration(s1);
  assert.equal(d1.serviceHours, 1);
  assert.equal(d1.travelHours, 1.5);
  assert.equal(d1.committedHours, 3);

  // 2h service + 2h travel cavite = 4h
  const svc = findMajorService('hot-oil-treatment')!;
  const v = findVariant(svc, 'medium')!; // 2h
  const s2: BookingSelection = {
    haircutQuantity: 0,
    majorSelections: [{ serviceId: svc.id, variantId: v.id }],
    serviceAreaId: 'cavite',
  };
  const d2 = calculateDuration(s2);
  assert.equal(d2.committedHours, 4);
});

test('scheduling: blocksOverlap detects overlap and adjacency', () => {
  const a: TimeBlock = { startMin: 8 * 60, endMin: 11 * 60 }; // 8-11
  const overlap: TimeBlock = { startMin: 10 * 60, endMin: 12 * 60 }; // 10-12 overlaps
  const adjacent: TimeBlock = { startMin: 11 * 60, endMin: 13 * 60 }; // 11-13 adjacent, no overlap
  const separate: TimeBlock = { startMin: 14 * 60, endMin: 16 * 60 };
  assert.equal(blocksOverlap(a, overlap), true);
  assert.equal(blocksOverlap(a, adjacent), false); // touching ends don't overlap
  assert.equal(blocksOverlap(a, separate), false);
});

test('scheduling: buildBlock matches departure + committed hours', () => {
  const b = buildBlock(8, 3);
  assert.equal(b.startMin, 480);
  assert.equal(b.endMin, 660); // 11:00
});

test('scheduling: slots fit within 8-18 working window', () => {
  // 3h committed in metro manila -> latest departure 15:00 (18-3)
  const slots = getDepartureSlots(3, 1.5, '2099-01-01', []);
  const hours = slots.map((s) => s.hour);
  assert.equal(hours[0], 8);
  assert.equal(hours[hours.length - 1], 15); // 18 - 3
  assert.ok(hours.every((h) => h >= 8 && h <= 15));
  // all available when no existing bookings
  assert.ok(slots.every((s) => s.available));
});

test('scheduling: Manila time determines today and past departure slots', () => {
  const now = new Date('2026-01-01T01:30:00.000Z'); // 9:30 AM in Manila
  assert.deepEqual(getManilaDateTime(now), { date: '2026-01-01', minutes: 570 });

  const slots = getDepartureSlots(1, 0, '2026-01-01', [], now);
  assert.equal(slots.find((slot) => slot.hour === 9)?.available, false);
  assert.equal(slots.find((slot) => slot.hour === 10)?.available, true);
});

test('scheduling: Manila date can differ from the UTC date', () => {
  const now = new Date('2026-01-01T16:30:00.000Z');
  assert.deepEqual(getManilaDateTime(now), { date: '2026-01-02', minutes: 30 });
});

test('scheduling: a 7h committed block must fit (latest dep 11)', () => {
  const slots = getDepartureSlots(7, 3, '2099-01-01', []);
  const hours = slots.map((s) => s.hour);
  assert.equal(hours[0], 8);
  assert.equal(hours[hours.length - 1], 11); // 18 - 7
});

test('scheduling: existing blocks mark overlapping slots unavailable', () => {
  // Existing booking 8-11
  const existing: TimeBlock[] = [{ startMin: 480, endMin: 660 }];
  const slots = getDepartureSlots(3, 1.5, '2099-01-01', existing);
  // departure 8 -> block 8-11 overlaps -> unavailable
  const s8 = slots.find((s) => s.hour === 8)!;
  assert.equal(s8.available, false);
  // departure 11 -> block 11-14, no overlap -> available
  const s11 = slots.find((s) => s.hour === 11)!;
  assert.equal(s11.available, true);
});

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

test('formatCurrency formats pesos', () => {
  assert.equal(formatCurrency(1500), '₱1,500');
  assert.equal(formatCurrency(5991), '₱5,991');
  assert.equal(formatCurrency(0), '₱0');
});

test('formatTime formats 12-hour', () => {
  assert.equal(formatTime(8 * 60), '8:00 AM');
  assert.equal(formatTime(13 * 60), '1:00 PM');
  assert.equal(formatTime(18 * 60), '6:00 PM');
  assert.equal(formatTime(630), '10:30 AM');
});

test('toISODate produces local YYYY-MM-DD', () => {
  const d = new Date(2026, 0, 5); // Jan 5 2026 local
  assert.equal(toISODate(d), '2026-01-05');
});

test('dashboard date ranges use Manila dates and start weeks on Monday', () => {
  const now = new Date('2026-01-04T16:30:00.000Z'); // Monday Jan 5 in Manila
  assert.deepEqual(getDashboardDateRange('today', now), {
    startDate: '2026-01-05',
    endDate: '2026-01-05',
    dates: ['2026-01-05'],
  });
  assert.deepEqual(getDashboardDateRange('week', now), {
    startDate: '2026-01-05',
    endDate: '2026-01-11',
    dates: [
      '2026-01-05',
      '2026-01-06',
      '2026-01-07',
      '2026-01-08',
      '2026-01-09',
      '2026-01-10',
      '2026-01-11',
    ],
  });
});

test('dashboard month range includes the full Manila calendar month', () => {
  const now = new Date('2026-02-28T16:30:00.000Z');
  const range = getDashboardDateRange('month', now);
  assert.equal(range.startDate, '2026-03-01');
  assert.equal(range.endDate, '2026-03-31');
  assert.equal(range.dates.length, 31);
});

test('dashboard counts active bookings and full-price revenue only when completed', () => {
  const range = getDashboardDateRange('week', new Date('2026-01-04T16:30:00.000Z'));
  const stats = summarizeDashboardBookings([
    { appointment_date: '2026-01-05', status: 'pending', total_price: 1500 },
    { appointment_date: '2026-01-06', status: 'paid', total_price: 2500 },
    { appointment_date: '2026-01-07', status: 'completed', total_price: 3499 },
    { appointment_date: '2026-01-08', status: 'cancelled', total_price: 5000 },
    { appointment_date: '2026-01-12', status: 'completed', total_price: 6000 },
  ], range);

  assert.equal(stats.bookingCount, 3);
  assert.equal(stats.pendingCount, 1);
  assert.equal(stats.paidCount, 1);
  assert.equal(stats.completedCount, 1);
  assert.equal(stats.revenue, 3499);
  assert.equal(stats.daily.find((day) => day.date === '2026-01-07')?.revenue, 3499);
});

/* ------------------------------------------------------------------ */
/* Catalogue integrity                                                */
/* ------------------------------------------------------------------ */

test('catalogue: every online major service has a confirmed price and duration', () => {
  for (const s of BOOKABLE_MAJOR_SERVICES) {
    assert.ok(s.variants.length >= 1, `${s.name} has no variants`);
    for (const v of s.variants) {
      assert.ok(v.price > 0, `${s.name}/${v.label} has no price`);
      assert.ok(v.durationHours >= 1, `${s.name}/${v.label} has no duration`);
    }
  }
});

test('catalogue: consultation-priced services are excluded from online booking', () => {
  const consultationServices = MAJOR_SERVICES.filter((service) => service.bookable === false);
  assert.deepEqual(
    consultationServices.map((service) => service.name),
    ['Hair Color Correction', 'Brazilian / Botox / Keratin'],
  );
  assert.ok(consultationServices.every((service) => service.note));
  assert.ok(consultationServices.every((service) => service.variants[0].durationHours >= 1));
});

test('booking server resolves finalized prices and rejects consultation-only services', () => {
  const resolved = resolveBooking({
    haircutQuantity: 0,
    majorSelections: [{ serviceId: 'basic-hair-color', variantId: 'medium' }],
    serviceAreaId: 'metro-manila',
    customerName: 'Test Customer',
    customerEmail: 'test@example.com',
    customerMobile: '+639000000000',
    serviceAddress: 'Test address',
    appointmentDate: '2027-01-15',
    departureHour: 8,
  });
  assert.equal(resolved.majorRows[0].name, 'Basic Hair Color');
  assert.equal(resolved.majorRows[0].price, 2500);
  assert.equal(resolved.pricing.totalPrice, 2500);
  assert.equal(resolved.pricing.reservationFee, 1500);

  assert.throws(
    () => resolveBooking({
      haircutQuantity: 0,
      majorSelections: [{ serviceId: 'hair-color-correction', variantId: 'consultation' }],
      serviceAreaId: 'metro-manila',
      customerName: 'Test Customer',
      customerEmail: 'test@example.com',
      customerMobile: '+639000000000',
      serviceAddress: 'Test address',
      appointmentDate: '2027-01-15',
      departureHour: 8,
    }),
    /unavailable for online booking/,
  );
});

test('catalogue: 4 service areas with travel times', () => {
  assert.equal(SERVICE_AREAS.length, 4);
  const mm = SERVICE_AREAS.find((a) => a.id === 'metro-manila')!;
  assert.equal(mm.travelHours, 1.5);
  const bat = SERVICE_AREAS.find((a) => a.id === 'batangas')!;
  assert.equal(bat.travelHours, 3);
});

test('catalogue: haircut reservation fee 500, major 1500', () => {
  const { RESERVATION_FEE_HAIRCUT, RESERVATION_FEE_MAJOR } = require('../src/lib/catalogue');
  assert.equal(RESERVATION_FEE_HAIRCUT, 500);
  assert.equal(RESERVATION_FEE_MAJOR, 1500);
});
