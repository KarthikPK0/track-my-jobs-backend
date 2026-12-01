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
    pgm.createTable("job_applications", {
        id: {
            type: "serial",
            primaryKey: true,
        },
        company_name: {
            type: "varchar(150)",
            notNull: true,
        },
        job_title: {
            type: "varchar(150)",
            notNull: true,
        },
        job_location: {
            type: "varchar(150)",
        },
        status: {
            type: "varchar(30)",
            notNull: true,
            default: "Applied",
            check: "status IN ('Applied', 'Interview', 'Rejected', 'Offer')",
        },
        applied_date: {
            type: "date",
            notNull: true,
            default: pgm.func("CURRENT_DATE"),
        },
        job_url: {
            type: "text",
        },
        notes: {
            type: "text",
        },
        created_at: {
            type: "timestamp",
            notNull: true,
            default: pgm.func("CURRENT_TIMESTAMP"),
        },
        updated_at: {
            type: "timestamp",
            notNull: true,
            default: pgm.func("CURRENT_TIMESTAMP"),
        }


    });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
    pgm.dropTable("job_applications");
};
