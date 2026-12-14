//! Installation of the trusted, bundled Cá Con client mod collection.
use anyhow::{Context, bail};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs::File,
    io::{Read, Write},
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};
use theseus::prelude::*;

const PACK_HASH: &str =
    "6296ef12d08d4cb6ea770be72c3df3c79049f2ab330834c1cea80f9e39f049c2";
static INSTALL_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

#[derive(Serialize, Default)]
pub struct PackInstallReport {
    installed: Vec<String>,
    skipped: Vec<String>,
    failed: Vec<String>,
}

fn check_target(version: &str, loader: ModLoader) -> anyhow::Result<()> {
    if version != "1.21.4" || loader != ModLoader::Fabric {
        bail!(
            "Gói mod Cá Con chỉ dành cho Minecraft 1.21.4 + Fabric. Phiên bản đang chọn không phù hợp."
        );
    }
    Ok(())
}

async fn check_instance(id: &str) -> anyhow::Result<()> {
    let m = theseus::instance::get(id)
        .await?
        .context("Không tìm thấy bản Minecraft đang chọn")?;
    check_target(
        &m.applied_content_set.game_version,
        m.applied_content_set.loader,
    )?;
    if m.content_locked || m.instance.install_stage.as_str() != "installed" {
        bail!(
            "Bản Minecraft đang bị khóa hoặc chưa cài xong. Không thể cài gói mod."
        );
    }
    if !theseus::process::get_by_instance_id(id).await?.is_empty() {
        bail!("Hãy dừng Minecraft trước khi cài gói mod Cá Con.");
    }
    Ok(())
}

fn mod_id(path: &Path) -> anyhow::Result<String> {
    let mut jar = zip::ZipArchive::new(File::open(path)?)?;
    let entry = jar.by_name("fabric.mod.json")?;
    if entry.size() > 1024 * 1024 {
        bail!("fabric.mod.json quá lớn");
    }
    let meta: serde_json::Value = serde_json::from_reader(entry)?;
    Ok(meta["id"]
        .as_str()
        .context("Mod thiếu Fabric ID")?
        .to_owned())
}

fn extract_pack(archive: &Path, output: &Path) -> anyhow::Result<Vec<PathBuf>> {
    let mut file = File::open(archive).context(
        "Không tìm thấy resources/caconmod.zip. Hãy dùng bản launcher đầy đủ.",
    )?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 65536];
    loop {
        let n = file.read(&mut buffer)?;
        if n == 0 {
            break;
        }
        hasher.update(&buffer[..n]);
    }
    if hasher
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>()
        != PACK_HASH
    {
        bail!("Gói mod Cá Con bị thay đổi hoặc hỏng. Hãy tải lại launcher.");
    }
    extract_jars(archive, output)
}

fn extract_jars(archive: &Path, output: &Path) -> anyhow::Result<Vec<PathBuf>> {
    let mut zip = zip::ZipArchive::new(File::open(archive)?)?;
    if zip.len() > 256 {
        bail!("Gói mod có quá nhiều tệp");
    }
    let mut paths = Vec::new();
    let mut names = HashSet::new();
    let mut ids = HashSet::new();
    let mut total = 0u64;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i)?;
        let name = entry.name()?.into_owned();
        if name.contains(['/', '\\', ':'])
            || !name.ends_with(".jar")
            || name.starts_with('.')
            || !names.insert(name.to_lowercase())
        {
            bail!("Tệp không hợp lệ trong gói mod: {name}");
        }
        total = total.checked_add(entry.size()).context("Gói mod quá lớn")?;
        if entry.size() > 512 * 1024 * 1024 || total > 1024 * 1024 * 1024 {
            bail!("Gói mod quá lớn");
        }
        let target = output.join(name);
        let mut dest =
            File::options().write(true).create_new(true).open(&target)?;
        let copied = std::io::copy(
            &mut entry.by_ref().take(512 * 1024 * 1024 + 1),
            &mut dest,
        )?;
        if copied != entry.size() {
            bail!("Kích thước tệp mod không hợp lệ");
        }
        dest.flush()?;
        if !ids.insert(mod_id(&target)?) {
            bail!("Gói chứa Fabric ID trùng nhau");
        }
        paths.push(target);
    }
    if paths.is_empty() {
        bail!("Gói mod trống");
    }
    Ok(paths)
}

