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

    def test_find_food_filter_labels_are_translated(self):
        """Every Find Food filter title, option and note has Kannada and Hindi text."""
        import re

        find_food = (ROOT / "frontend/lib/findFood.ts").read_text(encoding="utf-8")
        listings = (ROOT / "frontend/lib/listings.ts").read_text(encoding="utf-8")
        labels = (ROOT / "frontend/services/i18n-labels.ts").read_text(encoding="utf-8")
        english = set(re.findall(r"title: '([^']+)'", find_food))
        english |= set(re.findall(r"label: '([^']+)'", find_food))
        english |= set(re.findall(r"note: '([^']+)'", find_food))
        allergens = listings.split("export const ALLERGEN_OPTIONS", 1)[1].split("] as const", 1)[0]
        english |= set(re.findall(r"label: '([^']+)'", allergens))
        self.assertGreater(len(english), 40)
        kn_block = labels.split("const KN", 1)[1].split("const HI", 1)[0]
        hi_block = labels.split("const HI", 1)[1].split("const TABLES", 1)[0]
        for text in sorted(english):
            for name, block in (("Kannada", kn_block), ("Hindi", hi_block)):
                self.assertTrue(
                    f"'{text}'" in block or re.search(rf"(^|\n)\s*{re.escape(text)}:", block),
                    f"No {name} text for filter label: {text}",
                )


if __name__ == "__main__":
    unittest.main()
