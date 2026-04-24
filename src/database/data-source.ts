import { config } from 'dotenv';
import { DataSource } from 'typeorm';

config({ path: '.env' });
config({ path: '.env.local', override: true });

const parsePort = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const migrationType = process.env.MIGRATION_TYPE || 'migrations';

export const dataSource = new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: parsePort(process.env.DB_PORT, 3306),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',
  timezone: 'Z',
  entities: ['dist/**/*.entity.{js,ts}'],
  migrations: [`dist/database/${migrationType}/*.{js,ts}`],
  migrationsTableName: 'migrations',
  synchronize: false
});
