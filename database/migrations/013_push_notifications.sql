-- Phone and browser push (Firebase Cloud Messaging) as a third channel next to
-- in-app and email. Every notification that survives the person's preferences
-- (trg_notifications_preferences, migration 011) is queued here when the person
-- has push switched on and a device token. A backend worker sends the queue.

CREATE TABLE IF NOT EXISTS push_outbox (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    notification_id UUID NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- The device token is read when sending, so a token that changed or was
    -- switched off in the meantime is never used.
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    action_url TEXT,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
    attempts SMALLINT NOT NULL DEFAULT 0,
    last_error TEXT CHECK (last_error IS NULL OR length(last_error) <= 300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_push_outbox_queue ON push_outbox(created_at) WHERE status = 'queued';

ALTER TABLE push_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON push_outbox FROM anon, authenticated;

CREATE OR REPLACE FUNCTION notifications_queue_push() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM notification_preferences p
        WHERE p.user_id = NEW.user_id AND p.push_enabled AND p.fcm_token IS NOT NULL
    ) THEN
        RETURN NEW;
    END IF;

    INSERT INTO push_outbox (notification_id, user_id, type, title, body, action_url)
    VALUES (NEW.id, NEW.user_id, NEW.type, NEW.title, NEW.body, NEW.action_url);
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notifications_push ON notifications;
CREATE TRIGGER trg_notifications_push AFTER INSERT ON notifications
    FOR EACH ROW EXECUTE FUNCTION notifications_queue_push();
