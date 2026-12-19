// Raahi i18n — English and Hindi. Default is English.
// Backend-generated plan text is not translated here.

export type LangCode = "en" | "hi";

export const LANGS: { code: LangCode; native: string }[] = [
  { code: "en", native: "English" },
  { code: "hi", native: "हिन्दी" },
];

type Key =
  | "emgTitle" | "emgDesc" | "emgShare" | "emgLocating"
  | "emgWa" | "emgSms" | "emgCopy" | "emgCopied"
  | "emgNoGps" | "emgRetry" | "emgNoGeo" | "emgDenied" | "emgFixFail"
  | "emgMsg" | "emgNoLoc"
  | "emgDirTitle" | "emgDirDesc"
  | "emgGeneral" | "emgPolice" | "emgAmbulance" | "emgFire"
  | "langLabel" | "langAuto" | "emgYourLocation" | "emgCountry";

const en: Record<Key, string> = {
  emgTitle: "Emergency",
  emgDesc: "Send your location to someone you trust. Your GPS is used only to name your area. Nothing is stored.",
  emgShare: "Share my location",
  emgLocating: "Finding you…",
  emgWa: "WhatsApp",
  emgSms: "SMS",
  emgCopy: "Copy link",
  emgCopied: "Copied",
  emgNoGps: "Send without GPS",
  emgRetry: "Try again",
  emgNoGeo: "Your browser can't find your location. You can still send a message.",
  emgDenied: "Location is off. Turn it on in your browser settings, or send without it.",
  emgFixFail: "Couldn't find you. Try again outside, or send without GPS.",
  emgMsg: "I need help.\nI'm a {job} in {city}.\nI'm here: {loc}",
  emgNoLoc: "I don't have GPS. I'm in {city}, please call me.",
  emgDirTitle: "Emergency numbers",
  emgDirDesc: "Tap a number to call.",
  emgYourLocation: "You are here",
  emgCountry: "Country",
  emgGeneral: "General",
  emgPolice: "Police",
  emgAmbulance: "Ambulance",
  emgFire: "Fire",
  langLabel: "Language",
  langAuto: "Picked from your phone",
};

const STRINGS: Record<LangCode, Record<Key, string>> = {
  en,
  hi: {
    emgTitle: "आपातकाल",
    emgDesc: "अपनी लोकेशन किसी भरोसेमंद व्यक्ति को भेजें। GPS सिर्फ़ आपका इलाक़ा बताने के लिए है। कुछ भी सेव नहीं होता।",
    emgShare: "मेरी लोकेशन भेजें",
    emgLocating: "आपको ढूंढ रहे हैं…",
    emgWa: "WhatsApp",
    emgSms: "SMS",
    emgCopy: "लिंक कॉपी करें",
    emgCopied: "कॉपी हो गया",
    emgNoGps: "बिना GPS भेजें",
    emgRetry: "फिर कोशिश करें",
    emgNoGeo: "आपका ब्राउज़र लोकेशन नहीं ढूंढ सकता। आप फिर भी संदेश भेज सकते हैं।",
    emgDenied: "लोकेशन बंद है। ब्राउज़र सेटिंग में चालू करें, या बिना लोकेशन भेजें।",
    emgFixFail: "आप नहीं मिले। बाहर जाकर फिर कोशिश करें, या बिना GPS भेजें।",
    emgMsg: "मुझे मदद चाहिए।\nमैं {city} में {job} हूँ।\nमैं यहाँ हूँ: {loc}",
    emgNoLoc: "मेरे पास GPS नहीं है। मैं {city} में हूँ, कृपया कॉल करें।",
    emgDirTitle: "आपातकालीन नंबर",
    emgDirDesc: "कॉल करने के लिए नंबर पर टैप करें।",
    emgYourLocation: "आप यहाँ हैं",
    emgCountry: "देश",
    emgGeneral: "सामान्य",
    emgPolice: "पुलिस",
    emgAmbulance: "एम्बुलेंस",
    emgFire: "दमकल",
    langLabel: "भाषा",
    langAuto: "आपके फोन से चुनी गई",
  },
};


/* ---------------- Whole-site strings ---------------- */

