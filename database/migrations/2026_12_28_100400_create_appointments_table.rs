use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("appointments", |table| {
            table.id();
            table.foreign_id("service_id").constrained().cascade_on_delete();
            table
                .foreign_id("dentist_id")
                .nullable()
                .constrained()
                .null_on_delete();
            table.string("patient_name");
            table.string("patient_phone");
            table.string("patient_email");
            table.string("patient_type");
            table.string("payment_option");
            table.string("insurance_carrier").nullable();
            table.string("insurance_member_id").nullable();
            table.text("notes").nullable();
            table.timestamp("slot_start");
            table.string("status").default("confirmed");
            table.timestamps();

            table.index("slot_start");
            table.index("status");
        })
        .await?;

    // One active appointment per slot, clinic-wide. Cancelled and no-show rows free
    // the slot for rebooking without deleting history. Partial indexes are
    // engine-specific SQL, so they are created with raw SQL (PostgreSQL and SQLite
    // share this syntax).
    tx.query(
        "CREATE UNIQUE INDEX appointments_active_slot_unique \
         ON appointments (slot_start) \
         WHERE status IN ('confirmed', 'completed')",
    )
    .statement()
    .await?;

    Ok(())
}
