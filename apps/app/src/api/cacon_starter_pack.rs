//! First-run installation of the exact Cá Con modpack selected by the maintainer.
use anyhow::{Context, bail};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    path::Path,
    sync::atomic::{AtomicBool, Ordering},
    time::Duration,
};
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_http::reqwest::Client;
use theseus::{
    install::{InstallJobStatus, InstallPostInstallEdit},
    pack::install_from::CreatePackLocation,
};
use tokio::io::AsyncWriteExt;
use uuid::Uuid;

const PACK_HASH: &str =
    "f80bdd6538b490f021895408450430dc89169573c719e23b1bc3f1918873500a";
const PACK_BYTES: u64 = 46_545_319;
const PACK_URL: &str = "https://github.com/Khoidinh123/yuno-launcher/releases/download/cacontaydu-pack-1.0.0/cacontaydu-1.21.4-1.0.0.mrpack";
const TITLE: &str = "Cá Con Tây Du 1.21.4";
static STARTED: AtomicBool = AtomicBool::new(false);

#[derive(Default, Serialize, Deserialize)]
struct Receipt {
    #[serde(default)]
    complete: bool,
    job_id: Option<Uuid>,
    started_at: Option<i64>,
}

pub fn start<R: Runtime>(app: AppHandle<R>) {
    if STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        for attempt in 0..3 {
            match ensure(&app).await {
                Ok(()) => return,
                Err(error) => tracing::warn!(
                    "Cá Con modpack setup attempt {} failed: {error:#}",
                    attempt + 1
                ),
            }
            if attempt < 2 {
                tokio::time::sleep(Duration::from_secs(15 * (attempt + 1)))
                    .await;
            }
        }
    });
}

async fn read_receipt(path: &Path) -> anyhow::Result<Receipt> {
    match tokio::fs::read(path).await {
        Ok(bytes) => Ok(serde_json::from_slice(&bytes).context("Invalid modpack installation receipt; existing instances are preserved")?),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(Receipt::default()),
        Err(error) => Err(error.into()),
    }
}

async fn save_receipt(path: &Path, receipt: &Receipt) -> anyhow::Result<()> {
    let temporary = path.with_extension("tmp");
    tokio::fs::write(&temporary, serde_json::to_vec(receipt)?).await?;
    tokio::fs::rename(temporary, path).await?;
    Ok(())
}

fn validate_index(index: &serde_json::Value) -> anyhow::Result<()> {
    if index["game"] != "minecraft"
        || index["formatVersion"] != 1
        || index["versionId"] != "1.0.0"
        || index["dependencies"]["minecraft"] != "1.21.4"
        || index["dependencies"]["fabric-loader"] != "0.20.1"
    {
        bail!("Unexpected Cá Con modpack version or loader");
    }
    let files = index["files"].as_array().context("Missing modpack files")?;
    if files.len() != 38 {
        bail!("Unexpected modpack file count");
    }
    for file in files {
        let downloads =
            file["downloads"].as_array().context("Missing mod URLs")?;
        if downloads.is_empty() {
            bail!("Missing mod URLs");
        }
        for source in downloads {
            let url =
                url::Url::parse(source.as_str().context("Invalid mod URL")?)?;
            if url.scheme() != "https"
                || url.host_str() != Some("cdn.modrinth.com")
            {
                bail!("Unexpected mod download host");
            }
        }
        let hash = file["hashes"]["sha512"]
            .as_str()
            .context("Missing mod hash")?;
        if hash.len() != 128 || !hash.bytes().all(|b| b.is_ascii_hexdigit()) {
            bail!("Invalid mod hash");
        }
    }
    Ok(())
}

fn inspect_archive(path: &Path) -> anyhow::Result<()> {
    let mut archive = zip::ZipArchive::new(std::fs::File::open(path)?)?;
    if archive.len() > 10_000 {
        bail!("Modpack contains too many entries");
    }
    let mut expanded = 0_u64;
    for i in 0..archive.len() {
        let entry = archive.by_index(i)?;
        expanded = expanded
            .checked_add(entry.size())
            .context("Invalid archive size")?;
        if entry.enclosed_name().is_none()
            || expanded > 256 * 1024 * 1024
            || entry
                .unix_mode()
                .is_some_and(|mode| mode & 0o170000 == 0o120000)
        {
            bail!("Unsafe modpack archive entry");
        }
    }
    let entry = archive.by_name("modrinth.index.json")?;
    if entry.size() > 1024 * 1024 {
        bail!("Modpack index is too large");
    }
    validate_index(&serde_json::from_reader(entry)?)
}

async fn cached_pack(path: &Path) -> anyhow::Result<()> {
    if let Ok(bytes) = tokio::fs::read(path).await {
        if bytes.len() as u64 == PACK_BYTES
            && Sha256::digest(&bytes)
                .iter()
                .map(|byte| format!("{byte:02x}"))
                .collect::<String>()
                == PACK_HASH
        {
            let path = path.to_owned();
            return tokio::task::spawn_blocking(move || inspect_archive(&path))
                .await?;
        }
    }
    let client = Client::builder()
        .timeout(Duration::from_secs(300))
        .user_agent("YunoLauncher/14 starter-modpack")
        .build()?;
    let mut response = client.get(PACK_URL).send().await?.error_for_status()?;
    if response.url().scheme() != "https"
        || response
            .content_length()
            .is_some_and(|length| length > PACK_BYTES)
    {
        bail!("Invalid modpack download");
    }
    let part = path.with_extension("part");
    let mut output = tokio::fs::File::create(&part).await?;
    let mut hash = Sha256::new();
    let mut count = 0_u64;
    while let Some(chunk) = response.chunk().await? {
        count += chunk.len() as u64;
        if count > PACK_BYTES {
            bail!("Modpack download exceeds expected size");
        }
        hash.update(&chunk);
        output.write_all(&chunk).await?;
    }
    output.flush().await?;
    drop(output);
    if count != PACK_BYTES
        || hash
            .finalize()
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect::<String>()
            != PACK_HASH
    {
        bail!("Modpack checksum mismatch; installation canceled");
    }
    let check = part.clone();
    tokio::task::spawn_blocking(move || inspect_archive(&check)).await??;
    tokio::fs::rename(part, path).await?;
    Ok(())
}