export type SiteKey =
  | "navHow" | "navWhy" | "navGetPlan" | "navOpenMenu"
  | "heroEyebrow" | "heroTitle" | "heroSub" | "formCity"
  | "formCityPh" | "feelsLike" | "formJob" | "jobDelivery"
  | "jobConstruction" | "jobAgriculture" | "jobMaintenance" | "jobVendor"
  | "jobOther" | "outdoorWorker" | "formOccupation" | "formOccupationPh"
  | "formAge" | "formAgePh" | "formAgeNote" | "formShiftStart"
  | "formShiftEnd" | "formSubmit" | "formLoading" | "errCityEmpty"
  | "errNoHours" | "errCityNotFound" | "errGeneric" | "loadingPlan"
  | "planHydration" | "planRest" | "planWarningSigns" | "planSignsCaption"
  | "planAirQuality" | "planUv" | "planHumidity" | "planYourPlan"
  | "planIfSick" | "planHourlyHeat" | "planShiftBreakdown" | "planNow"
  | "planFallback" | "planDataNote" | "planLiveReading" | "planReading"
  | "bandOk" | "bandCareful" | "bandHot" | "bandDanger"
  | "bandExtreme" | "uvLow" | "uvModerate" | "uvHigh"
  | "uvVeryHigh" | "uvExtreme" | "uvAdviceLow" | "uvAdviceModerate"
  | "uvAdviceHigh" | "uvAdviceExtreme" | "humDry" | "humComfortable"
  | "humMuggy" | "humAdviceDry" | "humAdviceOk" | "humAdviceMuggy"
  | "guideWater15" | "guideWater20" | "guideWater30" | "guideRest15"
  | "guideRest10" | "guideRestShort" | "guideShade20" | "guideShade30"
  | "guideShadeHour" | "guideRestShade" | "aqiGood" | "aqiModerate"
  | "aqiSensitive" | "aqiUnhealthy" | "aqiVeryUnhealthy" | "aqiHazardous"
  | "aqiGoodMeaning" | "aqiModerateMeaning" | "aqiSensitiveMeaning" | "aqiUnhealthyMeaning"
  | "aqiVeryUnhealthyMeaning" | "aqiHazardousMeaning" | "hazeTitle" | "hazeClear"
  | "hazeClearAround" | "hazeChecked" | "hazeFires" | "hazeToward"
  | "hazeAway" | "hazeEtaUnclear" | "hazeEta" | "hazeWinds"
  | "hazeNote" | "hazeWatch" | "hazeLooksLike" | "hazeFinding"
  | "hazeNoPhotos" | "hazeImagesVia" | "hazeLiveCoverage" | "source"
  | "how1Title" | "how1Copy" | "how2Title" | "how2Copy"
  | "how3Title" | "how3Copy" | "why1Title" | "why1Copy"
  | "why2Title" | "why2Copy" | "why3Title" | "why3Copy"
  | "ctaTitle" | "footerDesc" | "footerProduct" | "footerDataSafety"
  | "footerWeatherBy" | "footerEmergencyCall" | "footerPrivacy" | "footerTerms"
  | "footerClose" | "footerPrivacyBody" | "footerTermsBody" | "creditDeveloped"
  | "load1" | "load2" | "load3"
  | "load4" | "load5" | "load6" | "loadingRaahi"
  | "readingWeather" | "emgAriaNumbers" | "emgAriaShare";

