-- Phase 8: status notifications and email (Provecho 2.0 spec, Part 14).
--
-- * notification_types: every kind of notification, which preference switches it
--   off, and whether it is also emailed. "always" types (food safety, account
--   decisions, problems, admin work) can't be switched off in the app.
-- * A trigger before each insert drops notifications a person has switched off
--   (or that are for deleted accounts), so every part of the backend follows the
--   preferences without having to remember to.
-- * A trigger after each insert queues an email in email_outbox when the type is
--   emailed and the person allows email. A worker sends them when SMTP is set up;
--   until then they are marked 'skipped', never sent later in a burst.
-- * notifications.dedupe_key stops the same reminder or alert being sent twice.

ALTER TABLE notification_preferences ADD COLUMN IF NOT EXISTS email_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_dedupe ON notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS notification_types (
    type TEXT PRIMARY KEY,
    preference TEXT NOT NULL CHECK (preference IN ('claim_updates', 'pickup_reminders', 'nearby_food_alerts', 'always')),
    send_email BOOLEAN NOT NULL DEFAULT FALSE,
    label TEXT NOT NULL
);

INSERT INTO notification_types (type, preference, send_email, label) VALUES
    -- Requests and deliveries
    ('request_received',        'claim_updates', TRUE,  'Someone requested your food'),
    ('request_accepted',        'claim_updates', TRUE,  'Your request was accepted'),
    ('request_rejected',        'claim_updates', TRUE,  'Your request was declined'),
    ('request_cancelled',       'claim_updates', TRUE,  'A request was cancelled'),
    ('request_expired',         'claim_updates', TRUE,  'A request timed out'),
    ('listing_expired',         'claim_updates', FALSE, 'A donation expired with food left'),
    ('listing_updated',         'claim_updates', TRUE,  'A donation you requested changed'),
    ('volunteer_assigned',      'claim_updates', TRUE,  'A volunteer took the delivery'),
    ('volunteer_released',      'claim_updates', TRUE,  'A volunteer handed the delivery back'),
    ('collected',               'claim_updates', FALSE, 'Food collected'),
    ('picked_up',               'claim_updates', FALSE, 'Food picked up'),
    ('delivered',               'claim_updates', TRUE,  'Food delivered'),
    ('no_show',                 'claim_updates', TRUE,  'A pickup did not happen'),
    ('new_volunteer_task',      'claim_updates', FALSE, 'A delivery needs a volunteer'),
    ('expiring_soon',           'claim_updates', FALSE, 'A donation is about to expire'),
    -- Costs and reviews
    ('cost_request',            'claim_updates', TRUE,  'Asked to cover delivery costs'),
    ('cost_approved',           'claim_updates', TRUE,  'Delivery costs approved'),
    ('cost_declined',           'claim_updates', TRUE,  'Delivery costs declined'),
    ('reimbursement_recorded',  'claim_updates', TRUE,  'Travel costs recorded as paid'),
    ('rating_received',         'claim_updates', TRUE,  'You received a review'),
    -- Reminders and alerts
    ('pickup_reminder',         'pickup_reminders', TRUE,  'Collect or deliver soon'),
    ('new_nearby_food',         'nearby_food_alerts', FALSE, 'New food near you'),
    -- Can't be switched off
    ('food_safety_alert',       'always', TRUE,  'Food safety alert'),
    ('food_safety_review',      'always', TRUE,  'Food safety review'),
    ('food_safety_admin',       'always', TRUE,  'Food safety report (admin)'),
    ('verification_update',     'always', TRUE,  'Verification decision'),
    ('verification_request',    'always', FALSE, 'Verification request (admin)'),
    ('pickup_problem',          'always', TRUE,  'Problem reported on a delivery'),
    ('pickup_problem_resolved', 'always', TRUE,  'Delivery problem settled'),
    ('task_cancelled',          'always', TRUE,  'A delivery you took was cancelled'),
    ('logistics_admin',         'always', FALSE, 'Delivery problem (admin)'),
    ('cost_approval_needed',    'always', FALSE, 'Delivery cost approval (admin)'),
    ('review_dispute',          'always', FALSE, 'Review dispute (admin)'),
    ('community_fund',          'always', FALSE, 'Community fund (admin)')
ON CONFLICT (type) DO NOTHING;

CREATE TABLE IF NOT EXISTS email_outbox (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- The address is looked up when sending, so a deleted account never gets mail.
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    action_url TEXT,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
    attempts SMALLINT NOT NULL DEFAULT 0,
    last_error TEXT CHECK (last_error IS NULL OR length(last_error) <= 300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_email_outbox_queue ON email_outbox(created_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS idx_email_outbox_recent ON email_outbox(created_at DESC);

ALTER TABLE notification_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON notification_types, email_outbox FROM anon, authenticated;

CREATE OR REPLACE FUNCTION notifications_apply_preferences() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    pref TEXT;
    p notification_preferences%ROWTYPE;
    u RECORD;
BEGIN
    SELECT is_active, deleted_at INTO u FROM users WHERE id = NEW.user_id;
    IF NOT FOUND OR u.deleted_at IS NOT NULL OR NOT u.is_active THEN
        RETURN NULL;
    END IF;

    SELECT nt.preference INTO pref FROM notification_types nt WHERE nt.type = NEW.type;
    IF pref IS NULL THEN pref := 'claim_updates'; END IF;
    IF pref = 'always' THEN RETURN NEW; END IF;

    SELECT * INTO p FROM notification_preferences WHERE user_id = NEW.user_id;
    IF FOUND THEN
        IF NOT p.in_app_enabled THEN RETURN NULL; END IF;
        IF pref = 'claim_updates' AND NOT p.claim_updates THEN RETURN NULL; END IF;
        IF pref = 'pickup_reminders' AND NOT p.pickup_reminders THEN RETURN NULL; END IF;
        IF pref = 'nearby_food_alerts' AND NOT p.nearby_food_alerts THEN RETURN NULL; END IF;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notifications_preferences ON notifications;
CREATE TRIGGER trg_notifications_preferences BEFORE INSERT ON notifications
    FOR EACH ROW EXECUTE FUNCTION notifications_apply_preferences();

CREATE OR REPLACE FUNCTION notifications_queue_email() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    wants_email BOOLEAN;
    allowed BOOLEAN;
BEGIN
    SELECT nt.send_email INTO wants_email FROM notification_types nt WHERE nt.type = NEW.type;
    IF NOT COALESCE(wants_email, FALSE) THEN RETURN NEW; END IF;

    -- Anyone can turn email off. Only a food safety alert is sent regardless:
    -- someone may have eaten the food.
    SELECT COALESCE((SELECT p.email_enabled FROM notification_preferences p WHERE p.user_id = NEW.user_id), TRUE)
           OR NEW.type = 'food_safety_alert'
      INTO allowed;
    IF NOT allowed THEN RETURN NEW; END IF;

    INSERT INTO email_outbox (notification_id, user_id, subject, body, action_url)
    VALUES (NEW.id, NEW.user_id, NEW.title, NEW.body, NEW.action_url);
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notifications_email ON notifications;
CREATE TRIGGER trg_notifications_email AFTER INSERT ON notifications
    FOR EACH ROW EXECUTE FUNCTION notifications_queue_email();
