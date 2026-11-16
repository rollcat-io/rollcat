#[tokio::main]
async fn main() -> anyhow::Result<()> {
    rollcat_server::run().await
}