fn existing_mods(
    folder: &Path,
) -> anyhow::Result<(HashSet<String>, HashSet<String>)> {
    let mut names = HashSet::new();
    let mut ids = HashSet::new();
    if folder.exists() {
        for entry in std::fs::read_dir(folder)? {
            let path = entry?.path();
            if let Some(name) = path.file_name().and_then(|x| x.to_str()) {
                names.insert(
                    name.to_lowercase()
                        .trim_end_matches(".disabled")
                        .to_owned(),
                );
                if name.ends_with(".jar") || name.ends_with(".jar.disabled") {
                    // Refuse unreadable JARs rather than risk adding a duplicate mod ID.
                    ids.insert(mod_id(&path).with_context(|| format!("Không đọc được mod hiện có: {name}. Hãy kiểm tra tệp trước khi cài gói."))?);
                }
            }
        }
    }
    Ok((names, ids))
}

#[tauri::command]
pub async fn instance_install_cacon_pack<R: tauri::Runtime>(
    app: AppHandle<R>,
    instance_id: String,
) -> crate::api::Result<PackInstallReport> {
    let _lock = INSTALL_LOCK
        .try_lock()
        .context("Một gói mod Cá Con đang được cài. Vui lòng chờ.")?;
    check_instance(&instance_id).await?;
    let archive = app.path().resolve(
        "resources/caconmod.zip",
        tauri::path::BaseDirectory::Resource,
    )?;
    let mods = theseus::instance::get_full_path(&instance_id)
        .await?
        .join("mods");
    let stage = tempfile::tempdir()?;
    let stage_path = stage.path().to_owned();
    let paths = tokio::task::spawn_blocking(move || {
        extract_pack(&archive, &stage_path)
    })
    .await??;
    let mut report = PackInstallReport::default();
    for path in paths {
        check_instance(&instance_id).await?;
        let candidate = path.clone();
        let folder = mods.clone();
        let duplicate =
            tokio::task::spawn_blocking(move || -> anyhow::Result<bool> {
                let (names, ids) = existing_mods(&folder)?;
                Ok(names.contains(
                    &candidate
                        .file_name()
                        .unwrap()
                        .to_string_lossy()
                        .to_lowercase(),
                ) || ids.contains(&mod_id(&candidate)?))
            })
            .await??;
        let name = path.file_name().unwrap().to_string_lossy().into_owned();
        if duplicate {
            report.skipped.push(name);
            continue;
        }
        match theseus::instance::add_project_from_path(
            &instance_id,
            &path,
            Some(ProjectType::Mod),
        )
        .await
        {
            Ok(_) => report.installed.push(name),
            Err(error) => {
                report.failed.push(format!("{name}: {error}"));
                break;
            }
        }
    }
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn target_is_exact_fabric_1214() {
        assert!(check_target("1.21.4", ModLoader::Fabric).is_ok());
        for version in ["1.21.5", "1.21.40", "1.21.4-pre1", "1.20.4", ""] {
            assert!(check_target(version, ModLoader::Fabric).is_err());
        }
        for loader in [
            ModLoader::Vanilla,
            ModLoader::Forge,
            ModLoader::Quilt,
            ModLoader::NeoForge,
        ] {
            assert!(check_target("1.21.4", loader).is_err());
        }
    }
    #[test]
    fn archive_rejects_traversal_and_non_jars() {
        for name in ["../escape.jar", "mods/a.jar", "a.exe", "C:bad.jar"] {
            let dir = tempfile::tempdir().unwrap();
            let archive = dir.path().join("test.zip");
            let mut zip = zip::ZipWriter::new(File::create(&archive).unwrap());
            zip.start_file(name, zip::write::SimpleFileOptions::default())
                .unwrap();
            zip.write_all(b"test").unwrap();
            zip.finish().unwrap();
            let out = dir.path().join("out");
            std::fs::create_dir(&out).unwrap();
            assert!(extract_jars(&archive, &out).is_err());
        }
    }
    #[test]
    fn trusted_pack_extracts_and_duplicate_ids_are_detected() {
        let archive = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("resources/caconmod.zip");
        let dir = tempfile::tempdir().unwrap();
        let paths = extract_pack(&archive, dir.path()).unwrap();
        assert_eq!(paths.len(), 24);
        let (_, ids) = existing_mods(dir.path()).unwrap();
        assert_eq!(ids.len(), 24);
        for path in paths {
            assert!(ids.contains(&mod_id(&path).unwrap()));
        }
    }
}
