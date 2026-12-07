import path from "node:path";
import { expect, test } from "@playwright/test";

// a directory with a.jpg, b.jpg and c.jpg
const summer = path.join(import.meta.dirname, "../fixtures/summer");

test("the admin uploads a folder and finds its photos inside", async ({
  page,
}) => {
  await page.goto("/admin");
  // no session yet: the app sends whoever comes to the login page
  await expect(page).toHaveURL("/login");
  await page.getByLabel("Admin password").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page).toHaveURL("/admin");
  await expect(page.getByText("No folders yet")).toBeVisible();

  // what dropping the directory on the page does
  await page.locator("input[type=file]").setInputFiles(summer);

  // the card is named after the directory, and once the upload is over its
  // count reads "3 photos" and nothing else
  const card = page.getByRole("link", { name: /summer/ });
  await expect(card.getByText("3 photos", { exact: true })).toBeVisible();

  await card.click();
  await expect(page.getByRole("textbox", { name: "Folder name" })).toHaveValue(
    "summer",
  );
  for (const name of ["a.jpg", "b.jpg", "c.jpg"]) {
    const photo = page.getByRole("img", { name });
    await expect(photo).toBeVisible();
    // the thumbnail really arrived from the storage, not just its frame
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
});
