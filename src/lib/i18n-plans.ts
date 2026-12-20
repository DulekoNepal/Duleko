/**
 * Copy for worker plans (9000) - the Plans page, paying for a plan, the
 * plan badge, the featured row on Home, calls-left reminders and the
 * staff Plans screen - in English and Nepali. Merged into the app's
 * string table in i18n.tsx.
 */
export const planStrings = {
  // ---- Names and the plan table -----------------------------------------
  plansTitle: ["Plans", "प्लान"],
  plansSubtitle: ["For workers. Hiring on Duleko is always free.", "कामदारका लागि। डुलेकोमा काम लगाउन सधैँ निःशुल्क।"],
  planFree: ["Free", "निःशुल्क"],
  planStandard: ["Standard", "स्ट्यान्डर्ड"],
  planPremium: ["Premium", "प्रिमियम"],
  planPriceYear: ["{price} a year", "वर्षको {price}"],
  planPriceFree: ["Rs 0", "रु ०"],
  planCallsYear: ["{count} direct calls a year", "वर्षमा {count} सिधा कल"],
  planCallsUnlimited: ["Unlimited direct calls", "असीमित सिधा कल"],
  planFeatureListing: ["Profile and service listings", "प्रोफाइल र सेवाको सूची"],
  planFeatureBadge: ["Plan badge on your profile and cards", "प्रोफाइल र कार्डमा प्लानको ब्याज"],
  planFeaturePriority: ["Listed first in search and skill lists", "खोज र सीपको सूचीमा सबैभन्दा माथि"],
  planFeatureFeatured: ["Featured on Duleko's Home page", "डुलेकोको होम पेजमा विशेष रूपमा देखिने"],
  planCurrent: ["Your plan", "तपाईंको प्लान"],
  planWhatIsCall: [
    "A direct call is each different person who taps Call on you, counted once a plan year. Calls from friends, from people you have a job with, and calls while you're hiring don't count. When your calls are used up, new callers see Request instead; people who already called can still call you.",
    "सिधा कल भनेको तपाईंलाई कल थिच्ने हरेक फरक व्यक्ति हो, प्लान वर्षमा एक पटक गनिन्छ। साथी, तपाईंसँग काम भएका मानिस र काम लगाउँदा आएका कल गनिँदैनन्। कल सकिएपछि नयाँ मानिसले कलको सट्टा अनुरोध देख्नुहुन्छ; पहिले कल गरिसक्नुभएकाले भने कल गर्न सक्नुहुन्छ।",
  ],

  // ---- Your plan ----------------------------------------------------------
  planYoursTitle: ["Your plan", "तपाईंको प्लान"],
  planUntil: ["Until {date}", "{date} सम्म"],
  planFreeForever: ["No end date", "म्याद छैन"],
  planNextPaid: ["Next year paid: {plan} from {date}", "अर्को वर्ष तिरिसकियो: {date} देखि {plan}"],
  planLastEnded: ["Your {plan} plan ended on {date}.", "तपाईंको {plan} प्लान {date} मा सकियो।"],
  planCallsUsed: ["{used} of {limit} direct calls used", "{limit} मध्ये {used} सिधा कल प्रयोग भयो"],
  planCallsUsedUnlimited: ["{used} people called you this plan year", "यो प्लान वर्षमा {used} जनाले कल गर्नुभयो"],
  planCallsBonus: ["Includes {count} extra from invites", "निम्तोबाट थप {count} समेत"],
  planCallsSinceFree: ["Counted over the last 12 months", "पछिल्लो १२ महिनाको गन्ती"],
  planCallsSince: ["Counted since {date}", "{date} देखिको गन्ती"],
  planCallsOut: [
    "Your direct calls are used up. New callers see Request instead of Call.",
    "तपाईंका सिधा कल सकिए। नयाँ मानिसले कलको सट्टा अनुरोध देख्नुहुन्छ।",
  ],
  planHiringNote: [
    "You're listed as hiring only, so no plan is needed: hiring on Duleko is free. Turn on \"Show me as a worker\" in Settings to appear in skill lists.",
    "तपाईं काम लगाउने मात्र हुनुहुन्छ, त्यसैले प्लान चाहिँदैन: डुलेकोमा काम लगाउन निःशुल्क छ। सीपको सूचीमा देखिन सेटिङमा \"मलाई कामदारका रूपमा देखाउनुहोस्\" खोल्नुहोस्।",
  ],
  planLoadFailed: ["Couldn't load your plan.", "तपाईंको प्लान खुलेन।"],
  planGuestCta: ["Log in to choose a plan", "प्लान छान्न लगइन गर्नुहोस्"],

  // ---- Choosing and paying ----------------------------------------------
  planChoose: ["Choose {plan}", "{plan} छान्नुहोस्"],
  planRenew: ["Add a year of {plan}", "{plan} एक वर्ष थप्नुहोस्"],
  planPayTitle: ["Pay for {plan}", "{plan} का लागि तिर्नुहोस्"],
  planRenewNote: [
    "You're on {plan} until {date}. Paying again adds one more year after that.",
    "तपाईं {date} सम्म {plan} मा हुनुहुन्छ। फेरि तिर्दा त्यसपछि थप एक वर्ष जोडिन्छ।",
  ],
  planSwitchNote: [
    "Your {plan} plan ends when this one starts.",
    "यो सुरु भएपछि तपाईंको {plan} प्लान सकिन्छ।",
  ],
  // The three steps: scan Duleko's official QR and pay, the screenshot, send.
  planStepScan: ["Scan Duleko's QR and pay {price}", "डुलेकोको QR स्क्यान गरेर {price} तिर्नुहोस्"],
  planStepScanHint: [
    "Paying from this phone? Save the QR, then pick it from your gallery in eSewa, Khalti or your bank app.",
    "यही फोनबाट तिर्दै हुनुहुन्छ? QR सेभ गर्नुहोस्, अनि eSewa, Khalti वा बैंकको एपमा ग्यालरीबाट छान्नुहोस्।",
  ],
  planPayWith: ["Pay with", "यसबाट तिर्नुहोस्"],
  planQrAlt: ["Duleko's payment QR code, {name}", "डुलेकोको भुक्तानी QR कोड, {name}"],
  planSaveQr: ["Save QR", "QR सेभ गर्नुहोस्"],
  planStepProof: ["Add the payment screenshot", "भुक्तानीको स्क्रिनसट थप्नुहोस्"],
  planStepSend: ["Send it to the Duleko team", "डुलेको टोलीलाई पठाउनुहोस्"],
  planStepSendHint: [
    "The team checks that the money arrived, then starts your {plan} plan for one year. You'll get an alert.",
    "टोलीले पैसा आएको जाँच गर्छ, अनि तपाईंको {plan} प्लान एक वर्षका लागि सुरु गर्छ। तपाईंलाई सूचना आउनेछ।",
  ],
  planQrSoonTitle: ["Duleko's official QR code will be available soon", "डुलेकोको आधिकारिक QR कोड चाँडै उपलब्ध हुनेछ"],
  planQrSoonText: [
    "You'll be able to pay for {plan} here as soon as it's up.",
    "यो आएपछि तपाईं यहीँबाट {plan} को पैसा तिर्न सक्नुहुनेछ।",
  ],
  planSentTitle: ["Payment sent", "भुक्तानी पठाइयो"],
  planSentHeading: ["The Duleko team is checking it", "डुलेको टोलीले जाँच गर्दैछ"],
  planSentText: [
    "Your {plan} plan starts as soon as they confirm the payment, and you'll get an alert. You can follow it on this page.",
    "भुक्तानी पुष्टि हुनेबित्तिकै तपाईंको {plan} प्लान सुरु हुन्छ, र तपाईंलाई सूचना आउनेछ। यही पेजमा हेर्न सक्नुहुन्छ।",
  ],
  planCash: ["Cash to the Duleko team", "डुलेको टोलीलाई नगद"],
  planReference: ["Transaction ID", "कारोबार नम्बर"],
  planReferenceHint: ["From the bank or wallet receipt", "बैंक वा वालेटको रसिदबाट"],
  planScreenshot: ["Payment screenshot", "भुक्तानीको स्क्रिनसट"],
  planAddScreenshot: ["Add screenshot", "स्क्रिनसट थप्नुहोस्"],
  planChangeScreenshot: ["Change", "बदल्नुहोस्"],
  planScreenshotNeeded: ["Add a screenshot of the payment.", "भुक्तानीको स्क्रिनसट थप्नुहोस्।"],
  planSend: ["Send payment", "भुक्तानी पठाउनुहोस्"],
  planAmount: ["Amount", "रकम"],

  // ---- Payment states -----------------------------------------------------
  planWaitingTitle: ["Payment being checked", "भुक्तानी जाँच हुँदैछ"],
  planWaitingText: [
    "{amount} for {plan}, sent {when}. Your plan starts once Duleko confirms it.",
    "{plan} का लागि {amount}, {when} पठाइएको। डुलेकोले पुष्टि गरेपछि तपाईंको प्लान सुरु हुन्छ।",
  ],
  planWithdraw: ["Take back", "फिर्ता लिनुहोस्"],
  planWithdrawn: ["Payment taken back", "भुक्तानी फिर्ता लिइयो"],
  planConfirmedTitle: ["Payment confirmed", "भुक्तानी पुष्टि भयो"],
  planConfirmedText: [
    "Duleko received your {amount}. Your {plan} plan runs until {date}. Thank you!",
    "डुलेकोले तपाईंको {amount} पायो। तपाईंको {plan} प्लान {date} सम्म चल्छ। धन्यवाद!",
  ],
  planRejectedTitle: ["Payment not found", "भुक्तानी भेटिएन"],
  planRejectedText: [
    "Duleko couldn't find your payment of {amount}.",
    "डुलेकोले तपाईंको {amount} भुक्तानी भेट्टाउन सकेन।",
  ],
  planPaymentsTitle: ["Your plan payments", "तपाईंका प्लान भुक्तानी"],
  planPaymentLine: ["{plan} · {amount}", "{plan} · {amount}"],
  planStatusReported: ["Being checked", "जाँच हुँदैछ"],
  planStatusConfirmed: ["Confirmed", "पुष्टि भयो"],
  planStatusRejected: ["Not found", "भेटिएन"],
  errPlanWaiting: ["You already have a payment being checked.", "तपाईंको एउटा भुक्तानी जाँच हुँदैछ।"],
  errPlanNotForSale: ["That plan can't be bought.", "यो प्लान किन्न मिल्दैन।"],

  // ---- Reminders and shortcuts -----------------------------------------
  planNudgeOut: ["Your direct calls for this year are used up", "यो वर्षका तपाईंका सिधा कल सकिए"],
  planNudgeLow: ["{count} direct calls left this year", "यो वर्ष {count} सिधा कल बाँकी"],
  planNudgeOne: ["1 direct call left this year", "यो वर्ष १ सिधा कल बाँकी"],
  planNudgeHint: ["See plans", "प्लान हेर्नुहोस्"],
  planShortcut: ["Your plan", "तपाईंको प्लान"],
  planShortcutHint: ["{plan} · {calls}", "{plan} · {calls}"],
  planCallsLeftShort: ["{count} calls left", "{count} कल बाँकी"],
  planCallsLeftOne: ["1 call left", "१ कल बाँकी"],
  planCallsUnlimitedShort: ["unlimited calls", "असीमित कल"],
  plansGroupTitle: ["Duleko plan", "डुलेको प्लान"],

  // ---- Home: featured workers --------------------------------------------
  homeFeaturedTitle: ["Featured workers", "विशेष कामदार"],
  homeFeaturedHint: ["Premium members", "प्रिमियम सदस्य"],

  // ---- Staff --------------------------------------------------------------
  staffPlansTitle: ["Plans and payments", "प्लान र भुक्तानी"],
  staffPlansSubtitle: ["Check plan payments and change plans", "प्लान भुक्तानी जाँच्नुहोस् र प्लान बदल्नुहोस्"],
  staffPlansShortcutHint: ["Payments to check, Duleko's accounts, paid members.", "जाँच्नुपर्ने भुक्तानी, डुलेकोका खाता, प्लान भएका सदस्य।"],
  staffPlanWaiting: ["To check", "जाँच्न बाँकी"],
  staffPlanStandardCount: ["On Standard", "स्ट्यान्डर्डमा"],
  staffPlanPremiumCount: ["On Premium", "प्रिमियममा"],
  staffPlanReceived: ["Received", "प्राप्त"],
  staffPlanToCheck: ["Plan payments to check", "जाँच्नुपर्ने प्लान भुक्तानी"],
  staffPlanToCheckHint: [
    "Check each payment arrived in Duleko's account, then confirm it. Confirming starts the plan for one year.",
    "हरेक भुक्तानी डुलेकोको खातामा आयो कि जाँचेर पुष्टि गर्नुहोस्। पुष्टि गर्नेबित्तिकै प्लान एक वर्षका लागि सुरु हुन्छ।",
  ],
  staffPlanToCheckEmpty: ["Nothing to check.", "जाँच्नुपर्ने केही छैन।"],
  staffPlanFor: ["For {plan}", "{plan} का लागि"],
  staffPlanSwitchTitle: ["Change a member's plan", "सदस्यको प्लान बदल्नुहोस्"],
  staffPlanSwitchHint: [
    "For someone who paid in cash or another way. A paid plan runs for one year from today; the same plan again adds a year. Free ends their plan now.",
    "नगद वा अर्को तरिकाले तिर्नेका लागि। प्लान आजदेखि एक वर्ष चल्छ; उही प्लान फेरि दिँदा एक वर्ष थपिन्छ। निःशुल्क रोज्दा प्लान अहिले नै सकिन्छ।",
  ],
  staffPlanSearch: ["Search members by name", "नामबाट सदस्य खोज्नुहोस्"],
  staffPlanNoMatch: ["No one found.", "कोही भेटिएन।"],
  staffPlanSetTo: ["Plan", "प्लान"],
  staffPlanNote: ["Note", "टिप्पणी"],
  staffPlanSave: ["Change plan", "प्लान बदल्नुहोस्"],
  staffPlanSaved: ["{name} is now on {plan}", "{name} अब {plan} मा हुनुहुन्छ"],
  staffPlanNow: ["Now on {plan}", "अहिले {plan} मा"],
  staffPlanMembersTitle: ["On a paid plan", "प्लान भएका सदस्य"],
  staffPlanMembersEmpty: ["No one is on a paid plan yet.", "अहिलेसम्म कसैको प्लान छैन।"],
  staffPlanEnds: ["Ends {date}", "{date} मा सकिन्छ"],
  staffPlanSourcePayment: ["Paid", "तिरेर"],
  staffPlanSourceStaff: ["Set by staff", "स्टाफले दिएको"],
  staffOldFeesTitle: ["Old fee payments to check", "जाँच्न बाँकी पुराना शुल्क भुक्तानी"],
  staffOldFeesHint: [
    "Duleko's fee has ended. These were sent before it did: confirm the ones that arrived (and refund them if you need to), or reject them.",
    "डुलेकोको शुल्क बन्द भइसक्यो। यी त्योभन्दा अघि पठाइएका हुन्: आएका भुक्तानी पुष्टि गर्नुहोस् (चाहिए फिर्ता दिनुहोस्), नत्र अस्वीकार गर्नुहोस्।",
  ],
  staffQueuePlanPayments: ["Plan payments", "प्लान भुक्तानी"],
  staffQueuePlanPaymentsHint: ["Sent, waiting to be confirmed", "पठाइएका, पुष्टि गर्न बाँकी"],
  staffPaidPlans: ["Paid plans", "प्लान भएका"],
} as const;
