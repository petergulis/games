export type Lang = "sk" | "en";

export const strings = {
  sk: {
    play: "Hrať",
    score: "Skóre",
    best: "Najviac",
    next: "Ďalej",
    home: "Domov",
    soundOn: "Zvuk zapnutý",
    soundOff: "Zvuk vypnutý",
    parentTitle: "Pre rodiča",
    parentHold: "Podrž koliesko",
    privacyTitle: "Súkromie",
    privacyBody:
      "Pop-it je hra len pre rodinu. Nemá reklamy, účty ani analytiku. Skóre, jazyk a zvuk ostávajú v tomto zariadení.",
    installTitle: "Na plochu iPhonu",
    installBody:
      "V Safari ťukni na Zdieľať a potom na Pridať na plochu. Hra z ikony má vlastné úložisko, takže skóre ostane aj po zatvorení.",
    close: "Zavrieť",
    langSk: "SK",
    langEn: "EN",
  },
  en: {
    play: "Play",
    score: "Score",
    best: "Best",
    next: "Next",
    home: "Home",
    soundOn: "Sound on",
    soundOff: "Sound off",
    parentTitle: "For a parent",
    parentHold: "Hold the gear",
    privacyTitle: "Privacy",
    privacyBody:
      "Pop-it is a family-only game. There are no ads, accounts, or analytics. Score, language, and sound stay on this device.",
    installTitle: "Add to the iPhone Home Screen",
    installBody:
      "In Safari tap Share, then Add to Home Screen. The home-screen icon keeps its own storage, so the score stays after closing.",
    close: "Close",
    langSk: "SK",
    langEn: "EN",
  },
} as const;

export type StringKey = keyof typeof strings.sk;

export function t(lang: Lang, key: StringKey): string {
  return strings[lang][key];
}

export function otherLang(lang: Lang): Lang {
  return lang === "sk" ? "en" : "sk";
}
