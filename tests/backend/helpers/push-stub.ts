import { PushService } from '../../../backend/src/notifications/push.service';
import { MatchingService } from '../../../backend/src/matching/matching.module';

/** PushService stand-in for tests that don't exercise notifications. */
export const pushStub = () =>
  ({ sendPush: jest.fn().mockResolvedValue(undefined), notifyUsers: jest.fn().mockResolvedValue(undefined) }) as unknown as PushService;

/** MatchingService stand-in that finds no receivers, so no match alerts are sent. */
export const noMatches = () =>
  ({ findEligibleReceivers: jest.fn().mockResolvedValue([]) }) as unknown as MatchingService;