const SITE: Record<LangCode, Record<SiteKey, string>> = {
  en: {
    navHow: "How it works",
    navWhy: "Why it matters",
    navGetPlan: "Get my plan",
    navOpenMenu: "Open menu",
    heroEyebrow: "Real-time safety for Himalayan mountain passes",
    heroTitle: "Know before you go.",
    heroSub: "Raahi helps anticipate road hazards before they set out through real-time travel advisories that help travelers, locals, and officials manage road disruptions and coordinate assistance when needed.",
    formCity: "City",
    formCityPh: "e.g. Delhi",
    feelsLike: "Feels like {temp}° in {place} right now.",
    formJob: "Job type",
    jobDelivery: "Delivery rider",
    jobConstruction: "Construction worker",
    jobAgriculture: "Agricultural worker",
    jobMaintenance: "Outdoor maintenance worker",
    jobVendor: "Street vendor",
    jobOther: "Other",
    outdoorWorker: "outdoor worker",
    formOccupation: "Tell us your occupation",
    formOccupationPh: "e.g. street vendor",
    formAge: "Age (optional)",
    formAgePh: "e.g. 65",
    formAgeNote: "Heat hits younger and older workers harder — add your age and the plan adjusts rest and hydration for it. Never stored.",
    formShiftStart: "Shift start",
    formShiftEnd: "Shift end",
    formSubmit: "Get my safety plan",
    formLoading: "Reading the heat…",
    errCityEmpty: "Enter a city name.",
    errNoHours: "No forecast hours fall inside that shift window.",
    errCityNotFound: "Could not find a city named \"{city}\".",
    errGeneric: "Something went wrong. Try again.",
    loadingPlan: "Building your safety plan",
    planHydration: "Hydration",
    planRest: "Rest",
    planWarningSigns: "Warning signs",
    planSignsCaption: "signs to watch for",
    planAirQuality: "Air quality",
    planUv: "UV index",
    planHumidity: "Humidity",
    planYourPlan: "Your plan",
    planIfSick: "If someone feels sick",
    planHourlyHeat: "Hourly heat",
    planShiftBreakdown: "Shift breakdown",
    planNow: "Now",
    planFallback: "Showing a basic safety plan — the live advisor is busy. The heat numbers are still accurate.",
    planDataNote: "Weather & air data: Open-Meteo, fetched fresh for this plan.",
    planLiveReading: "Live reading · Open-Meteo",
    planReading: "Open-Meteo · {time} reading",
    bandOk: "OK",
    bandCareful: "Careful",
    bandHot: "Hot",
    bandDanger: "Danger",
    bandExtreme: "Extreme",
    uvLow: "Low",
    uvModerate: "Moderate",
    uvHigh: "High",
    uvVeryHigh: "Very high",
    uvExtreme: "Extreme",
    uvAdviceLow: "Low risk — no protection needed.",
    uvAdviceModerate: "Wear a cap and seek shade at midday.",
    uvAdviceHigh: "Use sun protection 10:00–16:00.",
    uvAdviceExtreme: "Avoid midday sun — cover skin fully.",
    humDry: "Dry",
    humComfortable: "Comfortable",
    humMuggy: "Muggy",
    humAdviceDry: "Dry air — drink even if not thirsty.",
    humAdviceOk: "Sweat cools you efficiently at this level.",
    humAdviceMuggy: "Sweat can't cool you well — slow down and hydrate.",
    guideWater15: "Every 15 min",
    guideWater20: "Every 20 min",
    guideWater30: "Every 30 min",
    guideRest15: "15 min",
    guideRest10: "10 min",
    guideRestShort: "Short breaks",
    guideShade20: "Shade break every 20 min",
    guideShade30: "Shade break every 30 min",
    guideShadeHour: "Shade break every hour",
    guideRestShade: "Rest in shade as needed",
    aqiGood: "Good",
    aqiModerate: "Moderate",
    aqiSensitive: "Unhealthy for Sensitive Groups",
    aqiUnhealthy: "Unhealthy",
    aqiVeryUnhealthy: "Very Unhealthy",
    aqiHazardous: "Hazardous",
    aqiGoodMeaning: "Air is clean — no haze precautions needed.",
    aqiModerateMeaning: "Light haze. Sensitive workers should watch for throat or eye irritation.",
    aqiSensitiveMeaning: "Wear a mask if you have asthma or heart issues; take more breaks.",
    aqiUnhealthyMeaning: "Wear an N95 mask. Cut heavy exertion; rest in cleaner air when you can.",
    aqiVeryUnhealthyMeaning: "Avoid prolonged outdoor work. An N95 mask is essential.",
    aqiHazardousMeaning: "Outdoor work is unsafe. Stay indoors if at all possible.",
    hazeTitle: "Haze outlook",
    hazeClear: "No active fire hotspots nearby in the last 24h",
    hazeClearAround: "No incoming haze expected from fires around {city}.",
    hazeChecked: "Checked just now · Fire data: NASA FIRMS (VIIRS Suomi-NPP).",
    hazeFires: "{count} active fires in the last 24h",
    hazeToward: "Smoke drifting {dir} — toward {city}",
    hazeAway: "Smoke drifting {dir} — away for now",
    hazeEtaUnclear: "Arrival unclear — winds too light to estimate",
    hazeEta: "Rough arrival: ~{hours}h",
    hazeWinds: "winds {kmh} km/h at the fires",
    hazeNote: "Fire hotspots: NASA FIRMS (VIIRS Suomi-NPP, last 24h). Drift is a wind-based estimate, not a forecast.",
    hazeWatch: "Haze watch",
    hazeLooksLike: "This is what the haze looks like over {place}.",
    hazeFinding: "Finding haze photos of {place}…",
    hazeNoPhotos: "No haze photos of {place} on Wikimedia Commons yet — the wheel appears here as soon as photographers upload them.",
    hazeImagesVia: "Haze images via",
    hazeLiveCoverage: "Live haze coverage:",
    source: "Source",
    how1Title: "Tell us your crossing window",
    how1Copy: "Route, vehicle type, and the hours you plan to cross.",
    how2Title: "We read the pass",
    how2Copy: "Live snowfall, temperature, and wind for every hour of your window.",
    how3Title: "Get your advisory",
    how3Copy: "When to go, when to wait, and what to do if you get stuck.",
    why1Title: "Conditions shift faster than checkpoints see",
    why1Copy: "Light snow or sleet at the base can mean whiteout, blowing snow, or black ice higher up. By the time a closure reaches the gate, travelers are already committed to the stretch.",
    why2Title: "When roads stall, triage saves lives",
    why2Copy: "Across long mountain corridors with patchy signal, one-tap beacons let stranded travelers and locals flag medical emergencies, infants, elderly passengers, or low fuel — ranked for responders automatically.",
    why3Title: "One live picture for every agency",
    why3Copy: "Traffic police, road-clearance crews, and rescue teams — like J&K Police, BRO, and SDRF — share the same live locations, priority scores, and hazard status instead of piecing updates together over radio.",
    ctaTitle: "Every hour scored. Every pass covered.",
    footerDesc: "Reads live snowfall and weather for Zojila Pass, then tells drivers and checkpoint officers what to do — in plain words.",
    footerProduct: "Product",
    footerDataSafety: "Data & safety",
    footerWeatherBy: "Weather by Open-Meteo",
    footerEmergencyCall: "Emergency? Call your local emergency number.",
    footerPrivacy: "Privacy",
    footerTerms: "Terms",
    footerClose: "Close",
    footerPrivacyBody: "Raahi runs entirely in your browser. There are no accounts and no sign-up. We don't store your route, timing, or any personal data — your inputs are sent once to fetch the weather and generate your advisory, and nothing is kept afterwards.",
    footerTermsBody: "Raahi is a free safety aid, not a guarantee. It reads public weather data and offers general pass-safety guidance. Always use your own judgement, follow official checkpoint instructions, and in an emergency call 112. The app runs in your browser with no account and stores no data.",
    creditDeveloped: "Developed Raahi",
    load1: "Reading the pass",
    load2: "Checking snowfall",
    load3: "Tracing the corridor",
    load4: "Measuring wind",
    load5: "Checking visibility",
    load6: "Plotting safety",
    loadingRaahi: "Loading Raahi",
    readingWeather: "Reading the weather",
    emgAriaNumbers: "Emergency numbers",
    emgAriaShare: "Emergency location sharing",
  },
  hi: {
    navHow: "यह कैसे काम करता है",
    navWhy: "यह क्यों ज़रूरी है",
    navGetPlan: "मेरी योजना पाएँ",
    navOpenMenu: "मेनू खोलें",
    heroEyebrow: "ड्राइवरों और बचाव दलों के लिए पहाड़ी दर्रे की सुरक्षा",
    heroTitle: "जानें दर्रा कब ख़तरनाक हो जाता है।",
    heroSub: "Raahi ज़ोजिला दर्रे के लिए हर घंटे की बर्फबारी, तापमान और हवा पढ़ता है, फिर आसान शब्दों में बताता है कि पार करना कब सुरक्षित है।",
    formCity: "शहर",
    formCityPh: "जैसे Delhi",
    feelsLike: "अभी {place} में {temp}° जैसा महसूस हो रहा है।",
    formJob: "काम का प्रकार",
    jobDelivery: "डिलीवरी राइडर",
    jobConstruction: "निर्माण मज़दूर",
    jobAgriculture: "खेत मज़दूर",
    jobMaintenance: "बाहर रखरखाव करने वाला मज़दूर",
    jobVendor: "रेहड़ी-पटरी विक्रेता",
    jobOther: "अन्य",
    outdoorWorker: "बाहर काम करने वाला",
    formOccupation: "अपना काम बताएँ",
    formOccupationPh: "जैसे रेहड़ी-पटरी विक्रेता",
    formAge: "उम्र (वैकल्पिक)",
    formAgePh: "जैसे 65",
    formAgeNote: "गर्मी युवा और बुज़ुर्ग मज़दूरों को ज़्यादा प्रभावित करती है — अपनी उम्र डालें, योजना उसी हिसाब से आराम और पानी तय करेगी। कभी सहेजा नहीं जाता।",
    formShiftStart: "शिफ्ट शुरू",
    formShiftEnd: "शिफ्ट ख़त्म",
    formSubmit: "मेरी सुरक्षा योजना पाएँ",
    formLoading: "गर्मी पढ़ रहे हैं…",
    errCityEmpty: "शहर का नाम डालें।",
    errNoHours: "इस शिफ्ट के समय में कोई पूर्वानुमान घंटा नहीं है।",
    errCityNotFound: "\"{city}\" नाम का शहर नहीं मिला।",
    errGeneric: "कुछ गड़बड़ हो गई। फिर कोशिश करें।",
    loadingPlan: "आपकी सुरक्षा योजना बन रही है",
    planHydration: "पानी",
    planRest: "आराम",
    planWarningSigns: "चेतावनी के संकेत",
    planSignsCaption: "इन संकेतों पर ध्यान दें",
    planAirQuality: "हवा की गुणवत्ता",
    planUv: "UV सूचकांक",
    planHumidity: "नमी",
    planYourPlan: "आपकी योजना",
    planIfSick: "अगर कोई बीमार महसूस करे",
    planHourlyHeat: "हर घंटे की गर्मी",
    planShiftBreakdown: "शिफ्ट का ब्योरा",
    planNow: "अभी",
    planFallback: "बुनियादी सुरक्षा योजना दिखा रहे हैं — लाइव सलाहकार व्यस्त है। गर्मी के आँकड़े फिर भी सही हैं।",
    planDataNote: "मौसम और हवा का डेटा: Open-Meteo, इस योजना के लिए ताज़ा लिया गया।",
    planLiveReading: "लाइव रीडिंग · Open-Meteo",
    planReading: "Open-Meteo · {time} की रीडिंग",
    bandOk: "OK",
    bandCareful: "सावधान",
    bandHot: "गर्म",
    bandDanger: "ख़तरा",
    bandExtreme: "बहुत ज़्यादा",
    uvLow: "कम",
    uvModerate: "मध्यम",
    uvHigh: "ज़्यादा",
    uvVeryHigh: "बहुत ज़्यादा",
    uvExtreme: "अत्यधिक",
    uvAdviceLow: "कम ख़तरा — सुरक्षा की ज़रूरत नहीं।",
    uvAdviceModerate: "टोपी पहनें और दोपहर में छाँव में रहें।",
    uvAdviceHigh: "10:00–16:00 धूप से सुरक्षा करें।",
    uvAdviceExtreme: "दोपहर की धूप से बचें — त्वचा पूरी तरह ढकें।",
    humDry: "सूखी",
    humComfortable: "आरामदायक",
    humMuggy: "उमस भरी",
    humAdviceDry: "सूखी हवा — प्यास न हो तब भी पानी पिएँ।",
    humAdviceOk: "इस स्तर पर पसीना आपको अच्छी तरह ठंडा करता है।",
    humAdviceMuggy: "पसीना आपको अच्छी तरह ठंडा नहीं कर सकता — धीरे काम करें और पानी पिएँ।",
    guideWater15: "हर 15 min",
    guideWater20: "हर 20 min",
    guideWater30: "हर 30 min",
    guideRest15: "15 min",
    guideRest10: "10 min",
    guideRestShort: "छोटे ब्रेक",
    guideShade20: "हर 20 min छाँव में ब्रेक",
    guideShade30: "हर 30 min छाँव में ब्रेक",
    guideShadeHour: "हर घंटे छाँव में ब्रेक",
    guideRestShade: "ज़रूरत के हिसाब से छाँव में आराम करें",
    aqiGood: "अच्छी",
    aqiModerate: "मध्यम",
    aqiSensitive: "संवेदनशील समूहों के लिए अस्वस्थकर",
    aqiUnhealthy: "अस्वस्थकर",
    aqiVeryUnhealthy: "बहुत अस्वस्थकर",
    aqiHazardous: "ख़तरनाक",
    aqiGoodMeaning: "हवा साफ़ है — धुंध की सावधानी ज़रूरी नहीं।",
    aqiModerateMeaning: "हल्की धुंध। संवेदनशील मज़दूर गले या आँखों में जलन पर ध्यान दें।",
    aqiSensitiveMeaning: "अगर दमा या दिल की समस्या है तो मास्क पहनें; ज़्यादा ब्रेक लें।",
    aqiUnhealthyMeaning: "N95 मास्क पहनें। भारी मेहनत कम करें; हो सके तो साफ़ हवा में आराम करें।",
    aqiVeryUnhealthyMeaning: "लंबे समय तक बाहर काम करने से बचें। N95 मास्क ज़रूरी है।",
    aqiHazardousMeaning: "बाहर काम करना सुरक्षित नहीं है। हो सके तो अंदर रहें।",
    hazeTitle: "धुंध का अनुमान",
    hazeClear: "पिछले 24h में पास में कोई सक्रिय आग नहीं है",
    hazeClearAround: "{city} के आसपास की आग से धुंध आने की संभावना नहीं है।",
    hazeChecked: "अभी जाँचा गया · आग का डेटा: NASA FIRMS (VIIRS Suomi-NPP).",
    hazeFires: "पिछले 24h में {count} सक्रिय आग",
    hazeToward: "धुआँ {dir} बह रहा है — {city} की ओर",
    hazeAway: "धुआँ {dir} बह रहा है — अभी दूर जा रहा है",
    hazeEtaUnclear: "पहुँचने का समय स्पष्ट नहीं — हवा बहुत हल्की है",
    hazeEta: "अंदाज़न पहुँच: ~{hours}h",
    hazeWinds: "आग के पास हवा {kmh} km/h",
    hazeNote: "आग के स्थान: NASA FIRMS (VIIRS Suomi-NPP, पिछले 24h)। बहाव हवा पर आधारित अनुमान है, पूर्वानुमान नहीं।",
    hazeWatch: "धुंध पर नज़र",
    hazeLooksLike: "{place} के ऊपर धुंध ऐसी दिखती है।",
    hazeFinding: "{place} की धुंध की तस्वीरें खोज रहे हैं…",
    hazeNoPhotos: "Wikimedia Commons पर अभी {place} की धुंध की तस्वीरें नहीं हैं — फ़ोटोग्राफ़र अपलोड करते ही पहिया यहाँ दिखेगा।",
    hazeImagesVia: "धुंध की तस्वीरें:",
    hazeLiveCoverage: "लाइव धुंध कवरेज:",
    source: "स्रोत",
    how1Title: "अपनी यात्रा का समय बताएँ",
    how1Copy: "रास्ता, वाहन का प्रकार और पार करने के घंटे।",
    how2Title: "हम दर्रा पढ़ते हैं",
    how2Copy: "आपकी खिड़की के हर घंटे के लिए लाइव बर्फबारी, तापमान और हवा।",
    how3Title: "अपनी सलाह पाएँ",
    how3Copy: "कब जाएँ, कब रुकें, और फँस जाने पर क्या करें।",
    why1Title: "हालात चेकपॉइंट दिखने से पहले बदल जाते हैं",
    why1Copy: "नीचे हल्की बर्फ़ या बारिश का मतलब ऊपर सफ़ेद तूफ़ान, तेज़ हवा या काली बर्फ़ हो सकता है। जब तक रास्ता बंद होने की ख़बर गेट तक पहुँचती है, यात्री आगे निकल चुके होते हैं।",
    why2Title: "रास्ता रुकने पर सही प्राथमिकता जान बचाती है",
    why2Copy: "कमज़ोर नेटवर्क वाले पहाड़ी रास्तों पर एक-टैप बीकन से फँसे यात्री और स्थानीय लोग मेडिकल आपात स्थिति, शिशु, बुज़ुर्ग या कम ईंधन की सूचना दे सकते हैं — जो बचाव दलों को प्राथमिकता से दिखती है।",
    why3Title: "सभी एजेंसियों के लिए एक ही लाइव तस्वीर",
    why3Copy: "ट्रैफ़िक पुलिस, सड़क सफ़ाई दल और बचाव टीमें — जैसे J&K Police, BRO और SDRF — रेडियो पर बिखरी जानकारी जोड़ने के बजाय एक ही लाइव लोकेशन, प्राथमिकता और ख़तरे की स्थिति देखती हैं।",
    ctaTitle: "दर्रे का अंदाज़ा न लगाएँ। उसे पढ़ें।",
    footerDesc: "ज़ोजिला दर्रे के लिए लाइव बर्फबारी और मौसम पढ़ता है, फिर ड्राइवरों और चेकपॉइंट अधिकारियों को आसान शब्दों में बताता है।",
    footerProduct: "उत्पाद",
    footerDataSafety: "डेटा और सुरक्षा",
    footerWeatherBy: "मौसम Open-Meteo द्वारा",
    footerEmergencyCall: "आपात स्थिति? अपने स्थानीय आपातकालीन नंबर पर कॉल करें।",
    footerPrivacy: "गोपनीयता",
    footerTerms: "शर्तें",
    footerClose: "बंद करें",
    footerPrivacyBody: "Raahi पूरी तरह आपके ब्राउज़र में चलता है। कोई खाता नहीं, कोई साइन-अप नहीं। हम आपका रास्ता, समय या कोई निजी डेटा सहेजते नहीं — आपकी जानकारी एक बार मौसम लेने और सलाह बनाने के लिए भेजी जाती है, बाद में कुछ नहीं रखा जाता।",
    footerTermsBody: "Raahi एक मुफ़्त सुरक्षा सहायता है, गारंटी नहीं। यह सार्वजनिक मौसम डेटा पढ़कर दर्रे की सुरक्षा की सामान्य सलाह देता है। हमेशा अपने विवेक का उपयोग करें, चेकपॉइंट के आधिकारिक निर्देश मानें, और आपात स्थिति में 112 पर कॉल करें।",
    creditDeveloped: "Raahi बनाया",
    load1: "दर्रा पढ़ रहे हैं",
    load2: "बर्फबारी जाँच रहे हैं",
    load3: "गलियारा ढूंढ रहे हैं",
    load4: "हवा माप रहे हैं",
    load5: "दृश्यता देख रहे हैं",
    load6: "सुरक्षा की योजना बना रहे हैं",
    loadingRaahi: "Raahi लोड हो रहा है",
    readingWeather: "मौसम पढ़ रहे हैं",
    emgAriaNumbers: "आपातकालीन नंबर",
    emgAriaShare: "आपातकालीन स्थान साझा करना",
  },
};

