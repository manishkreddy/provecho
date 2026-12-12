/**
 * Kannada and Hindi for the admin console (page, people, volunteers, review disputes, security,
 * audit log, documents). Keys are the English texts; {name}-style gaps are filled by trf().
 * Raw data from the server (audit action names, alert texts, server errors) stays English.
 * Wordings have not been reviewed by a native speaker yet.
 */
export const ADMIN_KN: Record<string, string> = {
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
};

export const ADMIN_HI: Record<string, string> = {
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
};
