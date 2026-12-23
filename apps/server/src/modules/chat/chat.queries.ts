export const chatQueries = {
  insertMessage: `
    INSERT INTO chat_messages (user_id, match_id, text, moderation_status)
    VALUES ($1, $2, $3, $4)
    RETURNING id, user_id, match_id, text, moderation_status, created_at
  `,
  listMessages: `
    SELECT c.id, c.user_id, u.name, c.text, c.created_at
    FROM chat_messages c
    JOIN users u ON u.id = c.user_id
    WHERE c.match_id = $1 AND c.moderation_status = 'approved'
    ORDER BY c.created_at DESC
    LIMIT $2
  `,
} as const;
