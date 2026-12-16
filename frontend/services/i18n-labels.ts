import type { LanguageCode } from './i18n';
import { DONOR_HI, DONOR_KN } from './i18n-donor';
import { COST_HI, COST_KN } from './i18n-cost';
import { DONATE_HI, DONATE_KN } from './i18n-donate';
import { ADMIN_HI, ADMIN_KN } from './i18n-admin';
import { VOLUNTEER_HI, VOLUNTEER_KN } from './i18n-volunteer';
import { RECEIVER_HI, RECEIVER_KN } from './i18n-receiver';
import { FOOTER_HI, FOOTER_KN } from './i18n-footer';

/**
 * Kannada and Hindi for fixed English labels that come from data tables (the
 * Find Food filter groups and options). Anything not listed falls back to English.
 * These wordings have not been reviewed by a native speaker yet.
 */
const KN: Record<string, string> = {
  'Food category': 'ಆಹಾರ ವರ್ಗ',
  Meals: 'ಊಟ',
  Rice: 'ಅನ್ನ',
  Vegetables: 'ತರಕಾರಿಗಳು',
  Fruits: 'ಹಣ್ಣುಗಳು',
  Bakery: 'ಬೇಕರಿ',
  Snacks: 'ತಿಂಡಿಗಳು',
  Dairy: 'ಹಾಲು ಉತ್ಪನ್ನಗಳು',
  'Packaged food': 'ಪ್ಯಾಕ್ ಮಾಡಿದ ಆಹಾರ',
  Other: 'ಇತರೆ',
  'Dietary preference': 'ಆಹಾರ ಆದ್ಯತೆ',
  Vegetarian: 'ಸಸ್ಯಾಹಾರ',
  Vegan: 'ವೀಗನ್',
  'Contains egg': 'ಮೊಟ್ಟೆ ಇದೆ',
  'Non-vegetarian': 'ಮಾಂಸಾಹಾರ',
  Availability: 'ಲಭ್ಯತೆ',
  'Ready for pickup now': 'ಈಗಲೇ ತೆಗೆದುಕೊಳ್ಳಲು ಸಿದ್ಧ',
  'Expiring soon (2 hours or less)': 'ಶೀಘ್ರದಲ್ಲೇ ಮುಗಿಯುತ್ತದೆ (2 ಗಂಟೆ ಅಥವಾ ಕಡಿಮೆ)',
  'Pickup starts later': 'ಪಿಕಪ್ ನಂತರ ಪ್ರಾರಂಭ',
  'More pickup time (6+ hours)': 'ಹೆಚ್ಚು ಪಿಕಪ್ ಸಮಯ (6+ ಗಂಟೆ)',
  'Donor type': 'ದಾನಿಯ ಪ್ರಕಾರ',
  Restaurants: 'ರೆಸ್ಟೋರೆಂಟ್‌ಗಳು',
  Caterers: 'ಕೇಟರರ್‌ಗಳು',
  Hostels: 'ಹಾಸ್ಟೆಲ್‌ಗಳು',
  PGs: 'ಪಿಜಿಗಳು',
  Hotels: 'ಹೋಟೆಲ್‌ಗಳು',
  Households: 'ಮನೆಗಳು',
  'College canteens': 'ಕಾಲೇಜು ಕ್ಯಾಂಟೀನ್‌ಗಳು',
  'Corporate cafeterias': 'ಕಂಪನಿ ಕ್ಯಾಂಟೀನ್‌ಗಳು',
  Bakeries: 'ಬೇಕರಿಗಳು',
  Supermarkets: 'ಸೂಪರ್‌ಮಾರ್ಕೆಟ್‌ಗಳು',
  Quantity: 'ಪ್ರಮಾಣ',
  '1–10 servings': '1–10 ಪಾಲುಗಳು',
  '11–25 servings': '11–25 ಪಾಲುಗಳು',
  '26–50 servings': '26–50 ಪಾಲುಗಳು',
  '51–100 servings': '51–100 ಪಾಲುಗಳು',
  '100+ servings': '100+ ಪಾಲುಗಳು',
  'Food preparation': 'ಆಹಾರ ತಯಾರಿಕೆ',
  Cooked: 'ಬೇಯಿಸಿದ',
  Raw: 'ಹಸಿ',
  Packaged: 'ಪ್ಯಾಕ್ ಮಾಡಿದ',
  Packing: 'ಪ್ಯಾಕಿಂಗ್',
  'Individually packed': 'ಪ್ರತ್ಯೇಕವಾಗಿ ಪ್ಯಾಕ್ ಮಾಡಿದ',
  'Bulk packed': 'ಒಟ್ಟಾಗಿ ಪ್ಯಾಕ್ ಮಾಡಿದ',
  'Hide food that declares': 'ಇವುಗಳನ್ನು ಘೋಷಿಸಿದ ಆಹಾರವನ್ನು ಮರೆಮಾಡಿ',
  Nuts: 'ಬೀಜಗಳು',
  Gluten: 'ಗ್ಲುಟೆನ್',
  Soy: 'ಸೋಯಾ',
  Eggs: 'ಮೊಟ್ಟೆ',
  Fish: 'ಮೀನು',
  Shellfish: 'ಚಿಪ್ಪುಮೀನು',
  Sesame: 'ಎಳ್ಳು',
  Mustard: 'ಸಾಸಿವೆ',
  'This uses what donors declared. It does not prove food is free of an allergen: always check with the donor.':
    'ಇದು ದಾನಿಗಳು ಘೋಷಿಸಿದ ಮಾಹಿತಿಯನ್ನು ಆಧರಿಸಿದೆ. ಆಹಾರದಲ್ಲಿ ಅಲರ್ಜಿಕಾರಕ ಇಲ್ಲ ಎಂದು ಇದು ಸಾಬೀತುಪಡಿಸುವುದಿಲ್ಲ: ಯಾವಾಗಲೂ ದಾನಿಯೊಂದಿಗೆ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
  'Donor reputation': 'ದಾನಿಯ ಖ್ಯಾತಿ',
  'Verified donors': 'ಪರಿಶೀಲಿತ ದಾನಿಗಳು',
  'Highly rated (4.0+, 5+ reviews)': 'ಹೆಚ್ಚಿನ ರೇಟಿಂಗ್ (4.0+, 5+ ವಿಮರ್ಶೆಗಳು)',
  'Verified caterers': 'ಪರಿಶೀಲಿತ ಕೇಟರರ್‌ಗಳು',
  'Trusted Food Donors': 'ವಿಶ್ವಾಸಾರ್ಹ ಆಹಾರ ದಾನಿಗಳು',
  Filters: 'ಫಿಲ್ಟರ್‌ಗಳು',
  Sort: 'ವಿಂಗಡಿಸಿ',
  'Safe time ending soonest': 'ಸುರಕ್ಷಿತ ಸಮಯ ಮೊದಲು ಮುಗಿಯುವುದು',
  'Nearest first': 'ಹತ್ತಿರದ್ದು ಮೊದಲು',
  'Recently added': 'ಇತ್ತೀಚೆಗೆ ಸೇರಿಸಿದ್ದು',
  'Highest donor rating': 'ದಾನಿಯ ಅತ್ಯಧಿಕ ರೇಟಿಂಗ್',
  'Largest quantity': 'ಅತಿ ಹೆಚ್ಚು ಪ್ರಮಾಣ',
  'Lowest estimated transport cost': 'ಅತಿ ಕಡಿಮೆ ಅಂದಾಜು ಸಾಗಾಣಿಕೆ ವೆಚ್ಚ',
  'All filters work together. Inside one group, any ticked option matches.':
    'ಎಲ್ಲಾ ಫಿಲ್ಟರ್‌ಗಳು ಒಟ್ಟಿಗೆ ಕೆಲಸ ಮಾಡುತ್ತವೆ. ಒಂದು ಗುಂಪಿನಲ್ಲಿ, ಗುರುತಿಸಿದ ಯಾವುದೇ ಆಯ್ಕೆ ಹೊಂದಿಕೆಯಾಗುತ್ತದೆ.',
  Distance: 'ದೂರ',
  'Any distance': 'ಯಾವುದೇ ದೂರ',
  Custom: 'ಕಸ್ಟಮ್',
  'Custom distance in kilometres': 'ಕಿಲೋಮೀಟರ್‌ಗಳಲ್ಲಿ ನಿಮ್ಮ ದೂರ',
  'Distances are measured from Bengaluru city centre until you share your location.':
    'ನೀವು ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಹಂಚಿಕೊಳ್ಳುವವರೆಗೆ ದೂರವನ್ನು ಬೆಂಗಳೂರು ನಗರ ಕೇಂದ್ರದಿಂದ ಅಳೆಯಲಾಗುತ್ತದೆ.',
  'Reset all': 'ಎಲ್ಲವನ್ನೂ ಮರುಹೊಂದಿಸಿ',
  'Show results': 'ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಿ',
  'No matches: show anyway': 'ಹೊಂದಿಕೆ ಇಲ್ಲ: ಆದರೂ ತೋರಿಸಿ',
};

