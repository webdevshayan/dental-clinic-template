use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("dentists", |table| {
            table.id();
            table.string("name");
            table.string("credentials");
            table.text("bio");
            table.json("specialties");
            table.boolean("active").default(true);
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index("active");
        })
        .await
}
