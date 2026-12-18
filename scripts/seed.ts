/**
 * Database seed script
 * Run with: npx tsx scripts/seed.ts
 *
 * Creates:
 * - Super admin user account
 * - All 7 asset categories
 * - Database indexes
 */

import 'dotenv/config';
import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';
import { SEED_ASSET_CATEGORIES } from '../lib/constants/assetCategories';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/it_asset_inventory';
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'it_asset_inventory';

const ADMIN_EMAIL = process.env.SEED_SUPER_ADMIN_EMAIL || 'admin@company.com';
const ADMIN_PASSWORD = process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMe@123';
const ADMIN_NAME = process.env.SEED_SUPER_ADMIN_NAME || 'System Administrator';

async function seed() {
  console.log('\n🌱 Starting database seed...\n');

  const client = new MongoClient(MONGODB_URI);

  try {
    await client.connect();
    const db = client.db(MONGODB_DB_NAME);

    // ── 1. Indexes ──────────────────────────────────────────────────
    console.log('📐 Creating indexes...');

    const users = db.collection('users');
    await users.createIndex({ email: 1 }, { unique: true });
    await users.createIndex({ role: 1 });
    await users.createIndex({ status: 1 });

    const branches = db.collection('branches');
    await branches.createIndex({ code: 1 }, { unique: true });
    await branches.createIndex({ name: 1 });

    const departments = db.collection('departments');
    await departments.createIndex({ branchId: 1 });

    const assets = db.collection('assets');
    await assets.createIndex({ internalAssetId: 1 }, { unique: true });
    await assets.createIndex({ serialNumber: 1 }, { sparse: true });
    await assets.createIndex({ branchId: 1, categoryCode: 1 });
    await assets.createIndex({ branchId: 1, inventoryStatus: 1 });
    await assets.createIndex({ inventoryDate: -1 });
    await assets.createIndex({ createdAt: -1 });
    await assets.createIndex({ syncOperationId: 1 }, { unique: true, sparse: true });
    await assets.createIndex({ isDeleted: 1 });
    await assets.createIndex(
      { internalAssetId: 'text', serialNumber: 'text', model: 'text', manufacturer: 'text', currentUserName: 'text', assetTag: 'text' },
      { name: 'asset_text_search' }
    );

    const syncOps = db.collection('syncOperations');
    await syncOps.createIndex({ operationId: 1 }, { unique: true });
    await syncOps.createIndex({ processedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90, sparse: true });

    const auditLogs = db.collection('auditLogs');
    await auditLogs.createIndex({ timestamp: -1 });
    await auditLogs.createIndex({ userId: 1 });
    await auditLogs.createIndex({ resourceType: 1, resourceId: 1 });
    await auditLogs.createIndex({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 365 * 2 });

    console.log('✓ Indexes created\n');

    // ── 2. Asset Categories ─────────────────────────────────────────
    console.log('📦 Seeding asset categories...');

    for (const category of SEED_ASSET_CATEGORIES) {
      await db.collection('assetCategories').updateOne(
        { code: category.code },
        {
          $setOnInsert: {
            ...category,
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );
      console.log(`  ✓ ${category.name}`);
    }

    console.log('✓ Asset categories seeded\n');

    // ── 3. Super Admin User ─────────────────────────────────────────
    console.log('👤 Seeding super admin user...');

    const existingAdmin = await users.findOne({ email: ADMIN_EMAIL.toLowerCase() });

    if (existingAdmin) {
      console.log(`  ℹ  Super admin already exists: ${ADMIN_EMAIL}`);
    } else {
      const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
      const now = new Date();

      await users.insertOne({
        employeeId: 'ADMIN-001',
        fullName: ADMIN_NAME,
        email: ADMIN_EMAIL.toLowerCase(),
        passwordHash,
        role: 'super_admin',
        status: 'active',
        primaryBranchId: null,
        primaryBranchName: null,
        authorizedBranchIds: [],
        lastLogin: null,
        createdAt: now,
        updatedAt: now,
        createdBy: null,
      });

      console.log(`  ✓ Super admin created: ${ADMIN_EMAIL}`);
    }

    console.log('\n✅ Database seed complete!\n');
    console.log('─────────────────────────────────────');
    console.log(`  URL:      ${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}`);
    console.log(`  Email:    ${ADMIN_EMAIL}`);
    console.log(`  Password: ${ADMIN_PASSWORD}`);
    console.log('─────────────────────────────────────');
    console.log('⚠️  Change the default password immediately after first login!\n');
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  } finally {
    await client.close();
  }
}

seed();
