import { newId } from '../core/ids';
import type { Category, ID, ServiceItem, Vehicle } from './types';

/** A schedule rule in kilometres, as Mazda Canada prints it. */
export interface SeedRule {
  key: string;
  name: string;
  category: Category;
  kind: 'replace' | 'inspect';
  km?: number;
  months?: number;
  /** First replacement on a new car when it differs from the repeat interval (coolant). */
  firstKm?: number;
  firstMonths?: number;
  /** Mazda's printed mileage, where rounding the km figure would not give it (96,000 km = 60,000 mi). */
  mi?: number;
  firstMi?: number;
  notes?: string;
}

const SOURCE = 'Mazda Canada schedule';

/**
 * Default schedule for the 2023 CX-5 Signature 2.5 Turbo in Canada, from the "Canada residents" table in
 * the owner's manual. Canada has a single schedule that already assumes harsh conditions, so there are no
 * separate "severe" values.
 *
 * Every 8,000 km or 6 months: oil and filter, fluid levels, lights, tire pressure and wear, locks and hinges.
 * Tire rotation every 8,000 km. Disc brakes every 24,000 km or 1 year. Every 32,000 km or 24 months: cabin
 * filter, plus the chassis inspection (fuel and brake lines, steering, suspension, driveshaft boots, chassis
 * bolts). Drive belts 48,000 km or 36 months. Engine air filter 56,000 km or 3 years. 2.5T spark plugs
 * 64,000 km. Emission hoses 64,000 km or 48 months. Exhaust 72,000 km or 5 years. Coolant first at
 * 192,000 km or 10 years, then every 96,000 km or 5 years. Flat tire repair kit yearly.
 * Brake fluid replacement, battery and wipers are not on Mazda's schedule; they are sensible extras.
 */
export const CX5_TURBO_SEED: readonly SeedRule[] = [
  { key: 'oil', name: 'Engine oil and filter', category: 'Oil', kind: 'replace', km: 8000, months: 6, notes: `${SOURCE}: every 8,000 km or 6 months. Reset the oil data after each change.` },
  { key: 'rotation', name: 'Tire rotation', category: 'Tires', kind: 'replace', km: 8000, notes: `${SOURCE}: rotate every 8,000 km.` },
  { key: 'tire_check', name: 'Tire pressure and wear', category: 'Tires', kind: 'inspect', km: 8000, months: 6, notes: `${SOURCE}: inspect every 8,000 km or 6 months. Log tread depth; replace at 3 mm (4/32 in). Winter tires lose grip in snow below 5 mm.` },
  { key: 'fluid_levels', name: 'Fluid level check', category: 'Fluids', kind: 'inspect', km: 8000, months: 6, notes: `${SOURCE}: engine coolant, brake and clutch fluid, and washer fluid levels every 8,000 km or 6 months.` },
  { key: 'lights_locks', name: 'Lights, locks and hinges', category: 'Inspection', kind: 'inspect', km: 8000, months: 6, notes: `${SOURCE}: check every light and lubricate all locks and hinges every 8,000 km or 6 months.` },
  { key: 'brakes', name: 'Disc brakes', category: 'Brakes', kind: 'inspect', km: 24000, months: 12, notes: `${SOURCE}: inspect every 24,000 km or 1 year. Log pad thickness.` },
  { key: 'cabin_filter', name: 'Cabin air filter', category: 'Filters', kind: 'replace', km: 32000, months: 24, notes: `${SOURCE}: every 32,000 km or 24 months. Easy DIY behind the glovebox.` },
  { key: 'chassis', name: 'Chassis and lines inspection', category: 'Inspection', kind: 'inspect', km: 32000, months: 24, notes: `${SOURCE}: every 32,000 km or 24 months, inspect fuel lines and hoses; brake lines, hoses and connections; steering and linkages; suspension, ball joints and wheel bearing play; driveshaft dust boots. Tighten chassis and body bolts and nuts.` },
  { key: 'drive_belts', name: 'Drive belts', category: 'Inspection', kind: 'inspect', km: 48000, months: 36, notes: `${SOURCE}: every 48,000 km or 36 months.` },
  { key: 'engine_air_filter', name: 'Engine air filter', category: 'Filters', kind: 'replace', km: 56000, months: 36, notes: `${SOURCE}: replace every 56,000 km or 3 years; inspected at each 8,000 km service.` },
  { key: 'spark_plugs', name: 'Spark plugs (2.5T)', category: 'Ignition', kind: 'replace', km: 64000, notes: `${SOURCE}: every 64,000 km for the SKYACTIV-G 2.5T.` },
  { key: 'emission_hoses', name: 'Emission hoses and tubes', category: 'Inspection', kind: 'inspect', km: 64000, months: 48, notes: `${SOURCE}: every 64,000 km or 48 months.` },
  { key: 'exhaust', name: 'Exhaust system and heat shields', category: 'Inspection', kind: 'inspect', km: 72000, months: 60, mi: 45000, notes: `${SOURCE}: every 72,000 km or 5 years.` },
  { key: 'coolant', name: 'Engine coolant', category: 'Fluids', kind: 'replace', km: 96000, months: 60, firstKm: 192000, firstMonths: 120, mi: 60000, firstMi: 120000, notes: `${SOURCE}: first at 192,000 km or 10 years, then every 96,000 km or 5 years. Use Mazda FL-22.` },
  { key: 'repair_kit', name: 'Flat tire repair kit', category: 'Other', kind: 'inspect', months: 12, notes: `${SOURCE}: inspect yearly. Replace the sealant bottle before its expiry date.` },
  { key: 'brake_fluid', name: 'Brake fluid', category: 'Fluids', kind: 'replace', months: 24, notes: 'Not on Mazda Canada’s schedule, which only checks the level every 8,000 km. Replacing it every 2 to 3 years is common practice.' },
  { key: 'battery', name: 'Battery and terminals', category: 'Inspection', kind: 'inspect', months: 12, notes: 'Not on Mazda’s schedule. A yearly check before winter is worth it in Canada.' },
  { key: 'wipers', name: 'Wiper blades', category: 'Other', kind: 'replace', months: 12, notes: 'Not on Mazda’s schedule. Yearly, or when they streak.' },
];

