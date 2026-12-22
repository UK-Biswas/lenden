import "dotenv/config";
import { connectDB, getClient } from "../src/config/db.js";
import { seedMarketplaceData } from "../src/config/seedMarketplace.js";

async function run() {
  const db = await connectDB();
  const summary = await seedMarketplaceData(db);
  console.log(
    `Marketplace seed complete: ${summary.listings} listings, ${summary.sellers} additional sellers, ${summary.buyers} buyers, ${summary.stories} delivered order stories.`
  );
}

run()
  .catch((error) => {
    console.error("Marketplace seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    const client = getClient();
    if (client) await client.close();
  });
