use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("demo_states", |table| {
            table.id();
            table.timestamp("last_reset_at");
            table.timestamps();
        })
        .await
}
