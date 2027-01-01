import { SetupStep } from "@/utils/enum";

// Setting up a new company (doc 19 §A2).
export const setupContent = {
  loading: "Loading your setup…",
  step: (at: number, of: number) => `Step ${at} of ${of}. Saved as you go.`,
  lookAround: "Look around first",
  save: "Save and go on",
  finish: "Save and finish",
  saveMany: (words: string) => `${words} and go on`,
  alreadySaved: "This step is already saved. Here is the next one.",
  priceDoubt: "Not sure of a price? Use the one you'd quote today. You can change it until the plot is sold.",
  planExample: (price: string, deposit: string, count: number, each: string) => `On ${price}: ${deposit} first, then ${count} of ${each}`,
  about: (amount: string) => `about ${amount}`,
  ready: (estate: string) => `${estate} is ready`,
  readyDescription: "Its plots and a payment plan are saved. You can change them under Estates at any time.",
  nextTitle: "Now record what you have sold",
  nextDescription: "Collections, receipts and reminders all start from a buyer's first payment.",
  haveSheet: "I have a sheet of buyers",
  addBuyer: "Add a buyer",
  recordSale: "Record the sale",
  recordPayment: "Record the payment",
  forBuyer: (name: string) => `For ${name}`,
  anotherEstate: "Add another estate",
  goHome: "Go to Home",
};

export const SETUP_STEP_WORDS: Record<SetupStep.Estate | SetupStep.Units | SetupStep.Plan, { title: string; description: string }> = {
  [SetupStep.Estate]: { title: "Your first estate", description: "Plots, prices and buyers all belong to an estate." },
  [SetupStep.Units]: { title: "Its plots or houses", description: "A sale needs a plot with a price. Plots with the same size and price go in together." },
  [SetupStep.Plan]: { title: "One way to pay", description: "A sale uses it to work out what is due, and when." },
};
