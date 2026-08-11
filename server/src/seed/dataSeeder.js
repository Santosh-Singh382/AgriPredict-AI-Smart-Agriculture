import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Crop from '../models/Crop.js';
import Market from '../models/Market.js';
import CropPrice from '../models/CropPrice.js';
import DataImportRun from '../models/DataImportRun.js';
import { runMandiImport } from '../services/mandiImportService.js';
import { env } from '../config/env.js';

/**
 * Phase 3 seeding.
 *
 * Crops, markets and prices are derived ONLY from the real data.gov.in mandi
 * dataset ("Current Daily Price of Various Commodities from Various Markets").
 * There is no hardcoded crop/market list and no synthetic price data. If the
 * dataset is not reachable and no downloaded pages exist, seeding reports it
 * and never fabricates records.
 */
async function seedData() {
  await connectDB();

  try {
    await Promise.all([Crop.init(), Market.init(), CropPrice.init(), DataImportRun.init()]);

    const priceCount = await CropPrice.countDocuments();
    if (priceCount > 0) {
      console.log(`${priceCount} price records already present. Skipping government data import.`);
    } else {
      console.log('No price data present. Importing real government mandi data...');
      const summary = await runMandiImport({});
      console.log(
        `\nImport complete (${summary.source}): ${summary.fetched} fetched, ` +
          `${summary.imported} imported, ${summary.skippedDuplicate} duplicates, ${summary.skippedInvalid} invalid.`
      );
      if (summary.statesFound.length) console.log(`States: ${summary.statesFound.join(', ')}`);
    }

    const report = {
      crops: await Crop.countDocuments(),
      markets: await Market.countDocuments(),
      prices: await CropPrice.countDocuments(),
      importRuns: await DataImportRun.countDocuments(),
    };
    console.log(`\nDatabase "agripredict" counts: ${JSON.stringify(report, null, 2)}`);

    if (report.prices === 0) {
      console.log('\nNo government price data was imported.');
      console.log('Set DATA_GOV_API_KEY in server/.env (or place downloaded raw pages in the');
      console.log('ml-service data directory) and re-run "npm run seed:data".');
    }
    console.log('\nData seeding completed successfully.');
  } catch (error) {
    console.error('Failed to seed data:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedData();
