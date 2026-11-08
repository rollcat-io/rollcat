#[tokio::main]
async fn main() -> anyhow::Result<()> {
    roll_inu_server::run().await
}
