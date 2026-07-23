import { Stagehand } from "@browserbasehq/stagehand";
import { z } from "zod";

async function main() {
  const query = process.argv.slice(2).join(" ") || "best electric toothbrushes";
  console.log(`Searching for product: ${query}`);
  
  const stagehand = new Stagehand({
    env: "BROWSERBASE",
    modelName: "google/gemini-2.5-flash", 
  });
  
  await stagehand.init();
  
  console.log("Navigating to search engine...");
  const page = stagehand.page || stagehand.context.pages()[0];
  await page.goto("https://duckduckgo.com");
  
  console.log("Entering search query...");
  await stagehand.act(`Type '${query}' into the search box and press Enter`);
  
  console.log("Extracting results...");
  const results = await stagehand.extract({
    instruction: "Extract the names of the websites, sellers, and URLs from the search results on the first page.",
    schema: z.object({
      sellers: z.array(
        z.object({
          websiteName: z.string().describe("The name of the website"),
          sellerName: z.string().describe("The name of the seller"),
          url: z.string().describe("The URL of the seller or product page")
        })
      )
    })
  });
  
  console.log("\nFound the following sellers:");
  console.dir(results.sellers, { depth: null });
  
  await stagehand.close();
}

main().catch(console.error);
