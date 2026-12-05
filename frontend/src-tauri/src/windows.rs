use crate::settings::{load_settings, save_settings};
use tauri::{AppHandle, Manager, PhysicalPosition, Position};

const WIDGET_SIZE: i32 = 72;
const PANEL_WIDTH: i32 = 380;
const PANEL_HEIGHT: i32 = 540;
const EDGE_MARGIN: i32 = 24;

pub fn clamp_to_monitors(app: &AppHandle, x: i32, y: i32, width: i32, height: i32) -> (i32, i32) {
    if let Ok(monitors) = app.available_monitors() {
        for m in &monitors {
            let pos = m.position();
            let size = m.size();
            let left = pos.x;
            let top = pos.y;
            let right = pos.x + size.width as i32;
            let bottom = pos.y + size.height as i32;

            if x + width / 2 >= left && x + width / 2 <= right && y + height / 2 >= top && y + height / 2 <= bottom {
                let cx = x.clamp(left, (right - width).max(left));
                let cy = y.clamp(top, (bottom - height).max(top));
                return (cx, cy);
            }
        }
        // Fallback to primary monitor bottom-right corner
        if let Ok(Some(primary)) = app.primary_monitor() {
            let pos = primary.position();
            let size = primary.size();
            let dx = pos.x + size.width as i32 - width - EDGE_MARGIN;
            let dy = pos.y + size.height as i32 - height - 72;
            return (dx.max(pos.x), dy.max(pos.y));
        }
    }
    (100, 100)
}

pub fn position_widget_initial(app: &AppHandle) {
    let Some(widget) = app.get_webview_window("ghostdrop") else {
        return;
    };
    let settings = load_settings(app);
    let (x, y) = match (settings.widget_x, settings.widget_y) {
        (Some(sx), Some(sy)) => clamp_to_monitors(app, sx, sy, WIDGET_SIZE, WIDGET_SIZE),
        _ => clamp_to_monitors(app, -1, -1, WIDGET_SIZE, WIDGET_SIZE),
    };
    let _ = widget.set_position(Position::Physical(PhysicalPosition { x, y }));
    let _ = widget.set_always_on_top(settings.always_on_top);
    if settings.enabled {
        let _ = widget.show();
    }
}

pub fn persist_widget_position(app: &AppHandle) {
    let Some(widget) = app.get_webview_window("ghostdrop") else {
        return;
    };
    if let Ok(pos) = widget.outer_position() {
        let mut settings = load_settings(app);
        settings.widget_x = Some(pos.x);
        settings.widget_y = Some(pos.y);
        let _ = save_settings(app, &settings);
    }
}

pub fn show_main_window(app: &AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.unminimize();
        let _ = main.show();
        let _ = main.set_focus();
    }
}

pub fn hide_main_window(app: &AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.hide();
    }
}

pub fn show_widget(app: &AppHandle) {
    if let Some(widget) = app.get_webview_window("ghostdrop") {
        let _ = widget.show();
    }
}

pub fn hide_widget(app: &AppHandle) {
    if let Some(widget) = app.get_webview_window("ghostdrop") {
        let _ = widget.hide();
    }
    if let Some(panel) = app.get_webview_window("ghostdrop-panel") {
        let _ = panel.hide();
    }
}

pub fn show_panel_near_widget(app: &AppHandle) {
    let Some(panel) = app.get_webview_window("ghostdrop-panel") else {
        return;
    };
    if let Some(widget) = app.get_webview_window("ghostdrop") {
        if let Ok(wpos) = widget.outer_position() {
            let target_x = wpos.x - PANEL_WIDTH - 12;
            let target_y = wpos.y - PANEL_HEIGHT + WIDGET_SIZE;
            let (cx, cy) = clamp_to_monitors(app, target_x, target_y, PANEL_WIDTH, PANEL_HEIGHT);
            let _ = panel.set_position(Position::Physical(PhysicalPosition { x: cx, y: cy }));
        }
    }
    let _ = panel.show();
    let _ = panel.set_focus();
}

pub fn toggle_panel(app: &AppHandle) {
    let Some(panel) = app.get_webview_window("ghostdrop-panel") else {
        return;
    };
    if panel.is_visible().unwrap_or(false) {
        let _ = panel.hide();
    } else {
        show_panel_near_widget(app);
    }
}
