import mongoose from 'mongoose';

/**
 * Phase 3 one-time migration: unify the app database on `agripredict`.
 *
 * - Copies every existing application collection from the old database
 *   (default `agri_predict_ai`) into the configured database (default
 *   `agripredict`) when the target collection is empty (idempotent).
 * - The Phase 1/2 resource collections `crops`, `markets` and `cropprices`
 *   are NOT copied into the live collections - Phase 3 replaces them with
 *   dataset-derived data. They are archived as `legacy_*` so nothing is lost.
 *
 * Usage: npm run db:migrate  (or MIGRATE_SOURCE_URI=... MIGRATE_FORCE=1 node src/scripts/migrateDb.js)
 */

const SOURCE_DEFAULT = 'mongodb://127.0.0.1:27017/agri_predict_ai';
const sourceUri = process.env.MIGRATE_SOURCE_URI || SOURCE_DEFAULT;
const targetUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/agripredict';
const force = process.env.MIGRATE_FORCE === '1';

const REPLACED = new Set(['crops', 'markets', 'cropprices']);
const SKIP = new Set(['system.views']);

async function migrate() {
  const source = await mongoose.createConnection(sourceUri).asPromise();
  const target = await mongoose.createConnection(targetUri).asPromise();

  try {
    const collections = await source.db.listCollections().toArray();
    const names = collections
      .map((c) => c.name)
      .filter((name) => !name.startsWith('system.') && !SKIP.has(name))
      .sort();

    console.log(`Migrating ${sourceUri} -> ${targetUri}`);
    console.log(`Collections found: ${names.length ? names.join(', ') : 'none'}`);

    let copied = 0;
    let archived = 0;

    for (const name of names) {
      const targetName = REPLACED.has(name) ? `legacy_${name}` : name;

      if (REPLACED.has(name)) {
        if (force) {
          await target.db.collection(`legacy_${name}`).drop().catch(() => {});
        }
        const targetCount = await target.db.collection(`legacy_${name}`).countDocuments();
        if (targetCount > 0) {
          console.log(`Archive ${name} -> ${targetName}: already present (${targetCount} docs), skipping.`);
          archived += 1;
          continue;
        }
        const total = await source.db.collection(name).countDocuments();
        if (total === 0) {
          console.log(`Archive ${name} -> ${targetName}: source empty, skipping.`);
          continue;
        }
        let cursor = source.db.collection(name).find();
        const batch = [];
        while (await cursor.hasNext()) {
          batch.push(await cursor.next());
          if (batch.length >= 500) {
            await target.db.collection(targetName).insertMany(batch, { ordered: false });
            batch.length = 0;
          }
        }
        if (batch.length) await target.db.collection(targetName).insertMany(batch, { ordered: false });
        console.log(`Archived ${name} -> ${targetName} (${total} docs).`);
        archived += 1;
        continue;
      }

      if (force) {
        await target.db.collection(targetName).drop().catch(() => {});
      }
      const targetCount = await target.db.collection(targetName).countDocuments();
      if (targetCount > 0) {
        console.log(`${name} -> ${targetName}: already present (${targetCount} docs), skipping.`);
        continue;
      }
      const total = await source.db.collection(name).countDocuments();
      if (total === 0) {
        console.log(`${name} -> ${targetName}: source empty, skipping.`);
        continue;
      }
      let cursor = source.db.collection(name).find();
      const batch = [];
      while (await cursor.hasNext()) {
        batch.push(await cursor.next());
        if (batch.length >= 500) {
          await target.db.collection(targetName).insertMany(batch, { ordered: false });
          batch.length = 0;
        }
      }
      if (batch.length) await target.db.collection(targetName).insertMany(batch, { ordered: false });
      console.log(`Copied ${name} -> ${targetName} (${total} docs).`);
      copied += 1;
    }

    console.log(`\nMigration complete: ${copied} collection(s) copied, ${archived} legacy archive(s).`);
    if (!force) {
      console.log('Re-run with MIGRATE_FORCE=1 to rebuild an already-populated target database.');
    }
  } finally {
    await source.close();
    await target.close();
  }
}

migrate().catch((error) => {
  console.error('Migration failed:', error.message);
  process.exit(1);
});
