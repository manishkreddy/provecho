/**
 * Kannada and Hindi for the admin console (page, people, volunteers, review disputes, security,
 * audit log, documents, logistics, food safety incidents, costs and fund). Keys are the English
 * texts; {name}-style gaps are filled by trf(). Raw data from the server (audit action names,
 * alert texts, server errors) stays English. Wordings have not been reviewed by a native speaker yet.
 */
export const ADMIN_KN: Record<string, string> = {
  'Not your dashboard': 'ಇದು ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಅಲ್ಲ',
  'This page is only for food donors.': 'ಈ ಪುಟ ಆಹಾರ ದಾನಿಗಳಿಗೆ ಮಾತ್ರ.',
  'This page is only for receiving organisations.': 'ಈ ಪುಟ ಆಹಾರ ಸ್ವೀಕರಿಸುವ ಸಂಸ್ಥೆಗಳಿಗೆ ಮಾತ್ರ.',
  'This page is only for volunteers.': 'ಈ ಪುಟ ಸ್ವಯಂಸೇವಕರಿಗೆ ಮಾತ್ರ.',
  'Go to my dashboard': 'ನನ್ನ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹೋಗಿ',
  'Could not load your donations. Please refresh the page.': 'ನಿಮ್ಮ ದಾನಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಆಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಪುಟವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Checking your sign-in…': 'ನಿಮ್ಮ ಸೈನ್ ಇನ್ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
  'Admins only': 'ನಿರ್ವಾಹಕರಿಗೆ ಮಾತ್ರ',
  'This page is only for Provecho administrators.': 'ಈ ಪುಟ Provecho ನಿರ್ವಾಹಕರಿಗೆ ಮಾತ್ರ.',
  'Go to your account': 'ನಿಮ್ಮ ಖಾತೆಗೆ ಹೋಗಿ',
  'Could not load the admin tools. Please refresh the page.': 'ನಿರ್ವಾಹಕ ಉಪಕರಣಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಆಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಪುಟವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.',
  'Sign in with an Administrator account for live moderation. Showing clearly labelled Demo Data.':
    'ಲೈವ್ ಮೇಲ್ವಿಚಾರಣೆಗಾಗಿ ನಿರ್ವಾಹಕ ಖಾತೆಯಿಂದ ಸೈನ್ ಇನ್ ಮಾಡಿ. ಸ್ಪಷ್ಟವಾಗಿ ಗುರುತಿಸಿದ ಡೆಮೊ ಡೇಟಾ ತೋರಿಸಲಾಗುತ್ತಿದೆ.',
  '{name} is now verified and gets the verified donor badge.':
    '{name} ಈಗ ಪರಿಶೀಲಿತ, ಮತ್ತು ಪರಿಶೀಲಿತ ದಾನಿ ಬ್ಯಾಡ್ಜ್ ಪಡೆಯುತ್ತಾರೆ.',
  '{name} is now verified and can request food.':
    '{name} ಈಗ ಪರಿಶೀಲಿತ, ಮತ್ತು ಆಹಾರಕ್ಕಾಗಿ ವಿನಂತಿಸಬಹುದು.',
  '{name} was rejected.':
    '{name} ಅನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ.',
  'Could not save that decision. Please try again.':
    'ಆ ನಿರ್ಧಾರವನ್ನು ಉಳಿಸಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'Could not save that decision.':
    'ಆ ನಿರ್ಧಾರವನ್ನು ಉಳಿಸಲಾಗಲಿಲ್ಲ.',
  'Administration Console':
    'ನಿರ್ವಹಣಾ ಕನ್ಸೋಲ್',
  'Verify donor and receiver organizations, monitor city-wise activity, and review safety reports.':
    'ದಾನಿ ಮತ್ತು ಸ್ವೀಕರಿಸುವ ಸಂಸ್ಥೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ, ನಗರವಾರು ಚಟುವಟಿಕೆ ಗಮನಿಸಿ, ಸುರಕ್ಷತಾ ವರದಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  'Account and two-step sign-in':
    'ಖಾತೆ ಮತ್ತು ಎರಡು-ಹಂತದ ಸೈನ್ ಇನ್',
  'Protected Admin View':
    'ರಕ್ಷಿತ ನಿರ್ವಾಹಕ ನೋಟ',
  'Loading figures':
    'ಅಂಕಿಅಂಶಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ',
  'Total Users':
    'ಒಟ್ಟು ಬಳಕೆದಾರರು',
  '{donors} Donors • {receivers} Receivers':
    '{donors} ದಾನಿಗಳು • {receivers} ಸ್ವೀಕರಿಸುವವರು',
  'Verified Organizations':
    'ಪರಿಶೀಲಿತ ಸಂಸ್ಥೆಗಳು',
  '{n} pending verification':
    '{n} ಪರಿಶೀಲನೆ ಬಾಕಿ',
  'Completed Donations':
    'ಪೂರ್ಣಗೊಂಡ ದಾನಗಳು',
  '{n} active listings':
    '{n} ಸಕ್ರಿಯ ಪಟ್ಟಿಗಳು',
  'Expired Listings':
    'ಅವಧಿ ಮುಗಿದ ಪಟ್ಟಿಗಳು',
  'Expired automatically every minute':
    'ಪ್ರತಿ ನಿಮಿಷ ತಾನಾಗಿ ಅವಧಿ ಮುಗಿಸಲಾಗುತ್ತದೆ',
  'Pending Organization Verifications':
    'ಬಾಕಿ ಇರುವ ಸಂಸ್ಥೆ ಪರಿಶೀಲನೆಗಳು',
  'No pending verification requests at the moment.':
    'ಸದ್ಯಕ್ಕೆ ಯಾವುದೇ ಬಾಕಿ ಪರಿಶೀಲನಾ ವಿನಂತಿಗಳಿಲ್ಲ.',
  'Donor':
    'ದಾನಿ',
  'Receiver':
    'ಸ್ವೀಕರಿಸುವವರು',
  'FSSAI {n}':
    'FSSAI {n}',
  'No FSSAI number given':
    'FSSAI ಸಂಖ್ಯೆ ನೀಡಿಲ್ಲ',
  'Reg. {n}':
    'ನೋಂದಣಿ {n}',
  'Address: {address}':
    'ವಿಳಾಸ: {address}',
  'Approve':
    'ಅನುಮೋದಿಸಿ',
  'Reject':
    'ತಿರಸ್ಕರಿಸಿ',
  'City-Wise Redistribution Summary':
    'ನಗರವಾರು ಮರುಹಂಚಿಕೆ ಸಾರಾಂಶ',
  'City':
    'ನಗರ',
  'Total Listings':
    'ಒಟ್ಟು ಪಟ್ಟಿಗಳು',
  'Portions Collected':
    'ಸಂಗ್ರಹಿಸಿದ ಭಾಗಗಳು',
  'Reject {name}?':
    '{name} ಅನ್ನು ತಿರಸ್ಕರಿಸಬೇಕೇ?',
  'Approve {name}?':
    '{name} ಅನ್ನು ಅನುಮೋದಿಸಬೇಕೇ?',
  'They will not be able to publish donations until they update their details and are reviewed again.':
    'ಅವರು ತಮ್ಮ ವಿವರಗಳನ್ನು ನವೀಕರಿಸಿ ಮತ್ತೆ ಪರಿಶೀಲನೆಗೆ ಒಳಗಾಗುವವರೆಗೆ ದಾನಗಳನ್ನು ಪ್ರಕಟಿಸಲಾಗುವುದಿಲ್ಲ.',
  'They will not be able to request food. They would need to apply again to be reviewed.':
    'ಅವರು ಆಹಾರಕ್ಕಾಗಿ ವಿನಂತಿಸಲಾಗುವುದಿಲ್ಲ. ಪರಿಶೀಲನೆಗೆ ಮತ್ತೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಬೇಕು.',
  'They will get the verified donor badge and no limit on open donations. Check the FSSAI number first.':
    'ಅವರಿಗೆ ಪರಿಶೀಲಿತ ದಾನಿ ಬ್ಯಾಡ್ಜ್ ಸಿಗುತ್ತದೆ ಮತ್ತು ತೆರೆದ ದಾನಗಳಿಗೆ ಮಿತಿ ಇರುವುದಿಲ್ಲ. ಮೊದಲು FSSAI ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿ.',
  'They will be marked as a verified receiver and can start requesting food from donors.':
    'ಅವರನ್ನು ಪರಿಶೀಲಿತ ಸ್ವೀಕರಿಸುವವರೆಂದು ಗುರುತಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ದಾನಿಗಳಿಂದ ಆಹಾರ ಕೇಳಲು ಆರಂಭಿಸಬಹುದು.',
  'Reject organization':
    'ಸಂಸ್ಥೆಯನ್ನು ತಿರಸ್ಕರಿಸಿ',
  'Approve organization':
    'ಸಂಸ್ಥೆಯನ್ನು ಅನುಮೋದಿಸಿ',
  'Could not load people.':
    'ಜನರನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  '{name} is restored.':
    '{name} ಅವರನ್ನು ಮರುಸ್ಥಾಪಿಸಲಾಗಿದೆ.',
  '{name} is suspended and can no longer sign in.':
    '{name} ಅವರನ್ನು ಅಮಾನತುಗೊಳಿಸಲಾಗಿದೆ, ಇನ್ನು ಸೈನ್ ಇನ್ ಮಾಡಲಾಗದು.',
  'Could not change that account.':
    'ಆ ಖಾತೆಯನ್ನು ಬದಲಾಯಿಸಲಾಗಲಿಲ್ಲ.',
  'People':
    'ಜನರು',
  'Search name or email':
    'ಹೆಸರು ಅಥವಾ ಇಮೇಲ್ ಹುಡುಕಿ',
  'Role':
    'ಪಾತ್ರ',
  'Everyone':
    'ಎಲ್ಲರೂ',
  'Donors':
    'ದಾನಿಗಳು',
  'Receivers':
    'ಸ್ವೀಕರಿಸುವವರು',
  'Volunteers':
    'ಸ್ವಯಂಸೇವಕರು',
  'Admins':
    'ನಿರ್ವಾಹಕರು',
  'Nobody matches.':
    'ಯಾರೂ ಹೊಂದುತ್ತಿಲ್ಲ.',
  'Suspended':
    'ಅಮಾನತು',
  'Restore':
    'ಮರುಸ್ಥಾಪಿಸಿ',
  'Suspend':
    'ಅಮಾನತುಗೊಳಿಸಿ',
  'No documents sent.':
    'ಯಾವುದೇ ದಾಖಲೆ ಕಳುಹಿಸಿಲ್ಲ.',
  'Documents (opening one is recorded):':
    'ದಾಖಲೆಗಳು (ತೆರೆದರೆ ದಾಖಲಿಸಲಾಗುತ್ತದೆ):',
  'Could not open the file.':
    'ಫೈಲ್ ತೆರೆಯಲಾಗಲಿಲ್ಲ.',
  'Could not load the audit log.':
    'ಆಡಿಟ್ ಲಾಗ್ ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  'Audit log':
    'ಆಡಿಟ್ ಲಾಗ್',
  'Show':
    'ತೋರಿಸಿ',
  'All actions':
    'ಎಲ್ಲಾ ಕ್ರಿಯೆಗಳು',
  'No entries.':
    'ಯಾವುದೇ ನಮೂದುಗಳಿಲ್ಲ.',
  'When':
    'ಯಾವಾಗ',
  'Who':
    'ಯಾರು',
  'What':
    'ಏನು',
  'Details':
    'ವಿವರಗಳು',
  'System':
    'ವ್ಯವಸ್ಥೆ',
  'Loading…':
    'ಲೋಡ್ ಆಗುತ್ತಿದೆ…',
  'Show older':
    'ಹಳೆಯವನ್ನು ತೋರಿಸಿ',
  'Could not load review disputes.':
    'ವಿಮರ್ಶೆ ವಿವಾದಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  'Dispute upheld. The review is hidden and no longer counts.':
    'ವಿವಾದವನ್ನು ಎತ್ತಿಹಿಡಿಯಲಾಗಿದೆ. ವಿಮರ್ಶೆ ಮರೆಮಾಡಲಾಗಿದೆ ಮತ್ತು ಇನ್ನು ಲೆಕ್ಕಕ್ಕೆ ಬರುವುದಿಲ್ಲ.',
  'Dispute rejected. The review stays.':
    'ವಿವಾದವನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ. ವಿಮರ್ಶೆ ಉಳಿಯುತ್ತದೆ.',
  'Review disputes':
    'ವಿಮರ್ಶೆ ವಿವಾದಗಳು',
  '({n} open)':
    '({n} ತೆರೆದಿವೆ)',
  'No open disputes.':
    'ಯಾವುದೇ ತೆರೆದ ವಿವಾದಗಳಿಲ್ಲ.',
  'a receiver':
    'ಒಬ್ಬ ಸ್ವೀಕರಿಸುವವರು',
  '{donor} disputes a review from {receiver} on "{title}"':
    '{donor} ಅವರು "{title}" ಕುರಿತು {receiver} ಅವರ ವಿಮರ್ಶೆಯನ್ನು ವಿವಾದಿಸಿದ್ದಾರೆ',
  'Review: {comment}':
    'ವಿಮರ್ಶೆ: {comment}',
  'Donor says: {reason}':
    'ದಾನಿ ಹೇಳುತ್ತಾರೆ: {reason}',
  'Note to the donor (optional)':
    'ದಾನಿಗೆ ಟಿಪ್ಪಣಿ (ಐಚ್ಛಿಕ)',
  'Uphold: hide review':
    'ಎತ್ತಿಹಿಡಿಯಿರಿ: ವಿಮರ್ಶೆ ಮರೆಮಾಡಿ',
  'Reject: keep review':
    'ತಿರಸ್ಕರಿಸಿ: ವಿಮರ್ಶೆ ಉಳಿಸಿ',
  'Read notifications':
    'ಓದಿದ ಅಧಿಸೂಚನೆಗಳು',
  'All notifications':
    'ಎಲ್ಲಾ ಅಧಿಸೂಚನೆಗಳು',
  'Pickup and delivery codes after a handover ends':
    'ಹಸ್ತಾಂತರ ಮುಗಿದ ನಂತರ ಪಿಕಪ್ ಮತ್ತು ವಿತರಣಾ ಕೋಡ್‌ಗಳು',
  'Tasks a volunteer passed on':
    'ಸ್ವಯಂಸೇವಕರು ಬಿಟ್ಟುಕೊಟ್ಟ ಕೆಲಸಗಳು',
  'Background listing events':
    'ಹಿನ್ನೆಲೆ ಪಟ್ಟಿ ಘಟನೆಗಳು',
  'Email queue records':
    'ಇಮೇಲ್ ಸರತಿ ದಾಖಲೆಗಳು',
  'Exact pickup address and GPS of finished donations (area kept)':
    'ಮುಗಿದ ದಾನಗಳ ನಿಖರ ಪಿಕಪ್ ವಿಳಾಸ ಮತ್ತು GPS (ಪ್ರದೇಶ ಉಳಿಯುತ್ತದೆ)',
  'Admin audit log':
    'ನಿರ್ವಾಹಕ ಆಡಿಟ್ ಲಾಗ್',
  'notifications deleted':
    'ಅಧಿಸೂಚನೆಗಳು ಅಳಿಸಲಾಗಿದೆ',
  'handover codes cleared':
    'ಹಸ್ತಾಂತರ ಕೋಡ್‌ಗಳು ತೆರವುಗೊಂಡಿವೆ',
  'task passes deleted':
    'ಬಿಟ್ಟುಕೊಟ್ಟ ಕೆಲಸಗಳು ಅಳಿಸಲಾಗಿದೆ',
  'listing events deleted':
    'ಪಟ್ಟಿ ಘಟನೆಗಳು ಅಳಿಸಲಾಗಿದೆ',
  'addresses blurred':
    'ವಿಳಾಸಗಳನ್ನು ಮಸುಕುಗೊಳಿಸಲಾಗಿದೆ',
  'email records deleted':
    'ಇಮೇಲ್ ದಾಖಲೆಗಳು ಅಳಿಸಲಾಗಿದೆ',
  'audit entries deleted':
    'ಆಡಿಟ್ ನಮೂದುಗಳು ಅಳಿಸಲಾಗಿದೆ',
  'Could not load security alerts.':
    'ಭದ್ರತಾ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  'A clean-up is already running.':
    'ಈಗಾಗಲೇ ಒಂದು ಸ್ವಚ್ಛತೆ ನಡೆಯುತ್ತಿದೆ.',
  'Clean-up finished.':
    'ಸ್ವಚ್ಛತೆ ಮುಗಿದಿದೆ.',
  'Could not run the clean-up.':
    'ಸ್ವಚ್ಛತೆ ನಡೆಸಲಾಗಲಿಲ್ಲ.',
  'Security alerts':
    'ಭದ್ರತಾ ಎಚ್ಚರಿಕೆಗಳು',
  'Nothing needs a look right now.':
    'ಈಗ ಯಾವುದನ್ನೂ ನೋಡುವ ಅಗತ್ಯವಿಲ್ಲ.',
  'High: {title}':
    'ಹೆಚ್ಚು: {title}',
  'Check: {title}':
    'ಪರಿಶೀಲಿಸಿ: {title}',
  'Email notifications':
    'ಇಮೇಲ್ ಅಧಿಸೂಚನೆಗಳು',
  'Email is on. Last 24 hours: {sent} sent, {queued} waiting, {failed} failed.':
    'ಇಮೇಲ್ ಆನ್ ಆಗಿದೆ. ಕಳೆದ 24 ಗಂಟೆ: {sent} ಕಳುಹಿಸಲಾಗಿದೆ, {queued} ಕಾಯುತ್ತಿವೆ, {failed} ವಿಫಲ.',
  'Last failure: {error}':
    'ಕೊನೆಯ ವೈಫಲ್ಯ: {error}',
  'Email is off, so no email is sent ({n} skipped in the last 24 hours). Notifications still appear in the app. To turn it on, set SMTP_HOST, SMTP_USER and SMTP_PASS (and optionally EMAIL_FROM) on the backend; see docs/notifications.md.':
    'ಇಮೇಲ್ ಆಫ್ ಆಗಿದೆ, ಆದ್ದರಿಂದ ಯಾವುದೇ ಇಮೇಲ್ ಕಳುಹಿಸಲಾಗುವುದಿಲ್ಲ (ಕಳೆದ 24 ಗಂಟೆಯಲ್ಲಿ {n} ಬಿಟ್ಟುಬಿಡಲಾಗಿದೆ). ಅಧಿಸೂಚನೆಗಳು ಆ್ಯಪ್‌ನಲ್ಲಿ ಇನ್ನೂ ಕಾಣಿಸುತ್ತವೆ. ಆನ್ ಮಾಡಲು ಬ್ಯಾಕೆಂಡ್‌ನಲ್ಲಿ SMTP_HOST, SMTP_USER ಮತ್ತು SMTP_PASS (ಬೇಕಾದರೆ EMAIL_FROM) ಹೊಂದಿಸಿ; docs/notifications.md ನೋಡಿ.',
  'Personal data clean-up':
    'ವೈಯಕ್ತಿಕ ಡೇಟಾ ಸ್ವಚ್ಛತೆ',
  'Runs by itself once a day. Food safety reports, reviews and the delivery fund ledger are kept.':
    'ದಿನಕ್ಕೊಮ್ಮೆ ತಾನಾಗಿ ನಡೆಯುತ್ತದೆ. ಆಹಾರ ಸುರಕ್ಷತಾ ವರದಿಗಳು, ವಿಮರ್ಶೆಗಳು ಮತ್ತು ವಿತರಣಾ ನಿಧಿ ಲೆಕ್ಕ ಉಳಿಸಲಾಗುತ್ತದೆ.',
  '{n} yr':
    '{n} ವರ್ಷ',
  '{n} days':
    '{n} ದಿನ',
  'Last run {when}{auto}: {summary}.':
    'ಕೊನೆಯ ಬಾರಿ {when}{auto}: {summary}.',
  ' (automatic)':
    ' (ತಾನಾಗಿ)',
  'Not run yet.':
    'ಇನ್ನೂ ನಡೆಸಿಲ್ಲ.',
  'Running…':
    'ನಡೆಯುತ್ತಿದೆ…',
  'Run clean-up now':
    'ಈಗ ಸ್ವಚ್ಛತೆ ನಡೆಸಿ',
  'Add a reason before you reject {name}.':
    '{name} ಅವರನ್ನು ತಿರಸ್ಕರಿಸುವ ಮೊದಲು ಕಾರಣ ಸೇರಿಸಿ.',
  'Add a reason before you suspend {name}.':
    '{name} ಅವರನ್ನು ಅಮಾನತುಗೊಳಿಸುವ ಮೊದಲು ಕಾರಣ ಸೇರಿಸಿ.',
  'Could not load volunteers.':
    'ಸ್ವಯಂಸೇವಕರನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  '{name} is approved and can take pickups.':
    '{name} ಅನುಮೋದಿತರು ಮತ್ತು ಪಿಕಪ್ ತೆಗೆದುಕೊಳ್ಳಬಹುದು.',
  '{name} can no longer take pickups.':
    '{name} ಇನ್ನು ಪಿಕಪ್ ತೆಗೆದುಕೊಳ್ಳಲಾಗದು.',
  '{n} pickup(s) went back to the open list.':
    '{n} ಪಿಕಪ್(ಗಳು) ತೆರೆದ ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿದವು.',
  'joined':
    'ಸೇರಿದ್ದು',
  '{n} deliveries':
    '{n} ವಿತರಣೆಗಳು',
  'Reason: {reason}':
    'ಕಾರಣ: {reason}',
  'Reason for {name}':
    '{name} ಅವರ ಕಾರಣ',
  'Reason (if declining)':
    'ಕಾರಣ (ತಿರಸ್ಕರಿಸುವುದಾದರೆ)',
  'Volunteer Approvals':
    'ಸ್ವಯಂಸೇವಕ ಅನುಮೋದನೆಗಳು',
  'No volunteers waiting for approval.':
    'ಅನುಮೋದನೆಗಾಗಿ ಯಾವ ಸ್ವಯಂಸೇವಕರೂ ಕಾಯುತ್ತಿಲ್ಲ.',
  'All other volunteers ({n})':
    'ಇತರ ಎಲ್ಲಾ ಸ್ವಯಂಸೇವಕರು ({n})',
  'pending':
    'ಬಾಕಿ',
  'verified':
    'ಪರಿಶೀಲಿತ',
  'rejected':
    'ತಿರಸ್ಕೃತ',
  'suspended':
    'ಅಮಾನತು',
  'Agreeing costs':
    'ವೆಚ್ಚ ಒಪ್ಪಿಗೆ ನಡೆಯುತ್ತಿದೆ',
  'Waiting for a volunteer':
    'ಸ್ವಯಂಸೇವಕರಿಗಾಗಿ ಕಾಯುತ್ತಿದೆ',
  'Volunteer assigned':
    'ಸ್ವಯಂಸೇವಕರನ್ನು ನಿಯೋಜಿಸಲಾಗಿದೆ',
  'In transit':
    'ದಾರಿಯಲ್ಲಿದೆ',
  'Problems to resolve':
    'ಪರಿಹರಿಸಬೇಕಾದ ಸಮಸ್ಯೆಗಳು',
  'Waiting for self pickup':
    'ಸ್ವಯಂ ಪಿಕಪ್‌ಗಾಗಿ ಕಾಯುತ್ತಿದೆ',
  'Delivered (7 days)':
    'ವಿತರಿಸಲಾಗಿದೆ (7 ದಿನ)',
  'Could not load logistics.':
    'ಲಾಜಿಸ್ಟಿಕ್ಸ್ ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  'Add a short note saying what you found. Everyone involved will see it.':
    'ನೀವು ಏನು ಕಂಡಿರಿ ಎಂದು ಸಣ್ಣ ಟಿಪ್ಪಣಿ ಸೇರಿಸಿ. ಸಂಬಂಧಿಸಿದ ಎಲ್ಲರಿಗೂ ಕಾಣುತ್ತದೆ.',
  'The pickup carries on where it was.':
    'ಪಿಕಪ್ ಇದ್ದ ಹಂತದಿಂದಲೇ ಮುಂದುವರಿಯುತ್ತದೆ.',
  'Marked as delivered.':
    'ವಿತರಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.',
  'Pickup cancelled. Food still with the donor is offered again.':
    'ಪಿಕಪ್ ರದ್ದಾಗಿದೆ. ಇನ್ನೂ ದಾನಿಯ ಬಳಿ ಇರುವ ಆಹಾರವನ್ನು ಮತ್ತೆ ನೀಡಲಾಗುತ್ತದೆ.',
  'Could not save that.':
    'ಅದನ್ನು ಉಳಿಸಲಾಗಲಿಲ್ಲ.',
  'Logistics':
    'ಲಾಜಿಸ್ಟಿಕ್ಸ್',
  'Problems reported':
    'ವರದಿಯಾದ ಸಮಸ್ಯೆಗಳು',
  'Reported {when} • was “{status}”':
    'ವರದಿ ಮಾಡಿದ್ದು {when} • ಆಗ ಸ್ಥಿತಿ “{status}”',
  'volunteer {name}':
    'ಸ್ವಯಂಸೇವಕ {name}',
  'Note to everyone involved':
    'ಸಂಬಂಧಿಸಿದ ಎಲ್ಲರಿಗೆ ಟಿಪ್ಪಣಿ',
  'What you found and what happens next':
    'ನೀವು ಏನು ಕಂಡಿರಿ ಮತ್ತು ಮುಂದೆ ಏನಾಗುತ್ತದೆ',
  'Carry on':
    'ಮುಂದುವರಿಸಿ',
  'Mark delivered':
    'ವಿತರಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಿ',
  'Cancel pickup':
    'ಪಿಕಪ್ ರದ್ದುಮಾಡಿ',
  'Live and recent pickups':
    'ಈಗಿನ ಮತ್ತು ಇತ್ತೀಚಿನ ಪಿಕಪ್‌ಗಳು',
  'No pickups in the last two days.':
    'ಕಳೆದ ಎರಡು ದಿನಗಳಲ್ಲಿ ಯಾವುದೇ ಪಿಕಪ್ ಇಲ್ಲ.',
  'Food':
    'ಆಹಾರ',
  'From → to':
    'ಎಲ್ಲಿಂದ → ಎಲ್ಲಿಗೆ',
  'How':
    'ಹೇಗೆ',
  'Status':
    'ಸ್ಥಿತಿ',
  'Distance • cost':
    'ದೂರ • ವೆಚ್ಚ',
  'Safe until':
    'ಇಲ್ಲಿಯವರೆಗೆ ಸುರಕ್ಷಿತ',
  'Volunteer':
    'ಸ್ವಯಂಸೇವಕ',
  'Volunteer: {name}':
    'ಸ್ವಯಂಸೇವಕ: {name}',
  'Self pickup':
    'ಸ್ವಯಂ ಪಿಕಪ್',
  'Approved volunteers':
    'ಅನುಮೋದಿತ ಸ್ವಯಂಸೇವಕರು',
  'No approved volunteers yet.':
    'ಇನ್ನೂ ಯಾವುದೇ ಅನುಮೋದಿತ ಸ್ವಯಂಸೇವಕರಿಲ್ಲ.',
  'Name':
    'ಹೆಸರು',
  'Area':
    'ಪ್ರದೇಶ',
  'Vehicle':
    'ವಾಹನ',
  'Now':
    'ಈಗ',
  'Done':
    'ಮುಗಿದಿವೆ',
  'Not set':
    'ಹೊಂದಿಸಿಲ್ಲ',
  '{n} active':
    '{n} ಸಕ್ರಿಯ',
  'Available':
    'ಲಭ್ಯ',
  'Offline':
    'ಆಫ್‌ಲೈನ್',
  'Spoiled food':
    'ಹಾಳಾದ ಆಹಾರ',
  'Smell or appearance':
    'ವಾಸನೆ ಅಥವಾ ನೋಟ',
  'Damaged packaging':
    'ಹಾನಿಗೊಂಡ ಪ್ಯಾಕೇಜಿಂಗ್',
  'Wrong information':
    'ತಪ್ಪು ಮಾಹಿತಿ',
  'Unsafe storage or transport':
    'ಅಸುರಕ್ಷಿತ ಸಂಗ್ರಹಣೆ ಅಥವಾ ಸಾಗಣೆ',
  'Suspected illness':
    'ಅನಾರೋಗ್ಯದ ಶಂಕೆ',
  'Reported':
    'ವರದಿಯಾಗಿದೆ',
  'Batch suspended':
    'ಬ್ಯಾಚ್ ಅಮಾನತು',
  'Receivers notified':
    'ಸ್ವೀಕರಿಸುವವರಿಗೆ ತಿಳಿಸಲಾಗಿದೆ',
  'Under investigation':
    'ತನಿಖೆಯಲ್ಲಿದೆ',
  'Escalated to authorities':
    'ಅಧಿಕಾರಿಗಳಿಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ',
  'Resolved':
    'ಪರಿಹರಿಸಲಾಗಿದೆ',
  'Closed':
    'ಮುಚ್ಚಲಾಗಿದೆ',
  'high':
    'ಹೆಚ್ಚು',
  'medium':
    'ಮಧ್ಯಮ',
  'low':
    'ಕಡಿಮೆ',
  'Could not load food safety reports.':
    'ಆಹಾರ ಸುರಕ್ಷತಾ ವರದಿಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  'Food Safety Incidents':
    'ಆಹಾರ ಸುರಕ್ಷತಾ ಘಟನೆಗಳು',
  '{n} open':
    '{n} ತೆರೆದಿವೆ',
  'No food safety reports.':
    'ಯಾವುದೇ ಆಹಾರ ಸುರಕ್ಷತಾ ವರದಿಗಳಿಲ್ಲ.',
  'Unknown donor':
    'ಅಜ್ಞಾತ ದಾನಿ',
  '{category} · {donor} · reported {when} · {n} receiver(s) affected':
    '{category} · {donor} · ವರದಿ {when} · {n} ಸ್ವೀಕರಿಸುವವರು ಬಾಧಿತ',
  ' · auto-paused':
    ' · ತಾನಾಗಿ ತಡೆಹಿಡಿಯಲಾಗಿದೆ',
  ' · donor paused':
    ' · ದಾನಿಯನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ',
  'Could not load this incident.':
    'ಈ ಘಟನೆಯನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  'That did not save. Please try again.':
    'ಅದು ಉಳಿಯಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  'What was reported':
    'ಏನು ವರದಿಯಾಗಿದೆ',
  'Food eaten: {a} · Someone unwell: {b}':
    'ಆಹಾರ ಸೇವಿಸಲಾಗಿದೆ: {a} · ಯಾರಾದರೂ ಅಸ್ವಸ್ಥ: {b}',
  'deleted account':
    'ಅಳಿಸಿದ ಖಾತೆ',
  'Reporter: {name} ({email}), {role}, linked to this food as: {connection}':
    'ವರದಿದಾರ: {name} ({email}), {role}, ಈ ಆಹಾರಕ್ಕೆ ಸಂಬಂಧ: {connection}',
  'Batch {id} · Donor explanation: {text}':
    'ಬ್ಯಾಚ್ {id} · ದಾನಿಯ ವಿವರಣೆ: {text}',
  'none yet':
    'ಇನ್ನೂ ಇಲ್ಲ',
  'Paused from publishing: {reason}':
    'ಪ್ರಕಟಣೆಯಿಂದ ತಡೆಹಿಡಿಯಲಾಗಿದೆ: {reason}',
  'Escalated to {name} (ref {ref}) on {when}':
    '{name} ಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ (ಉಲ್ಲೇಖ {ref}) {when} ರಂದು',
  'Batch trail':
    'ಬ್ಯಾಚ್ ಜಾಡು',
  'Listing':
    'ಪಟ್ಟಿ',
  'Prepared':
    'ತಯಾರಿಸಿದ್ದು',
  'Storage':
    'ಸಂಗ್ರಹಣೆ',
  'Left / collected':
    'ಉಳಿದಿದೆ / ಸಂಗ್ರಹಿಸಲಾಗಿದೆ',
  'Request':
    'ವಿನಂತಿ',
  'Pickup':
    'ಪಿಕಪ್',
  'Picked up / delivered':
    'ತೆಗೆದುಕೊಂಡದ್ದು / ವಿತರಿಸಿದ್ದು',
  'No requests on this batch.':
    'ಈ ಬ್ಯಾಚ್‌ಗೆ ಯಾವುದೇ ವಿನಂತಿಗಳಿಲ್ಲ.',
  ' (volunteer)':
    ' (ಸ್ವಯಂಸೇವಕ)',
  'History':
    'ಇತಿಹಾಸ',
  ' by {name}':
    ' — {name} ಅವರಿಂದ',
  'Other reports on this batch or donor: {list}':
    'ಈ ಬ್ಯಾಚ್ ಅಥವಾ ದಾನಿಯ ಇತರ ವರದಿಗಳು: {list}',
  'Suspend batch and alert receivers':
    'ಬ್ಯಾಚ್ ಅಮಾನತುಗೊಳಿಸಿ ಮತ್ತು ಸ್ವೀಕರಿಸುವವರಿಗೆ ಎಚ್ಚರಿಸಿ',
  'Change status':
    'ಸ್ಥಿತಿ ಬದಲಿಸಿ',
  'Keep as {status}':
    '{status} ಆಗಿಯೇ ಉಳಿಸಿ',
  'Note for the record':
    'ದಾಖಲೆಗಾಗಿ ಟಿಪ್ಪಣಿ',
  'Only choose this after you have contacted the authority yourself. Provecho does not contact them for you.':
    'ನೀವೇ ಅಧಿಕಾರಿಗಳನ್ನು ಸಂಪರ್ಕಿಸಿದ ನಂತರ ಮಾತ್ರ ಇದನ್ನು ಆರಿಸಿ. Provecho ನಿಮ್ಮ ಪರವಾಗಿ ಅವರನ್ನು ಸಂಪರ್ಕಿಸುವುದಿಲ್ಲ.',
  'Authority you contacted':
    'ನೀವು ಸಂಪರ್ಕಿಸಿದ ಅಧಿಕಾರಿ',
  'e.g. Designated Officer, FSSAI Karnataka':
    'ಉದಾ. ನಿಯೋಜಿತ ಅಧಿಕಾರಿ, FSSAI ಕರ್ನಾಟಕ',
  'Their reference number':
    'ಅವರ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ',
  'Investigation findings':
    'ತನಿಖೆಯ ಫಲಿತಾಂಶಗಳು',
  'Outcome':
    'ಫಲಿತಾಂಶ',
  'Saved.':
    'ಉಳಿಸಲಾಗಿದೆ.',
  'Save update':
    'ಅಪ್‌ಡೇಟ್ ಉಳಿಸಿ',
  'Donor publishing':
    'ದಾನಿಯ ಪ್ರಕಟಣೆ',
  'The donor can publish again.':
    'ದಾನಿ ಮತ್ತೆ ಪ್ರಕಟಿಸಬಹುದು.',
  'Let this donor publish again':
    'ಈ ದಾನಿ ಮತ್ತೆ ಪ್ರಕಟಿಸಲು ಬಿಡಿ',
  'Reason (the donor will see it)':
    'ಕಾರಣ (ದಾನಿಗೆ ಕಾಣುತ್ತದೆ)',
  'New donations from this donor are paused until you lift it.':
    'ನೀವು ತೆರವುಗೊಳಿಸುವವರೆಗೆ ಈ ದಾನಿಯ ಹೊಸ ದಾನಗಳನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ.',
  'Pause new donations from this donor':
    'ಈ ದಾನಿಯ ಹೊಸ ದಾನಗಳನ್ನು ತಡೆಹಿಡಿಯಿರಿ',
  'Suspend this batch?':
    'ಈ ಬ್ಯಾಚ್ ಅಮಾನತುಗೊಳಿಸಬೇಕೇ?',
  'Every listing in this batch is paused, requests not yet collected are cancelled, and receivers who got the food are sent a food safety alert. The donor is told it is being checked.':
    'ಈ ಬ್ಯಾಚ್‌ನ ಎಲ್ಲಾ ಪಟ್ಟಿಗಳನ್ನು ತಡೆಹಿಡಿಯಲಾಗುತ್ತದೆ, ಇನ್ನೂ ಸಂಗ್ರಹಿಸದ ವಿನಂತಿಗಳು ರದ್ದಾಗುತ್ತವೆ, ಮತ್ತು ಆಹಾರ ಪಡೆದ ಸ್ವೀಕರಿಸುವವರಿಗೆ ಆಹಾರ ಸುರಕ್ಷತಾ ಎಚ್ಚರಿಕೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ ಎಂದು ದಾನಿಗೆ ತಿಳಿಸಲಾಗುತ್ತದೆ.',
  'Suspend batch':
    'ಬ್ಯಾಚ್ ಅಮಾನತುಗೊಳಿಸಿ',
  'Batch suspended and the people involved were notified.':
    'ಬ್ಯಾಚ್ ಅಮಾನತುಗೊಂಡಿದೆ ಮತ್ತು ಸಂಬಂಧಿಸಿದವರಿಗೆ ತಿಳಿಸಲಾಗಿದೆ.',
  'Contribution':
    'ದೇಣಿಗೆ',
  'Set aside':
    'ಮೀಸಲಿಟ್ಟಿದ್ದು',
  'Returned':
    'ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ',
  'Paid out':
    'ಪಾವತಿಸಲಾಗಿದೆ',
  'Could not load costs.':
    'ವೆಚ್ಚಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ.',
  'Saved. Deliveries whose costs are not settled yet use the new figures.':
    'ಉಳಿಸಲಾಗಿದೆ. ವೆಚ್ಚ ಇನ್ನೂ ಒಪ್ಪಿಗೆಯಾಗದ ವಿತರಣೆಗಳು ಹೊಸ ಅಂಕಿಗಳನ್ನು ಬಳಸುತ್ತವೆ.',
  'Costs and delivery fund':
    'ವೆಚ್ಚಗಳು ಮತ್ತು ವಿತರಣಾ ನಿಧಿ',
  'No money moves through Provecho. Record contributions and payments made outside the site so the public books stay accurate.':
    'Provecho ಮೂಲಕ ಯಾವುದೇ ಹಣ ಚಲಿಸುವುದಿಲ್ಲ. ಸಾರ್ವಜನಿಕ ಲೆಕ್ಕ ನಿಖರವಾಗಿರಲು ಸೈಟ್‌ನ ಹೊರಗೆ ನಡೆದ ದೇಣಿಗೆ ಮತ್ತು ಪಾವತಿಗಳನ್ನು ದಾಖಲಿಸಿ.',
  'Support requests':
    'ಬೆಂಬಲ ವಿನಂತಿಗಳು',
  '{arrangement} • {total} ({fuel} fuel for ~{km} km, {packaging} packaging) • safe until {when}':
    '{arrangement} • {total} (~{km} ಕಿ.ಮೀ.ಗೆ {fuel} ಇಂಧನ, {packaging} ಪ್ಯಾಕೇಜಿಂಗ್) • {when} ವರೆಗೆ ಸುರಕ್ಷಿತ',
  'Approved. Volunteers nearby are being asked.':
    'ಅನುಮೋದಿಸಲಾಗಿದೆ. ಹತ್ತಿರದ ಸ್ವಯಂಸೇವಕರನ್ನು ಕೇಳಲಾಗುತ್ತಿದೆ.',
  'Approve {amount}':
    '{amount} ಅನುಮೋದಿಸಿ',
  'Volunteer travel costs to pay':
    'ಪಾವತಿಸಬೇಕಾದ ಸ್ವಯಂಸೇವಕ ಪ್ರಯಾಣ ವೆಚ್ಚಗಳು',
  '{name}: {amount} for {food} ({arrangement}), delivered {when}':
    '{name}: {food} ಗಾಗಿ {amount} ({arrangement}), ವಿತರಣೆ {when}',
  'How it was paid':
    'ಹೇಗೆ ಪಾವತಿಸಲಾಯಿತು',
  'For example: UPI from the fund account, 12 Dec':
    'ಉದಾ: ನಿಧಿ ಖಾತೆಯಿಂದ UPI, 12 ಡಿಸೆಂಬರ್',
  'Recorded as paid.':
    'ಪಾವತಿಸಲಾಗಿದೆ ಎಂದು ದಾಖಲಿಸಲಾಗಿದೆ.',
  'Record as paid':
    'ಪಾವತಿಸಲಾಗಿದೆ ಎಂದು ದಾಖಲಿಸಿ',
  'Community delivery fund':
    'ಸಮುದಾಯ ವಿತರಣಾ ನಿಧಿ',
  'Contributed':
    'ದೇಣಿಗೆ ಬಂದಿದ್ದು',
  'Contribution recorded.':
    'ದೇಣಿಗೆ ದಾಖಲಿಸಲಾಗಿದೆ.',
  'Amount (₹)':
    'ಮೊತ್ತ (₹)',
  'Public name (only if they agreed)':
    'ಸಾರ್ವಜನಿಕ ಹೆಸರು (ಅವರು ಒಪ್ಪಿದರೆ ಮಾತ್ರ)',
  'Blank = Anonymous':
    'ಖಾಲಿ = ಅನಾಮಧೇಯ',
  'Internal note':
    'ಆಂತರಿಕ ಟಿಪ್ಪಣಿ',
  'How it was received':
    'ಹೇಗೆ ಸ್ವೀಕರಿಸಲಾಯಿತು',
  'Record':
    'ದಾಖಲಿಸಿ',
  'Type':
    'ಪ್ರಕಾರ',
  'Amount':
    'ಮೊತ್ತ',
  'Recorded by':
    'ದಾಖಲಿಸಿದವರು',
  'Automatic':
    'ತಾನಾಗಿ',
  'Estimate settings':
    'ಅಂದಾಜು ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
  'Fuel price (₹ per litre)':
    'ಇಂಧನ ಬೆಲೆ (ಲೀಟರ್‌ಗೆ ₹)',
  'Two-wheeler mileage (km/l)':
    'ದ್ವಿಚಕ್ರ ವಾಹನ ಮೈಲೇಜ್ (ಕಿ.ಮೀ/ಲೀ)',
  'Car mileage (km/l)':
    'ಕಾರ್ ಮೈಲೇಜ್ (ಕಿ.ಮೀ/ಲೀ)',
  'Van mileage (km/l)':
    'ವ್ಯಾನ್ ಮೈಲೇಜ್ (ಕಿ.ಮೀ/ಲೀ)',
  'Road distance ÷ straight line':
    'ರಸ್ತೆ ದೂರ ÷ ನೇರ ರೇಖೆ',
  'Count the trip back':
    'ಹಿಂತಿರುಗುವ ಪ್ರಯಾಣವನ್ನೂ ಎಣಿಸಿ',
  'Pickup estimates use real road distances from the routing service. The factor above is only used when the service can\'t be reached.':
    'ಪಿಕಪ್ ಅಂದಾಜುಗಳು ರೂಟಿಂಗ್ ಸೇವೆಯ ನಿಜವಾದ ರಸ್ತೆ ದೂರವನ್ನು ಬಳಸುತ್ತವೆ. ಸೇವೆ ತಲುಪದಿದ್ದಾಗ ಮಾತ್ರ ಮೇಲಿನ ಅಂಶವನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
  'No routing service is set up, so road distance is straight-line distance × the factor above.':
    'ರೂಟಿಂಗ್ ಸೇವೆ ಹೊಂದಿಸಿಲ್ಲ, ಆದ್ದರಿಂದ ರಸ್ತೆ ದೂರ = ನೇರ ರೇಖೆಯ ದೂರ × ಮೇಲಿನ ಅಂಶ.',
  'Fuel price last changed {when}.':
    'ಇಂಧನ ಬೆಲೆ ಕೊನೆಯ ಬಾರಿ ಬದಲಾದದ್ದು {when}.',
  'Save settings':
    'ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ಉಳಿಸಿ',
  'Packaging prices':
    'ಪ್ಯಾಕೇಜಿಂಗ್ ಬೆಲೆಗಳು',
  'Price of {name}':
    '{name} ಬೆಲೆ',
  'Price saved.':
    'ಬೆಲೆ ಉಳಿಸಲಾಗಿದೆ.',
  'Save':
    'ಉಳಿಸಿ',
  'Hidden from donors.':
    'ದಾನಿಗಳಿಂದ ಮರೆಮಾಡಲಾಗಿದೆ.',
  'Shown to donors again.':
    'ದಾನಿಗಳಿಗೆ ಮತ್ತೆ ತೋರಿಸಲಾಗಿದೆ.',
  'Hide':
    'ಮರೆಮಾಡಿ',
  'Packaging type added.':
    'ಪ್ಯಾಕೇಜಿಂಗ್ ಪ್ರಕಾರ ಸೇರಿಸಲಾಗಿದೆ.',
  'New packaging type':
    'ಹೊಸ ಪ್ಯಾಕೇಜಿಂಗ್ ಪ್ರಕಾರ',
  'Price (₹)':
    'ಬೆಲೆ (₹)',
  'Add':
    'ಸೇರಿಸಿ',
  'Other':
    'ಇತರೆ',
};

