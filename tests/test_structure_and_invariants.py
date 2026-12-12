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

    def test_donor_dashboard_texts_are_translated(self):
        """Every text the donor dashboard shows through T()/trf() or from its label tables has Kannada and Hindi."""
        import re

        fe = ROOT / "frontend"
        page = (fe / "app/dashboard/donor/page.tsx").read_text(encoding="utf-8")
        english = set()
        for m in re.finditer(r"(?<![A-Za-z0-9_])(?:T|trf)\((?:lang, )?'((?:[^'\\\n]|\\.)*)'", page):
            english.add(m.group(1).replace("\\'", "'"))
        english |= set(re.findall(r"STATUS_LABEL[^=]*=\s*\{(.*?)\};", page, re.S) and re.findall(r": '([^']+)'", re.search(r"STATUS_LABEL[^=]*=\s*\{(.*?)\};", page, re.S).group(1)))
        donors = (fe / "lib/donors.ts").read_text(encoding="utf-8")
        english |= set(re.findall(r"label: '([^']+)'", donors.split("TRUST_TEXT", 1)[1].split("};", 1)[0]))
        english |= {"Restaurant", "Catering service", "Hostel or PG", "Hotel", "Household", "Other donor", "Donor"}
        english |= {"pending", "accepted", "rejected", "completed", "No reviews yet", "{count} review", "{count} reviews"}
        self.assertGreater(len(english), 40)
        tables = (fe / "services/i18n-donor.ts").read_text(encoding="utf-8")
        labels = (fe / "services/i18n-labels.ts").read_text(encoding="utf-8")
        receiver = (fe / "services/i18n-receiver.ts").read_text(encoding="utf-8")
        blocks = {
            "kn": tables.split("DONOR_KN", 1)[1].split("DONOR_HI", 1)[0] + receiver.split("RECEIVER_KN", 1)[1].split("RECEIVER_HI", 1)[0] + labels.split("const KN", 1)[1].split("const HI", 1)[0],
            "hi": tables.split("DONOR_HI", 1)[1] + receiver.split("RECEIVER_HI", 1)[1] + labels.split("const HI", 1)[1].split("const TABLES", 1)[0],
        }
        for lang, block in blocks.items():
            for text in sorted(english):
                esc = text.replace("\\", "\\\\").replace("'", "\\'")
                if not re.search(r"(^|\n)\s*'" + re.escape(esc) + r"':", block):
                    self.fail(f"{lang} translation missing for donor dashboard text: {text!r}")

    def test_donate_form_texts_are_translated(self):
        """Every text the donate form shows (T()/trf(), option labels, step names) has Kannada and Hindi."""
        import re

        fe = ROOT / "frontend"
        page = (fe / "app/donate/page.tsx").read_text(encoding="utf-8")
        english = set()
        lit = r"(?:'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\")"
        for m in re.finditer(r"(?<![A-Za-z0-9_])(?:T|trf)\((?:lang, )?" + lit, page):
            value = m.group(1) if m.group(1) is not None else m.group(2)
            english.add(value.replace("\\'", "'"))
        english |= set(re.findall(r"label: '([^']+)'", page))
        for name in ("STEP_TITLES", "STEP_SHORT"):
            block = re.search(name + r"\s*=\s*\[(.*?)\];", page, re.S).group(1)
            english |= set(re.findall(r"'([^']+)'", block))
        donors = (fe / "lib/donors.ts").read_text(encoding="utf-8")
        for name in ("DIET_TYPES", "FOOD_FORMS", "PACKING_STYLES"):
            english |= set(re.findall(r"label: '([^']+)'", re.search(name + r".*?\] as const", donors, re.S).group(0)))
        listings = (fe / "lib/listings.ts").read_text(encoding="utf-8")
        english |= set(re.findall(r"label: '([^']+)'", re.search(r"ALLERGEN_OPTIONS.*?\] as const", listings, re.S).group(0)))
        self.assertGreater(len(english), 100)
        tables = (fe / "services/i18n-donate.ts").read_text(encoding="utf-8")
        blocks = {"kn": tables.split("DONATE_KN", 1)[1].split("DONATE_HI", 1)[0], "hi": tables.split("DONATE_HI", 1)[1]}
        for lang, block in blocks.items():
            for text in sorted(english):
                esc = text.replace("\\", "\\\\").replace("'", "\\'")
                if not re.search(r"(^|\n)\s*'" + re.escape(esc) + r"':", block):
                    self.fail(f"{lang} translation missing for donate form text: {text!r}")

    def test_admin_screens_texts_are_translated(self):
        """Every text the translated admin screens show through T()/trf() or label maps has Kannada and Hindi."""
        import re

        fe = ROOT / "frontend"
        files = ["app/dashboard/admin/page.tsx"] + [
            "components/admin/" + n
            for n in ("AdminUsers", "OrgDocuments", "AdminAuditLog", "AdminReviewDisputes", "AdminSecurity", "AdminVolunteers", "AdminLogistics", "AdminIncidents", "AdminCosts")
        ]
        lit = r"(?:'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\")"
        english = set()
        for f in files:
            src = (fe / (f if f.endswith(".tsx") else f + ".tsx")).read_text(encoding="utf-8")
            for m in re.finditer(r"(?<![A-Za-z0-9_])(?:T|trf)\((?:lang, )?" + lit, src):
                value = m.group(1) if m.group(1) is not None else m.group(2)
                english.add(value.replace("\\'", "'"))
            for m in re.finditer(r"(?:RULE_LABEL|RESULT_LABEL|CATEGORY_LABEL|STATUS_LABEL|ENTRY_LABEL)[^=]*=\s*\{(.*?)\};", src, re.S):
                english |= set(re.findall(r": '([^']+)'", m.group(1)))
        logi = (fe / "components/admin/AdminLogistics.tsx").read_text(encoding="utf-8")
        english |= set(re.findall(r"label: '([^']+)'", re.search(r"COUNT_TILES.*?\];", logi, re.S).group(0)))
        english |= {"high", "medium", "low", "Volunteer", "Pickup", "Receiver", "Donor"}
        # texts chosen by a condition inside trf(lang, cond ? 'a' : 'b', ...)
        sec = (fe / "components/admin/AdminSecurity.tsx").read_text(encoding="utf-8")
        english |= {"High: {title}", "Check: {title}"}
        vol = (fe / "components/admin/AdminVolunteers.tsx").read_text(encoding="utf-8")
        english |= {"Add a reason before you reject {name}.", "Add a reason before you suspend {name}.", "pending", "verified", "rejected", "suspended"}
        page = (fe / "app/dashboard/admin/page.tsx").read_text(encoding="utf-8")
        english |= {"{name} is now verified and gets the verified donor badge.", "{name} is now verified and can request food."}
        users = (fe / "components/admin/AdminUsers.tsx").read_text(encoding="utf-8")
        english |= {"{name} is restored.", "{name} is suspended and can no longer sign in."}
        self.assertGreater(len(english), 100)
        tables = (fe / "services/i18n-admin.ts").read_text(encoding="utf-8")
        blocks = {"kn": tables.split("ADMIN_KN", 1)[1].split("ADMIN_HI", 1)[0], "hi": tables.split("ADMIN_HI", 1)[1]}
        for lang, block in blocks.items():
            for text in sorted(english):
                esc = text.replace("\\", "\\\\").replace("'", "\\'")
                if not re.search(r"(^|\n)\s*'" + re.escape(esc) + r"':", block):
                    self.fail(f"{lang} translation missing for admin text: {text!r}")

    def test_volunteer_dashboard_texts_are_translated(self):
        """Every text the volunteer dashboard shows through T()/tr()/trf() has Kannada and Hindi."""
        import re

        fe = ROOT / "frontend"
        page = (fe / "app/dashboard/volunteer/page.tsx").read_text(encoding="utf-8")
        english = set()
        lit = r"(?:'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\")"
        for m in re.finditer(r"(?<![A-Za-z0-9_])(?:T|trf|tr)\((?:lang, )?" + lit, page):
            value = m.group(1) if m.group(1) is not None else m.group(2)
            english.add(value.replace("\\'", "'"))
        english |= {"Vehicle", "Bicycle", "Car", "Van", "Sign in as a Volunteer to see and take delivery tasks."}
        costs = (fe / "lib/costs.ts").read_text(encoding="utf-8")
        who = costs.split("export function whoPays", 1)[1].split("default:", 1)[0]
        english |= set(re.findall(r"return '([^'$]+)'", who))
        self.assertGreater(len(english), 60)
        tables = (fe / "services/i18n-volunteer.ts").read_text(encoding="utf-8")
        kn = tables.split("VOLUNTEER_KN", 1)[1].split("VOLUNTEER_HI", 1)[0]
        hi = tables.split("VOLUNTEER_HI", 1)[1]
        for lang, block in (("kn", kn), ("hi", hi)):
            for text in sorted(english):
                esc = re.escape(text.replace("\\", "\\\\").replace("'", "\\'"))
                dq = re.escape(text)
                if not (re.search(r"(^|\n)\s*'" + esc + r"':", block) or re.search(r'(^|\n)\s*"' + dq + r'":', block)):
                    self.fail(f"{lang} translation missing for volunteer dashboard text: {text!r}")

    def test_cost_panel_and_review_form_texts_are_translated(self):
        """Cost panel, review form, star labels, criteria and cost options all have Kannada and Hindi."""
        import re

        fe = ROOT / "frontend"
        english = set()
        lit = r"(?:'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\")"
        for rel in ["components/CostPanel.tsx", "components/ReviewDonation.tsx", "components/Stars.tsx"]:
            text = (fe / rel).read_text(encoding="utf-8")
            for m in re.finditer(r"(?<![A-Za-z0-9_])(?:T|trf|tr)\((?:lang, )?" + lit, text):
                value = m.group(1) if m.group(1) is not None else m.group(2)
                english.add(value.replace("\\'", "'").replace('\\"', '"'))
        reviews = (fe / "lib/reviews.ts").read_text(encoding="utf-8")
        crit = reviews.split("REVIEW_CRITERIA = [", 1)[1].split("] as const", 1)[0]
        english |= set(re.findall(r"label: '([^']+)'", crit)) | set(re.findall(r"hint: '([^']+)'", crit))
        costs = (fe / "lib/costs.ts").read_text(encoding="utf-8")
        opts = costs.split("COST_ARRANGEMENT_OPTIONS:", 1)[1].split("];", 1)[0]
        english |= set(re.findall(r"label: '([^']+)'", opts)) | set(re.findall(r"hint: '([^']+)'", opts))
        english |= {"Poor", "Below average", "OK", "Good", "Excellent", "Not rated", "My dashboard", "Sign out"}
        english -= {"That did not work. Please try again."}
        self.assertGreater(len(english), 60)
        tables = (fe / "services/i18n-cost.ts").read_text(encoding="utf-8")
        blocks = {"kn": tables.split("COST_KN", 1)[1].split("COST_HI", 1)[0], "hi": tables.split("COST_HI", 1)[1]}
        for lang, block in blocks.items():
            for text in sorted(english):
                esc = re.escape(text.replace("\\", "\\\\").replace("'", "\\'"))
                dq = re.escape(text.replace('"', '\\"'))
                if not (re.search(r"(^|\n)\s*'" + esc + r"':", block) or re.search(r'(^|\n)\s*"' + dq + r'":', block)):
                    self.fail(f"{lang} translation missing for cost/review text: {text!r}")

    def test_receiver_dashboard_texts_are_translated(self):
        """Every text the receiver dashboard and its shared panels show through tr()/T()/trf() has Kannada and Hindi."""
        import re

        def literals(text):
            # String literals inside T( ... ) / trf(lang, ... ) calls, found by balanced-paren scan.
            found = set()
            for m in re.finditer(r"(?<![A-Za-z0-9_])(T|trf)\(", text):
                i, depth, start = m.end(), 1, m.end()
                quote = None
                while i < len(text) and depth:
                    c = text[i]
                    if quote:
                        if c == "\\":
                            i += 1
                        elif c == quote:
                            quote = None
                    elif c in "'\"`":
                        quote = c
                    elif c == "(":
                        depth += 1
                    elif c == ")":
                        depth -= 1
                    i += 1
                body = text[start : i - 1]
                for lit in re.finditer(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"", body):
                    value = lit.group(1) if lit.group(1) is not None else lit.group(2)
                    value = value.replace("\\'", "'")
                    if re.search(r"[A-Za-z]{3}", value) and value not in ("en-IN",) and not value.startswith("/") and (" " in value or value[0].isupper()):
                        found.add(value)
            return found

        fe = ROOT / "frontend"
        english = set()
        for rel in ["app/dashboard/receiver/page.tsx", "components/PickupTracker.tsx", "components/ReportPickupProblem.tsx"]:
            english |= literals((fe / rel).read_text(encoding="utf-8"))
        logistics = (fe / "lib/logistics.ts").read_text(encoding="utf-8")
        status_fn = logistics.split("export function deliveryStatusLabel", 1)[1].split("/** Five tracker steps", 1)[0]
        english |= set(re.findall(r"return '([^']+)'", status_fn))
        english |= set(re.findall(r"\? '([^']+)' : '([^']+)'", status_fn) and [x for pair in re.findall(r"\? '([^']+)' : '([^']+)'", status_fn) for x in pair])
        stages = logistics.split("VOLUNTEER_TRACKER_STAGES = [", 1)[1].split("]", 1)[0]
        english |= set(re.findall(r"'([^']+)'", stages))
        vehicles = logistics.split("VEHICLE_LABEL", 1)[1].split("};", 1)[0]
        english |= set(re.findall(r": '([^']+)'", vehicles))
        tracker = (fe / "components/PickupTracker.tsx").read_text(encoding="utf-8")
        english |= set(re.findall(r"'([^']+)'", tracker.split("TRACKER_STAGES = [", 1)[1].split("]", 1)[0]))
        receivers = (fe / "lib/receivers.ts").read_text(encoding="utf-8")
        english |= set(re.findall(r"label: '([^']+)'", receivers)) | set(re.findall(r'label: "([^"]+)"', receivers))
        english |= {"Organisation", "Replay demo", "Demo Data", "Vegetable Pulao & Dal Tadka \u2022 35 meal portions"}
        english |= {"Confirm Pickup", "Confirm Handover", "The food has arrived"}

        tables = (fe / "services/i18n-receiver.ts").read_text(encoding="utf-8")
        kn_block = tables.split("RECEIVER_KN", 1)[1].split("RECEIVER_HI", 1)[0]
        hi_block = tables.split("RECEIVER_HI", 1)[1]
        # Keys shared with the Find Food tables live there.
        labels = (fe / "services/i18n-labels.ts").read_text(encoding="utf-8")
        kn_block += labels.split("const KN", 1)[1].split("const HI", 1)[0]
        hi_block += labels.split("const HI", 1)[1].split("const TABLES", 1)[0]
        self.assertGreater(len(english), 60)

        def has(block, text):
            esc = re.escape(text)
            dq = re.escape(text.replace("'", "\\'"))
            return bool(
                re.search(rf"(^|\n)\s*'{dq}':", block)
                or re.search(rf'(^|\n)\s*"{esc}":', block)
                or re.search(rf"(^|\n)\s*{esc}:", block)
            )

        for text in sorted(english):
            for name, block in (("Kannada", kn_block), ("Hindi", hi_block)):
                self.assertTrue(has(block, text), f"No {name} text for: {text}")


if __name__ == "__main__":
    unittest.main()
