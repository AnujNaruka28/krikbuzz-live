-- Seed admin user
-- Email: admin@krikbuzz.com
-- Password: admin123

INSERT INTO users (id, email, password_hash, name, role, created_at)
VALUES (
  gen_random_uuid(),
  'admin@krikbuzz.com',
  '$2a$10$/11SaoGtANjT60oEaBx.JOTYi.L5X/c8NmGIar67.M2YpVfq1bv1q',
  'Admin',
  'admin',
  NOW()
)
ON CONFLICT (email) DO NOTHING;
