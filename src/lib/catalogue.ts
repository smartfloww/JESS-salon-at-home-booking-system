/**
 * JESS Salon at Home — Service Catalogue
 *
 * This file is the single source of truth for all service information,
 * mirrored from the approved static website's Services page.
 *
 * The Services page (public display) and the Book page (booking flow)
 * both read from this catalogue. Backend price/duration calculations
 * also use these values — the browser is NEVER trusted for prices.
 *
 * Booking combination rules (see booking-rules.ts):
 *   - A "haircut" unit = one person getting any haircut from the Haircuts category.
 *   - A "major service" = any fixed-price service outside the Haircuts category.
 *   - Consultation-priced services remain listed but are not offered in online checkout.
 *
 * Pricing notes (from existing site):
 *   - Haircuts: first person ₱999, each additional person +₱500. Duration 1 hr per person.
 *   - Major services: price & duration depend on the chosen variant (length/option).
 *
 * Group haircut promos are booked by message and are not part of the individual
 * haircut booking flow.
 */

export type ServiceType = 'haircut' | 'major';

export interface ServiceVariant {
  id: string;
  label: string;
  price: number; // whole pesos (PHP)
  durationHours: number;
}

export interface Service {
  id: string;
  name: string;
  type: ServiceType;
  category: string;
  description?: string;
  variants: ServiceVariant[];
  /** Optional note shown under the price (e.g. consultation required). */
  note?: string;
  /** Services without a confirmed price are listed but not offered in online checkout. */
  bookable?: boolean;
  priceRange?: [number, number];
}

/* ------------------------------------------------------------------ */
/* Service areas & travel times                                        */
/* ------------------------------------------------------------------ */

export interface ServiceArea {
  id: string;
  label: string;
  travelHours: number;
}

/** One-way travel time from Batasan Hills, Quezon City. */
export const SERVICE_AREAS: ServiceArea[] = [
  { id: 'metro-manila', label: 'Metro Manila', travelHours: 1.5 },
  { id: 'cavite', label: 'Cavite', travelHours: 2 },
  { id: 'laguna', label: 'Laguna', travelHours: 2 },
  { id: 'batangas', label: 'Batangas', travelHours: 3 },
];

/* ------------------------------------------------------------------ */
/* Working hours & scheduling constants                                */
/* ------------------------------------------------------------------ */

/** JESS works every day. */
export const WORKING_START_HOUR = 8; // 8:00 AM
export const WORKING_END_HOUR = 18; // 6:00 PM
/** Length of the daily working window in hours. */
export const DAILY_WORKING_HOURS = WORKING_END_HOUR - WORKING_START_HOUR; // 10
/** Departure times are offered on fixed one-hour intervals. */
export const DEPARTURE_INTERVAL_HOURS = 1;
/** Temporary slot lock duration while a customer pays. */
export const SLOT_LOCK_MINUTES = 10;

/* ------------------------------------------------------------------ */
/* Reservation fees                                                    */
/* ------------------------------------------------------------------ */

export const RESERVATION_FEE_HAIRCUT = 500; // per haircut / person
export const RESERVATION_FEE_MAJOR = 1500; // per major service / person

/* ------------------------------------------------------------------ */
/* Haircut types (display + optional booking note)                     */
/* ------------------------------------------------------------------ */

export interface HaircutGroup {
  heading: string;
  services: string[];
}

export const HAIRCUT_GROUPS: HaircutGroup[] = [
  { heading: 'For Men', services: ['Classic Haircut', 'Modern Haircut'] },
  {
    heading: 'For Women',
    services: ['Pixie Cut', 'Bob Cut', 'Bixie Cut', 'Wolf Cut', 'Layered Cut', 'Curtain Bangs'],
  },
  {
    heading: 'Additional haircut options',
    services: [
      'Haircut for Busy Moms',
      "Kids' Haircut",
      'Haircut for Busy Professionals',
      'Haircut for Senior Citizens',
      'Haircut for Basketball Players',
      'Haircut for Persons with Disabilities (PWD)',
      'Haircut for Persons with Special Needs',
    ],
  },
];

/** Flat list of all haircut type names. */
export const HAIRCUT_TYPE_NAMES: string[] = HAIRCUT_GROUPS.flatMap((g) => g.services);

