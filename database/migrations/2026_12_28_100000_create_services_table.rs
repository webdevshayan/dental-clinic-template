use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("services", |table| {
            table.id();
            table.string("slug").unique();
            table.string("name");
            table.text("description");
            table.string("category");
            table.integer("price_cents");
            table.integer("duration_minutes");
            table.boolean("new_patient_only").default(false);
            table.boolean("active").default(true);
            table.text("answer_summary");
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index(["category", "active"]);
            table.index("active");
        })
        .await
}
