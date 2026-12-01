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
    pgm.addColumn("job_applications", {
        user_id: {
            type: "integer",
            notNull: true,
        }
    });

    pgm.addConstraint("job_applications", "job_applications_user_id_fkey", {
        foreignKeys: {
            columns: "user_id",
            references: "users(id)",
            onDelete: "CASCADE",
        }
    });

    pgm.createIndex("job_applications", "user_id");
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
    pgm.dropIndex("job_applications", "user_id");
    pgm.dropColumn("job_applications", "user_id");
};