/** Haircut pricing (from existing site). */
export const HAIRCUT_FIRST_PERSON_PRICE = 999;
export const HAIRCUT_ADDITIONAL_PERSON_PRICE = 500;
export const HAIRCUT_HOURS_PER_PERSON = 1;

export interface HaircutPromo {
  name: string;
  details: string;
  price: number;
}

/** Group promos are booked by message, not through the individual haircut flow. */
export const HAIRCUT_PROMOS: HaircutPromo[] = [
  { name: 'Haircut promo', details: 'For 10 people', price: 3000 },
  { name: 'Event haircut promo', details: 'For 20–30 people', price: 5000 },
];

/** Maximum number of haircut people in a single booking. */
export const MAX_HAIRCUTS = 5;
/** Maximum number of major services in a single booking (when no haircut). */
export const MAX_MAJORS_ONLY = 2;

/* ------------------------------------------------------------------ */
/* Major services catalogue                                            */
/* ------------------------------------------------------------------ */

const lengthVariants = (rows: [string, number, number][]): ServiceVariant[] =>
  rows.map(([label, price, durationHours]) => ({
    id: slugify(label),
    label,
    price,
    durationHours,
  }));

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export const MAJOR_SERVICES: Service[] = [
  // ---- Toupee Haircut & Hairstyling ----
  {
    id: 'toupee-hairstyling',
    name: 'Haircut and Hairstyling for Toupee Hair',
    type: 'major',
    category: 'Toupee Haircut & Hairstyling',
    variants: [{ id: 'standard', label: 'Standard', price: 1500, durationHours: 1 }],
  },
  {
    id: 'hair-blending',
    name: 'Hair Blending',
    type: 'major',
    category: 'Toupee Haircut & Hairstyling',
    variants: [{ id: 'standard', label: 'Standard', price: 1000, durationHours: 1 }],
  },

  // ---- Hair Coloring ----
  {
    id: 'basic-hair-color',
    name: 'Basic Hair Color',
    type: 'major',
    category: 'Hair Coloring',
    variants: lengthVariants([
      ['Roots Regrowth', 1500, 2],
      ['Short', 2000, 3],
      ['Medium', 2500, 3],
      ['Long', 3000, 4],
      ['Extra Long', 3500, 4],
      ['Super Long', 4000, 4],
    ]),
  },
  {
    id: 'fashion-color',
    name: 'Fashion Hair Color w/Treatment',
    type: 'major',
    category: 'Hair Coloring',
    variants: lengthVariants([
      ['Roots Regrowth', 4999, 5],
      ['Short', 5500, 5],
      ['Medium', 6000, 6],
      ['Long', 6500, 7],
      ['Extra Long', 7000, 7],
      ['Super Long', 7500, 7],
    ]),
  },
  {
    id: 'highlights-with-toner',
    name: 'Highlights w/ Toner',
    type: 'major',
    category: 'Hair Coloring',
    variants: lengthVariants([
      ['Roots Regrowth', 2500, 4],
      ['Short', 3000, 4],
      ['Medium', 3500, 5],
      ['Long', 4000, 5],
      ['Extra Long', 5000, 6],
      ['Super Long', 6000, 6],
    ]),
  },
  {
    id: 'highlights-toner-deep-treatment',
    name: 'Highlights, Toner w/ Deep Treatment',
    type: 'major',
    category: 'Hair Coloring',
    variants: lengthVariants([
      ['Roots Regrowth', 3500, 5],
      ['Short', 4000, 6],
      ['Medium', 5000, 7],
      ['Long', 6000, 7],
      ['Extra Long', 7000, 7],
      ['Super Long', 8000, 7],
    ]),
  },
  {
    id: 'hair-color-correction',
    name: 'Hair Color Correction',
    type: 'major',
    category: 'Hair Coloring',
    variants: [{ id: 'consultation', label: 'Price confirmed at visit', price: 0, durationHours: 7 }],
    bookable: false,
    priceRange: [2500, 7000],
    note: 'A ₱1,500 reservation fee applies. Final pricing will be confirmed during an in-person consultation after assessing your hair. Complicated corrections may require a separate consultation.',
  },

  // ---- Hair Treatments ----
  {
    id: 'hot-oil-treatment',
    name: 'Hot Oil Treatment',
    type: 'major',
    category: 'Hair Treatments',
    variants: lengthVariants([
      ['Roots Regrowth', 500, 2],
      ['Short', 1000, 2],
      ['Medium', 1500, 2],
      ['Long', 2000, 3],
      ['Extra Long', 2300, 3],
      ['Super Long', 2500, 3],
    ]),
  },
  {
    id: 'hair-mask-treatment',
    name: 'Hair Mask Treatment',
    type: 'major',
    category: 'Hair Treatments',
    variants: lengthVariants([
      ['Roots Regrowth', 1500, 2],
      ['Short', 2000, 2],
      ['Medium', 2500, 2],
      ['Long', 3000, 3],
      ['Extra Long', 3500, 3],
      ['Super Long', 4000, 3],
    ]),
  },
  {
    id: 'brazilian-botox-keratin',
    name: 'Brazilian / Botox / Keratin',
    type: 'major',
    category: 'Hair Treatments',
    variants: [{ id: 'consultation', label: 'Price confirmed at visit', price: 0, durationHours: 3 }],
    bookable: false,
    note: 'Price to be confirmed after assessing your hair. Please message JESS to arrange this service.',
  },
  {
    id: 'collagen-treatment',
    name: 'Collagen Treatment',
    type: 'major',
    category: 'Hair Treatments',
    variants: lengthVariants([
      ['Roots Regrowth', 3500, 3],
      ['Short', 4000, 3],
      ['Medium', 5000, 4],
      ['Long', 5500, 5],
      ['Extra Long', 6000, 6],
      ['Super Long', 7000, 6],
    ]),
  },
];

