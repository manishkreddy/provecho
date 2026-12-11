export type LanguageCode = 'en' | 'kn' | 'hi';

export interface TranslationDict {
  brandTagline: string;
  navHowItWorks: string;
  navFindFood: string;
  navDonateFood: string;
  navSignIn: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaDonate: string;
  heroCtaFind: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  requestThisFood: string;
  demoBadge: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  en: {
    brandTagline: 'Bringing Surplus Food to Every Table.',
    navHowItWorks: 'How It Works',
    navFindFood: 'Find Food',
    navDonateFood: 'Donate Food',
    navSignIn: 'Sign In',
    heroTitle: 'Good Food Deserves a Second Chance.',
    heroSubtitle: 'Connect surplus food with people and communities who need it. Donate, discover and make a difference.',
    heroCtaDonate: 'Donate Food',
    heroCtaFind: 'Find Food',
    step1Title: '1. Donate',
    step1Desc: 'Share details of surplus meals, fresh produce, or groceries in a simple guided form.',
    step2Title: '2. Connect',
    step2Desc: 'Verified shelters, NGOs, and community kitchens nearby see your food and request what they need.',
    step3Title: '3. Deliver',
    step3Desc: 'Coordinate direct pickup or a local volunteer delivery with clear step-by-step tracking.',
    requestThisFood: 'Request This Food',
    demoBadge: 'Demo Data',
  },
  kn: {
    brandTagline: 'ಹೆಚ್ಚುವರಿ ಆಹಾರವನ್ನು ಪ್ರತಿ ಮೇಜಿಗೆ ತರುವುದು.',
    navHowItWorks: 'ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
    navFindFood: 'ಆಹಾರ ಹುಡುಕಿ',
    navDonateFood: 'ಆಹಾರ ದಾನ ಮಾಡಿ',
    navSignIn: 'ಲಾಗಿನ್',
    heroTitle: 'ಒಳ್ಳೆಯ ಆಹಾರಕ್ಕೆ ಎರಡನೇ ಅವಕಾಶ ಸಿಗಬೇಕು.',
    heroSubtitle: 'ಹೆಚ್ಚುವರಿ ಆಹಾರವನ್ನು ಅಗತ್ಯವಿರುವ ಜನರು ಮತ್ತು ಸಮುದಾಯಗಳೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಿ.',
    heroCtaDonate: 'ಆಹಾರ ದಾನ ಮಾಡಿ',
    heroCtaFind: 'ಆಹಾರ ಹುಡುಕಿ',
    step1Title: '1. ದಾನ ಮಾಡಿ',
    step1Desc: 'ಸರಳ ಹಂತಗಳಲ್ಲಿ ಹೆಚ್ಚುವರಿ ಆಹಾರದ ವಿವರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.',
    step2Title: '2. ಸಂಪರ್ಕಿಸಿ',
    step2Desc: 'ಹತ್ತಿರದ ಪರಿಶೀಲಿತ ಆಶ್ರಯಗಳು ಮತ್ತು ಎನ್‌ಜಿಒಗಳು ಆಹಾರವನ್ನು ವಿನಂತಿಸುತ್ತವೆ.',
    step3Title: '3. ತಲುಪಿಸಿ',
    step3Desc: 'ನೇರ ಸಂಗ್ರಹಣೆ ಅಥವಾ ಸ್ವಯಂಸೇವಕರ ಮೂಲಕ ಸುಲಭವಾಗಿ ತಲುಪಿಸಿ.',
    requestThisFood: 'ಈ ಆಹಾರವನ್ನು ವಿನಂತಿಸಿ',
    demoBadge: 'ಡೆಮೊ ಡೇಟಾ',
  },
  hi: {
    brandTagline: 'अतिरिक्त भोजन को हर थाली तक पहुँचाना।',
    navHowItWorks: 'यह कैसे काम करता है',
    navFindFood: 'भोजन खोजें',
    navDonateFood: 'भोजन दान करें',
    navSignIn: 'साइन इन',
    heroTitle: 'अच्छा भोजन एक दूसरे मौके का हकदार है।',
    heroSubtitle: 'अतिरिक्त भोजन को उन लोगों और समुदायों से जोड़ें जिन्हें इसकी आवश्यकता है।',
    heroCtaDonate: 'भोजन दान करें',
    heroCtaFind: 'भोजन खोजें',
    step1Title: '1. दान करें',
    step1Desc: 'सरल चरणों में बचे हुए भोजन या ताज़ी सामग्री का विवरण साझा करें।',
    step2Title: '2. जुड़ें',
    step2Desc: 'पास के सत्यापित आश्रय और एनजीओ आवश्यकता के अनुसार भोजन का अनुरोध करते हैं।',
    step3Title: '3. पहुँचाएँ',
    step3Desc: 'सीधे पिकअप या स्थानीय स्वयंसेवक की मदद से सुरक्षित रूप से पहुँचाएँ।',
    requestThisFood: 'यह भोजन अनुरोध करें',
    demoBadge: 'डेमो डेटा',
  },
};
