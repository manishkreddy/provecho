/** Organisation types a food receiver can register as (mirrors RECEIVER_ORG_TYPES in the API). */
export const RECEIVER_TYPES = [
  { value: 'ngo', label: 'NGO or charity' },
  { value: 'shelter', label: 'Shelter' },
  { value: 'orphanage', label: "Orphanage or children's home" },
  { value: 'old_age_home', label: 'Old age home' },
  { value: 'community_kitchen', label: 'Community kitchen' },
  { value: 'other', label: 'Other organisation' },
];


export function receiverTypeLabel(v?: string | null) {
  return RECEIVER_TYPES.find((t) => t.value === v)?.label ?? 'Organisation';
}
