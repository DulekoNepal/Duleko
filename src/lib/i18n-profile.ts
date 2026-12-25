/**
 * Copy for the redesigned Profile screen (your own profile: the header,
 * the section editors and the Settings tab), in English and Nepali.
 * Merged into the app's string table in i18n.tsx, so it's used the same
 * way: t("profileEditIntro").
 */
export const profileStrings = {
  // ---- header ----------------------------------------------------------
  profileJoined: ["Joined {date}", "{date}देखि सदस्य"],
  profileNoPlace: ["Location not set", "स्थान राखिएको छैन"],
  profileAvailOnTitle: ["Available for work", "काम गर्न उपलब्ध"],
  profileAvailOffTitle: ["Not taking work", "अहिले नयाँ काम लिइँदैन"],
  profileStaffMenu: ["Staff", "स्टाफ"],

  // ---- the Staff tab (staff only) ---------------------------------------
  profileTabStaff: ["Staff", "स्टाफ"],
  staffDashboard: ["Staff dashboard", "स्टाफ ड्यासबोर्ड"],
  staffSignedInAs: ["You're signed in as {role}", "तपाईं {role}को रूपमा लगइन हुनुहुन्छ"],
  staffWaitingTotal: ["{count} waiting", "{count} बाँकी"],
  staffAllClear: ["All clear", "केही बाँकी छैन"],
  staffNeedsAttention: ["Needs attention", "ध्यान दिनुपर्ने"],
  staffQueueKyc: ["ID checks", "परिचयपत्र जाँच"],
  staffQueueKycHint: ["IDs and certificates to check", "जाँच्नुपर्ने परिचयपत्र र प्रमाणपत्र"],
  staffQueueReports: ["Reports", "उजुरी"],
  staffQueueReportsHint: ["Open reports to review", "हेर्न बाँकी उजुरी"],
  staffQueueDeals: ["Disputed deals", "विवादित सम्झौता"],
  staffQueueDealsHint: ["A worker said no - settle it", "कामदारले होइन भन्नुभयो - टुङ्ग्याउनुहोस्"],
  staffQueueDealsWaiting: ["{count} more waiting for the worker", "थप {count} कामदारको जवाफ पर्खँदै"],
  staffAtAGlance: ["Last 30 days", "पछिल्ला ३० दिन"],
  staffAtAGlanceHint: ["Tap a number to see who and what is behind it.", "कसको र के भनेर हेर्न अङ्कमा थिच्नुहोस्।"],
  staffTools: ["Staff tools", "स्टाफ उपकरण"],
  staffToolModerationHint: ["Reports, suspensions and post moderation", "उजुरी, निलम्बन र पोस्ट व्यवस्थापन"],
  staffToolActivityHint: ["Every number, with the records behind it", "सबै अङ्क, तिनका विवरणसहित"],
  staffToolNoticesHint: ["Post a notice for every member", "सबै सदस्यका लागि सूचना राख्नुहोस्"],
  staffHello: ["Namaste, {name}", "नमस्ते, {name}"],
  staffWaitingLabel: ["waiting on staff", "स्टाफको काम बाँकी"],
  staffAllClearHint: ["Nothing is waiting on staff right now.", "अहिले स्टाफले गर्नुपर्ने केही बाँकी छैन।"],
  staffQueuePinsHint: ["Forgotten PINs to approve or reject", "स्वीकृत वा अस्वीकृत गर्नुपर्ने बिर्सिएका पिन"],
  staffQueueInvestorsHint: ["New interest to answer by email", "इमेलबाट जवाफ दिनुपर्ने नयाँ चासो"],
  staffDealsWaitingOnly: ["{count} deals waiting for the worker", "{count} सम्झौता कामदारको जवाफ पर्खँदै"],
  staffDealsWaitingOne: ["1 deal waiting for the worker", "१ सम्झौता कामदारको जवाफ पर्खँदै"],
  staffGroupMembers: ["Members", "सदस्य"],
  staffGroupMoney: ["Money & deals", "पैसा र सम्झौता"],
  staffGroupDuleko: ["Across Duleko", "डुलेकोभरि"],

  // ---- overview --------------------------------------------------------
  profileFinishTitle: ["Finish your profile", "आफ्नो प्रोफाइल पूरा गर्नुहोस्"],
  profileStepsLeft: ["{count} steps left", "{count} चरण बाँकी"],
  profileStepsLeftOne: ["1 step left", "१ चरण बाँकी"],
  profileContactDetails: ["Contact & details", "सम्पर्क र विवरण"],
  profilePhoneSeenBy: ["Who can see it: {who}", "कसले देख्न सक्छ: {who}"],
  profileReviewsEmptyHint: [
    "Reviews show up here after you finish a job.",
    "काम सकेपछि समीक्षा यहाँ देखिन्छन्।",
  ],
  profileAdd: ["Add", "थप्नुहोस्"],
  profileCertRemoveTitle: ["Remove this certificate?", "यो प्रमाणपत्र हटाउने हो?"],
  profileCertRemoveBody: [
    "“{title}” will no longer show on your profile.",
    "“{title}” अब तपाईंको प्रोफाइलमा देखिने छैन।",
  ],
  profileRemove: ["Remove", "हटाउनुहोस्"],

  // ---- editors ---------------------------------------------------------
  profileEditIntro: ["Edit intro", "परिचय सम्पादन"],
  profileEditDetails: ["Edit contact & details", "सम्पर्क र विवरण सम्पादन"],
  profileHeadlinePlaceholder: [
    "e.g. Electrician & solar installer",
    "जस्तै: इलेक्ट्रिसियन र सोलार जडानकर्ता",
  ],
  profileAboutPlaceholder: [
    "What work do you do, for how long, and what are you best at?",
    "तपाईं के काम गर्नुहुन्छ, कति वर्षदेखि गर्दै हुनुहुन्छ र कुन काममा सबैभन्दा सिपालु हुनुहुन्छ?",
  ],
  profileNameRequired: ["Enter your name.", "आफ्नो नाम लेख्नुहोस्।"],
  profileAgeRule: ["Enter an age from 18 to 100.", "१८ देखि १०० सम्मको उमेर लेख्नुहोस्।"],
  profileSectionPhones: ["Phone numbers", "फोन नम्बर"],
  profileSectionPersonal: ["About you", "तपाईंको बारेमा"],
  profileSkillsPickHint: [
    "Tap every kind of work you do.",
    "तपाईंले गर्ने हरेक कामको प्रकारमा थिच्नुहोस्।",
  ],
  profileRatesTitle: ["Your rates", "तपाईंको दर"],
  profileSkillsSelected: ["{count} selected", "{count} छानिएको"],
  profileCertNamePlaceholder: ["e.g. CTEVT Level 1 Plumber", "जस्तै: CTEVT लेभल १ प्लम्बर"],
  profileCertChoose: ["Choose a file", "फाइल छान्नुहोस्"],
  profileCertChange: ["Change file", "फाइल बदल्नुहोस्"],

  // ---- calendar --------------------------------------------------------
  profileBusyUpcoming: ["Next busy days", "आगामी व्यस्त दिन"],
  daysMarkedBusyOne: ["1 day marked busy", "१ दिन व्यस्त चिन्ह लगाइएको"],
  calendarJob: ["Job", "काम"],
  calendarJobConfirmed: ["Confirmed job", "पक्का भएको काम"],
  calendarDays: ["{count} days", "{count} दिन"],
  calendarTomorrow: ["Tomorrow", "भोलि"],
  calendarInDays: ["In {count} days", "{count} दिनपछि"],
  calendarMarkFree: ["Mark free again", "फेरि खाली बनाउनुहोस्"],
  calendarOpenJob: ["Open this job", "यो काम खोल्नुहोस्"],
  calendarMoreLater: ["{count} more busy days after these", "यसपछि थप {count} दिन व्यस्त"],
  calendarEmptyHint: [
    "Can't work on a day? Tap it on the calendar and people who want to hire you will see it as busy.",
    "कुनै दिन काम गर्न सक्नुहुन्न? क्यालेन्डरमा त्यो दिन थिच्नुहोस्, अनि काममा लगाउन खोज्नेहरूले त्यो दिन व्यस्त देख्नेछन्।",
  ],

  // ---- settings --------------------------------------------------------
  profileHelpAbout: ["Help & about", "सहायता र जानकारी"],
  settingsLookTitle: ["Look & language", "स्वरूप र भाषा"],
  settingsToday: ["Today is {date}", "आज {date}"],
  settingsSignedInAs: ["Signed in as", "लगइन भएको खाता"],
  settingsWayEmail: ["Email + password", "इमेल + पासवर्ड"],
  settingsWayGoogle: ["Google", "गुगल"],
  settingsWayPin: ["Mobile + PIN", "मोबाइल + पिन"],
  settingsPrivacyHint: ["Who sees you, and who can reach you", "तपाईंलाई कसले देख्छ र कसले सम्पर्क गर्न सक्छ"],
  profileAboutDulekoHint: [
    "Our story, safety, privacy and terms.",
    "हाम्रो कथा, सुरक्षा, गोपनीयता र सर्तहरू।",
  ],

  // ---- someone else's profile (/worker/...) -----------------------------
  workerPreviewNote: ["This is how others see your profile.", "अरूले तपाईंको प्रोफाइल यसरी देख्छन्।"],
  workerRemoveFriendBody: [
    "You'll no longer be friends with {name}. You can still chat.",
    "{name}सँग अब तपाईं साथी रहनुहुने छैन। कुराकानी भने गर्न सक्नुहुन्छ।",
  ],
} as const;