/** The core items asked about during onboarding. */
export const CORE_ITEM_KEYS = ['oil', 'rotation', 'cabin_filter', 'engine_air_filter', 'spark_plugs', 'brake_fluid', 'coolant'] as const;

const KM_PER_MILE = 1.609344;

/** Converts a km interval for a vehicle set to miles, rounded to a tidy 500. */
export function toVehicleUnits(km: number | undefined, units: Vehicle['units']): number | undefined {
  if (km === undefined || units === 'km') return km;
  return Math.max(500, Math.round(km / KM_PER_MILE / 500) * 500);
}

/** The interval fields of a seed rule, in the vehicle's units. */
export function ruleFields(rule: SeedRule, units: Vehicle['units']): Pick<ServiceItem, 'intervalMiles' | 'intervalMonths' | 'severeMiles' | 'severeMonths' | 'firstDueMiles' | 'firstDueMonths' | 'notes'> {
  const distance = (km: number | undefined, mi: number | undefined) => (units === 'mi' && mi !== undefined ? mi : toVehicleUnits(km, units));
  return {
    intervalMiles: distance(rule.km, rule.mi),
    intervalMonths: rule.months,
    severeMiles: undefined,
    severeMonths: undefined,
    firstDueMiles: distance(rule.firstKm, rule.firstMi),
    firstDueMonths: rule.firstMonths,
    notes: rule.notes,
  };
}

export function seedItems(vehicleId: ID, now: string, units: Vehicle['units'] = 'km'): ServiceItem[] {
  return CX5_TURBO_SEED.map((rule, i) => {
    const fields = Object.fromEntries(Object.entries(ruleFields(rule, units)).filter(([, v]) => v !== undefined));
    return {
      key: rule.key,
      name: rule.name,
      category: rule.category,
      kind: rule.kind,
      ...fields,
      id: newId(),
      vehicleId,
      enabled: true,
      isCustom: false,
      sortOrder: i,
      updatedAt: now,
    };
  });
}
