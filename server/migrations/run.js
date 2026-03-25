import { createTables } from './001_initial_schema.js';

createTables()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
