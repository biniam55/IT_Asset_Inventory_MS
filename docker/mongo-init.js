// MongoDB initialization script
// Runs once when the container is first created

db = db.getSiblingDB('it_asset_inventory');

// Create indexes (also handled by ensureIndexes() in the app,
// but we set them up early so the app starts cleanly)
db.createCollection('users');
db.createCollection('branches');
db.createCollection('departments');
db.createCollection('assets');
db.createCollection('assetCategories');
db.createCollection('inventorySessions');
db.createCollection('syncOperations');
db.createCollection('auditLogs');

print('✓ MongoDB collections initialized for it_asset_inventory');