export function tr(lang: LangCode, key: Key | SiteKey): string {
  return (
    (STRINGS[lang] as Record<string, string>)?.[key] ??
    SITE[lang]?.[key as SiteKey] ??
    (STRINGS.en as Record<string, string>)[key] ??
    SITE.en[key as SiteKey] ??
    key
  );
}

/**
 * Description shown INSTEAD of emgDesc when live emergency tracking is on
 * (VITE_TRACK_URL set). emgDesc says "nothing is tracked or stored", which
 * would be false then. Keep "6 hours" in sync with TRACK_TTL_SECONDS.
 */
const TRACK_DESC: Record<LangCode, string> = {
  en: "Send your location to someone you trust. Your GPS names your area, and we keep your latest spot for up to 6 hours, then delete it.",
  hi: "अपनी लोकेशन किसी भरोसेमंद व्यक्ति को भेजें। GPS आपका इलाक़ा बताता है, और आपकी ताज़ा लोकेशन 6 घंटे तक रहती है, फिर हट जाती है।",
};

/** Hint under the collapsed map card. */
const EXPAND_HINT: Record<LangCode, string> = {
  en: "Tap to see map",
  hi: "फैलाने के लिए टैप करें",
};

export function expandHint(lang: LangCode): string {
  return EXPAND_HINT[lang] ?? EXPAND_HINT.en;
}

