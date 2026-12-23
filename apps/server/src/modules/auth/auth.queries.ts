export const userQueries = {
  createUser: `
    INSERT INTO users (name, email, password_hash, role)
    VALUES ($1, $2, $3, 'fan')
    RETURNING id, name, email, role, created_at
  `,
  findUserByEmail: `
    SELECT id, name, email, password_hash, role, created_at
    FROM users
    WHERE email = $1
  `,
  findUserById: `
    SELECT id, name, email, role, created_at
    FROM users
    WHERE id = $1
  `,
} as const;