export const ADMIN_HI: Record<string, string> = {
  'Not your dashboard': 'यह आपका डैशबोर्ड नहीं है',
  'This page is only for food donors.': 'यह पेज केवल भोजन दाताओं के लिए है।',
  'This page is only for receiving organisations.': 'यह पेज केवल भोजन लेने वाली संस्थाओं के लिए है।',
  'This page is only for volunteers.': 'यह पेज केवल स्वयंसेवकों के लिए है।',
  'Go to my dashboard': 'मेरे डैशबोर्ड पर जाएँ',
  'Could not load your donations. Please refresh the page.': 'आपके दान लोड नहीं हो सके। कृपया पेज रीफ़्रेश करें।',
  'Checking your sign-in…': 'आपका साइन इन जाँचा जा रहा है…',
  'Admins only': 'केवल व्यवस्थापकों के लिए',
  'This page is only for Provecho administrators.': 'यह पेज केवल Provecho व्यवस्थापकों के लिए है।',
  'Go to your account': 'अपने खाते पर जाएँ',
  'Could not load the admin tools. Please refresh the page.': 'व्यवस्थापक टूल लोड नहीं हो सके। कृपया पेज रीफ़्रेश करें।',
  'Sign in with an Administrator account for live moderation. Showing clearly labelled Demo Data.':
    'लाइव मॉडरेशन के लिए व्यवस्थापक खाते से साइन इन करें। साफ़ तौर पर चिह्नित डेमो डेटा दिखाया जा रहा है।',
  '{name} is now verified and gets the verified donor badge.':
    '{name} अब सत्यापित है और उसे सत्यापित दानकर्ता बैज मिलता है।',
  '{name} is now verified and can request food.':
    '{name} अब सत्यापित है और भोजन का अनुरोध कर सकता है।',
  '{name} was rejected.':
    '{name} को अस्वीकार किया गया।',
  'Could not save that decision. Please try again.':
    'वह निर्णय सहेजा नहीं जा सका। कृपया फिर कोशिश करें।',
  'Could not save that decision.':
    'वह निर्णय सहेजा नहीं जा सका।',
  'Administration Console':
    'प्रशासन कंसोल',
  'Verify donor and receiver organizations, monitor city-wise activity, and review safety reports.':
    'दानकर्ता और प्राप्तकर्ता संस्थाओं को सत्यापित करें, शहरवार गतिविधि देखें और सुरक्षा रिपोर्ट की समीक्षा करें।',
  'Account and two-step sign-in':
    'खाता और दो-चरणीय साइन-इन',
  'Protected Admin View':
    'सुरक्षित व्यवस्थापक दृश्य',
  'Loading figures':
    'आँकड़े लोड हो रहे हैं',
  'Total Users':
    'कुल उपयोगकर्ता',
  '{donors} Donors • {receivers} Receivers':
    '{donors} दानकर्ता • {receivers} प्राप्तकर्ता',
  'Verified Organizations':
    'सत्यापित संस्थाएँ',
  '{n} pending verification':
    '{n} सत्यापन लंबित',
  'Completed Donations':
    'पूरे हुए दान',
  '{n} active listings':
    '{n} सक्रिय सूचियाँ',
  'Expired Listings':
    'समय-सीमा समाप्त सूचियाँ',
  'Expired automatically every minute':
    'हर मिनट अपने-आप समाप्त होती हैं',
  'Pending Organization Verifications':
    'लंबित संस्था सत्यापन',
  'No pending verification requests at the moment.':
    'फ़िलहाल कोई लंबित सत्यापन अनुरोध नहीं है।',
  'Donor':
    'दानकर्ता',
  'Receiver':
    'प्राप्तकर्ता',
  'FSSAI {n}':
    'FSSAI {n}',
  'No FSSAI number given':
    'FSSAI नंबर नहीं दिया गया',
  'Reg. {n}':
    'पंजीकरण {n}',
  'Address: {address}':
    'पता: {address}',
  'Approve':
    'मंज़ूर करें',
  'Reject':
    'अस्वीकार करें',
  'City-Wise Redistribution Summary':
    'शहरवार पुनर्वितरण सारांश',
  'City':
    'शहर',
  'Total Listings':
    'कुल सूचियाँ',
  'Portions Collected':
    'एकत्र की गई पोर्शन',
  'Reject {name}?':
    '{name} को अस्वीकार करें?',
  'Approve {name}?':
    '{name} को मंज़ूर करें?',
  'They will not be able to publish donations until they update their details and are reviewed again.':
    'जब तक वे अपना विवरण अपडेट नहीं करते और दोबारा समीक्षा नहीं होती, वे दान प्रकाशित नहीं कर सकेंगे।',
  'They will not be able to request food. They would need to apply again to be reviewed.':
    'वे भोजन का अनुरोध नहीं कर सकेंगे। समीक्षा के लिए उन्हें दोबारा आवेदन करना होगा।',
  'They will get the verified donor badge and no limit on open donations. Check the FSSAI number first.':
    'उन्हें सत्यापित दानकर्ता बैज मिलेगा और खुले दानों पर कोई सीमा नहीं रहेगी। पहले FSSAI नंबर जाँचें।',
  'They will be marked as a verified receiver and can start requesting food from donors.':
    'उन्हें सत्यापित प्राप्तकर्ता के रूप में चिह्नित किया जाएगा और वे दानकर्ताओं से भोजन माँग सकेंगे।',
  'Reject organization':
    'संस्था को अस्वीकार करें',
  'Approve organization':
    'संस्था को मंज़ूर करें',
  'Could not load people.':
    'लोगों की सूची लोड नहीं हो सकी।',
  '{name} is restored.':
    '{name} को बहाल कर दिया गया।',
  '{name} is suspended and can no longer sign in.':
    '{name} को निलंबित कर दिया गया और वे अब साइन इन नहीं कर सकते।',
  'Could not change that account.':
    'वह खाता बदला नहीं जा सका।',
  'People':
    'लोग',
  'Search name or email':
    'नाम या ईमेल खोजें',
  'Role':
    'भूमिका',
  'Everyone':
    'सभी',
  'Donors':
    'दानकर्ता',
  'Receivers':
    'प्राप्तकर्ता',
  'Volunteers':
    'स्वयंसेवक',
  'Admins':
    'व्यवस्थापक',
  'Nobody matches.':
    'कोई मेल नहीं खाता।',
  'Suspended':
    'निलंबित',
  'Restore':
    'बहाल करें',
  'Suspend':
    'निलंबित करें',
  'No documents sent.':
    'कोई दस्तावेज़ नहीं भेजा गया।',
  'Documents (opening one is recorded):':
    'दस्तावेज़ (खोलना दर्ज किया जाता है):',
  'Could not open the file.':
    'फ़ाइल खोली नहीं जा सकी।',
  'Could not load the audit log.':
    'ऑडिट लॉग लोड नहीं हो सका।',
  'Audit log':
    'ऑडिट लॉग',
  'Show':
    'दिखाएँ',
  'All actions':
    'सभी कार्य',
  'No entries.':
    'कोई प्रविष्टि नहीं।',
  'When':
    'कब',
  'Who':
    'कौन',
  'What':
    'क्या',
  'Details':
    'विवरण',
  'System':
    'सिस्टम',
  'Loading…':
    'लोड हो रहा है…',
  'Show older':
    'पुराने दिखाएँ',
  'Could not load review disputes.':
    'समीक्षा विवाद लोड नहीं हो सके।',
  'Dispute upheld. The review is hidden and no longer counts.':
    'विवाद मान लिया गया। समीक्षा छिपा दी गई है और अब गिनी नहीं जाएगी।',
  'Dispute rejected. The review stays.':
    'विवाद अस्वीकार किया गया। समीक्षा बनी रहेगी।',
  'Review disputes':
    'समीक्षा विवाद',
  '({n} open)':
    '({n} खुले)',
  'No open disputes.':
    'कोई खुला विवाद नहीं।',
  'a receiver':
    'एक प्राप्तकर्ता',
  '{donor} disputes a review from {receiver} on "{title}"':
    '{donor} ने "{title}" पर {receiver} की समीक्षा पर विवाद किया है',
  'Review: {comment}':
    'समीक्षा: {comment}',
  'Donor says: {reason}':
    'दानकर्ता कहता है: {reason}',
  'Note to the donor (optional)':
    'दानकर्ता के लिए नोट (वैकल्पिक)',
  'Uphold: hide review':
    'मान्य करें: समीक्षा छिपाएँ',
  'Reject: keep review':
    'अस्वीकार करें: समीक्षा रखें',
  'Read notifications':
    'पढ़ी गई सूचनाएँ',
  'All notifications':
    'सभी सूचनाएँ',
  'Pickup and delivery codes after a handover ends':
    'हैंडओवर खत्म होने के बाद पिकअप और डिलीवरी कोड',
  'Tasks a volunteer passed on':
    'स्वयंसेवक द्वारा छोड़े गए कार्य',
  'Background listing events':
    'पृष्ठभूमि सूची घटनाएँ',
  'Email queue records':
    'ईमेल कतार रिकॉर्ड',
  'Exact pickup address and GPS of finished donations (area kept)':
    'पूरे हो चुके दानों का सही पिकअप पता और GPS (इलाका रखा जाता है)',
  'Admin audit log':
    'व्यवस्थापक ऑडिट लॉग',
  'notifications deleted':
    'सूचनाएँ हटाई गईं',
  'handover codes cleared':
    'हैंडओवर कोड साफ़ किए गए',
  'task passes deleted':
    'छोड़े गए कार्य हटाए गए',
  'listing events deleted':
    'सूची घटनाएँ हटाई गईं',
  'addresses blurred':
    'पते धुंधले किए गए',
  'email records deleted':
    'ईमेल रिकॉर्ड हटाए गए',
  'audit entries deleted':
    'ऑडिट प्रविष्टियाँ हटाई गईं',
  'Could not load security alerts.':
    'सुरक्षा चेतावनियाँ लोड नहीं हो सकीं।',
  'A clean-up is already running.':
    'एक सफ़ाई पहले से चल रही है।',
  'Clean-up finished.':
    'सफ़ाई पूरी हुई।',
  'Could not run the clean-up.':
    'सफ़ाई नहीं चल सकी।',
  'Security alerts':
    'सुरक्षा चेतावनियाँ',
  'Nothing needs a look right now.':
    'अभी किसी चीज़ को देखने की ज़रूरत नहीं।',
  'High: {title}':
    'उच्च: {title}',
  'Check: {title}':
    'जाँचें: {title}',
  'Email notifications':
    'ईमेल सूचनाएँ',
  'Email is on. Last 24 hours: {sent} sent, {queued} waiting, {failed} failed.':
    'ईमेल चालू है। पिछले 24 घंटे: {sent} भेजे गए, {queued} प्रतीक्षा में, {failed} विफल।',
  'Last failure: {error}':
    'आखिरी विफलता: {error}',
  'Email is off, so no email is sent ({n} skipped in the last 24 hours). Notifications still appear in the app. To turn it on, set SMTP_HOST, SMTP_USER and SMTP_PASS (and optionally EMAIL_FROM) on the backend; see docs/notifications.md.':
    'ईमेल बंद है, इसलिए कोई ईमेल नहीं भेजा जाता (पिछले 24 घंटे में {n} छोड़े गए)। सूचनाएँ ऐप में फिर भी दिखती हैं। चालू करने के लिए बैकएंड पर SMTP_HOST, SMTP_USER और SMTP_PASS (और चाहें तो EMAIL_FROM) सेट करें; docs/notifications.md देखें।',
  'Personal data clean-up':
    'व्यक्तिगत डेटा की सफ़ाई',
  'Runs by itself once a day. Food safety reports, reviews and the delivery fund ledger are kept.':
    'दिन में एक बार अपने-आप चलती है। भोजन सुरक्षा रिपोर्ट, समीक्षाएँ और डिलीवरी फ़ंड की बही रखी जाती हैं।',
  '{n} yr':
    '{n} वर्ष',
  '{n} days':
    '{n} दिन',
  'Last run {when}{auto}: {summary}.':
    'पिछली बार {when}{auto}: {summary}।',
  ' (automatic)':
    ' (अपने-आप)',
  'Not run yet.':
    'अभी तक नहीं चलाया गया।',
  'Running…':
    'चल रहा है…',
  'Run clean-up now':
    'अभी सफ़ाई चलाएँ',
  'Add a reason before you reject {name}.':
    '{name} को अस्वीकार करने से पहले कारण जोड़ें।',
  'Add a reason before you suspend {name}.':
    '{name} को निलंबित करने से पहले कारण जोड़ें।',
  'Could not load volunteers.':
    'स्वयंसेवक लोड नहीं हो सके।',
  '{name} is approved and can take pickups.':
    '{name} को मंज़ूरी मिल गई और वे पिकअप ले सकते हैं।',
  '{name} can no longer take pickups.':
    '{name} अब पिकअप नहीं ले सकते।',
  '{n} pickup(s) went back to the open list.':
    '{n} पिकअप खुली सूची में लौट गए।',
  'joined':
    'शामिल हुए',
  '{n} deliveries':
    '{n} डिलीवरी',
  'Reason: {reason}':
    'कारण: {reason}',
  'Reason for {name}':
    '{name} के लिए कारण',
  'Reason (if declining)':
    'कारण (अस्वीकार करने पर)',
  'Volunteer Approvals':
    'स्वयंसेवक मंज़ूरियाँ',
  'No volunteers waiting for approval.':
    'मंज़ूरी के लिए कोई स्वयंसेवक प्रतीक्षा में नहीं है।',
  'All other volunteers ({n})':
    'अन्य सभी स्वयंसेवक ({n})',
  'pending':
    'लंबित',
  'verified':
    'सत्यापित',
  'rejected':
    'अस्वीकृत',
  'suspended':
    'निलंबित',
  'Agreeing costs':
    'लागत पर सहमति हो रही है',
  'Waiting for a volunteer':
    'स्वयंसेवक की प्रतीक्षा',
  'Volunteer assigned':
    'स्वयंसेवक तय हो गया',
  'In transit':
    'रास्ते में',
  'Problems to resolve':
    'सुलझाई जाने वाली समस्याएँ',
  'Waiting for self pickup':
    'खुद पिकअप की प्रतीक्षा',
  'Delivered (7 days)':
    'पहुँचाए गए (7 दिन)',
  'Could not load logistics.':
    'लॉजिस्टिक्स लोड नहीं हो सका।',
  'Add a short note saying what you found. Everyone involved will see it.':
    'एक छोटा नोट जोड़ें कि आपको क्या मिला। जुड़े सभी लोग इसे देखेंगे।',
  'The pickup carries on where it was.':
    'पिकअप जहाँ था वहीं से आगे बढ़ेगा।',
  'Marked as delivered.':
    'पहुँचाया हुआ चिह्नित किया गया।',
  'Pickup cancelled. Food still with the donor is offered again.':
    'पिकअप रद्द हुआ। जो भोजन अभी दानकर्ता के पास है उसे फिर से उपलब्ध कराया जाएगा।',
  'Could not save that.':
    'वह सहेजा नहीं जा सका।',
  'Logistics':
    'लॉजिस्टिक्स',
  'Problems reported':
    'रिपोर्ट की गई समस्याएँ',
  'Reported {when} • was “{status}”':
    'रिपोर्ट {when} • तब स्थिति “{status}” थी',
  'volunteer {name}':
    'स्वयंसेवक {name}',
  'Note to everyone involved':
    'सभी जुड़े लोगों के लिए नोट',
  'What you found and what happens next':
    'आपको क्या मिला और आगे क्या होगा',
  'Carry on':
    'जारी रखें',
  'Mark delivered':
    'पहुँचाया हुआ चिह्नित करें',
  'Cancel pickup':
    'पिकअप रद्द करें',
  'Live and recent pickups':
    'चालू और हाल के पिकअप',
  'No pickups in the last two days.':
    'पिछले दो दिनों में कोई पिकअप नहीं।',
  'Food':
    'भोजन',
  'From → to':
    'कहाँ से → कहाँ',
  'How':
    'कैसे',
  'Status':
    'स्थिति',
  'Distance • cost':
    'दूरी • लागत',
  'Safe until':
    'तब तक सुरक्षित',
  'Volunteer':
    'स्वयंसेवक',
  'Volunteer: {name}':
    'स्वयंसेवक: {name}',
  'Self pickup':
    'खुद पिकअप',
  'Approved volunteers':
    'मंज़ूर स्वयंसेवक',
  'No approved volunteers yet.':
    'अभी कोई मंज़ूर स्वयंसेवक नहीं।',
  'Name':
    'नाम',
  'Area':
    'इलाका',
  'Vehicle':
    'वाहन',
  'Now':
    'अभी',
  'Done':
    'पूरे हुए',
  'Not set':
    'तय नहीं',
  '{n} active':
    '{n} सक्रिय',
  'Available':
    'उपलब्ध',
  'Offline':
    'ऑफ़लाइन',
  'Spoiled food':
    'खराब भोजन',
  'Smell or appearance':
    'गंध या रूप',
  'Damaged packaging':
    'क्षतिग्रस्त पैकेजिंग',
  'Wrong information':
    'गलत जानकारी',
  'Unsafe storage or transport':
    'असुरक्षित भंडारण या परिवहन',
  'Suspected illness':
    'बीमारी का संदेह',
  'Reported':
    'रिपोर्ट किया गया',
  'Batch suspended':
    'बैच निलंबित',
  'Receivers notified':
    'प्राप्तकर्ताओं को सूचित किया गया',
  'Under investigation':
    'जाँच जारी',
  'Escalated to authorities':
    'अधिकारियों को भेजा गया',
  'Resolved':
    'सुलझ गया',
  'Closed':
    'बंद',
  'high':
    'उच्च',
  'medium':
    'मध्यम',
  'low':
    'निम्न',
  'Could not load food safety reports.':
    'भोजन सुरक्षा रिपोर्ट लोड नहीं हो सकीं।',
  'Food Safety Incidents':
    'भोजन सुरक्षा घटनाएँ',
  '{n} open':
    '{n} खुले',
  'No food safety reports.':
    'कोई भोजन सुरक्षा रिपोर्ट नहीं।',
  'Unknown donor':
    'अज्ञात दानकर्ता',
  '{category} · {donor} · reported {when} · {n} receiver(s) affected':
    '{category} · {donor} · रिपोर्ट {when} · {n} प्राप्तकर्ता प्रभावित',
  ' · auto-paused':
    ' · अपने-आप रोका गया',
  ' · donor paused':
    ' · दानकर्ता रोका गया',
  'Could not load this incident.':
    'यह घटना लोड नहीं हो सकी।',
  'That did not save. Please try again.':
    'वह सहेजा नहीं गया। कृपया फिर कोशिश करें।',
  'What was reported':
    'क्या रिपोर्ट किया गया',
  'Food eaten: {a} · Someone unwell: {b}':
    'भोजन खाया गया: {a} · कोई बीमार: {b}',
  'deleted account':
    'हटाया गया खाता',
  'Reporter: {name} ({email}), {role}, linked to this food as: {connection}':
    'रिपोर्ट करने वाला: {name} ({email}), {role}, इस भोजन से संबंध: {connection}',
  'Batch {id} · Donor explanation: {text}':
    'बैच {id} · दानकर्ता का स्पष्टीकरण: {text}',
  'none yet':
    'अभी नहीं',
  'Paused from publishing: {reason}':
    'प्रकाशन से रोका गया: {reason}',
  'Escalated to {name} (ref {ref}) on {when}':
    '{name} को भेजा गया (संदर्भ {ref}) {when} को',
  'Batch trail':
    'बैच का रिकॉर्ड',
  'Listing':
    'सूची',
  'Prepared':
    'बनाया गया',
  'Storage':
    'भंडारण',
  'Left / collected':
    'बचा / लिया गया',
  'Request':
    'अनुरोध',
  'Pickup':
    'पिकअप',
  'Picked up / delivered':
    'लिया गया / पहुँचाया गया',
  'No requests on this batch.':
    'इस बैच पर कोई अनुरोध नहीं।',
  ' (volunteer)':
    ' (स्वयंसेवक)',
  'History':
    'इतिहास',
  ' by {name}':
    ' — {name} द्वारा',
  'Other reports on this batch or donor: {list}':
    'इस बैच या दानकर्ता की अन्य रिपोर्ट: {list}',
  'Suspend batch and alert receivers':
    'बैच निलंबित करें और प्राप्तकर्ताओं को सचेत करें',
  'Change status':
    'स्थिति बदलें',
  'Keep as {status}':
    '{status} ही रखें',
  'Note for the record':
    'रिकॉर्ड के लिए नोट',
  'Only choose this after you have contacted the authority yourself. Provecho does not contact them for you.':
    'इसे तभी चुनें जब आपने खुद अधिकारी से संपर्क कर लिया हो। Provecho आपकी ओर से उनसे संपर्क नहीं करता।',
  'Authority you contacted':
    'जिस अधिकारी से आपने संपर्क किया',
  'e.g. Designated Officer, FSSAI Karnataka':
    'जैसे नामित अधिकारी, FSSAI कर्नाटक',
  'Their reference number':
    'उनका संदर्भ नंबर',
  'Investigation findings':
    'जाँच के निष्कर्ष',
  'Outcome':
    'परिणाम',
  'Saved.':
    'सहेजा गया।',
  'Save update':
    'अपडेट सहेजें',
  'Donor publishing':
    'दानकर्ता का प्रकाशन',
  'The donor can publish again.':
    'दानकर्ता फिर से प्रकाशित कर सकता है।',
  'Let this donor publish again':
    'इस दानकर्ता को फिर प्रकाशित करने दें',
  'Reason (the donor will see it)':
    'कारण (दानकर्ता इसे देखेगा)',
  'New donations from this donor are paused until you lift it.':
    'आप हटाएँ नहीं तब तक इस दानकर्ता के नए दान रुके रहेंगे।',
  'Pause new donations from this donor':
    'इस दानकर्ता के नए दान रोकें',
  'Suspend this batch?':
    'इस बैच को निलंबित करें?',
  'Every listing in this batch is paused, requests not yet collected are cancelled, and receivers who got the food are sent a food safety alert. The donor is told it is being checked.':
    'इस बैच की सभी सूचियाँ रोक दी जाती हैं, जो अनुरोध अभी लिए नहीं गए वे रद्द हो जाते हैं, और जिन प्राप्तकर्ताओं को भोजन मिल चुका है उन्हें भोजन सुरक्षा चेतावनी भेजी जाती है। दानकर्ता को बताया जाता है कि जाँच हो रही है।',
  'Suspend batch':
    'बैच निलंबित करें',
  'Batch suspended and the people involved were notified.':
    'बैच निलंबित हुआ और जुड़े लोगों को सूचित किया गया।',
  'Contribution':
    'योगदान',
  'Set aside':
    'अलग रखा गया',
  'Returned':
    'लौटाया गया',
  'Paid out':
    'भुगतान किया गया',
  'Could not load costs.':
    'लागतें लोड नहीं हो सकीं।',
  'Saved. Deliveries whose costs are not settled yet use the new figures.':
    'सहेजा गया। जिन डिलीवरी की लागत अभी तय नहीं हुई वे नए आँकड़े इस्तेमाल करेंगी।',
  'Costs and delivery fund':
    'लागत और डिलीवरी फ़ंड',
  'No money moves through Provecho. Record contributions and payments made outside the site so the public books stay accurate.':
    'Provecho के ज़रिए कोई पैसा नहीं चलता। साइट के बाहर हुए योगदान और भुगतान दर्ज करें ताकि सार्वजनिक बही सही रहे।',
  'Support requests':
    'सहायता अनुरोध',
  '{arrangement} • {total} ({fuel} fuel for ~{km} km, {packaging} packaging) • safe until {when}':
    '{arrangement} • {total} (~{km} किमी के लिए {fuel} ईंधन, {packaging} पैकेजिंग) • {when} तक सुरक्षित',
  'Approved. Volunteers nearby are being asked.':
    'मंज़ूर हुआ। आसपास के स्वयंसेवकों से पूछा जा रहा है।',
  'Approve {amount}':
    '{amount} मंज़ूर करें',
  'Volunteer travel costs to pay':
    'चुकाई जाने वाली स्वयंसेवक यात्रा लागतें',
  '{name}: {amount} for {food} ({arrangement}), delivered {when}':
    '{name}: {food} के लिए {amount} ({arrangement}), पहुँचाया {when}',
  'How it was paid':
    'भुगतान कैसे किया गया',
  'For example: UPI from the fund account, 12 Dec':
    'जैसे: फ़ंड खाते से UPI, 12 दिसंबर',
  'Recorded as paid.':
    'भुगतान किया हुआ दर्ज किया गया।',
  'Record as paid':
    'भुगतान किया हुआ दर्ज करें',
  'Community delivery fund':
    'सामुदायिक डिलीवरी फ़ंड',
  'Contributed':
    'योगदान मिला',
  'Contribution recorded.':
    'योगदान दर्ज किया गया।',
  'Amount (₹)':
    'राशि (₹)',
  'Public name (only if they agreed)':
    'सार्वजनिक नाम (केवल यदि वे सहमत हों)',
  'Blank = Anonymous':
    'खाली = गुमनाम',
  'Internal note':
    'आंतरिक नोट',
  'How it was received':
    'कैसे प्राप्त हुआ',
  'Record':
    'दर्ज करें',
  'Type':
    'प्रकार',
  'Amount':
    'राशि',
  'Recorded by':
    'दर्ज करने वाला',
  'Automatic':
    'अपने-आप',
  'Estimate settings':
    'अनुमान सेटिंग',
  'Fuel price (₹ per litre)':
    'ईंधन की कीमत (₹ प्रति लीटर)',
  'Two-wheeler mileage (km/l)':
    'दोपहिया माइलेज (किमी/ली)',
  'Car mileage (km/l)':
    'कार माइलेज (किमी/ली)',
  'Van mileage (km/l)':
    'वैन माइलेज (किमी/ली)',
  'Road distance ÷ straight line':
    'सड़क की दूरी ÷ सीधी रेखा',
  'Count the trip back':
    'वापसी की यात्रा भी गिनें',
  'Pickup estimates use real road distances from the routing service. The factor above is only used when the service can\'t be reached.':
    'पिकअप अनुमान रूटिंग सेवा की असली सड़क दूरी इस्तेमाल करते हैं। ऊपर का गुणक केवल तब इस्तेमाल होता है जब सेवा तक पहुँचा नहीं जा सकता।',
  'No routing service is set up, so road distance is straight-line distance × the factor above.':
    'कोई रूटिंग सेवा सेट नहीं है, इसलिए सड़क की दूरी = सीधी दूरी × ऊपर का गुणक।',
  'Fuel price last changed {when}.':
    'ईंधन की कीमत आखिरी बार {when} को बदली।',
  'Save settings':
    'सेटिंग सहेजें',
  'Packaging prices':
    'पैकेजिंग की कीमतें',
  'Price of {name}':
    '{name} की कीमत',
  'Price saved.':
    'कीमत सहेजी गई।',
  'Save':
    'सहेजें',
  'Hidden from donors.':
    'दानकर्ताओं से छिपाया गया।',
  'Shown to donors again.':
    'दानकर्ताओं को फिर दिखाया गया।',
  'Hide':
    'छिपाएँ',
  'Packaging type added.':
    'पैकेजिंग का प्रकार जोड़ा गया।',
  'New packaging type':
    'नया पैकेजिंग प्रकार',
  'Price (₹)':
    'कीमत (₹)',
  'Add':
    'जोड़ें',
  'Other':
    'अन्य',
};
