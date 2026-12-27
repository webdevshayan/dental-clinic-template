use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("holiday_closures", |table| {
            table.id();
            table.date("date").unique();
            table.string("label");
            table.timestamps();
        })
        .await
}
