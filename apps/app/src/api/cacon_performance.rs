use anyhow::{Context, bail};
use serde_json::{Value, json};
use std::path::Path;
use theseus::prelude::*;

fn merge(target: &mut Value, patch: Value) {
    match patch {
        Value::Object(patch) => {
            if !target.is_object() {
                *target = json!({});
            }
            for (key, value) in patch {
                merge(&mut target[&key], value);
            }
        }
        value => *target = value,
    }
}
fn patch_json(path: &Path, patch: Value) -> anyhow::Result<()> {
    if path.is_symlink() {
        bail!("Không ghi đè liên kết cấu hình");
    }
    let mut config = if path.exists() {
        let bytes = std::fs::read(path)?;
        if bytes.len() > 2 * 1024 * 1024 {
            bail!("Tệp cấu hình quá lớn");
        }
        serde_json::from_slice(&bytes)
            .context("Cấu hình JSON không hợp lệ; giữ nguyên tệp")?
    } else {
        json!({})
    };
    if !config.is_object() {
        bail!("Cấu hình phải là JSON object");
    }
    merge(&mut config, patch);
    if path
        .file_name()
        .is_some_and(|name| name == "sodium-extra-options.json")
    {
        if let Some(map) = config
            .pointer_mut("/particle_settings/other_map")
            .and_then(Value::as_object_mut)
        {
            for value in map.values_mut() {
                *value = Value::Bool(true);
            }
        }
    }
    if path.exists() {
        let backup = path.with_extension("json.before-yuno-preset.bak");
        if !backup.exists() {
            std::fs::copy(path, backup)?;
        }
    }
    let temporary = path.with_extension("json.yuno-tmp");
    std::fs::write(&temporary, serde_json::to_vec_pretty(&config)?)?;
    std::fs::rename(temporary, path)?;
    Ok(())
}
pub async fn apply(id: &str) -> anyhow::Result<()> {
    let m = theseus::instance::get(id)
        .await?
        .context("Không tìm thấy bản Minecraft")?;
    if m.applied_content_set.game_version != "1.21.4"
        || m.applied_content_set.loader != ModLoader::Fabric
    {
        bail!("Cấu hình này dành cho Fabric 1.21.4");
    }
    if m.content_locked
        || m.instance.install_stage.as_str() != "installed"
        || !theseus::process::get_by_instance_id(id).await?.is_empty()
    {
        bail!("Đóng Minecraft trước khi áp dụng cấu hình");
    }
    let root = theseus::instance::get_full_path(id).await?;
    tokio::task::spawn_blocking(move || ->anyhow::Result<()> {
        let options=root.join("options.txt");
        let options_backup=root.join("options.txt.before-yuno-preset.bak");
        if options.exists() && !options_backup.exists(){std::fs::copy(&options,options_backup)?;}
        let dir=root.join("config");std::fs::create_dir_all(&dir)?;
        patch_json(&dir.join("sodium-options.json"),json!({
            "quality":{"weather_quality":"FAST","leaves_quality":"FAST","enable_vignette":true},
            "performance":{"chunk_builder_threads":0,"always_defer_chunk_updates":false,"animate_only_visible_textures":false,"use_entity_culling":false,"use_fog_occlusion":false,"use_block_face_culling":false,"use_no_error_g_l_context":false},
            "advanced":{"use_advanced_staging_buffers":true,"cpu_render_ahead_limit":3}
        }))?;
        patch_json(&dir.join("sodium-extra-options.json"),json!({
            "animation_settings":{"animation":true,"water":true,"lava":true,"fire":true,"portal":true,"block_animations":true,"sculk_sensor":true},
            "particle_settings":{"particles":false,"rain_splash":true,"block_break":true,"block_breaking":true},
            "detail_settings":{"sky":false,"stars":false,"sun":false,"moon":false,"rain_snow":false,"biome_colors":false,"sky_colors":false},
            "render_settings":{"fog_distance":0,"fog_start":100,"multi_dimension_fog_control":false,"light_updates":false,"item_frame":true,"armor_stand":true,"painting":true,"beacon_beam":true,"limit_beacon_beam_height":false,"enchanting_table_book":true,"piston":true,"item_frame_name_tag":true,"player_name_tag":true},
            "extra_settings":{"overlay_corner":"TOP_LEFT","text_contrast":"NONE","show_fps":false,"show_f_p_s_extended":true,"show_coords":false,"reduce_resolution_on_mac":false,"use_adaptive_sync":false,"cloud_height":192,"cloud_distance":100,"toasts":true,"advancement_toast":true,"recipe_toast":true,"system_toast":true,"tutorial_toast":true,"instant_sneak":false,"prevent_shaders":false,"steady_debug_hud":true,"steady_debug_hud_refresh_interval":1}
        }))?;
        let iris=dir.join("iris.properties");
        if iris.is_symlink(){bail!("Không ghi đè liên kết cấu hình");}
        let old=if iris.exists(){std::fs::read_to_string(&iris)?}else{String::new()};
        let mut lines:Vec<String>=old.lines().filter(|line| !line.starts_with("maxShadowRenderDistance=") && !line.starts_with("colorSpace=")).map(str::to_owned).collect();
        lines.push("maxShadowRenderDistance=0".into());lines.push("colorSpace=SRGB".into());
        if iris.exists(){let backup=iris.with_extension("properties.before-yuno-preset.bak");if !backup.exists(){std::fs::copy(&iris,backup)?;}}
        std::fs::write(&iris,format!("{}\n",lines.join("\n")))?;
        Ok(())
    }).await??;
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn merges_without_erasing_unrelated_settings() {
        let mut target = json!({"quality":{"unknown":7},"user":true});
        merge(&mut target, json!({"quality":{"weather_quality":"FAST"}}));
        assert_eq!(target["quality"]["unknown"], 7);
        assert_eq!(target["quality"]["weather_quality"], "FAST");
        assert_eq!(target["user"], true);
    }
}