/** Category display order for the Services page (mirrors the existing site). */
export const MAJOR_CATEGORIES: { title: string; services: string[] }[] = [
  { title: 'Toupee Haircut & Hairstyling', services: ['Haircut and Hairstyling for Toupee Hair', 'Hair Blending'] },
  {
    title: 'Hair Coloring',
    services: [
      'Basic Hair Color',
      'Fashion Hair Color w/Treatment',
      'Highlights w/ Toner',
      'Highlights, Toner w/ Deep Treatment',
      'Hair Color Correction',
    ],
  },
  {
    title: 'Hair Treatments',
    services: ['Hot Oil Treatment', 'Hair Mask Treatment', 'Brazilian / Botox / Keratin', 'Collagen Treatment'],
  },
];

/** Online-bookable categories omit consultation-priced services. */
export const BOOKABLE_MAJOR_CATEGORIES = MAJOR_CATEGORIES
  .map((category) => ({
    ...category,
    services: category.services.filter((name) =>
      MAJOR_SERVICES.some((service) => service.name === name && service.bookable !== false),
    ),
  }))
  .filter((category) => category.services.length > 0);

export const BOOKABLE_MAJOR_SERVICES = MAJOR_SERVICES.filter(
  (service) => service.bookable !== false,
);

/** Look up a major service by id. */
export function findMajorService(id: string): Service | undefined {
  return MAJOR_SERVICES.find((s) => s.id === id);
}

/** Look up a major service that has a confirmed online price. */
export function findBookableMajorService(id: string): Service | undefined {
  return BOOKABLE_MAJOR_SERVICES.find((s) => s.id === id);
}

/** Look up a variant within a service. */
export function findVariant(service: Service, variantId: string): ServiceVariant | undefined {
  return service.variants.find((v) => v.id === variantId);
}

/** All category titles for the services menu (Haircuts first). */
export const HAIRCUT_CATEGORY_TITLE = 'Haircuts';

/** Contact / business info reused across the site. */
export const BUSINESS = {
  name: 'JESS Salon at Home',
  base: 'Batasan Hills, Quezon City',
  phone: '+63 997 749 1555',
  phoneHref: 'tel:+639977491555',
  whatsapp: 'https://wa.me/639977491555?text=Hi%20JESS%20Salon%20at%20Home!%20I%27d%20like%20to%20inquire%20about%20your%20hair%20services%20and%20book%20an%20appointment.',
  messenger: 'https://m.me/61580949253081',
  facebook: 'https://www.facebook.com/profile.php?id=61580949253081',
  workingHours: 'Daily · 8 AM–6 PM',
};