const HI: Record<string, string> = {
  'Food category': 'भोजन की श्रेणी',
  Meals: 'भोजन',
  Rice: 'चावल',
  Vegetables: 'सब्ज़ियाँ',
  Fruits: 'फल',
  Bakery: 'बेकरी',
  Snacks: 'नाश्ता',
  Dairy: 'डेयरी',
  'Packaged food': 'पैक किया हुआ भोजन',
  Other: 'अन्य',
  'Dietary preference': 'आहार की पसंद',
  Vegetarian: 'शाकाहारी',
  Vegan: 'वीगन',
  'Contains egg': 'अंडा है',
  'Non-vegetarian': 'मांसाहारी',
  Availability: 'उपलब्धता',
  'Ready for pickup now': 'अभी लेने के लिए तैयार',
  'Expiring soon (2 hours or less)': 'जल्द समाप्त (2 घंटे या कम)',
  'Pickup starts later': 'पिकअप बाद में शुरू होगा',
  'More pickup time (6+ hours)': 'पिकअप का ज़्यादा समय (6+ घंटे)',
  'Donor type': 'दानकर्ता का प्रकार',
  Restaurants: 'रेस्तराँ',
  Caterers: 'कैटरर',
  Hostels: 'हॉस्टल',
  PGs: 'पीजी',
  Hotels: 'होटल',
  Households: 'घर',
  'College canteens': 'कॉलेज कैंटीन',
  'Corporate cafeterias': 'कंपनी कैफ़ेटेरिया',
  Bakeries: 'बेकरियाँ',
  Supermarkets: 'सुपरमार्केट',
  Quantity: 'मात्रा',
  '1–10 servings': '1–10 हिस्से',
  '11–25 servings': '11–25 हिस्से',
  '26–50 servings': '26–50 हिस्से',
  '51–100 servings': '51–100 हिस्से',
  '100+ servings': '100+ हिस्से',
  'Food preparation': 'भोजन की तैयारी',
  Cooked: 'पका हुआ',
  Raw: 'कच्चा',
  Packaged: 'पैक किया हुआ',
  Packing: 'पैकिंग',
  'Individually packed': 'अलग-अलग पैक किया हुआ',
  'Bulk packed': 'थोक में पैक किया हुआ',
  'Hide food that declares': 'जो भोजन इनकी घोषणा करता है उसे छिपाएँ',
  Nuts: 'मेवे',
  Gluten: 'ग्लूटेन',
  Soy: 'सोया',
  Eggs: 'अंडे',
  Fish: 'मछली',
  Shellfish: 'शेलफ़िश',
  Sesame: 'तिल',
  Mustard: 'सरसों',
  'This uses what donors declared. It does not prove food is free of an allergen: always check with the donor.':
    'यह दानकर्ताओं की घोषणा पर आधारित है। यह साबित नहीं करता कि भोजन में एलर्जी करने वाली चीज़ नहीं है: हमेशा दानकर्ता से पूछकर पक्का करें।',
  'Donor reputation': 'दानकर्ता की साख',
  'Verified donors': 'सत्यापित दानकर्ता',
  'Highly rated (4.0+, 5+ reviews)': 'ऊँची रेटिंग (4.0+, 5+ समीक्षाएँ)',
  'Verified caterers': 'सत्यापित कैटरर',
  'Trusted Food Donors': 'भरोसेमंद भोजन दानकर्ता',
  Filters: 'फ़िल्टर',
  Sort: 'क्रमबद्ध करें',
  'Safe time ending soonest': 'सुरक्षित समय सबसे पहले खत्म',
  'Nearest first': 'सबसे नज़दीकी पहले',
  'Recently added': 'हाल ही में जोड़े गए',
  'Highest donor rating': 'दानकर्ता की सबसे ऊँची रेटिंग',
  'Largest quantity': 'सबसे ज़्यादा मात्रा',
  'Lowest estimated transport cost': 'सबसे कम अनुमानित परिवहन खर्च',
  'All filters work together. Inside one group, any ticked option matches.':
    'सभी फ़िल्टर एक साथ काम करते हैं। एक समूह में, चुना गया कोई भी विकल्प मेल खाता है।',
  Distance: 'दूरी',
  'Any distance': 'कोई भी दूरी',
  Custom: 'अपनी पसंद',
  'Custom distance in kilometres': 'किलोमीटर में अपनी दूरी',
  'Distances are measured from Bengaluru city centre until you share your location.':
    'जब तक आप अपना स्थान साझा नहीं करते, दूरी बेंगलुरु शहर के केंद्र से मापी जाती है।',
  'Reset all': 'सब रीसेट करें',
  'Show results': 'नतीजे दिखाएँ',
  'No matches: show anyway': 'कोई मेल नहीं: फिर भी दिखाएँ',
};

