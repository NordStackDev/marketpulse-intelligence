import { language } from "./language";

const cars = (n: string, one: boolean) => `${n} ${one ? "car" : "cars"}`;
const biler = (n: string, one: boolean) => `${n} ${one ? "bil" : "biler"}`;

/** Whole sentences per language, because word order differs too much to translate in pieces. */
const copy = {
  en: {
    description: "Estimate how many cars of each type you need next season.",
    airport: "Airport",
    city: { CPH: "Copenhagen", BLL: "Billund" },
    month: "Plan for",
    input: "Your fleet",
    inputHelp: "Saved only in this browser. Nothing is sent to our server.",
    type: "Car type",
    now: "Cars today",
    rented: (month: string) => `Rented on a normal day in ${month}`,
    target: "Share you want rented out",
    growth: "Market growth",
    growthHelp: "Starts at the official figures. Change it if you know better.",
    reset: "Use official figures",
    result: "Cars you need",
    resultHelp: (month: string, target: string) =>
      `${month}, with ${target} of the fleet rented out`,
    range: "Low to high",
    need: "Need",
    action: "Compared with today",
    more: (n: string, one: boolean) => `Get ${cars(n, one)} more`,
    fewer: (n: string, one: boolean) => `${cars(n, one)} to spare`,
    same: "Keep as is",
    total: "Total",
    empty: "Fill in how many cars were rented out to see your plan.",
    full: (names: string) =>
      `${names}: everything was rented out, so you may have turned customers away. The real need can be higher.`,
    basis: (low: string, high: string) =>
      `Low and high use the official year-on-year changes, from ${low} to ${high}, for airport passengers and overnight guests. They count travellers, not rentals.`,
    noBasis: "Official growth figures are unavailable, so the plan assumes no growth.",
    custom: "The expected number uses your own growth.",
    year: "Through the year",
    yearHelp: "Total cars if your rentals follow overnight guests in the region",
    gap: (peak: string, peakCars: string, low: string, lowCars: string) =>
      `You need about ${peakCars} cars in ${peak}, but only about ${lowCars} in ${low}. Consider short leases for the difference.`,
    today: "Cars today",
    cars: "Cars",
    market: "What other rental companies own",
    marketHelp: (year: number, total: string) =>
      `${total} rental cars with a known weight, registered in Denmark on 1 January ${year}`,
    was: (share: string, year: number) => `${share} in ${year}`,
    bands: {
      small: "Small, up to 1,000 kg",
      medium: "Medium, 1,001–1,300 kg",
      large: "Large, 1,301–1,700 kg",
      heavy: "Heavy, over 1,700 kg",
    },
    marketNote:
      "This shows what companies own, not what customers ask for. Electric cars weigh more than petrol cars of the same size.",
    source: "Source",
    unavailable: "Market figures are unavailable right now.",
    marketMissing: "The rental car register is unavailable on this API.",
  },
  da: {
    description: "Se, hvor mange biler af hver type I skal bruge til næste sæson.",
    airport: "Lufthavn",
    city: { CPH: "København", BLL: "Billund" },
    month: "Planlæg for",
    input: "Jeres flåde",
    inputHelp: "Gemmes kun i denne browser. Intet sendes til vores server.",
    type: "Biltype",
    now: "Biler i dag",
    rented: (month: string) => `Udlejet på en normal dag i ${month}`,
    target: "Så stor en del vil I have udlejet",
    growth: "Vækst i markedet",
    growthHelp: "Starter med de officielle tal. Ret den, hvis I ved bedre.",
    reset: "Brug officielle tal",
    result: "Så mange biler skal I bruge",
    resultHelp: (month: string, target: string) => `${month}, hvor ${target} af flåden er udlejet`,
    range: "Lavt til højt",
    need: "Behov",
    action: "I forhold til i dag",
    more: (n: string, one: boolean) => `Skaf ${biler(n, one)} mere`,
    fewer: (n: string, one: boolean) => `${biler(n, one)} i overskud`,
    same: "Behold antallet",
    total: "I alt",
    empty: "Udfyld, hvor mange biler der var udlejet, for at se jeres plan.",
    full: (names: string) =>
      `${names}: alt var udlejet, så I kan have sagt nej til kunder. Det reelle behov kan være højere.`,
    basis: (low: string, high: string) =>
      `Lavt og højt bruger de officielle ændringer fra året før, fra ${low} til ${high}, for flypassagerer og overnattende gæster. De tæller rejsende, ikke udlejninger.`,
    noBasis: "De officielle væksttal mangler, så planen regner uden vækst.",
    custom: "Det forventede antal bruger jeres egen vækst.",
    year: "Hen over året",
    yearHelp: "Biler i alt, hvis jeres udlejning følger overnattende gæster i regionen",
    gap: (peak: string, peakCars: string, low: string, lowCars: string) =>
      `I skal bruge ca. ${peakCars} biler i ${peak}, men kun ca. ${lowCars} i ${low}. Overvej korte leasingaftaler til forskellen.`,
    today: "Biler i dag",
    cars: "Biler",
    market: "Hvad andre udlejere har",
    marketHelp: (year: number, total: string) =>
      `${total} udlejningsbiler med kendt vægt, registreret i Danmark 1. januar ${year}`,
    was: (share: string, year: number) => `${share} i ${year}`,
    bands: {
      small: "Små, op til 1.000 kg",
      medium: "Mellem, 1.001–1.300 kg",
      large: "Store, 1.301–1.700 kg",
      heavy: "Tunge, over 1.700 kg",
    },
    marketNote:
      "Tallene viser, hvad udlejerne har, ikke hvad kunderne efterspørger. Elbiler vejer mere end benzinbiler i samme størrelse.",
    source: "Kilde",
    unavailable: "Markedstallene er ikke tilgængelige lige nu.",
    marketMissing: "Tal for udlejningsbiler findes ikke på denne API endnu.",
  },
};
export const fleetCopy = () => copy[language()];
