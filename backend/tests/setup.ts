import { AppDataSource } from "./test-data-source";

beforeAll(async () => {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }
});

beforeEach(async () => {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }
  const entities = AppDataSource.entityMetadatas;
  await AppDataSource.query(`PRAGMA foreign_keys = OFF`);
  for (const entity of entities) {
    await AppDataSource.query(`DELETE FROM "${entity.tableName}"`);
  }
  try {
    await AppDataSource.query(`DELETE FROM sqlite_sequence`);
  } catch {}
  await AppDataSource.query(`PRAGMA foreign_keys = ON`);
});

afterAll(async () => {
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
});
