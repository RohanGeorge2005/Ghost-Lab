use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct GhostDropSettings {
    pub enabled: bool,
    pub always_on_top: bool,
    pub require_confirmation: bool,
    pub notifications_enabled: bool,
    pub widget_x: Option<i32>,
    pub widget_y: Option<i32>,
    pub active_room_id: Option<String>,
    pub active_room_name: Option<String>,
    pub active_room_expires_at: Option<String>,
    pub receiver_label: Option<String>,
    pub transfer_mode: String,
    pub auth_token: Option<String>,
}

impl Default for GhostDropSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            always_on_top: true,
            require_confirmation: true,
            notifications_enabled: true,
            widget_x: None,
            widget_y: None,
            active_room_id: None,
            active_room_name: None,
            active_room_expires_at: None,
            receiver_label: None,
            transfer_mode: "auto".to_string(),
            auth_token: None,
        }
    }
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok(dir.join("ghostdrop_settings.json"))
}

pub fn load_settings(app: &AppHandle) -> GhostDropSettings {
    let Ok(path) = settings_path(app) else {
        return GhostDropSettings::default();
    };
    let Ok(raw) = fs::read_to_string(path) else {
        return GhostDropSettings::default();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

pub fn save_settings(app: &AppHandle, settings: &GhostDropSettings) -> Result<(), String> {
    let path = settings_path(app)?;
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;
    fs::write(path, json).map_err(|e| format!("Failed to write settings: {e}"))
}
