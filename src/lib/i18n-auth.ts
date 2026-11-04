/**
 * Copy for signing in with a mobile number and a PIN (migration 6000), in
 * English and Nepali. Merged into the app's string table in i18n.tsx, so
 * it's used the same way: t("authPinLabel").
 */
export const authStrings = {
  // ---- the sign-in / create-account screen ------------------------------
  authPhoneLabel: ["Mobile number", "मोबाइल नम्बर"],
  authPhoneSignUpHint: [
    "Hidden from others until you agree on a job.",
    "काम पक्का नभएसम्म अरूले देख्दैनन्।",
  ],
  authPhoneInvalid: [
    "Enter a 10-digit Nepali mobile number, like 98XXXXXXXX.",
    "98XXXXXXXX जस्तो १० अंकको नेपाली मोबाइल नम्बर लेख्नुहोस्।",
  ],
  authPhoneTaken: [
    "This number already has a Duleko account. Sign in instead.",
    "यो नम्बरमा पहिले नै डुलेको खाता छ। बरु लगइन गर्नुहोस्।",
  ],
  authPinLabel: ["PIN", "पिन"],
  authPinCreate: ["Choose a 4-digit PIN", "४ अंकको पिन बनाउनुहोस्"],
  authPinCreateHint: [
    "You'll sign in with your number and this PIN. Keep it to yourself.",
    "नम्बर र यही पिनले लगइन गर्नुहुनेछ। कसैलाई नभन्नुहोस्।",
  ],
  authPinConfirm: ["Enter the PIN again", "पिन फेरि हाल्नुहोस्"],
  authPinIncomplete: ["Enter every digit of the PIN.", "पिनका सबै अंक हाल्नुहोस्।"],
  authPinsDontMatch: ["The PINs don't match.", "पिन मिलेन।"],
  authPinWeak: [
    "That PIN is too easy to guess. Avoid ones like 1111 or 1234.",
    "यो पिन अनुमान गर्न धेरै सजिलो छ। 1111 वा 1234 जस्तो नराख्नुहोस्।",
  ],
  authPinShow: ["Show PIN", "पिन देखाउनुहोस्"],
  authPinHide: ["Hide PIN", "पिन लुकाउनुहोस्"],
  authPinDigit: ["PIN digit {n}", "पिनको अंक {n}"],
  authWrongPhoneOrPin: ["Wrong mobile number or PIN.", "गलत मोबाइल नम्बर वा पिन।"],
  authPinLocked: [
    "Too many wrong PINs. Try again in {minutes} minutes.",
    "धेरै पटक गलत पिन हालियो। {minutes} मिनेटपछि फेरि प्रयास गर्नुहोस्।",
  ],
  authPinOld: ["Enter your 6-digit PIN", "आफ्नो ६ अंकको पिन हाल्नुहोस्"],
  authPhoneOff: [
    "Mobile number sign-in isn't switched on yet. Use email or Google for now.",
    "मोबाइल नम्बरबाट लगइन अहिलेसम्म खुलेको छैन। अहिलेलाई इमेल वा Google प्रयोग गर्नुहोस्।",
  ],
  authUseEmail: ["Continue with email", "इमेलबाट जारी राख्नुहोस्"],
  authUsePhoneShort: ["Mobile number", "मोबाइल नम्बर"],
  authUseEmailShort: ["Email", "इमेल"],

  // ---- the screen's frame ----------------------------------------------
  authSignInTitle: ["Welcome back", "फेरि स्वागत छ"],
  authSignInBlurb: ["Sign in to your Duleko account.", "आफ्नो डुलेको खातामा लगइन गर्नुहोस्।"],
  authSignUpTitle: ["Create your account", "आफ्नो खाता खोल्नुहोस्"],
  authSignUpBlurb: ["It's free and takes about a minute.", "निःशुल्क छ, करिब एक मिनेट लाग्छ।"],
  authNewHere: ["New to Duleko?", "डुलेकोमा नयाँ हुनुहुन्छ?"],
  authCreateOne: ["Create an account", "खाता खोल्नुहोस्"],
  authHaveAccount: ["Already have an account?", "पहिले नै खाता छ?"],
  authMethodLabel: ["Continue with", "यसबाट जारी राख्नुहोस्"],
  authStepOf: ["Step {n} of 3", "चरण {n} / ३"],
  authStepEmail: ["Email", "इमेल"],
  authStepCode: ["Code", "कोड"],
  authStepPassword: ["Password", "पासवर्ड"],

  // ---- email: a 4-digit code, then a password (migration 8100) ----------
  authContinue: ["Continue", "जारी राख्नुहोस्"],
  authEmailCodeHint: [
    "We'll email you a 4-digit code to check it's yours.",
    "यो तपाईंकै हो भनी जाँच्न हामी ४ अंकको कोड इमेल गर्नेछौं।",
  ],
  authCodeTitle: ["Check your email", "आफ्नो इमेल हेर्नुहोस्"],
  authCodeBlurb: ["Enter the 4-digit code we sent to {email}", "{email} मा पठाएको ४ अंकको कोड हाल्नुहोस्"],
  authCodeSpam: ["Can't find it? Look in Spam too.", "भेटिएन? Spam मा पनि हेर्नुहोस्।"],
  authEmailInvalid: ["Enter a valid email address.", "सही इमेल ठेगाना लेख्नुहोस्।"],
  authEmailTaken: [
    "This email already has an account. Sign in instead.",
    "यो इमेलमा पहिले नै खाता छ। बरु लगइन गर्नुहोस्।",
  ],
  authNoAccount: ["No Duleko account uses this email.", "यो इमेलमा डुलेको खाता छैन।"],
  authCodeWrong: ["That code is wrong. {left} tries left.", "कोड मिलेन। अझै {left} पटक प्रयास गर्न सकिन्छ।"],
  authCodeExpired: [
    "That code no longer works. Ask for a new one.",
    "यो कोड अब चल्दैन। नयाँ कोड माग्नुहोस्।",
  ],
  authCodeLocked: [
    "Too many wrong codes for this email. Try again tomorrow.",
    "यो इमेलमा धेरै पटक गलत कोड हालियो। भोलि फेरि प्रयास गर्नुहोस्।",
  ],
  authCodeTooSoon: ["Wait {wait} seconds for another code.", "अर्को कोडका लागि {wait} सेकेन्ड पर्खनुहोस्।"],
  authCodeTooMany: [
    "Too many codes for this email. Try again in an hour.",
    "यो इमेलमा धेरै कोड पठाइयो। एक घण्टापछि फेरि प्रयास गर्नुहोस्।",
  ],
  authEmailBusy: [
    "Lots of people are joining right now. Try again in a few minutes.",
    "अहिले धेरै जना जोडिँदै हुनुहुन्छ। केही मिनेटपछि फेरि प्रयास गर्नुहोस्।",
  ],
  authEmailLimit: [
    "We can't send more emails today. Use your mobile number or Google instead.",
    "आज थप इमेल पठाउन सकिँदैन। बरु मोबाइल नम्बर वा Google प्रयोग गर्नुहोस्।",
  ],
  authEmailFailed: [
    "The email didn't go. Check the address and try again.",
    "इमेल गएन। ठेगाना जाँचेर फेरि प्रयास गर्नुहोस्।",
  ],
  authPasswordTitle: ["Create your password", "आफ्नो पासवर्ड बनाउनुहोस्"],
  authPasswordBlurb: [
    "Your email is verified. You'll sign in with it and this password.",
    "तपाईंको इमेल पुष्टि भयो। यही इमेल र पासवर्डले लगइन गर्नुहुनेछ।",
  ],
  authNewPasswordBlurb: ["Choose a new password for {email}", "{email} का लागि नयाँ पासवर्ड छान्नुहोस्"],
  authPasswordSave: ["Save and continue", "सेभ गरेर जारी राख्नुहोस्"],
  authAgreeShort: ["I'm 18 or older and agree to Duleko's rules.", "म १८ वर्ष वा माथिको हुँ र डुलेकोका नियममा सहमत छु।"],
  authRegistrationRules: ["Registration rules", "दर्ता नियम"],
  authUsePhone: ["Continue with mobile number", "मोबाइल नम्बरबाट जारी राख्नुहोस्"],

  // ---- back from Google in the Android app (google-sign-in.ts) ---------
  authGoogleCancelled: ["Google sign-in was cancelled.", "Google बाट लगइन रद्द भयो।"],
  authGoogleFailed: [
    "Google sign-in didn't finish. Please try again.",
    "Google बाट लगइन पूरा भएन। कृपया फेरि प्रयास गर्नुहोस्।",
  ],

  // ---- forgot PIN (8800): a code to your email, or ask the team ---------
  authForgotPin: ["Forgot PIN?", "पिन बिर्सनुभयो?"],
  authForgotPinTitle: ["Forgot your PIN?", "पिन बिर्सनुभयो?"],
  pinResetNumberBlurb: [
    "Enter the mobile number you sign in with. We'll show you how to set a new PIN.",
    "तपाईं लगइन गर्ने मोबाइल नम्बर हाल्नुहोस्। नयाँ पिन कसरी राख्ने भनी हामी देखाउनेछौं।",
  ],
  pinResetNoAccount: [
    "No Duleko account signs in with this number.",
    "यो नम्बरबाट लगइन हुने कुनै डुलेको खाता छैन।",
  ],
  pinResetEmailBlurb: [
    "This account has an email: {email}. We'll send a 4-digit code there, then you choose a new PIN.",
    "यो खातामा इमेल छ: {email}। हामी त्यहाँ ४ अंकको कोड पठाउनेछौं, त्यसपछि तपाईं नयाँ पिन छान्नुहोस्।",
  ],
  pinResetCodeBlurb: ["Enter the 4-digit code we sent to {email}.", "{email} मा पठाइएको ४ अंकको कोड हाल्नुहोस्।"],
  pinResetUseEmail: [
    "This account has an email. Use the code sent to it instead.",
    "यो खातामा इमेल छ। बरु त्यहाँ पठाइएको कोड प्रयोग गर्नुहोस्।",
  ],
  pinResetAskBlurb: [
    "The Duleko team will check these answers against the account for {phone}, usually within a day. You won't be asked for a PIN, and nobody will call you.",
    "डुलेको टोलीले यी जवाफहरू {phone} को खातासँग जाँच्नेछ, प्रायः एक दिनभित्र। तपाईंसँग पिन सोधिँदैन, र कसैले फोन गर्दैन।",
  ],
  pinResetAskName: ["Your name, as on your profile", "प्रोफाइलमा भएको तपाईंको नाम"],
  pinResetAskArea: ["Your area", "तपाईंको ठाउँ"],
  pinResetAskAreaHint: ["Municipality or district, e.g. Pokhara, Kaski", "नगरपालिका वा जिल्ला, जस्तै पोखरा, कास्की"],
  pinResetAskSkill: ["One skill on your profile", "प्रोफाइलमा भएको एउटा सीप"],
  pinResetAskSkillHint: ["e.g. Plumber, Driver, Cook", "जस्तै प्लम्बर, ड्राइभर, भान्से"],
  pinResetAskCoworker: ["Someone you worked with (optional)", "तपाईंसँग काम गरेको कोही (वैकल्पिक)"],
  pinResetAskCoworkerHint: ["Their name on Duleko. It helps the team be sure.", "डुलेकोमा उहाँको नाम। यसले टोलीलाई पक्का हुन मद्दत गर्छ।"],
  pinResetAskId: ["Photo of your ID", "तपाईंको परिचयपत्रको फोटो"],
  pinResetAskIdHint: [
    "This account passed an ID check. Send a photo of the same ID so the team can match it.",
    "यो खाताको परिचयपत्र जाँच भइसकेको छ। टोलीले मिलाउन सकोस् भनेर उही परिचयपत्रको फोटो पठाउनुहोस्।",
  ],
  pinResetAskSend: ["Send to the Duleko team", "डुलेको टोलीलाई पठाउनुहोस्"],
  pinResetFieldNeeded: ["Please fill this in.", "कृपया यो भर्नुहोस्।"],
  pinResetDetailsMissing: ["Please fill in your name, area and one skill.", "कृपया आफ्नो नाम, ठाउँ र एउटा सीप भर्नुहोस्।"],
  pinResetIdNeeded: ["Add a photo of your ID.", "आफ्नो परिचयपत्रको फोटो थप्नुहोस्।"],
  pinResetPhotoBad: [
    "That photo couldn't be read. Try a smaller JPG or PNG.",
    "त्यो फोटो पढ्न सकिएन। सानो JPG वा PNG प्रयोग गरेर हेर्नुहोस्।",
  ],
  pinResetTooMany: [
    "Too many requests for this number today. Please try again tomorrow.",
    "आज यो नम्बरका लागि धेरै अनुरोध भइसके। कृपया भोलि फेरि प्रयास गर्नुहोस्।",
  ],
  pinResetKeyGone: [
    "This request isn't on this phone any more. Please start again.",
    "यो अनुरोध अब यो फोनमा छैन। कृपया फेरि सुरु गर्नुहोस्।",
  ],
  pinResetNotReady: [
    "This reset can't be used any more. Please start again.",
    "यो रिसेट अब प्रयोग गर्न मिल्दैन। कृपया फेरि सुरु गर्नुहोस्।",
  ],
  pinResetPendingTitle: ["Sent to the Duleko team", "डुलेको टोलीलाई पठाइयो"],
  pinResetPendingBody: [
    "The team usually checks within a day. Come back on this phone and tap Forgot PIN? to see where it stands.",
    "टोलीले प्रायः एक दिनभित्र जाँच्छ। अवस्था हेर्न यही फोनमा फर्केर पिन बिर्सनुभयो? थिच्नुहोस्।",
  ],
  pinResetWaitingTitle: ["Approved", "स्वीकृत भयो"],
  pinResetWaitingBody: [
    "For your safety you can choose a new PIN in about {hours} hours, on this phone.",
    "तपाईंको सुरक्षाका लागि करिब {hours} घण्टापछि यही फोनबाट नयाँ पिन छान्न सक्नुहुन्छ।",
  ],
  pinResetRejectedTitle: ["Not approved", "स्वीकृत भएन"],
  pinResetWhyDetails: [
    "The answers didn't match the account. You can ask again.",
    "जवाफहरू खातासँग मिलेनन्। तपाईं फेरि अनुरोध गर्न सक्नुहुन्छ।",
  ],
  pinResetWhyIdMismatch: [
    "The ID photo didn't match the ID this account was checked with.",
    "परिचयपत्रको फोटो यो खाता जाँच गरिएको परिचयपत्रसँग मिलेन।",
  ],
  pinResetWhyIdMissing: [
    "The ID photo was missing or couldn't be read. Ask again with a clear photo.",
    "परिचयपत्रको फोटो थिएन वा पढ्न सकिएन। स्पष्ट फोटोसहित फेरि अनुरोध गर्नुहोस्।",
  ],
  pinResetWhySuspicious: [
    "The team couldn't be sure this request came from the account's owner.",
    "यो अनुरोध खाताधनीबाटै आएको हो भनी टोली पक्का हुन सकेन।",
  ],
  pinResetWhyOther: ["The team couldn't approve this request.", "टोलीले यो अनुरोध स्वीकृत गर्न सकेन।"],
  pinResetCancelledTitle: ["Cancelled", "रद्द भयो"],
  pinResetCancelledBody: [
    "The account's owner cancelled this request, or a newer one replaced it.",
    "खाताधनीले यो अनुरोध रद्द गर्नुभयो, वा नयाँ अनुरोधले यसको ठाउँ लियो।",
  ],
  pinResetOverTitle: ["This request has ended", "यो अनुरोध सकियो"],
  pinResetOverBody: [
    "It was already used, or its time ran out. Start again if you still need a new PIN.",
    "यो पहिले नै प्रयोग भयो, वा यसको समय सकियो। अझै नयाँ पिन चाहिन्छ भने फेरि सुरु गर्नुहोस्।",
  ],
  pinResetCheckAgain: ["Check again", "फेरि हेर्नुहोस्"],
  pinResetStartOver: ["Start again", "फेरि सुरु गर्नुहोस्"],
  pinResetNotThisNumber: ["Use a different number", "अर्को नम्बर प्रयोग गर्नुहोस्"],
  pinResetChooseBlurb: ["You're cleared. Choose your new 4-digit PIN.", "भयो। अब आफ्नो नयाँ ४ अंकको पिन छान्नुहोस्।"],
  pinResetSaveAndSignIn: ["Save PIN and sign in", "पिन राखेर लगइन गर्नुहोस्"],

  // ---- Settings: forgot the current PIN, or someone asked to reset it ----
  pinForgotCurrent: ["Forgot current PIN?", "हालको पिन बिर्सनुभयो?"],
  pinForgotCurrentPhoneOnly: [
    "Forgot it? Sign out, then tap Forgot PIN? on the sign-in screen to ask the Duleko team.",
    "बिर्सनुभयो? लगआउट गरेर लगइन स्क्रिनमा पिन बिर्सनुभयो? थिच्नुहोस् र डुलेको टोलीलाई अनुरोध गर्नुहोस्।",
  ],
  pinResetAlertPending: [
    "Someone asked the Duleko team to reset your PIN {when}.",
    "कसैले {when} डुलेको टोलीलाई तपाईंको पिन रिसेट गर्न अनुरोध गर्नुभयो।",
  ],
  pinResetAlertApproved: [
    "A PIN reset for your account was approved. It can be used from the phone that asked for it.",
    "तपाईंको खाताको पिन रिसेट स्वीकृत भयो। अनुरोध गर्ने फोनबाट यो प्रयोग गर्न सकिन्छ।",
  ],
  pinResetAlertHint: ["Not you? Cancel it and your PIN stays the same.", "तपाईं होइन? रद्द गर्नुहोस्, तपाईंको पिन जस्ताको तस्तै रहन्छ।"],
  pinResetAlertCancel: ["Cancel request", "अनुरोध रद्द गर्नुहोस्"],
  pinResetAlertCancelled: ["Request cancelled. Your PIN stays the same.", "अनुरोध रद्द भयो। तपाईंको पिन जस्ताको तस्तै रहन्छ।"],

  // ---- Staff: PIN resets (/staff/pins) -----------------------------------
  pinResetsTitle: ["PIN resets", "पिन रिसेट"],
  pinResetsSubtitle: ["Members who forgot their PIN", "पिन बिर्सेका सदस्यहरू"],
  staffToolPinResetsHint: ["Check a forgotten-PIN request and approve or reject it", "पिन बिर्सेको अनुरोध जाँचेर स्वीकृत वा अस्वीकृत गर्नुहोस्"],
  pinResetsViewWaiting: ["To check", "जाँच्न बाँकी"],
  pinResetsViewAll: ["All", "सबै"],
  pinResetsHow: [
    "Compare the answers with the account. If they match, approve: the member chooses a new PIN on the phone that asked, after 24 hours (at once for an account with no jobs, chats, calls or posts). The owner is alerted and can cancel until then. No call is needed.",
    "जवाफहरू खातासँग दाँज्नुहोस्। मिले स्वीकृत गर्नुहोस्: सदस्यले अनुरोध गर्ने फोनबाट २४ घण्टापछि नयाँ पिन छान्नुहुन्छ (काम, च्याट, कल वा पोस्ट नभएको खाता भए तुरुन्तै)। खाताधनीलाई सूचना जान्छ र त्यतिन्जेल रद्द गर्न सक्नुहुन्छ। फोन गर्नु पर्दैन।",
  ],
  pinResetsEmptyWaiting: ["No PIN resets to check. All clear.", "जाँच्न बाँकी पिन रिसेट छैन। सबै ठिक छ।"],
  pinResetsEmptyAll: ["No PIN resets yet.", "अहिलेसम्म कुनै पिन रिसेट छैन।"],
  pinResetsCountLine: ["{count} resets", "{count} रिसेट"],
  pinResetsTheyWrote: ["They wrote", "उहाँले लेख्नुभयो"],
  pinResetsAccountHas: ["The account has", "खातामा छ"],
  pinResetsName: ["Name", "नाम"],
  pinResetsArea: ["Area", "ठाउँ"],
  pinResetsSkill: ["Skill", "सीप"],
  pinResetsCoworker: ["Worked with", "सँग काम गरेको"],
  pinResetsJoined: ["Joined", "जोडिएको"],
  pinResetsLastSeen: ["Last seen", "पछिल्लो पटक देखिएको"],
  pinResetsJobs: ["Jobs", "काम"],
  pinResetsNone: ["none", "छैन"],
  pinResetsTheirId: ["ID photo sent now", "अहिले पठाइएको परिचयपत्र"],
  pinResetsCheckedId: ["ID from the account's ID check", "खाताको परिचयपत्र जाँचको परिचयपत्र"],
  pinResetsNoProfile: ["This account never made a profile.", "यो खाताले कहिल्यै प्रोफाइल बनाएन।"],
  pinResetsFlagMany: ["{count} requests for this number in 30 days", "३० दिनमा यो नम्बरका लागि {count} अनुरोध"],
  pinResetsFlagWrongPins: ["{count} wrong PINs since the last right one", "पछिल्लो सही पिनपछि {count} पटक गलत पिन"],
  pinResetsFlagBusy: ["Has jobs, chats, calls or posts: 24-hour wait", "काम, च्याट, कल वा पोस्ट छ: २४ घण्टा पर्खाइ"],
  pinResetsFlagEmpty: ["Empty account: usable at once if approved", "खाली खाता: स्वीकृत भए तुरुन्तै प्रयोग गर्न मिल्छ"],
  pinResetsApprove: ["Approve", "स्वीकृत गर्नुहोस्"],
  pinResetsReject: ["Reject", "अस्वीकृत गर्नुहोस्"],
  pinResetsRejectWhy: ["Why not?", "किन होइन?"],
  pinResetsReasonDetails: ["Answers don't match", "जवाफ मिलेन"],
  pinResetsReasonIdMismatch: ["ID doesn't match", "परिचयपत्र मिलेन"],
  pinResetsReasonIdMissing: ["ID missing or unclear", "परिचयपत्र छैन वा अस्पष्ट"],
  pinResetsReasonSuspicious: ["Looks suspicious", "शंकास्पद देखिन्छ"],
  pinResetsReasonOther: ["Other", "अन्य"],
  pinResetsViaEmail: ["Email code", "इमेल कोड"],
  pinResetsViaStaff: ["Asked the team", "टोलीलाई अनुरोध"],
  pinResetsStatusPending: ["To check", "जाँच्न बाँकी"],
  pinResetsStatusApproved: ["Approved", "स्वीकृत"],
  pinResetsStatusRejected: ["Rejected", "अस्वीकृत"],
  pinResetsStatusCancelled: ["Cancelled", "रद्द"],
  pinResetsStatusUsed: ["PIN changed", "पिन बदलियो"],
  pinResetsDecidedLine: ["{status} by {name} · {when}", "{name}द्वारा {status} · {when}"],
  pinResetsMember: ["Open profile", "प्रोफाइल खोल्नुहोस्"],
  errPinResetGone: ["This request is no longer open.", "यो अनुरोध अब खुला छैन।"],
  errPinResetDecided: ["Someone on the team already decided this one.", "टोलीका अरू कसैले यसको निर्णय गरिसक्नुभयो।"],
  errPinResetOwn: [
    "This is your own account. Someone else on the team must check it.",
    "यो तपाईंकै खाता हो। टोलीका अरू कसैले जाँच्नुपर्छ।",
  ],

  // ---- onboarding and settings -----------------------------------------
  onboardPhoneLocked: [
    "The number you sign in with. Hidden until you accept or confirm a job.",
    "तपाईं लगइन गर्ने नम्बर। काम स्वीकार वा पक्का नभएसम्म लुकाइन्छ।",
  ],
  changePin: ["Change PIN", "पिन बदल्नुहोस्"],
  changePinHint: ["You sign in with {phone} and your PIN.", "तपाईं {phone} र पिनले लगइन गर्नुहुन्छ।"],
  currentPin: ["Current PIN", "हालको पिन"],
  newPin: ["New PIN", "नयाँ पिन"],
  newPinAgain: ["New PIN again", "नयाँ पिन फेरि"],
  pinSameAsOld: ["Choose a PIN different from your current one.", "हालकोभन्दा फरक पिन छान्नुहोस्।"],
  pinChanged: ["PIN changed.", "पिन बदलियो।"],
  pinUpgradeHint: ["Your new PIN will have 4 digits.", "तपाईंको नयाँ पिन ४ अंकको हुनेछ।"],
  addPin: ["Add mobile number + PIN", "मोबाइल नम्बर + पिन थप्नुहोस्"],
  addPinHint: [
    "Another way to sign in: your number and a 4-digit PIN.",
    "लगइन गर्ने अर्को तरिका: तपाईंको नम्बर र ४ अंकको पिन।",
  ],
  pinAdded: [
    "Done. You can now sign in with your number and PIN too.",
    "भयो। अब तपाईं नम्बर र पिनले पनि लगइन गर्न सक्नुहुन्छ।",
  ],
  wrongPin: ["That PIN is wrong.", "त्यो पिन गलत छ।"],
  deleteAccountPinLabel: ["Enter your PIN to confirm", "पुष्टि गर्न आफ्नो पिन हाल्नुहोस्"],
} as const;