async fn ensure<R: Runtime>(app: &AppHandle<R>) -> anyhow::Result<()> {
    let data = app.path().app_data_dir()?;
    tokio::fs::create_dir_all(&data).await?;
    let receipt_path = data.join(format!("cacon-pack-{PACK_HASH}.json"));
    let mut receipt = read_receipt(&receipt_path).await?;
    if receipt.complete {
        return Ok(());
    }
    let cache = data.join("starter-packs");
    tokio::fs::create_dir_all(&cache).await?;
    let pack_path = cache.join(format!("cacontaydu-{PACK_HASH}.mrpack"));
    if receipt.job_id.is_none() {
        receipt.job_id = theseus::install::runner::find_local_modpack_job(
            &pack_path,
            TITLE,
            receipt.started_at,
        )
        .await?
        .map(|job| Uuid::parse_str(&job.job_id))
        .transpose()?;
    }
    if let Some(id) = receipt.job_id {
        let job = theseus::install::get_job(id).await?;
        if matches!(
            job.status,
            InstallJobStatus::Succeeded | InstallJobStatus::Canceled
        ) {
            receipt.complete = true;
            return save_receipt(&receipt_path, &receipt).await;
        }
        if matches!(
            job.status,
            InstallJobStatus::Failed | InstallJobStatus::Interrupted
        ) {
            cached_pack(&pack_path).await?;
            theseus::install::retry_job(id).await?;
        }
    } else {
        cached_pack(&pack_path).await?;
        receipt.started_at = Some(chrono::Utc::now().timestamp_millis());
        save_receipt(&receipt_path, &receipt).await?;
        let job = theseus::install::create_modpack_instance(
            CreatePackLocation::FromFile { path: pack_path },
            Some(InstallPostInstallEdit {
                name: Some(TITLE.to_owned()),
                ..Default::default()
            }),
        )
        .await?;
        receipt.job_id = Some(Uuid::parse_str(&job.job_id)?);
    }
    save_receipt(&receipt_path, &receipt).await?;
    let id = receipt.job_id.context("Missing starter pack job")?;
    loop {
        let job = theseus::install::get_job(id).await?;
        match job.status {
            InstallJobStatus::Succeeded | InstallJobStatus::Canceled => {
                receipt.complete = true;
                save_receipt(&receipt_path, &receipt).await?;
                return Ok(());
            }
            InstallJobStatus::Failed | InstallJobStatus::Interrupted => bail!(
                "Starter modpack job needs retry: {}",
                job.error.map(|e| e.message).unwrap_or_default()
            ),
            _ => tokio::time::sleep(Duration::from_secs(2)).await,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn accepts_only_exact_pack_and_trusted_download_hosts() {
        let file = serde_json::json!({"downloads":["https://cdn.modrinth.com/data/test.jar"],"hashes":{"sha512":"a".repeat(128)}});
        let mut index = serde_json::json!({"game":"minecraft","formatVersion":1,"versionId":"1.0.0","dependencies":{"minecraft":"1.21.4","fabric-loader":"0.20.1"},"files":vec![file;38]});
        assert!(validate_index(&index).is_ok());
        index["dependencies"]["minecraft"] = serde_json::json!("1.21.5");
        assert!(validate_index(&index).is_err());
        index["dependencies"]["minecraft"] = serde_json::json!("1.21.4");
        index["files"][0]["downloads"][0] =
            serde_json::json!("https://example.invalid/other.jar");
        assert!(validate_index(&index).is_err());
    }

    #[test]
    fn archive_rejects_parent_directory_entries() {
        use std::io::Write;
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("bad.mrpack");
        let mut archive =
            zip::ZipWriter::new(std::fs::File::create(&path).unwrap());
        archive
            .start_file(
                "../escape.jar",
                zip::write::SimpleFileOptions::default(),
            )
            .unwrap();
        archive.write_all(b"invalid").unwrap();
        archive.finish().unwrap();
        assert!(inspect_archive(&path).is_err());
    }
    #[tokio::test]
    async fn receipt_replacement_and_corruption_preserve_install_safety() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("receipt.json");
        let id = Uuid::new_v4();
        let mut receipt = Receipt {
            complete: false,
            job_id: Some(id),
            started_at: Some(10),
        };
        save_receipt(&path, &receipt).await.unwrap();
        receipt.complete = true;
        save_receipt(&path, &receipt).await.unwrap();
        let loaded = read_receipt(&path).await.unwrap();
        assert!(loaded.complete);
        assert_eq!(loaded.job_id, Some(id));
        tokio::fs::write(&path, b"broken").await.unwrap();
        assert!(read_receipt(&path).await.is_err());
    }
    #[test]
    #[ignore = "requires the maintainer-provided .mrpack through CACON_STARTER_TEST_PACK"]
    fn validates_actual_starter_archive() {
        let path = std::env::var_os("CACON_STARTER_TEST_PACK")
            .expect("Set CACON_STARTER_TEST_PACK to the supplied .mrpack");
        inspect_archive(Path::new(&path)).unwrap();
    }
}