const TABLES: Record<LanguageCode, Record<string, string>> = {
  en: {},
  kn: { ...KN, ...DONATE_KN, ...ADMIN_KN, ...RECEIVER_KN, ...DONOR_KN, ...VOLUNTEER_KN, ...COST_KN, ...FOOTER_KN },
  hi: { ...HI, ...DONATE_HI, ...ADMIN_HI, ...RECEIVER_HI, ...DONOR_HI, ...VOLUNTEER_HI, ...COST_HI, ...FOOTER_HI },
};

/** The label in the chosen language, or the English text when there is no translation. */
export function tr(lang: LanguageCode, english: string): string {
  return TABLES[lang]?.[english] ?? english;
}

/** Strings listed here but used by a test that checks both tables cover the same texts. */
export const LABEL_TABLES = TABLES;

export function showDonations(lang: LanguageCode, n: number): string {
  if (lang === 'kn') return `${n} ದಾನ${n === 1 ? '' : 'ಗಳನ್ನು'} ತೋರಿಸಿ`;
  if (lang === 'hi') return `${n} दान दिखाएँ`;
  return `Show ${n} donation${n === 1 ? '' : 's'}`;
}

export function withinKm(lang: LanguageCode, km: number): string {
  if (lang === 'kn') return `${km} ಕಿಮೀ ಒಳಗೆ`;
  if (lang === 'hi') return `${km} किमी के भीतर`;
  return `Within ${km} km`;
}

/** Like tr(), then fills {name}-style gaps. */
export function trf(lang: LanguageCode, english: string, vars: Record<string, string | number>): string {
  return tr(lang, english).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** Date and time in the language's usual style, e.g. "12 Dec, 6:30 pm". */
export function localeFor(lang: LanguageCode): string {
  return lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
}
