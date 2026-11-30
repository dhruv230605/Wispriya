import type { Strings } from './i18n'

export const TRANSLATIONS: Record<string, Partial<Strings>> = {
  hi: {
    idle: "बंद", live: "चालू", connecting: "जुड़ रहे हैं", ok: "ठीक है",
    tabListen: "सुनो", tabHistory: "हिस्ट्री", tabSettings: "सेटिंग",

    hello: "नमस्ते", headlineA: "जो आपके लिए हो,", headlineB: "मैं पकड़ लूँगा।",
    orbIdle: "सुनने के लिए ऑर्ब दबाएँ", orbLive: "आपके लिए सुन रहे हैं",
    orbIdleSub: "बैकग्राउंड में चलता है, कॉल पर भी।", orbLiveSub: "आपके बारे में होते ही फ़ोन बज उठेगा।",
    orbConnecting: "जुड़ रहे हैं…", startListening: "सुनना शुरू करें", stopListening: "सुनना बंद करें",

    tellTitle: "मैं किसके लिए सुनूँ?", optional: "ज़रूरी नहीं", understanding: "समझ रहे हैं…",
    tellPlaceholder: "आपका नाम, टोकन या फ़्लाइट नंबर", speakingNow: "सुन रहे हैं… पूरा होने पर दबाएँ",
    snapTicket: "टिकट या बोर्डिंग पास की फ़ोटो लें", speakInstead: "टाइप की जगह बोलें", finishSpeaking: "बोलना पूरा करें", save: "सेव करें",

    forTitle: "मैं इन्हें सुनूँगा", thingOne: "1 चीज़", thingMany: "{n} चीज़ें",
    forEmpty: "आपका नाम और आसपास सबके लिए जो भी हो। ज़्यादा पकड़ने के लिए ऊपर token, flight या जगह जोड़ें।",
    chipName: "नाम", chipAlso: "और", chipAt: "जगह",
    remove: "सुनना बंद करें:",
    kind_token: "Token", kind_flight: "Flight", kind_train: "ट्रेन", kind_pnr: "PNR", kind_passport: "पासपोर्ट",
    kind_seat: "सीट", kind_gate: "Gate", kind_platform: "Platform", kind_counter: "Counter", kind_other: "जानकारी",

    heardTitle: "आसपास जो सुना", neverStored: "ऑडियो कभी सेव नहीं होता",
    heardEmpty: "जैसे-जैसे सुनाई देगा, अनाउंसमेंट और आवाज़ें यहाँ दिखेंगी।",

    demoTitle: "डेमो आज़माएँ", noMic: "माइक नहीं चाहिए",
    demoDirect: "कोई मेरा नाम पुकारे", demoDirectSub: "“Rahul, खाना तैयार है”",
    demoBroad: "ग्रुप के लिए अनाउंसमेंट", demoBroadSub: "ब्लड सैंपल की लाइन",
    demoNoisy: "शोर वाली कॉल, एक बात छूटी", demoNoisySub: "Token 46, बे साफ़ नहीं",

    alertDirect: "कोई आपको बुला रहा है", alertIdentifier: "आपका नंबर बुलाया गया", alertBroad: "यह आपके लिए है",
    alertStatus: "सफ़र की अपडेट", alertUnclear: "एक बात साफ़ नहीं थी",
    showNumber: "नंबर दिखाएँ", hideNumber: "नंबर छुपाएँ", typeMissing: "छूटी हुई बात लिखें…",
    dismissAlert: "अलर्ट हटाएँ", send: "भेजें", resendPlaceholder: "बस वही बात दोबारा भेजें…",

    histKicker: "जो-जो बजा", histTitle: "हिस्ट्री", histEmpty: "अभी कुछ नहीं",
    histEmptySub: "अलर्ट यहाँ आ जाते हैं, बाद में फिर सुन सकते हैं।", replay: "अलर्ट दोबारा चलाएँ",

    setKicker: "अपने हिसाब से", setTitle: "सेटिंग", grpAlerts: "अलर्ट",
    alertLang: "भाषा", alertLangSub: "ऑटो में आप जिस भाषा में बोलेंगे वही चलेगी", auto: "ऑटो",
    vibration: "वाइब्रेशन", vibrationSub: "आपके बारे में होते ही बज उठे",
    spoken: "बोलकर अलर्ट", spokenSub: "अलर्ट इयरबड्स में पढ़कर सुनाए",
    speed: "स्पीड दिखाएँ", speedSub: "बोलने से बजने तक का समय",
    grpDisplay: "डिस्प्ले", dark: "डार्क मोड", contrast: "हाई कॉन्ट्रास्ट", contrastSub: "गहरा काला, सफ़ेद और पीला",
    large: "बड़े अक्षर", grpAccess: "एक्सेस", pin: "एक्सेस PIN",
    connected: "जुड़ा हुआ", notConnected: "जुड़ा नहीं", connectHint: "सुनना शुरू करने या डेमो चलाने पर शुरू होगा",
  },

  pa: {
    idle: "ਬੰਦ", live: "ਚਾਲੂ", connecting: "ਜੁੜ ਰਹੇ ਹਾਂ", ok: "ਠੀਕ ਹੈ",
    tabListen: "ਸੁਣੋ", tabHistory: "ਹਿਸਟਰੀ", tabSettings: "ਸੈਟਿੰਗ",

    hello: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", headlineA: "ਜੋ ਤੁਹਾਡੇ ਲਈ ਹੋਵੇ,", headlineB: "ਮੈਂ ਫੜ ਲਵਾਂਗਾ।",
    orbIdle: "ਸੁਣਨ ਲਈ ਆਰਬ ਦਬਾਓ", orbLive: "ਤੁਹਾਡੇ ਲਈ ਸੁਣ ਰਹੇ ਹਾਂ",
    orbIdleSub: "ਬੈਕਗ੍ਰਾਊਂਡ ਵਿੱਚ ਚੱਲਦਾ ਹੈ, ਕਾਲ ਦੌਰਾਨ ਵੀ।", orbLiveSub: "ਤੁਹਾਡੇ ਬਾਰੇ ਹੁੰਦਿਆਂ ਹੀ ਫ਼ੋਨ ਵੱਜੇਗਾ।",
    orbConnecting: "ਜੁੜ ਰਹੇ ਹਾਂ…", startListening: "ਸੁਣਨਾ ਸ਼ੁਰੂ ਕਰੋ", stopListening: "ਸੁਣਨਾ ਬੰਦ ਕਰੋ",

    tellTitle: "ਮੈਂ ਕਿਸ ਲਈ ਸੁਣਾਂ?", optional: "ਜ਼ਰੂਰੀ ਨਹੀਂ", understanding: "ਸਮਝ ਰਹੇ ਹਾਂ…",
    tellPlaceholder: "ਤੁਹਾਡਾ ਨਾਂ, ਟੋਕਨ ਜਾਂ ਫ਼ਲਾਈਟ ਨੰਬਰ", speakingNow: "ਸੁਣ ਰਹੇ ਹਾਂ… ਪੂਰਾ ਹੋਣ 'ਤੇ ਦਬਾਓ",
    snapTicket: "ਟਿਕਟ ਜਾਂ ਬੋਰਡਿੰਗ ਪਾਸ ਦੀ ਫ਼ੋਟੋ ਖਿੱਚੋ", speakInstead: "ਟਾਈਪ ਦੀ ਥਾਂ ਬੋਲੋ", finishSpeaking: "ਬੋਲਣਾ ਪੂਰਾ ਕਰੋ", save: "ਸੇਵ ਕਰੋ",

    forTitle: "ਮੈਂ ਇਹ ਸੁਣਾਂਗਾ", thingOne: "1 ਚੀਜ਼", thingMany: "{n} ਚੀਜ਼ਾਂ",
    forEmpty: "ਤੁਹਾਡਾ ਨਾਂ ਅਤੇ ਆਲੇ-ਦੁਆਲੇ ਸਭ ਲਈ ਜੋ ਵੀ ਹੋਵੇ। ਹੋਰ ਫੜਨ ਲਈ ਉੱਤੇ token, flight ਜਾਂ ਥਾਂ ਜੋੜੋ।",
    chipName: "ਨਾਂ", chipAlso: "ਹੋਰ", chipAt: "ਥਾਂ",
    remove: "ਸੁਣਨਾ ਬੰਦ ਕਰੋ:",
    kind_token: "Token", kind_flight: "Flight", kind_train: "ਟ੍ਰੇਨ", kind_pnr: "PNR", kind_passport: "ਪਾਸਪੋਰਟ",
    kind_seat: "ਸੀਟ", kind_gate: "Gate", kind_platform: "Platform", kind_counter: "Counter", kind_other: "ਜਾਣਕਾਰੀ",

    heardTitle: "ਆਲੇ-ਦੁਆਲੇ ਜੋ ਸੁਣਿਆ", neverStored: "ਆਡੀਓ ਕਦੇ ਸੇਵ ਨਹੀਂ ਹੁੰਦਾ",
    heardEmpty: "ਜਿਵੇਂ-ਜਿਵੇਂ ਸੁਣਾਈ ਦੇਵੇਗਾ, ਅਨਾਊਂਸਮੈਂਟ ਤੇ ਆਵਾਜ਼ਾਂ ਇੱਥੇ ਦਿਸਣਗੀਆਂ।",

    demoTitle: "ਡੈਮੋ ਅਜ਼ਮਾਓ", noMic: "ਮਾਈਕ ਨਹੀਂ ਚਾਹੀਦਾ",
    demoDirect: "ਕੋਈ ਮੇਰਾ ਨਾਂ ਪੁਕਾਰੇ", demoDirectSub: "“Rahul, ਖਾਣਾ ਤਿਆਰ ਹੈ”",
    demoBroad: "ਗਰੁੱਪ ਲਈ ਅਨਾਊਂਸਮੈਂਟ", demoBroadSub: "ਬਲੱਡ ਸੈਂਪਲ ਦੀ ਲਾਈਨ",
    demoNoisy: "ਰੌਲ਼ੇ ਵਾਲੀ ਕਾਲ, ਇੱਕ ਗੱਲ ਰਹਿ ਗਈ", demoNoisySub: "Token 46, ਬੇ ਸਾਫ਼ ਨਹੀਂ",

    alertDirect: "ਕੋਈ ਤੁਹਾਨੂੰ ਬੁਲਾ ਰਿਹਾ ਹੈ", alertIdentifier: "ਤੁਹਾਡਾ ਨੰਬਰ ਬੁਲਾਇਆ ਗਿਆ", alertBroad: "ਇਹ ਤੁਹਾਡੇ ਲਈ ਹੈ",
    alertStatus: "ਸਫ਼ਰ ਦੀ ਅਪਡੇਟ", alertUnclear: "ਇੱਕ ਗੱਲ ਸਾਫ਼ ਨਹੀਂ ਸੀ",
    showNumber: "ਨੰਬਰ ਦਿਖਾਓ", hideNumber: "ਨੰਬਰ ਲੁਕਾਓ", typeMissing: "ਰਹਿ ਗਈ ਗੱਲ ਲਿਖੋ…",
    dismissAlert: "ਅਲਰਟ ਹਟਾਓ", send: "ਭੇਜੋ", resendPlaceholder: "ਬੱਸ ਓਹੀ ਗੱਲ ਦੁਬਾਰਾ ਭੇਜੋ…",

    histKicker: "ਜੋ-ਜੋ ਵੱਜਿਆ", histTitle: "ਹਿਸਟਰੀ", histEmpty: "ਹਾਲੇ ਕੁਝ ਨਹੀਂ",
    histEmptySub: "ਅਲਰਟ ਇੱਥੇ ਆ ਜਾਂਦੇ ਹਨ, ਬਾਅਦ ਵਿੱਚ ਫੇਰ ਸੁਣ ਸਕਦੇ ਹੋ।", replay: "ਅਲਰਟ ਦੁਬਾਰਾ ਚਲਾਓ",

    setKicker: "ਆਪਣੇ ਹਿਸਾਬ ਨਾਲ", setTitle: "ਸੈਟਿੰਗ", grpAlerts: "ਅਲਰਟ",
    alertLang: "ਭਾਸ਼ਾ", alertLangSub: "ਆਟੋ ਵਿੱਚ ਤੁਸੀਂ ਜਿਸ ਭਾਸ਼ਾ ਵਿੱਚ ਬੋਲੋਗੇ ਉਹੀ ਚੱਲੇਗੀ", auto: "ਆਟੋ",
    vibration: "ਵਾਈਬ੍ਰੇਸ਼ਨ", vibrationSub: "ਤੁਹਾਡੇ ਬਾਰੇ ਹੁੰਦਿਆਂ ਹੀ ਵੱਜੇ",
    spoken: "ਬੋਲ ਕੇ ਅਲਰਟ", spokenSub: "ਅਲਰਟ ਈਅਰਬੱਡਜ਼ ਵਿੱਚ ਪੜ੍ਹ ਕੇ ਸੁਣਾਏ",
    speed: "ਸਪੀਡ ਦਿਖਾਓ", speedSub: "ਬੋਲਣ ਤੋਂ ਵੱਜਣ ਤੱਕ ਦਾ ਸਮਾਂ",
    grpDisplay: "ਡਿਸਪਲੇ", dark: "ਡਾਰਕ ਮੋਡ", contrast: "ਹਾਈ ਕੰਟ੍ਰਾਸਟ", contrastSub: "ਗੂੜ੍ਹਾ ਕਾਲਾ, ਚਿੱਟਾ ਤੇ ਪੀਲਾ",
    large: "ਵੱਡੇ ਅੱਖਰ", grpAccess: "ਐਕਸੈਸ", pin: "ਐਕਸੈਸ PIN",
    connected: "ਜੁੜਿਆ ਹੋਇਆ", notConnected: "ਜੁੜਿਆ ਨਹੀਂ", connectHint: "ਸੁਣਨਾ ਸ਼ੁਰੂ ਕਰਨ ਜਾਂ ਡੈਮੋ ਚਲਾਉਣ 'ਤੇ ਸ਼ੁਰੂ ਹੋਵੇਗਾ",
  },

  hinglish: {
    idle: "Band", live: "Live", connecting: "Connect ho raha hai", ok: "Theek hai",
    tabListen: "Suno", tabHistory: "History", tabSettings: "Settings",

    hello: "Namaste", headlineA: "Jo aapke liye ho,", headlineB: "main pakad lunga.",
    orbIdle: "Sunne ke liye orb dabao", orbLive: "Aapke liye sun rahe hain",
    orbIdleSub: "Background mein chalta hai, call pe bhi.", orbLiveSub: "Aapke baare mein hote hi phone buzz karega.",
    orbConnecting: "Connect ho raha hai…", startListening: "Sunna shuru karo", stopListening: "Sunna band karo",

    tellTitle: "Main aapke liye kya sunu?", optional: "Optional", understanding: "Samajh rahe hain…",
    tellPlaceholder: "Aapka naam, token ya flight no.", speakingNow: "Sun rahe hain… khatam hone par dabao",
    snapTicket: "Ticket ya boarding pass ki photo lo", speakInstead: "Type ki jagah bolo", finishSpeaking: "Bolna khatam karo", save: "Save karo",

    forTitle: "Main ye sununga", thingOne: "1 cheez", thingMany: "{n} cheezein",
    forEmpty: "Aapka naam aur aas-paas sabke liye jo bhi ho. Zyada pakadne ke liye upar token, flight ya jagah add karo.",
    chipName: "Naam", chipAlso: "Aur", chipAt: "Jagah",
    remove: "Sunna band karo:",
    kind_token: "Token", kind_flight: "Flight", kind_train: "Train", kind_pnr: "PNR", kind_passport: "Passport",
    kind_seat: "Seat", kind_gate: "Gate", kind_platform: "Platform", kind_counter: "Counter", kind_other: "Detail",

    heardTitle: "Aas-paas jo suna", neverStored: "Audio kabhi save nahi hota",
    heardEmpty: "Jaise-jaise sunai dega, announcements aur awaazein yahan dikhengi.",

    demoTitle: "Demo try karo", noMic: "Mic nahi chahiye",
    demoDirect: "Koi mera naam pukare", demoDirectSub: "“Rahul, khana ready hai”",
    demoBroad: "Group ke liye announcement", demoBroadSub: "Blood collection ki line",
    demoNoisy: "Shor wali call, ek detail miss", demoNoisySub: "Token 46, bay clear nahi",

    alertDirect: "Koi aapko bula raha hai", alertIdentifier: "Aapka number bulaya gaya", alertBroad: "Ye aapke liye hai",
    alertStatus: "Travel update", alertUnclear: "Ek detail clear nahi thi",
    showNumber: "Number dikhao", hideNumber: "Number chhupao", typeMissing: "Chhooti hui detail likho…",
    dismissAlert: "Alert hatao", send: "Bhejo", resendPlaceholder: "Bas wahi detail dobara bhejo…",

    histKicker: "Jo-jo buzz hua", histTitle: "History", histEmpty: "Abhi kuch nahi",
    histEmptySub: "Alerts yahan aa jaate hain, baad mein dobara sun sakte ho.", replay: "Alert dobara chalao",

    setKicker: "Apne hisaab se", setTitle: "Settings", grpAlerts: "Alerts",
    alertLang: "Language", alertLangSub: "Auto mein aap jis language mein bologe wahi chalegi", auto: "Auto",
    vibration: "Vibration", vibrationSub: "Aapke baare mein hote hi buzz ho",
    spoken: "Bolkar alerts", spokenSub: "Alerts earbuds mein padhkar sunaye",
    speed: "Speed dikhao", speedSub: "Bolne se buzz tak ka time",
    grpDisplay: "Display", dark: "Dark mode", contrast: "High contrast", contrastSub: "Gehra kala, safed aur peela",
    large: "Bade akshar", grpAccess: "Access", pin: "Access PIN",
    connected: "Connected", notConnected: "Connected nahi", connectHint: "Sunna shuru karne ya demo chalane par start hoga",
  },

  ta: {
    idle: "நிறுத்தம்", live: "நேரலை", connecting: "இணைகிறது", ok: "சரி",
    tabListen: "கேள்", tabHistory: "வரலாறு", tabSettings: "அமைப்பு",

    hello: "வணக்கம்", headlineA: "உங்களுக்கானது எதுவானாலும்", headlineB: "நான் பிடித்துவிடுவேன்.",
    orbIdle: "கேட்க ஆர்பைத் தட்டுங்கள்", orbLive: "உங்களுக்காகக் கேட்கிறோம்",
    orbIdleSub: "பின்னணியில் ஓடும், காலிலும் கூட.", orbLiveSub: "உங்களைப் பற்றியது என்றதும் போன் அதிரும்.",
    orbConnecting: "இணைகிறது…", startListening: "கேட்கத் தொடங்கு", stopListening: "கேட்பதை நிறுத்து",

    tellTitle: "நான் எதைக் கவனிக்கணும்?", optional: "விருப்பம்", understanding: "புரிந்துகொள்கிறோம்…",
    tellPlaceholder: "உங்கள் பெயர், டோக்கன் அல்லது ஃப்ளைட் எண்", speakingNow: "கேட்கிறோம்… முடிந்ததும் தட்டுங்கள்",
    snapTicket: "டிக்கெட் அல்லது போர்டிங் பாஸ் படம் எடுங்கள்", speakInstead: "டைப் செய்வதற்குப் பதில் பேசுங்கள்", finishSpeaking: "பேசி முடி", save: "சேமி",

    forTitle: "நான் இவற்றைக் கவனிப்பேன்", thingOne: "1 விஷயம்", thingMany: "{n} விஷயங்கள்",
    forEmpty: "உங்கள் பெயர், அருகில் எல்லோருக்குமான அறிவிப்புகள். மேலும் பிடிக்க மேலே token, flight அல்லது இடத்தைச் சேர்க்கவும்.",
    chipName: "பெயர்", chipAlso: "மேலும்", chipAt: "இடம்",
    remove: "கேட்பதை நிறுத்து:",
    kind_token: "Token", kind_flight: "Flight", kind_train: "ரயில்", kind_pnr: "PNR", kind_passport: "பாஸ்போர்ட்",
    kind_seat: "இருக்கை", kind_gate: "Gate", kind_platform: "Platform", kind_counter: "Counter", kind_other: "விவரம்",

    heardTitle: "சுற்றி கேட்டவை", neverStored: "ஆடியோ சேமிக்கப்படாது",
    heardEmpty: "கேட்கக் கேட்க அறிவிப்புகளும் குரல்களும் இங்கே தெரியும்.",

    demoTitle: "டெமோ பாருங்கள்", noMic: "மைக் தேவையில்லை",
    demoDirect: "யாராவது என் பெயரைக் கூப்பிடுகிறார்கள்", demoDirectSub: "“Rahul, சாப்பாடு ரெடி”",
    demoBroad: "குழுவுக்கான அறிவிப்பு", demoBroadSub: "இரத்த மாதிரி வரிசை",
    demoNoisy: "சத்தமான கால், ஒரு விவரம் விடுபட்டது", demoNoisySub: "Token 46, bay தெளிவில்லை",

    alertDirect: "யாரோ உங்களைக் கூப்பிடுகிறார்கள்", alertIdentifier: "உங்கள் எண் அழைக்கப்பட்டது", alertBroad: "இது உங்களுக்கானது",
    alertStatus: "பயண அப்டேட்", alertUnclear: "ஒரு விவரம் தெளிவில்லை",
    showNumber: "எண்ணைக் காட்டு", hideNumber: "எண்ணை மறை", typeMissing: "விடுபட்ட விவரத்தை டைப் செய்யுங்கள்…",
    dismissAlert: "அலர்ட்டை நீக்கு", send: "அனுப்பு", resendPlaceholder: "அந்த விவரத்தை மட்டும் மீண்டும் அனுப்புங்கள்…",

    histKicker: "அதிர்ந்த அனைத்தும்", histTitle: "வரலாறு", histEmpty: "இன்னும் எதுவுமில்லை",
    histEmptySub: "அலர்ட்கள் இங்கே வரும், பிறகு மீண்டும் கேட்கலாம்.", replay: "அலர்ட்டை மீண்டும் இயக்கு",

    setKicker: "உங்கள் விருப்பப்படி", setTitle: "அமைப்புகள்", grpAlerts: "அலர்ட்கள்",
    alertLang: "மொழி", alertLangSub: "ஆட்டோ என்றால் நீங்கள் பேசும் மொழியே பயன்படும்", auto: "ஆட்டோ",
    vibration: "அதிர்வு", vibrationSub: "உங்களைப் பற்றியது என்றதும் அதிரும்",
    spoken: "குரல் அலர்ட்", spokenSub: "அலர்ட்களை இயர்பட்ஸில் படித்துச் சொல்லும்",
    speed: "வேகம் காட்டு", speedSub: "பேசியதிலிருந்து அதிர்வு வரை ஆகும் நேரம்",
    grpDisplay: "திரை", dark: "டார்க் மோடு", contrast: "ஹை கான்ட்ராஸ்ட்", contrastSub: "அடர் கருப்பு, வெள்ளை, மஞ்சள்",
    large: "பெரிய எழுத்து", grpAccess: "அணுகல்", pin: "அணுகல் PIN",
    connected: "இணைந்துள்ளது", notConnected: "இணையவில்லை", connectHint: "கேட்கத் தொடங்கினால் அல்லது டெமோ பார்த்தால் தொடங்கும்",
  },

  bn: {
    idle: "বন্ধ", live: "চালু", connecting: "যুক্ত হচ্ছে", ok: "ঠিক আছে",
    tabListen: "শোনো", tabHistory: "হিস্ট্রি", tabSettings: "সেটিংস",

    hello: "নমস্কার", headlineA: "যা আপনার জন্য,", headlineB: "আমি ধরে নেব।",
    orbIdle: "শুনতে অর্বে ট্যাপ করুন", orbLive: "আপনার জন্য শুনছি",
    orbIdleSub: "ব্যাকগ্রাউন্ডে চলে, কলের সময়েও।", orbLiveSub: "আপনার কথা হলেই ফোন কেঁপে উঠবে।",
    orbConnecting: "যুক্ত হচ্ছে…", startListening: "শোনা শুরু করুন", stopListening: "শোনা বন্ধ করুন",

    tellTitle: "আমি কী শুনব?", optional: "ঐচ্ছিক", understanding: "বুঝছি…",
    tellPlaceholder: "আপনার নাম, টোকেন বা ফ্লাইট নম্বর", speakingNow: "শুনছি… শেষ হলে ট্যাপ করুন",
    snapTicket: "টিকিট বা বোর্ডিং পাসের ছবি তুলুন", speakInstead: "টাইপের বদলে বলুন", finishSpeaking: "বলা শেষ করুন", save: "সেভ করুন",

    forTitle: "আমি এগুলো শুনব", thingOne: "1টি বিষয়", thingMany: "{n}টি বিষয়",
    forEmpty: "আপনার নাম, আর আশেপাশে সবার জন্য যা কিছু। আরও ধরতে উপরে token, flight বা জায়গা যোগ করুন।",
    chipName: "নাম", chipAlso: "আরও", chipAt: "জায়গা",
    remove: "শোনা বন্ধ করুন:",
    kind_token: "Token", kind_flight: "Flight", kind_train: "ট্রেন", kind_pnr: "PNR", kind_passport: "পাসপোর্ট",
    kind_seat: "সিট", kind_gate: "Gate", kind_platform: "Platform", kind_counter: "Counter", kind_other: "তথ্য",

    heardTitle: "আশেপাশে যা শোনা গেল", neverStored: "অডিও কখনও সেভ হয় না",
    heardEmpty: "শোনা গেলেই ঘোষণা আর কণ্ঠস্বর এখানে দেখা যাবে।",

    demoTitle: "ডেমো দেখুন", noMic: "মাইক লাগবে না",
    demoDirect: "কেউ আমার নাম ধরে ডাকছে", demoDirectSub: "“Rahul, খাবার তৈরি”",
    demoBroad: "দলের জন্য ঘোষণা", demoBroadSub: "রক্ত নেওয়ার লাইন",
    demoNoisy: "হইচইয়ের কল, একটা তথ্য বাদ", demoNoisySub: "Token 46, bay পরিষ্কার নয়",

    alertDirect: "কেউ আপনাকে ডাকছে", alertIdentifier: "আপনার নম্বর ডাকা হয়েছে", alertBroad: "এটা আপনার জন্য",
    alertStatus: "ভ্রমণের আপডেট", alertUnclear: "একটা তথ্য পরিষ্কার ছিল না",
    showNumber: "নম্বর দেখান", hideNumber: "নম্বর লুকান", typeMissing: "বাদ পড়া তথ্য লিখুন…",
    dismissAlert: "অ্যালার্ট সরান", send: "পাঠান", resendPlaceholder: "শুধু ওই তথ্যটা আবার পাঠান…",

    histKicker: "যা যা কেঁপেছে", histTitle: "হিস্ট্রি", histEmpty: "এখনও কিছু নেই",
    histEmptySub: "অ্যালার্ট এখানে জমা হয়, পরে আবার শুনতে পারবেন।", replay: "অ্যালার্ট আবার চালান",

    setKicker: "নিজের মতো করে নিন", setTitle: "সেটিংস", grpAlerts: "অ্যালার্ট",
    alertLang: "ভাষা", alertLangSub: "অটো হলে আপনি যে ভাষায় বলবেন সেটাই চলবে", auto: "অটো",
    vibration: "ভাইব্রেশন", vibrationSub: "আপনার কথা হলেই কেঁপে উঠবে",
    spoken: "বলে অ্যালার্ট", spokenSub: "অ্যালার্ট ইয়ারবাডে পড়ে শোনাবে",
    speed: "স্পিড দেখান", speedSub: "বলা থেকে কাঁপা পর্যন্ত সময়",
    grpDisplay: "ডিসপ্লে", dark: "ডার্ক মোড", contrast: "হাই কনট্রাস্ট", contrastSub: "গাঢ় কালো, সাদা আর হলুদ",
    large: "বড় লেখা", grpAccess: "অ্যাক্সেস", pin: "অ্যাক্সেস PIN",
    connected: "যুক্ত আছে", notConnected: "যুক্ত নেই", connectHint: "শোনা শুরু করলে বা ডেমো চালালে চালু হবে",
  },

  mr: {
    idle: "बंद", live: "सुरू", connecting: "जोडत आहे", ok: "ठीक आहे",
    tabListen: "ऐका", tabHistory: "हिस्ट्री", tabSettings: "सेटिंग",

    hello: "नमस्कार", headlineA: "जे तुमच्यासाठी असेल,", headlineB: "ते मी पकडेन.",
    orbIdle: "ऐकण्यासाठी ऑर्बवर टॅप करा", orbLive: "तुमच्यासाठी ऐकत आहे",
    orbIdleSub: "बॅकग्राउंडमध्ये चालतं, कॉलवरही.", orbLiveSub: "तुमच्याबद्दल असेल तेव्हा फोन लगेच वाजेल.",
    orbConnecting: "जोडत आहे…", startListening: "ऐकणं सुरू करा", stopListening: "ऐकणं थांबवा",

    tellTitle: "मी कशासाठी ऐकू?", optional: "ऐच्छिक", understanding: "समजून घेत आहे…",
    tellPlaceholder: "तुमचं नाव, टोकन किंवा फ्लाइट नंबर", speakingNow: "ऐकत आहे… झाल्यावर टॅप करा",
    snapTicket: "तिकीट किंवा बोर्डिंग पासचा फोटो काढा", speakInstead: "टाइप करण्याऐवजी बोला", finishSpeaking: "बोलणं संपवा", save: "सेव्ह करा",

    forTitle: "मी हे ऐकेन", thingOne: "1 गोष्ट", thingMany: "{n} गोष्टी",
    forEmpty: "तुमचं नाव आणि आजूबाजूच्या सगळ्यांसाठी जे काही असेल ते. आणखी पकडायला वर token, flight किंवा जागा जोडा.",
    chipName: "नाव", chipAlso: "आणखी", chipAt: "जागा",
    remove: "ऐकणं थांबवा:",
    kind_token: "Token", kind_flight: "Flight", kind_train: "ट्रेन", kind_pnr: "PNR", kind_passport: "पासपोर्ट",
    kind_seat: "सीट", kind_gate: "Gate", kind_platform: "Platform", kind_counter: "Counter", kind_other: "माहिती",

    heardTitle: "आजूबाजूला काय ऐकलं", neverStored: "ऑडिओ कधीच सेव्ह होत नाही",
    heardEmpty: "जसं ऐकू येईल तसं अनाउन्समेंट आणि आवाज इथे दिसतील.",

    demoTitle: "डेमो बघा", noMic: "माइक नको",
    demoDirect: "कोणीतरी माझं नाव घेतंय", demoDirectSub: "“Rahul, जेवण तयार आहे”",
    demoBroad: "ग्रुपसाठी अनाउन्समेंट", demoBroadSub: "रक्त तपासणीची रांग",
    demoNoisy: "गोंगाटातला कॉल, एक गोष्ट चुकली", demoNoisySub: "Token 46, bay नीट कळला नाही",

    alertDirect: "कोणीतरी तुम्हाला बोलावतंय", alertIdentifier: "तुमचा नंबर पुकारला गेला", alertBroad: "हे तुमच्यासाठी आहे",
    alertStatus: "प्रवासाची अपडेट", alertUnclear: "एक गोष्ट नीट कळली नाही",
    showNumber: "नंबर दाखवा", hideNumber: "नंबर लपवा", typeMissing: "राहिलेली गोष्ट लिहा…",
    dismissAlert: "अलर्ट काढा", send: "पाठवा", resendPlaceholder: "फक्त तीच गोष्ट पुन्हा पाठवा…",

    histKicker: "जे जे वाजलं", histTitle: "हिस्ट्री", histEmpty: "अजून काही नाही",
    histEmptySub: "अलर्ट इथे जमा होतात, नंतर पुन्हा ऐकता येतील.", replay: "अलर्ट पुन्हा चालवा",

    setKicker: "तुमच्या पद्धतीने", setTitle: "सेटिंग", grpAlerts: "अलर्ट",
    alertLang: "भाषा", alertLangSub: "ऑटोमध्ये तुम्ही ज्या भाषेत बोलाल तीच वापरली जाते", auto: "ऑटो",
    vibration: "व्हायब्रेशन", vibrationSub: "तुमच्याबद्दल असेल तेव्हा लगेच वाजेल",
    spoken: "बोलून अलर्ट", spokenSub: "अलर्ट इयरबड्समध्ये वाचून सांगेल",
    speed: "स्पीड दाखवा", speedSub: "बोलल्यापासून वाजेपर्यंतचा वेळ",
    grpDisplay: "डिस्प्ले", dark: "डार्क मोड", contrast: "हाय कॉन्ट्रास्ट", contrastSub: "गडद काळा, पांढरा आणि पिवळा",
    large: "मोठे अक्षर", grpAccess: "ॲक्सेस", pin: "ॲक्सेस PIN",
    connected: "जोडलेलं", notConnected: "जोडलेलं नाही", connectHint: "ऐकणं सुरू केल्यावर किंवा डेमो बघितल्यावर सुरू होईल",
  },
}
