/** Labels and helpers for deliveries (self pickup vs volunteer). Mirrors backend/src/pickups/logistics.service.ts. */

export type DeliveryMode = 'self_pickup' | 'volunteer';

export const DELIVERY_MODE_OPTIONS: { value: DeliveryMode; label: string; hint: string }[] = [
  { value: 'self_pickup', label: "We'll collect it", hint: 'Someone from your organisation picks the food up from the donor.' },
  {
    value: 'volunteer',
    label: 'Ask a volunteer to bring it',
    hint: 'A vetted Provecho volunteer nearby collects it and brings it to you. This can take longer.',
  },
];

export const VEHICLE_LABEL: Record<string, string> = {
  bicycle: 'Bicycle',
  two_wheeler: 'Two-wheeler',
  car: 'Car',
  van: 'Van',
};

export const VEHICLE_OPTIONS = Object.entries(VEHICLE_LABEL).map(([value, label]) => ({ value, label }));

/** Statuses where the donor still has the food and a volunteer has it. */
export const ASSIGNED_NOT_COLLECTED = ['volunteer_assigned', 'en_route'];

/**
 * The delivery status everyone sees, from the request and pickup statuses
 * (spec Part 7: pending, accepted, awaiting transport, volunteer assigned,
 * picked up, in transit, delivered, completed, cancelled, problem reported).
 */
export function deliveryStatusLabel(
  claimStatus?: string,
  pickupStatus?: string | null,
  mode?: string | null,
  costReady?: boolean | null,
): string {
  if (pickupStatus === 'disputed') return 'Problem reported';
  if (claimStatus === 'completed' || pickupStatus === 'delivered') return 'Delivered';
  if (claimStatus === 'pending') return 'Waiting for the donor';
  if (['rejected', 'cancelled', 'expired'].includes(String(claimStatus)) || pickupStatus === 'cancelled') return 'Cancelled';
  if (pickupStatus === 'no_show') return 'Not collected';
  if (mode === 'volunteer') {
    if (pickupStatus === 'confirmed') return costReady === false ? 'Agreeing delivery costs' : 'Looking for a volunteer';
    if (pickupStatus === 'volunteer_assigned') return 'Volunteer assigned';
    if (pickupStatus === 'en_route') return 'Volunteer on the way to the donor';
    if (pickupStatus === 'picked_up') return 'Picked up, on the way to you';
  }
  if (pickupStatus === 'picked_up') return 'Picked up';
  return 'Ready to collect';
}

/** Five tracker steps for a volunteer delivery. */
export const VOLUNTEER_TRACKER_STAGES = ['Requested', 'Accepted', 'Volunteer assigned', 'Picked up', 'Delivered'] as const;

export function volunteerTrackerStage(claimStatus?: string, pickupStatus?: string | null): number {
  if (claimStatus === 'completed' || pickupStatus === 'delivered') return 4;
  if (pickupStatus === 'picked_up') return 3;
  if (pickupStatus && ASSIGNED_NOT_COLLECTED.includes(pickupStatus)) return 2;
  if (claimStatus === 'accepted') return 1;
  return 0;
}

export function formatKm(km?: number | null): string {
  if (km == null || !Number.isFinite(Number(km))) return '–';
  const n = Number(km);
  return `${n < 10 ? n.toFixed(1) : Math.round(n)} km`;
}
