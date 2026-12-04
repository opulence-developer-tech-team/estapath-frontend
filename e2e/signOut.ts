import { Page } from "@playwright/test";

// On phones Sign out sits in the account menu; on wider screens (and in the
// platform console) it is a button in the header. Waits for whichever shows.
export const clickSignOut = async (page: Page) => {
  const menu = page.getByRole("button", { name: "Account menu" }).filter({ visible: true });
  const signOut = page.getByRole("button", { name: "Sign out", exact: true }).filter({ visible: true });
  await menu.or(signOut).first().waitFor();
  if (await menu.count()) await menu.click();
  await signOut.click();
};
