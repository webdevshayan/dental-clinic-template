use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("appointments", |table| {
            table.timestamp("reminder_sent_at").nullable();
            table.index("reminder_sent_at");
        })
        .await
}
