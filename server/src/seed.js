import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, closeDatabase, db, getDbInfo } from './config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const run = async () => {
  await connectDatabase();
  await db.reseed();
  const info = await getDbInfo();
  console.log(`✅ FreshFold MongoDB reseeded successfully!`, info.collections);
  console.log('   Demo User:  maya@freshfold.com  / user123');
  console.log('   Demo Admin: admin@freshfold.com / admin123');
  await closeDatabase();
  process.exit(0);
};

run().catch(async (err) => {
  console.error('Seed failed:', err);
  await closeDatabase();
  process.exit(1);
});
