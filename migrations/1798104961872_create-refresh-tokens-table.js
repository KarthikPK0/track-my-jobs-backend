/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
    pgm.createTable("refresh_tokens", {
        id: {
            type: "serial",
            primaryKey: true,
        },
        user_id: {
            type: "integer",
            notNull: true,
            references: "users",
            onDelete: "CASCADE",
        },
        token_hash: {
            type: "varchar(64)",
            notNull: true,
            unique: true,
        },
        family_id: {
            type: "uuid",
            notNull: true,
        },
        expires_at: {
            type: "timestamp with time zone",
            notNull: true,
        },
        revoked_at: {
            type: "timestamp with time zone"
        },
        replaced_by_token_id: {
            type: "integer",
            references: "refresh_tokens",
            onDelete: "SET NULL",
        },
        created_at: {
            type: "timestamp with time zone",
            notNull: true,
            default: pgm.func("CURRENT_TIMESTAMP"),
        },
    });

    pgm.createIndex("refresh_tokens", "user_id");
    pgm.createIndex("refresh_tokens", "family_id");
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
    pgm.dropTable("refresh_tokens");
};
