use crate::settings::{load_settings, save_settings};
use crate::windows::{hide_widget, show_main_window, show_panel_near_widget, show_widget};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter,
};

pub fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let settings = load_settings(app);
    let receiver_text = settings
        .active_room_name
        .as_deref()
        .map(|r| format!("Room: {r}"))
        .unwrap_or_else(|| "Room: None selected".to_string());

    let open_item = MenuItem::with_id(app, "open_ghostlab", "Open GhostLab", true, None::<&str>)?;
    let show_drop = MenuItem::with_id(app, "show_ghostdrop", "Show GhostDrop", true, None::<&str>)?;
    let hide_drop = MenuItem::with_id(app, "hide_ghostdrop", "Hide GhostDrop", true, None::<&str>)?;
    let toggle_drop = MenuItem::with_id(
        app,
        "toggle_ghostdrop",
        if settings.enabled { "Disable GhostDrop" } else { "Enable GhostDrop" },
        true,
        None::<&str>,
    )?;
    let receiver_info = MenuItem::with_id(app, "receiver_info", receiver_text, false, None::<&str>)?;
    let transfers_item = MenuItem::with_id(app, "show_transfers", "Active Transfers", true, None::<&str>)?;
    let settings_item = MenuItem::with_id(app, "open_settings", "Settings", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit GhostLab", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &open_item,
            &PredefinedMenuItem::separator(app)?,
            &show_drop,
            &hide_drop,
            &toggle_drop,
            &PredefinedMenuItem::separator(app)?,
            &receiver_info,
            &transfers_item,
            &settings_item,
            &PredefinedMenuItem::separator(app)?,
            &quit_item,
        ],
    )?;

    let icon = app.default_window_icon().cloned();
    let mut builder = TrayIconBuilder::with_id("ghostlab-tray")
        .menu(&menu)
        .tooltip("GHOSTLAB — Your Digital Workspace")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open_ghostlab" => show_main_window(app),
            "show_ghostdrop" => show_widget(app),
            "hide_ghostdrop" => hide_widget(app),
            "toggle_ghostdrop" => {
                let mut s = load_settings(app);
                s.enabled = !s.enabled;
                let _ = save_settings(app, &s);
                if s.enabled {
                    show_widget(app);
                } else {
                    hide_widget(app);
                }
                let _ = app.emit("ghostdrop://settings-changed", s);
            }
            "show_transfers" => show_panel_near_widget(app),
            "open_settings" => {
                show_main_window(app);
                let _ = app.emit("ghostlab://navigate", "/ghostdrop-settings");
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    if let Some(ic) = icon {
        builder = builder.icon(ic);
    }

    builder.build(app)?;
    Ok(())
}
