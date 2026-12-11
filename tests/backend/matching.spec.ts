import { MatchingService } from '../../backend/src/matching/matching.module';

describe('Provecho Core Business Logic', () => {
  it('calculates weighted matching score within 0-100 range', async () => {
    const mockDb = {
      query: jest
        .fn()
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'listing-1',
              available_quantity: 50,
              safe_until: new Date(Date.now() + 2 * 3600_000),
              category_slug: 'cooked-meals',
              dietary_tags: [],
              location: 'POINT(77.64 12.97)',
            },
          ],
        })
        .mockResolvedValueOnce({
          rows: [
            {
              receiver_user_id: 'u1',
              organization_id: 'o1',
              organization_name: 'Harbor Haven Shelter',
              city: 'Bengaluru',
              approximate_area: 'Koramangala',
              daily_capacity_portions: 100,
              max_pickup_radius_km: 15,
              last_received_at: null,
              distance_km: 3,
            },
          ],
        }),
    } as any;

    const service = new MatchingService(mockDb);
    const matches = await service.findEligibleReceivers('listing-1');
    expect(matches).toHaveLength(1);
    expect(matches[0].totalScore).toBeGreaterThan(0);
    expect(matches[0].totalScore).toBeLessThanOrEqual(100);
  });
});
