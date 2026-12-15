use anyhow::{Context, bail};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{
    path::PathBuf,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_http::reqwest::{Client, Method};
use tauri_plugin_opener::OpenerExt;
use tokio::sync::{Mutex, OnceCell};
static ACCOUNT_HTTP: OnceCell<Client> = OnceCell::const_new();
const SITE: &str = "https://cacontaydu-accounts.netlify.app";
static FLOW: Mutex<Option<LoginFlow>> = Mutex::const_new(None);
struct LoginFlow {
    id: String,
    verifier: String,
    expires: u64,
}
#[derive(Deserialize, Serialize)]
struct Session {
    token: String,
    user: Value,
    expires: u64,
}
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
fn session_path<R: Runtime>(app: &AppHandle<R>) -> anyhow::Result<PathBuf> {
    Ok(app.path().app_data_dir()?.join("cacon-account.bin"))
}
fn random_secret() -> String {
    URL_SAFE_NO_PAD.encode(rand::random::<[u8; 32]>())
}
fn challenge(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}
#[cfg(windows)]
fn protect(data: &[u8], decrypt: bool) -> anyhow::Result<Vec<u8>> {
    use std::{ffi::c_void, ptr};
    #[repr(C)]
    struct Blob {
        size: u32,
        data: *mut u8,
    }
    #[link(name = "crypt32")]
    unsafe extern "system" {
        fn CryptProtectData(
            input: *const Blob,
            description: *const u16,
            entropy: *const Blob,
            reserved: *const c_void,
            prompt: *const c_void,
            flags: u32,
            output: *mut Blob,
        ) -> i32;
        fn CryptUnprotectData(
            input: *const Blob,
            description: *mut *mut u16,
            entropy: *const Blob,
            reserved: *const c_void,
            prompt: *const c_void,
            flags: u32,
            output: *mut Blob,
        ) -> i32;
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn LocalFree(data: *mut c_void) -> *mut c_void;
    }
    if data.len() > 65536 {
        bail!("Dữ liệu tài khoản Cá Con không hợp lệ");
    }
    let input = Blob {
        size: data.len() as u32,
        data: data.as_ptr() as *mut u8,
    };
    let mut output = Blob {
        size: 0,
        data: ptr::null_mut(),
    };
    // DPAPI binds the encrypted session to the current Windows user, without a UI prompt.
    let ok = unsafe {
        if decrypt {
            CryptUnprotectData(
                &input,
                ptr::null_mut(),
                ptr::null(),
                ptr::null(),
                ptr::null(),
                1,
                &mut output,
            )
        } else {
            CryptProtectData(
                &input,
                ptr::null(),
                ptr::null(),
                ptr::null(),
                ptr::null(),
                1,
                &mut output,
            )
        }
    };
    if ok == 0 {
        return Err(std::io::Error::last_os_error())
            .context("Không mở được kho tài khoản Cá Con trên Windows");
    }
    let bytes = if output.size == 0 {
        Vec::new()
    } else {
        unsafe { std::slice::from_raw_parts(output.data, output.size as usize) }
            .to_vec()
    };
    if !output.data.is_null() {
        unsafe {
            LocalFree(output.data.cast());
        }
    }
    Ok(bytes)
}
#[cfg(not(windows))]
fn protect(_data: &[u8], _decrypt: bool) -> anyhow::Result<Vec<u8>> {
    bail!("Kho tài khoản Cá Con hiện hỗ trợ Windows");
}
async fn load<R: Runtime>(
    app: &AppHandle<R>,
) -> anyhow::Result<Option<Session>> {
    let path = session_path(app)?;
    if !path.exists() {
        return Ok(None);
    }
    let encrypted = tokio::fs::read(&path).await?;
    let decrypted = protect(&encrypted, true)?;
    let session: Session = serde_json::from_slice(&decrypted)?;
    if session.expires <= now() {
        tokio::fs::remove_file(path).await?;
        return Ok(None);
    }
    Ok(Some(session))
}
async fn save<R: Runtime>(
    app: &AppHandle<R>,
    session: &Session,
) -> anyhow::Result<()> {
    let path = session_path(app)?;
    tokio::fs::create_dir_all(
        path.parent().context("Thiếu thư mục tài khoản")?,
    )
    .await?;
    let bytes = protect(&serde_json::to_vec(session)?, false)?;
    let temporary = path.with_extension("tmp");
    tokio::fs::write(&temporary, bytes).await?;
    tokio::fs::rename(temporary, path).await?;
    Ok(())
}
async fn clear<R: Runtime>(app: &AppHandle<R>) -> anyhow::Result<()> {
    let path = session_path(app)?;
    if path.exists() {
        tokio::fs::remove_file(path).await?;
    }
    Ok(())
}
async fn api(
    method: Method,
    action: &str,
    body: Option<Value>,
    token: Option<&str>,
) -> anyhow::Result<(u16, Value)> {
    let client = ACCOUNT_HTTP
        .get_or_try_init(|| async {
            Client::builder()
                .connect_timeout(Duration::from_secs(4))
                .timeout(Duration::from_secs(15))
                .redirect(tauri_plugin_http::reqwest::redirect::Policy::none())
                .build()
        })
        .await?;
    let mut request = client
        .request(method, format!("{SITE}/api/auth/{action}"))
        .header("Origin", SITE);
    if let Some(token) = token {
        request = request.bearer_auth(token);
    }
    if let Some(body) = body {
        request = request
            .header("Content-Type", "application/json")
            .body(serde_json::to_vec(&body)?);
    }
    let response = request
        .send()
        .await
        .context("Không kết nối được dịch vụ tài khoản Cá Con")?;
    let status = response.status().as_u16();
    let bytes = response.bytes().await?;
    if bytes.len() > 2 * 1024 * 1024 {
        bail!("Phản hồi Cá Con quá lớn");
    }
    let value: Value = serde_json::from_slice(&bytes)
        .context("Dịch vụ Cá Con trả dữ liệu không hợp lệ")?;
    Ok((status, value))
}
fn successful(status: u16, value: Value) -> anyhow::Result<Value> {
    if (200..300).contains(&status) {
        Ok(value)
    } else {
        bail!(
            "{}",
            value["message"]
                .as_str()
                .unwrap_or("Dịch vụ Cá Con tạm thời chưa sẵn sàng")
        )
    }
}
pub fn init<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("cacon-account")
        .invoke_handler(tauri::generate_handler![
            cacon_session,
            cacon_login_start,
            cacon_login_poll,
            cacon_login_cancel,
            cacon_logout,
            cacon_request
        ])
        .build()
}
#[tauri::command]
async fn cacon_session<R: Runtime>(
    app: AppHandle<R>,
) -> crate::api::Result<Value> {
    let Some(session) = load(&app).await? else {
        return Ok(Value::Null);
    };
    match api(Method::GET, "me", None, Some(&session.token)).await {
        Ok((401, _)) => {
            clear(&app).await?;
            Ok(Value::Null)
        }
        Ok((200, value)) => Ok(json!({"user":value["user"],"offline":false})),
        _ => Ok(json!({"user":session.user,"offline":true})),
    }
}
#[tauri::command]
async fn cacon_login_start<R: Runtime>(
    app: AppHandle<R>,
) -> crate::api::Result<Value> {
    let mut guard = FLOW.lock().await;
    let verifier = random_secret();
    let (status, value) = api(
        Method::POST,
        "device-start",
        Some(json!({"challenge":challenge(&verifier)})),
        None,
    )
    .await?;
    let value = successful(status, value)?;
    let id = value["deviceId"]
        .as_str()
        .context("Thiếu mã đăng nhập Cá Con")?
        .to_owned();
    if id.len() != 43
        || !id
            .bytes()
            .all(|x| x.is_ascii_alphanumeric() || x == b'-' || x == b'_')
    {
        return Err(anyhow::anyhow!("Mã đăng nhập Cá Con không hợp lệ").into());
    }
    let url = format!("{SITE}/auth/sign-in?device={id}");
    *guard = Some(LoginFlow {
        id,
        verifier,
        expires: now() + 600000,
    });
    app.opener().open_url(&url, None::<&str>)?;
    Ok(json!({"userCode":value["userCode"],"url":url}))
}
#[tauri::command]
async fn cacon_login_poll<R: Runtime>(
    app: AppHandle<R>,
) -> crate::api::Result<Value> {
    let mut guard = FLOW.lock().await;
    let Some(flow) = guard.as_ref() else {
        return Ok(json!({"status":"cancelled"}));
    };
    if flow.expires <= now() {
        *guard = None;
        return Ok(json!({"status":"expired"}));
    }
    let (status, value) = api(
        Method::POST,
        "device-poll",
        Some(json!({"deviceId":flow.id,"verifier":flow.verifier})),
        None,
    )
    .await?;
    let value = successful(status, value)?;
    if value["status"] == "complete" {
        let token = value["accessToken"]
            .as_str()
            .context("Thiếu phiên đăng nhập")?
            .to_owned();
        if token.len() != 43 {
            return Err(anyhow::anyhow!("Phiên đăng nhập không hợp lệ").into());
        }
        let session = Session {
            token,
            user: value["user"].clone(),
            expires: value["expiresAt"]
                .as_u64()
                .context("Thiếu thời hạn phiên")?,
        };
        let previous = load(&app).await.ok().flatten();
        save(&app, &session).await?;
        *guard = None;
        if let Some(previous) = previous {
            let _ = api(
                Method::POST,
                "logout",
                Some(json!({})),
                Some(&previous.token),
            )
            .await;
        }
        return Ok(json!({"status":"complete","user":session.user}));
    }
    if value["status"] == "denied" {
        *guard = None;
    }
    Ok(json!({"status":value["status"]}))
}
#[tauri::command]
async fn cacon_login_cancel() {
    *FLOW.lock().await = None;
}
#[tauri::command]
async fn cacon_logout<R: Runtime>(app: AppHandle<R>) -> crate::api::Result<()> {
    let mut guard = FLOW.lock().await;
    *guard = None;
    let session = load(&app).await.ok().flatten();
    clear(&app).await?;
    if let Some(session) = session {
        let _ = api(
            Method::POST,
            "logout",
            Some(json!({})),
            Some(&session.token),
        )
        .await;
    }
    Ok(())
}
#[tauri::command]
async fn cacon_request<R: Runtime>(
    app: AppHandle<R>,
    action: String,
    body: Option<Value>,
) -> crate::api::Result<Value> {
    if action == "sharing-preference" {
        let path = app.path().app_data_dir()?.join("yuno-sharing-consent.json");
        let mut preferences = match tokio::fs::read(&path).await {
            Ok(bytes) => {
                serde_json::from_slice::<Value>(&bytes).unwrap_or(json!({}))
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                json!({})
            }
            Err(error) => return Err(error.into()),
        };
        if !preferences.is_object() {
            preferences = json!({});
        }
        let mut changed = false;
        for key in ["enabled", "badgeEnabled"] {
            if let Some(value) = body
                .as_ref()
                .and_then(|v| v.get(key))
                .and_then(Value::as_bool)
            {
                preferences[key] = json!(value);
                changed = true;
            }
        }
        if changed {
            tokio::fs::create_dir_all(
                path.parent().context("Missing settings directory")?,
            )
            .await?;
            tokio::fs::write(&path, serde_json::to_vec(&preferences)?).await?;
        }
        return Ok(
            json!({"enabled":preferences["enabled"].as_bool().unwrap_or(false),"badgeEnabled":preferences["badgeEnabled"].as_bool().unwrap_or(true)}),
        );
    }
    if ![
        "friends",
        "friend-send",
        "friend-accept",
        "friend-reject",
        "friend-remove",
    ]
    .contains(&action.as_str())
    {
        return Err(anyhow::anyhow!("Thao tác Cá Con không hợp lệ").into());
    }
    let session = load(&app)
        .await?
        .context("Hãy đăng nhập tài khoản Cá Con trước")?;
    let method = if action == "friends" {
        Method::GET
    } else {
        Method::POST
    };
    let (status, value) =
        api(method, &action, body, Some(&session.token)).await?;
    if status == 401 {
        clear(&app).await?;
    }
    Ok(successful(status, value)?)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sharing_requires_explicit_boolean_consent() {
        assert!(sharing_consent(br#"{"enabled":true}"#));
        for bytes in [
            br#"{"enabled":false}"#.as_slice(),
            br#"{}"#,
            br#"{"enabled":"true"}"#,
            b"invalid",
        ] {
            assert!(!sharing_consent(bytes));
        }
    }
    #[test]
    fn pkce_challenge_is_standard_sha256() {
        assert_eq!(
            challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
        );
    }
    #[cfg(windows)]
    #[test]
    #[ignore = "Requires a loaded interactive Windows user profile; sandbox profile is not loaded"]
    fn windows_session_is_encrypted_and_authenticated() {
        let data = b"Cacon-test-token-only";
        let encrypted = protect(data, false).unwrap();
        assert_ne!(encrypted, data);
        assert_eq!(protect(&encrypted, true).unwrap(), data);
        let mut bad = encrypted;
        let n = bad.len() - 1;
        bad[n] ^= 1;
        assert!(protect(&bad, true).is_err());
    }
}

fn sharing_consent(bytes: &[u8]) -> bool {
    serde_json::from_slice::<Value>(bytes)
        .ok()
        .and_then(|v| v.get("enabled").and_then(Value::as_bool))
        .unwrap_or(false)
}

async fn sharing_enabled<R: Runtime>(
    app: &AppHandle<R>,
) -> anyhow::Result<bool> {
    let path = app.path().app_data_dir()?.join("yuno-sharing-consent.json");
    match tokio::fs::read(path).await {
        Ok(bytes) => Ok(sharing_consent(&bytes)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(false),
        Err(error) => Err(error.into()),
    }
}

async fn badges_enabled<R: Runtime>(
    app: &AppHandle<R>,
) -> anyhow::Result<bool> {
    let path = app.path().app_data_dir()?.join("yuno-sharing-consent.json");
    match tokio::fs::read(path).await {
        Ok(bytes) => Ok(serde_json::from_slice::<Value>(&bytes)
            .ok()
            .and_then(|v| v.get("badgeEnabled").and_then(Value::as_bool))
            .unwrap_or(true)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(true),
        Err(error) => Err(error.into()),
    }
}

/// Prepare only the scoped TAB badge ticket; personal account tokens never enter the game directory.
pub async fn prepare_tab_badge<R: Runtime>(
    app: &AppHandle<R>,
    instance_id: &str,
) -> anyhow::Result<Option<PathBuf>> {
    let Some(metadata) = theseus::instance::get(instance_id).await? else {
        return Ok(None);
    };
    if metadata.applied_content_set.game_version != "1.21.4"
        || metadata.applied_content_set.loader
            != theseus::prelude::ModLoader::Fabric
        || metadata.launch_blocked
    {
        return Ok(None);
    }
    if !theseus::process::get_by_instance_id(instance_id)
        .await?
        .is_empty()
    {
        return Ok(None);
    }
    let root = theseus::instance::get_full_path(instance_id).await?;
    let proof = root.join(".yuno").join("tab-badge.json");
    if proof.exists() {
        tokio::fs::remove_file(&proof).await?;
    }
    let jar = app.path().resolve(
        "resources/yuno-client-support-1.0.0.jar",
        tauri::path::BaseDirectory::Resource,
    )?;
    // Migrate only the exact component shipped by Yuno 7, preserving unrelated user files.
    for relative in [
        "mods/yuno-tab-badge-1.0.0.jar",
        "mods/yuno-tab-badge-1.0.0.jar.disabled",
    ] {
        let old = root.join(relative);
        if old.exists() {
            let bytes = tokio::fs::read(&old).await?;
            let digest = Sha256::digest(&bytes)
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect::<String>();
            if digest
                != "8f3dfac37408da334ed0ce502bae9811fcd7d012f6be95df8b0a48ad02d1cc25"
            {
                bail!(
                    "Tệp TAB cũ đã thay đổi; giữ nguyên tệp để tránh ghi đè mod của bạn"
                );
            }
            theseus::instance::remove_project(
                instance_id,
                "mods/yuno-tab-badge-1.0.0.jar",
            )
            .await?;
        }
    }
    let internal = root.join(".yuno/client-support.jar");
    tokio::fs::create_dir_all(
        internal.parent().context("Thiếu thư mục nội bộ Yuno")?,
    )
    .await?;
    tokio::fs::copy(jar, &internal).await?;
    let Some(default_id) = theseus::minecraft_auth::get_default_user().await?
    else {
        return Ok(None);
    };
    let Some(game) = theseus::minecraft_auth::users()
        .await?
        .into_iter()
        .find(|user| user.offline_profile.id == default_id)
    else {
        return Ok(None);
    };
    let local = match theseus::minecraft_skins::yuno_local_skin(default_id)
        .await
    {
        Ok(skin) => skin,
        Err(error) => {
            tracing::warn!(
                "Local skin unavailable; TAB support remains active: {error}"
            );
            None
        }
    };
    let skin = local.as_ref().and_then(|skin| {
        skin.texture.as_str().strip_prefix("data:image/png;base64,").map(|png| json!({
            "png":png,"model":if matches!(skin.variant,theseus::minecraft_skins::MinecraftSkinVariant::Slim){"slim"}else{"classic"}
        }))
    });
    let name = game.offline_profile.name;
    tokio::fs::write(
        root.join(".yuno/skin.json"),
        serde_json::to_vec(&json!({"minecraftName":name,"skin":skin}))?,
    )
    .await?;
    let badge_enabled = badges_enabled(app).await?;
    tokio::fs::write(
        root.join(".yuno/badge-launch.json"),
        serde_json::to_vec(
            &json!({"minecraftName":name,"enabled":badge_enabled}),
        )?,
    )
    .await?;
    if !badge_enabled {
        return Ok(Some(internal));
    }
    let account = if sharing_enabled(app).await? {
        match load(app).await {
            Ok(account) => account,
            Err(error) => {
                tracing::warn!(
                    "Shared skin account unavailable; using guest TAB session: {error}"
                );
                None
            }
        }
    } else {
        None
    };
    let skin = if account.is_some() { skin } else { None };
    let account_token = account.map(|account| account.token);
    let launch_id = format!("{}-{}", now(), name);
    tokio::fs::write(root.join(".yuno/launch-id"), &launch_id).await?;
    let mut ticket = tokio::spawn(mint_badge_ticket(
        proof,
        name,
        skin,
        account_token,
        launch_id,
    ));
    match tokio::time::timeout(Duration::from_secs(3), &mut ticket).await {
        Ok(Ok(Ok(()))) => {}
        Ok(_) => tracing::warn!(
            "Yuno sharing unavailable; local skins remain enabled"
        ),
        Err(_) => tracing::info!(
            "Yuno sharing will finish connecting in the background"
        ),
    }

    Ok(Some(internal))
}

async fn mint_badge_ticket(
    proof: PathBuf,
    name: String,
    skin: Option<Value>,
    account_token: Option<String>,
    launch_id: String,
) -> anyhow::Result<()> {
    let (status, response) = api(
        Method::POST,
        if account_token.is_some() {
            "badge-start"
        } else {
            "badge-guest-start"
        },
        Some(json!({"minecraftName":name,"skin":skin})),
        account_token.as_deref(),
    )
    .await?;
    let response = successful(status, response)?;
    let token = response["badgeToken"]
        .as_str()
        .context("Missing sharing ticket")?;
    if token.len() != 43 {
        bail!("Invalid sharing ticket");
    }
    let marker = proof
        .parent()
        .context("Missing sharing directory")?
        .join("launch-id");
    if tokio::fs::read_to_string(marker).await? != launch_id {
        return Ok(());
    }
    let temporary = proof.with_extension("tmp");
    tokio::fs::write(&temporary,serde_json::to_vec(&json!({"minecraftName":name,"badgeToken":token,"issuedAt":now(),"expiresAt":response["expiresAt"]}))?).await?;
    tokio::fs::rename(temporary, proof).await?;
    Ok(())
}
