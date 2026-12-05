mod commands;
mod filesystem;
mod settings;
mod tray;
mod windows;

use tauri::{DragDropEvent, Emitter, Manager, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .setup(|app| {
            let handle = app.handle().clone();
            tray::build_tray(&handle)?;
            windows::position_widget_initial(&handle);

            // Handle main window close -> hide to tray
            if let Some(main_win) = app.get_webview_window("main") {
                let win_clone = main_win.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
            }

            // Handle ghostdrop widget movement & native drag-and-drop
            if let Some(widget) = app.get_webview_window("ghostdrop") {
                let app_handle = handle.clone();
                widget.on_window_event(move |event| match event {
                    WindowEvent::Moved(_) => {
                        windows::persist_widget_position(&app_handle);
                    }
                    WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) => {
                        let str_paths: Vec<String> = paths
                            .iter()
                            .map(|p| p.to_string_lossy().to_string())
                            .collect();
                        let scan = filesystem::scan_paths(str_paths);
                        windows::show_panel_near_widget(&app_handle);
                        let _ = app_handle.emit("ghostdrop://files-dropped", scan);
                    }
                    _ => {}
                });
            }

            // Also handle native drag-and-drop directly onto the compact panel
            if let Some(panel) = app.get_webview_window("ghostdrop-panel") {
                let app_handle = handle.clone();
                panel.on_window_event(move |event| {
                    if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event {
                        let str_paths: Vec<String> = paths
                            .iter()
                            .map(|p| p.to_string_lossy().to_string())
                            .collect();
                        let scan = filesystem::scan_paths(str_paths);
                        let _ = app_handle.emit("ghostdrop://files-dropped", scan);
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_ghostdrop_settings,
            commands::save_ghostdrop_settings,
            commands::show_main_window_cmd,
            commands::hide_main_window_cmd,
            commands::show_ghostdrop_widget_cmd,
            commands::hide_ghostdrop_widget_cmd,
            commands::toggle_ghostdrop_panel_cmd,
            commands::show_ghostdrop_panel_cmd,
            commands::hide_ghostdrop_panel_cmd,
            commands::persist_widget_position_cmd,
            commands::reset_widget_position_cmd,
            commands::scan_dropped_paths_cmd,
            commands::compute_file_sha256_cmd,
            commands::read_local_file_chunk_cmd,
            commands::quit_app_cmd,
        ])
        .run(tauri::generate_context!())
        .expect("error while running GHOSTLAB desktop application");
}
