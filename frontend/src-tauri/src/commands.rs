use crate::filesystem::{self, ScanResult};
use crate::settings::{load_settings, save_settings, GhostDropSettings};
use crate::windows::{
    clamp_to_monitors, hide_main_window, hide_widget, persist_widget_position, show_main_window,
    show_panel_near_widget, show_widget, toggle_panel,
};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, Position};

#[tauri::command]
pub fn get_ghostdrop_settings(app: AppHandle) -> GhostDropSettings {
    load_settings(&app)
}

#[tauri::command]
pub fn save_ghostdrop_settings(app: AppHandle, settings: GhostDropSettings) -> Result<(), String> {
    save_settings(&app, &settings)?;
    if let Some(widget) = app.get_webview_window("ghostdrop") {
        let _ = widget.set_always_on_top(settings.always_on_top);
        if settings.enabled {
            let _ = widget.show();
        } else {
            hide_widget(&app);
        }
    }
    let _ = app.emit("ghostdrop://settings-changed", &settings);
    Ok(())
}

#[tauri::command]
pub fn show_main_window_cmd(app: AppHandle, route: Option<String>) {
    show_main_window(&app);
    if let Some(r) = route {
        let _ = app.emit("ghostlab://navigate", r);
    }
}

#[tauri::command]
pub fn hide_main_window_cmd(app: AppHandle) {
    hide_main_window(&app);
}

#[tauri::command]
pub fn show_ghostdrop_widget_cmd(app: AppHandle) {
    show_widget(&app);
}

#[tauri::command]
pub fn hide_ghostdrop_widget_cmd(app: AppHandle) {
    hide_widget(&app);
}

#[tauri::command]
pub fn toggle_ghostdrop_panel_cmd(app: AppHandle) {
    toggle_panel(&app);
}

#[tauri::command]
pub fn show_ghostdrop_panel_cmd(app: AppHandle) {
    show_panel_near_widget(&app);
}

#[tauri::command]
pub fn hide_ghostdrop_panel_cmd(app: AppHandle) {
    if let Some(panel) = app.get_webview_window("ghostdrop-panel") {
        let _ = panel.hide();
    }
}

#[tauri::command]
pub fn persist_widget_position_cmd(app: AppHandle) {
    persist_widget_position(&app);
}

#[tauri::command]
pub fn reset_widget_position_cmd(app: AppHandle) -> Result<(), String> {
    let mut settings = load_settings(&app);
    settings.widget_x = None;
    settings.widget_y = None;
    save_settings(&app, &settings)?;
    if let Some(widget) = app.get_webview_window("ghostdrop") {
        let (x, y) = clamp_to_monitors(&app, -1, -1, 72, 72);
        let _ = widget.set_position(Position::Physical(PhysicalPosition { x, y }));
    }
    let _ = app.emit("ghostdrop://settings-changed", &settings);
    Ok(())
}

#[tauri::command]
pub fn scan_dropped_paths_cmd(paths: Vec<String>) -> ScanResult {
    filesystem::scan_paths(paths)
}

#[tauri::command]
pub fn compute_file_sha256_cmd(path: String) -> Result<String, String> {
    filesystem::compute_file_sha256(&path)
}

#[tauri::command]
pub fn read_local_file_chunk_cmd(
    path: String,
    offset: u64,
    length: usize,
) -> Result<Vec<u8>, String> {
    filesystem::read_file_chunk(&path, offset, length)
}

#[tauri::command]
pub fn quit_app_cmd(app: AppHandle) {
    app.exit(0);
}
