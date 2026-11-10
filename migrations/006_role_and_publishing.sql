-- Migration 006: Role-Based Authorization and Video Publishing Workflow

-- 1. Normalize existing user roles to uppercase ('USER' or 'ADMIN')
UPDATE users SET role = 'USER' WHERE role IS NULL OR LOWER(role) = 'user' OR role = '';
UPDATE users SET role = 'ADMIN' WHERE LOWER(role) = 'admin';

-- 2. Modify role column to default to 'USER'
ALTER TABLE users MODIFY COLUMN role VARCHAR(20) NOT NULL DEFAULT 'USER';

-- 3. Normalize video statuses for existing records
UPDATE videos SET status = 'published' WHERE status = 'ready';
UPDATE videos SET status = 'transcoding_failed' WHERE status = 'failed';
UPDATE videos SET status = 'transcoding' WHERE status = 'processing';
