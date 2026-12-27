use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("clinic_hours", |table| {
            table.id();
            table.small_integer("weekday").unique();
            table.integer("opens_at_minutes");
            table.integer("closes_at_minutes");
            table.boolean("closed").default(false);
            table.timestamps();
        })
        .await
}
