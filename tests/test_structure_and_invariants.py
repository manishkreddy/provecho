import unittest
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "ml-service"))


class TestProvechoDesignInvariants(unittest.TestCase):
    def test_required_project_directories_exist(self):
        expected_dirs = [
            "frontend/app",
            "frontend/components",
            "frontend/services",
            "frontend/public",
            "backend/src/auth",
            "backend/src/users",
            "backend/src/organizations",
            "backend/src/listings",
            "backend/src/inventory",
            "backend/src/matching",
            "backend/src/claims",
            "backend/src/pickups",
            "backend/src/notifications",
            "backend/src/analytics",
            "backend/src/admin",
            "backend/src/common",
            "ml-service/api",
            "database/migrations",
            "database/seed",
            "docs/architecture",
            "docs/api",
        ]
        for rel in expected_dirs:
            self.assertTrue((ROOT / rel).is_dir(), f"Missing directory: {rel}")

    def test_no_whatsapp_or_sms_otp_in_auth_controller(self):
        auth_src = (ROOT / "backend/src/auth/auth.controller.ts").read_text(encoding="utf-8").lower()
        self.assertNotIn("whatsapp", auth_src)
        self.assertNotIn("sms", auth_src)

    def test_sql_migrations_contain_all_18_tables(self):
        schema_sql = (ROOT / "database/migrations/001_initial_schema.sql").read_text(encoding="utf-8")
        tables = [
            "users", "organizations", "donor_profiles", "receiver_profiles", "volunteers",
            "food_categories", "food_listings", "food_safety_details", "claims",
            "inventory_reservations", "pickups", "notifications", "notification_preferences",
            "ratings", "reports", "listing_events", "event_notices", "audit_logs",
        ]
        for t in tables:
            self.assertIn(f"CREATE TABLE {t}", schema_sql)


if __name__ == "__main__":
    unittest.main()