export function trackDesc(lang: LangCode): string {
  return TRACK_DESC[lang] ?? TRACK_DESC.en;
}

/** Fill {job} / {city} / {loc} placeholders in a template string. */
export function fill(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
}

const LANG_KEY = "raahi-lang";

export function detectLanguage(): LangCode {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved && (LANGS as { code: string }[]).some((l) => l.code === saved))
      return saved as LangCode;
  } catch {
    /* storage unavailable — fall through */
  }
  // First visit (nothing saved): English is the default.
  return "en";
}

export function saveLanguage(code: LangCode) {
  try {
    localStorage.setItem(LANG_KEY, code);
  } catch {
    /* ignore */
  }
}

/** True once the user has picked a language (so it is no longer "auto"). */
export function hasSavedLanguage(): boolean {
  try {
    return localStorage.getItem(LANG_KEY) != null;
  } catch {
    return false;
  }
}

/* ---------------- Emergency numbers directory ---------------- */

export type EmgService = "general" | "police" | "ambulance" | "fire";

export interface CountryEmg {
  country: string;
  code: string;
  numbers: { service: EmgService; number: string }[];
}

export const EMERGENCY_NUMBERS: CountryEmg[] = [
  { country: "Singapore", code: "SG", numbers: [
    { service: "police", number: "999" }, { service: "ambulance", number: "995" }, { service: "fire", number: "995" } ] },
  { country: "Malaysia", code: "MY", numbers: [
    { service: "general", number: "999" } ] },
  { country: "Thailand", code: "TH", numbers: [
    { service: "police", number: "191" }, { service: "ambulance", number: "1669" }, { service: "fire", number: "199" } ] },
  { country: "Indonesia", code: "ID", numbers: [
    { service: "general", number: "112" } ] },
  { country: "Vietnam", code: "VN", numbers: [
    { service: "police", number: "113" }, { service: "ambulance", number: "115" }, { service: "fire", number: "114" } ] },
  { country: "Philippines", code: "PH", numbers: [
    { service: "general", number: "911" } ] },
  { country: "India", code: "IN", numbers: [
    { service: "general", number: "112" }, { service: "police", number: "100" },
    { service: "ambulance", number: "108" }, { service: "fire", number: "101" } ] },
  { country: "Bangladesh", code: "BD", numbers: [
    { service: "general", number: "999" } ] },
  { country: "Myanmar", code: "MM", numbers: [
    { service: "police", number: "199" }, { service: "ambulance", number: "192" }, { service: "fire", number: "191" } ] },
  { country: "Sri Lanka", code: "LK", numbers: [
    { service: "police", number: "119" }, { service: "ambulance", number: "1990" } ] },
  { country: "Nepal", code: "NP", numbers: [
    { service: "police", number: "100" }, { service: "ambulance", number: "102" }, { service: "fire", number: "101" } ] },
  { country: "Pakistan", code: "PK", numbers: [
    { service: "police", number: "15" }, { service: "ambulance", number: "1122" }, { service: "fire", number: "16" } ] },
  { country: "China", code: "CN", numbers: [
    { service: "police", number: "110" }, { service: "ambulance", number: "120" }, { service: "fire", number: "119" } ] },
  { country: "Japan", code: "JP", numbers: [
    { service: "police", number: "110" }, { service: "ambulance", number: "119" }, { service: "fire", number: "119" } ] },
  { country: "South Korea", code: "KR", numbers: [
    { service: "police", number: "112" }, { service: "ambulance", number: "119" }, { service: "fire", number: "119" } ] },
  { country: "UAE", code: "AE", numbers: [
    { service: "police", number: "999" }, { service: "ambulance", number: "998" }, { service: "fire", number: "997" } ] },
  { country: "Saudi Arabia", code: "SA", numbers: [
    { service: "general", number: "911" } ] },
  { country: "Qatar", code: "QA", numbers: [
    { service: "general", number: "999" } ] },
  { country: "Australia", code: "AU", numbers: [
    { service: "general", number: "000" } ] },
  { country: "United States", code: "US", numbers: [
    { service: "general", number: "911" } ] },
  { country: "Canada", code: "CA", numbers: [
    { service: "general", number: "911" } ] },
  { country: "United Kingdom", code: "GB", numbers: [
    { service: "general", number: "999" } ] },
  { country: "Germany", code: "DE", numbers: [
    { service: "general", number: "112" } ] },
  { country: "France", code: "FR", numbers: [
    { service: "general", number: "112" }, { service: "ambulance", number: "15" }, { service: "police", number: "17" }, { service: "fire", number: "18" } ] },
  { country: "Spain", code: "ES", numbers: [
    { service: "general", number: "112" } ] },
  { country: "Italy", code: "IT", numbers: [
    { service: "general", number: "112" } ] },
  { country: "Brazil", code: "BR", numbers: [
    { service: "police", number: "190" }, { service: "ambulance", number: "192" }, { service: "fire", number: "193" } ] },
  { country: "South Africa", code: "ZA", numbers: [
    { service: "police", number: "10111" }, { service: "ambulance", number: "10177" } ] },
];

export function serviceLabel(lang: LangCode, s: EmgService): string {
  switch (s) {
    case "general": return tr(lang, "emgGeneral");
    case "police": return tr(lang, "emgPolice");
    case "ambulance": return tr(lang, "emgAmbulance");
    case "fire": return tr(lang, "emgFire");
  }
}
