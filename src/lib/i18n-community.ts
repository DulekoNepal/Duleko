/**
 * Copy for workers and hirers (8900): the "Show me as a worker" switch,
 * the one-time welcome questions and the Duleko community list - in
 * English and Nepali. Merged into the app's string table in i18n.tsx.
 */
export const communityStrings = {
  // ---- Settings switch -------------------------------------------------
  offersWorkTitle: ["Show me as a worker", "मलाई कामदारका रूपमा देखाउनुहोस्"],
  offersWorkOnHint: [
    "You appear in skill lists and search, and get new work near you.",
    "तपाईं सीपको सूची र खोजमा देखिनुहुन्छ अनि नजिकैको नयाँ कामको सूचना पाउनुहुन्छ।",
  ],
  offersWorkOffHint: [
    "Hiring only: you stay out of skill lists. Your skills stay on your profile.",
    "काम लगाउने मात्र: तपाईं सीपको सूचीमा देखिनुहुन्न। तपाईंका सीप प्रोफाइलमा रहन्छन्।",
  ],
  offersWorkOnSaved: ["You now appear as a worker", "तपाईं अब कामदारका रूपमा देखिनुहुन्छ"],
  offersWorkOffSaved: ["You're now listed as hiring only", "तपाईं अब काम लगाउने मात्र हुनुहुन्छ"],

  // ---- One-time welcome questions ----------------------------------------
  setupTitle: ["Two quick questions", "दुई छोटा प्रश्न"],
  setupBlurb: [
    "Pick what fits you. You can change both later in Settings.",
    "तपाईंलाई मिल्ने छान्नुहोस्। दुवै पछि सेटिङमा बदल्न सकिन्छ।",
  ],
  setupRoleQuestion: ["How will you use Duleko?", "तपाईं डुलेको कसरी प्रयोग गर्नुहुन्छ?"],
  setupRoleWorker: ["I offer work", "म काम गर्छु"],
  setupRoleWorkerHint: [
    "People looking for your skills can find and call you.",
    "तपाईंको सीप खोज्नेहरूले तपाईंलाई भेटेर फोन गर्न सक्छन्।",
  ],
  setupRoleHiring: ["I'm hiring", "म काम लगाउँछु"],
  setupRoleHiringHint: [
    "You find workers. You won't appear in skill lists.",
    "तपाईं कामदार खोज्नुहुन्छ। तपाईं सीपको सूचीमा देखिनुहुन्न।",
  ],
  setupCallQuestion: ["Who should be able to call you?", "तपाईंलाई कसले फोन गर्न पाउने?"],
  setupPickBoth: ["Pick an answer to both questions", "दुवै प्रश्नको उत्तर छान्नुहोस्"],
  setupNoSkills: [
    "You have no skills yet. Add them in Profile after this so people can find you.",
    "तपाईंको सीप अझै छैन। मानिसहरूले भेट्न सकून् भनेर यसपछि प्रोफाइलमा सीप थप्नुहोस्।",
  ],
  setupSaved: ["Saved. You can change this in Settings.", "सुरक्षित भयो। यो सेटिङमा बदल्न सकिन्छ।"],

  // ---- Duleko community ----------------------------------------------------
  navCommunity: ["Community", "समुदाय"],
  communityTitle: ["Duleko community", "डुलेको समुदाय"],
  communityBlurb: [
    "Everyone on Duleko, hiring and working. Find people you know and add them as friends.",
    "डुलेकोमा भएका सबै, काम लगाउने र काम गर्ने। चिनेका मानिस भेटेर साथी बनाउनुहोस्।",
  ],
  communityHomeHint: ["Find people and make friends", "मानिस भेट्नुहोस् र साथी बनाउनुहोस्"],
  communitySearch: ["Search by name", "नामबाट खोज्नुहोस्"],
  communityAll: ["Everyone", "सबैजना"],
  communityWorkers: ["Working", "काम गर्ने"],
  communityHiring: ["Hiring", "काम लगाउने"],
  communityEmpty: ["No one found", "कोही भेटिएन"],
  communityEmptyHint: ["Try another name or place.", "अर्को नाम वा ठाउँ हालेर हेर्नुहोस्।"],
  communityMembersOnly: [
    "Log in to see the people on Duleko.",
    "डुलेकोमा भएका मानिस हेर्न लगइन गर्नुहोस्।",
  ],
  communityFriend: ["Friend", "साथी"],
} as const;
