import { CX5_TURBO_SEED, ruleFields, toVehicleUnits } from './seed-cx5-turbo';
import type { ServiceItem, Vehicle } from './types';

/**
 * 1 = the original US-style defaults, 2 = first Mazda Canada values,
 * 3 = the full Mazda Canada table from the owner's manual (coolant 192,000/96,000 km, added inspections).
 */
export const CURRENT_SEED_VERSION = 3;

type IntervalFields = Pick<ServiceItem, 'intervalMiles' | 'intervalMonths' | 'severeMiles' | 'severeMonths' | 'firstDueMiles' | 'firstDueMonths'>;

/** The version 1 defaults exactly as they were stored (US values, whatever the vehicle's units). */
const LEGACY_V1: Record<string, IntervalFields> = {
  oil: { intervalMiles: 7500, intervalMonths: 12, severeMiles: 5000, severeMonths: 6 },
  rotation: { intervalMiles: 7500, intervalMonths: 12, severeMiles: 5000, severeMonths: 6 },
  cabin_filter: { intervalMiles: 30000, intervalMonths: 24, severeMiles: 15000, severeMonths: 12 },
  engine_air_filter: { intervalMiles: 30000, severeMiles: 15000 },
  spark_plugs: { intervalMiles: 40000, severeMiles: 40000 },
  brake_fluid: { intervalMonths: 36, severeMonths: 24 },
  coolant: { intervalMiles: 120000, intervalMonths: 120, severeMiles: 120000, severeMonths: 120, firstDueMiles: 120000 },
  brakes: { intervalMiles: 15000, intervalMonths: 12, severeMiles: 7500, severeMonths: 6 },
  drive_belts: { intervalMiles: 30000, severeMiles: 15000 },
  battery: { intervalMonths: 12, severeMonths: 6 },
  wipers: { intervalMonths: 12, severeMonths: 6 },
  tire_check: { intervalMiles: 7500, severeMiles: 7500 },
};

/** The version 2 defaults in km, as seeded; converted to the vehicle's units the same way the seed was. */
const LEGACY_V2_KM: Record<string, { km?: number; months?: number; firstKm?: number; firstMonths?: number }> = {
  oil: { km: 8000, months: 6 },
  rotation: { km: 8000, months: 6 },
  fluid_levels: { km: 8000, months: 6 },
  cabin_filter: { km: 32000, months: 24 },
  engine_air_filter: { km: 56000 },
  spark_plugs: { km: 64000 },
  brake_fluid: { months: 24 },
  coolant: { km: 100000, months: 60, firstKm: 200000, firstMonths: 120 },
  brakes: { km: 24000, months: 12 },
  drive_belts: { km: 48000, months: 36 },
  battery: { months: 12 },
  wipers: { months: 12 },
  tire_check: { km: 8000 },
};

function legacyV2(key: string, units: Vehicle['units']): IntervalFields | undefined {
  const r = LEGACY_V2_KM[key];
  if (!r) return undefined;
  return {
    intervalMiles: toVehicleUnits(r.km, units),
    intervalMonths: r.months,
    firstDueMiles: toVehicleUnits(r.firstKm, units),
    firstDueMonths: r.firstMonths,
  };
}

const FIELDS: (keyof IntervalFields)[] = ['intervalMiles', 'intervalMonths', 'severeMiles', 'severeMonths', 'firstDueMiles', 'firstDueMonths'];

const matches = (item: ServiceItem, defaults: IntervalFields | undefined) => !!defaults && FIELDS.every((f) => item[f] === defaults[f]);

/** Still at an earlier built-in default, so the owner never changed it. */
function untouched(item: ServiceItem, units: Vehicle['units']): boolean {
  return matches(item, LEGACY_V1[item.key]) || matches(item, legacyV2(item.key, units));
}

/** A stable id for a built-in item added by an upgrade, so two devices upgrading separately agree. */
export const upgradeItemId = (vehicleId: string, key: string) => `${vehicleId}:${key}`;

export interface SchedulePlan {
  updates: { id: string; patch: Partial<ServiceItem> }[];
  additions: Omit<ServiceItem, 'updatedAt'>[];
  /** Names of built-in items the owner had edited, left as they are. */
  kept: string[];
}

/**
 * Moves a vehicle's built-in items from an earlier seed to Mazda Canada's current schedule, in the
 * vehicle's units. Items the owner edited are left alone and reported; custom items are never touched.
 */
export function planScheduleUpgrade(items: readonly ServiceItem[], vehicle: Pick<Vehicle, 'id' | 'units'>): SchedulePlan {
  const plan: SchedulePlan = { updates: [], additions: [], kept: [] };
  const live = items.filter((i) => !i.deletedAt && i.vehicleId === vehicle.id);
  CX5_TURBO_SEED.forEach((rule, index) => {
    const existing = live.find((i) => i.key === rule.key && !i.isCustom);
    const fields = ruleFields(rule, vehicle.units);
    if (!existing) {
      plan.additions.push({
        id: upgradeItemId(vehicle.id, rule.key),
        vehicleId: vehicle.id,
        key: rule.key,
        name: rule.name,
        category: rule.category,
        kind: rule.kind,
        ...fields,
        enabled: true,
        isCustom: false,
        sortOrder: index,
      });
    } else if (matches(existing, fields) && existing.name === rule.name && existing.notes === fields.notes) {
      // Already on the current values (another synced device upgraded first); nothing to do.
    } else if (untouched(existing, vehicle.units)) {
      plan.updates.push({ id: existing.id, patch: { ...fields, name: rule.name, sortOrder: index } });
    } else {
      plan.kept.push(existing.name);
    }
  });
  return plan;
}
