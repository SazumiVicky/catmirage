(() => {
  const sazumi_freeze_state = {
    sazumi_mode: new URLSearchParams(window.location.search).get("mode") || "hub",
    sazumi_status: {
      sazumi_overlay_granted: false,
      sazumi_a11y_granted: false,
      sazumi_pinned_pkg: "",
      sazumi_pinned_app_name: "Auto Detect",
      sazumi_notif_granted: false,
      sazumi_service_armed: false,
      sazumi_projection_active: false,
      sazumi_pill_visible: false,
      sazumi_pill_preferred: true,
      sazumi_has_session: false,
      sazumi_capture_count: 0,
      sazumi_api_level: 35,
      sazumi_supports_a11y_shot: true,
      sazumi_version: "2.0.0"
    },
    sazumi_session: null,
    sazumi_nodes: [],
    sazumi_installed_apps: [],
    sazumi_apk_inspect_context: null,
    sazumi_apk_inspect_data: null,
    sazumi_selected_id: null,
    sazumi_filter_mode: "all",
    sazumi_tool_mode: "select",
    sazumi_eyedropper_target: null,
    sazumi_eyedropper_active: false,
    sazumi_eyedropper_hex: "#FFFFFF",
    sazumi_present_mode: false,
    sazumi_peek_original: false,
    sazumi_history: [],
    sazumi_lasso_start: null,
    sazumi_last_tap_ts: 0,
    sazumi_image_loaded_id: null
  };

  const sazumi_el = {};
  let sazumi_toast_timer = null;

  function sazumi_has_native_bridge() {
    return typeof window.sazumi_bridge === "object" && window.sazumi_bridge !== null;
  }

  function sazumi_haptic(kind) {
    if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_haptic) {
      window.sazumi_bridge.sazumi_haptic(kind || "light");
    }
  }

  function sazumi_open_external(url) {
    sazumi_haptic("light");
    if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_open_url) {
      window.sazumi_bridge.sazumi_open_url(url);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  function sazumi_show_toast(message) {
    if (!sazumi_el.toast) return;
    sazumi_el.toast.textContent = message;
    sazumi_el.toast.classList.remove("sazumi_hidden");
    clearTimeout(sazumi_toast_timer);
    sazumi_toast_timer = setTimeout(() => {
      sazumi_el.toast.classList.add("sazumi_hidden");
    }, 2200);
  }

  function sazumi_cache_elements() {
    const ids = [
      "sazumi_hub_view",
      "sazumi_canvas_view",
      "sazumi_runtime_badge",
      "sazumi_btn_open_last",
      "sazumi_hero_status_title",
      "sazumi_metric_captures",
      "sazumi_metric_api",
      "sazumi_perm_overlay_btn",
      "sazumi_perm_target_btn",
      "sazumi_pinned_app_sub",
      "sazumi_hub_app_picker_anchor",
      "sazumi_hub_app_picker_close",
      "sazumi_hub_apk_back",
      "sazumi_hub_app_browse",
      "sazumi_hub_app_search",
      "sazumi_hub_app_list",
      "sazumi_hub_apk_detail",
      "sazumi_hub_apk_name",
      "sazumi_hub_apk_ver",
      "sazumi_hub_apk_pkg",
      "sazumi_hub_apk_fw",
      "sazumi_hub_apk_cnt",
      "sazumi_hub_sys_cnt",
      "sazumi_hub_apk_fonts",
      "sazumi_hub_apk_pin_btn",
      "sazumi_perm_a11y_btn",
      "sazumi_perm_projection_btn",
      "sazumi_perm_stealth_btn",
      "sazumi_perm_notif_btn",
      "sazumi_credit_link",
      "sazumi_a11y_anchor",
      "sazumi_a11y_guide_close",
      "sazumi_btn_open_app_info",
      "sazumi_btn_open_a11y_direct",
      "sazumi_disclaimer_veil",
      "sazumi_disclaimer_accept",
      "sazumi_modal_credit_btn",
      "sazumi_btn_arm_primary",
      "sazumi_arm_label",
      "sazumi_btn_import_img",
      "sazumi_btn_sandbox",
      "sazumi_btn_toggle_pill",
      "sazumi_pill_toggle_label",
      "sazumi_btn_instant_freeze",
      "sazumi_canvas_stage",
      "sazumi_mirage_canvas",
      "sazumi_reticle_layer",
      "sazumi_lasso_box",
      "sazumi_eyedropper_ring",
      "sazumi_top_hud",
      "sazumi_hud_close",
      "sazumi_hud_filter",
      "sazumi_hud_filter_label",
      "sazumi_hud_node_count",
      "sazumi_hud_lasso",
      "sazumi_hud_undo",
      "sazumi_hud_peek",
      "sazumi_hud_export",
      "sazumi_scan_status",
      "sazumi_protected_anchor",
      "sazumi_protected_close",
      "sazumi_protected_import_btn",
      "sazumi_editor_anchor",
      "sazumi_app_picker_anchor",
      "sazumi_app_picker_close",
      "sazumi_canvas_apk_back",
      "sazumi_canvas_app_browse",
      "sazumi_app_search_input",
      "sazumi_app_list_scroll",
      "sazumi_canvas_apk_detail",
      "sazumi_canvas_apk_name",
      "sazumi_canvas_apk_ver",
      "sazumi_canvas_apk_pkg",
      "sazumi_canvas_apk_fw",
      "sazumi_canvas_apk_cnt",
      "sazumi_canvas_sys_cnt",
      "sazumi_canvas_apk_fonts",
      "sazumi_canvas_apk_apply_btn",
      "sazumi_export_anchor",
      "sazumi_node_source_tag",
      "sazumi_node_kind_tag",
      "sazumi_node_dims_tag",
      "sazumi_node_reset_btn",
      "sazumi_node_done_btn",
      "sazumi_detected_font_name",
      "sazumi_detected_font_meta",
      "sazumi_btn_pick_app_fonts",
      "sazumi_app_font_btn_label",
      "sazumi_node_text_input",
      "sazumi_numeric_bar",
      "sazumi_panel_type",
      "sazumi_panel_inpaint",
      "sazumi_panel_position",
      "sazumi_clone_mode_group",
      "sazumi_font_chips",
      "sazumi_slider_size",
      "sazumi_val_size",
      "sazumi_weight_group",
      "sazumi_align_group",
      "sazumi_slider_tracking",
      "sazumi_fg_auto_swatch",
      "sazumi_fg_picker",
      "sazumi_fg_eyedropper",
      "sazumi_inpaint_mode_group",
      "sazumi_diff_mode_group",
      "sazumi_slider_bleed",
      "sazumi_val_bleed",
      "sazumi_slider_grain",
      "sazumi_val_grain",
      "sazumi_bg_auto_swatch",
      "sazumi_bg_picker",
      "sazumi_bg_eyedropper",
      "sazumi_bg_hex_label",
      "sazumi_val_offset",
      "sazumi_slider_ox",
      "sazumi_val_ox",
      "sazumi_slider_oy",
      "sazumi_val_oy",
      "sazumi_row_flow_group",
      "sazumi_slider_scalex",
      "sazumi_val_scalex",
      "sazumi_export_edits_tag",
      "sazumi_export_close_btn",
      "sazumi_act_present",
      "sazumi_act_lock_overlay",
      "sazumi_act_save_png",
      "sazumi_act_share_png",
      "sazumi_act_reset_all",
      "sazumi_toast"
    ];
    ids.forEach((id) => {
      const key = id.replace(/^sazumi_/, "");
      sazumi_el[key] = document.getElementById(id);
    });
  }

  function sazumi_apply_mode(mode) {
    sazumi_freeze_state.sazumi_mode = mode;
    document.body.setAttribute("data-sazumi-mode", mode);
    if (mode === "canvas") {
      sazumi_el.hub_view.classList.add("sazumi_hidden");
      sazumi_el.canvas_view.classList.remove("sazumi_hidden");
    } else {
      sazumi_el.canvas_view.classList.add("sazumi_hidden");
      sazumi_el.hub_view.classList.remove("sazumi_hidden");
    }
  }

  function sazumi_show_launch_disclaimer_if_needed() {
    if (sazumi_freeze_state.sazumi_mode !== "hub") return;
    let ack = null;
    try {
      ack = sessionStorage.getItem("sazumi_disclaimer_ack");
    } catch (_e) {
    }
    if (!ack) {
      sazumi_el.disclaimer_veil.classList.remove("sazumi_hidden");
    }
  }

  function sazumi_render_hub() {
    const st = sazumi_freeze_state.sazumi_status;
    sazumi_el.metric_captures.textContent = String(st.sazumi_capture_count || 0).padStart(2, "0");
    sazumi_el.metric_api.textContent = `API ${st.sazumi_api_level || 35}`;

    const armed = Boolean(st.sazumi_service_armed);
    const zeroOverlay = armed && !st.sazumi_pill_visible;
    sazumi_el.runtime_badge.textContent = armed
      ? zeroOverlay
        ? "ARMED · ZERO OVERLAY"
        : st.sazumi_projection_active
          ? "ARMED · PROJECTION LIVE"
          : "ARMED · STANDBY"
      : "STANDBY · NON-ROOT";

    sazumi_el.hero_status_title.textContent = armed
      ? zeroOverlay
        ? "Zero-Overlay Live"
        : "CAT. Trigger Live"
      : "Ready to Freeze";
    sazumi_el.arm_label.textContent = armed ? "Disarm Spatial Engine" : "Arm Spatial Engine";
    sazumi_el.btn_arm_primary.classList.toggle("sazumi_is_armed", armed);
    sazumi_el.pill_toggle_label.textContent = st.sazumi_pill_visible ? "Trigger On" : "Trigger Off";
    sazumi_el.btn_open_last.classList.toggle("sazumi_hidden", !st.sazumi_has_session);

    sazumi_update_perm_row("overlay", st.sazumi_overlay_granted, sazumi_el.perm_overlay_btn, "Active", "Grant");
    sazumi_update_perm_row("stealth", zeroOverlay, sazumi_el.perm_stealth_btn, "Active", "Enable");
    const pinnedName = st.sazumi_pinned_app_name || "Auto Detect";
    sazumi_el.perm_target_btn.textContent = st.sazumi_pinned_pkg ? pinnedName.slice(0, 10) : "Inspect";
    sazumi_el.pinned_app_sub.textContent = st.sazumi_pinned_pkg
      ? `Pinned: ${pinnedName} · APK fonts locked`
      : "Auto OCR · inspect any APK font live";
    sazumi_update_perm_row("a11y", st.sazumi_a11y_granted, sazumi_el.perm_a11y_btn, "Connected", "Guide");
    sazumi_update_perm_row("projection", st.sazumi_projection_active, sazumi_el.perm_projection_btn, "Streaming", "Arm");
    sazumi_update_perm_row("notif", st.sazumi_notif_granted, sazumi_el.perm_notif_btn, "Allowed", "Allow");
  }

  function sazumi_update_perm_row(permKey, active, btn, onLabel, offLabel) {
    const row = document.querySelector(`[data-sazumi-perm="${permKey}"]`);
    if (row) row.classList.toggle("sazumi_perm_ok", Boolean(active));
    if (btn) {
      btn.textContent = active ? onLabel : offLabel;
      btn.classList.toggle("sazumi_action_active", Boolean(active));
    }
  }

  function sazumi_hydrate_node(raw) {
    const style = raw.sazumi_style || {};
    const inkL = style.sazumi_ink_left ?? raw.sazumi_left;
    const inkT = style.sazumi_ink_top ?? raw.sazumi_top;
    const inkR = style.sazumi_ink_right ?? raw.sazumi_right;
    const inkB = style.sazumi_ink_bottom ?? raw.sazumi_bottom;
    const basePx = style.sazumi_font_px || Math.max(14, (inkB - inkT) / 0.72);
    return {
      sazumi_id: raw.sazumi_id,
      sazumi_text: raw.sazumi_text,
      sazumi_current_text: raw.sazumi_text,
      sazumi_left: raw.sazumi_left,
      sazumi_top: raw.sazumi_top,
      sazumi_right: raw.sazumi_right,
      sazumi_bottom: raw.sazumi_bottom,
      sazumi_ink_left: inkL,
      sazumi_ink_top: inkT,
      sazumi_ink_right: inkR,
      sazumi_ink_bottom: inkB,
      sazumi_baseline_y: style.sazumi_baseline_y || inkT + basePx * 0.72,
      sazumi_orig_baseline_y: style.sazumi_baseline_y || inkT + basePx * 0.72,
      sazumi_left_bearing: 0,
      sazumi_orig_left_bearing: 0,
      sazumi_orig_advance_w: 0,
      sazumi_sub_dx: 0,
      sazumi_orig_sub_dx: 0,
      sazumi_stroke_px: style.sazumi_stroke_px || 0,
      sazumi_scale_x: 1.0,
      sazumi_orig_scale_x: 1.0,
      sazumi_font_id: "builtin_sans",
      sazumi_orig_font_id: "builtin_sans",
      sazumi_font_label: "Native Sans",
      sazumi_orig_font_label: "Native Sans",
      sazumi_font_css: "sans-serif",
      sazumi_orig_font_css: "sans-serif",
      sazumi_font_source: "system",
      sazumi_font_italic: false,
      sazumi_font_match_pct: 90,
      sazumi_source: raw.sazumi_source || "ocr",
      sazumi_kind: raw.sazumi_kind || "text",
      sazumi_bg_hex: style.sazumi_bg_hex || "#060608",
      sazumi_bg_top_hex: style.sazumi_bg_top_hex || style.sazumi_bg_hex || "#060608",
      sazumi_bg_bottom_hex: style.sazumi_bg_bottom_hex || style.sazumi_bg_hex || "#060608",
      sazumi_fg_hex: style.sazumi_fg_hex || "#FFFFFF",
      sazumi_orig_fg_hex: style.sazumi_fg_hex || "#FFFFFF",
      sazumi_orig_bg_hex: style.sazumi_bg_hex || "#060608",
      sazumi_font_px: basePx,
      sazumi_orig_font_px: basePx,
      sazumi_font_weight: style.sazumi_font_weight || 400,
      sazumi_orig_font_weight: style.sazumi_font_weight || 400,
      sazumi_render_weight: style.sazumi_font_weight || 400,
      sazumi_orig_render_weight: style.sazumi_font_weight || 400,
      sazumi_micro_stroke: 0,
      sazumi_orig_micro_stroke: 0,
      sazumi_align: style.sazumi_align || "left",
      sazumi_orig_align: style.sazumi_align || "left",
      sazumi_inpaint_mode: "true_bg",
      sazumi_diff_mode: "smart",
      sazumi_clone_mode: "hybrid",
      sazumi_row_flow: "auto",
      sazumi_glyph_atlas: null,
      sazumi_style_dirty: false,
      sazumi_bleed: 2,
      sazumi_grain: 0,
      sazumi_tracking: 0,
      sazumi_orig_tracking: 0,
      sazumi_offset_x: 0,
      sazumi_offset_y: 0,
      sazumi_calibrated: false,
      sazumi_edited: false
    };
  }

  async function sazumi_merge_incoming_session(sessionObj) {
    if (!sessionObj || !sessionObj.sazumi_session_id) return;
    const isSameSession =
      sazumi_freeze_state.sazumi_session &&
      sazumi_freeze_state.sazumi_session.sazumi_session_id === sessionObj.sazumi_session_id;

    const existingEdits = new Map();
    if (isSameSession) {
      sazumi_freeze_state.sazumi_nodes.forEach((n) => {
        if (n.sazumi_edited) existingEdits.set(n.sazumi_text + "@" + n.sazumi_top, n);
      });
    } else {
      sazumi_freeze_state.sazumi_selected_id = null;
      sazumi_freeze_state.sazumi_history = [];
      sazumi_close_sheets();
    }

    const prevPkg = sazumi_freeze_state.sazumi_session ? sazumi_freeze_state.sazumi_session.sazumi_package : "";
    sazumi_freeze_state.sazumi_session = sessionObj;
    const pkgChanged = isSameSession && prevPkg !== sessionObj.sazumi_package;
    const hydrated = (sessionObj.sazumi_nodes || []).map((raw) => {
      const node = sazumi_hydrate_node(raw);
      const prev = existingEdits.get(node.sazumi_text + "@" + node.sazumi_top);
      return prev ? { ...node, ...prev, sazumi_id: node.sazumi_id } : node;
    });

    if (isSameSession) {
      sazumi_freeze_state.sazumi_nodes
        .filter((n) => n.sazumi_source === "manual")
        .forEach((manualNode) => hydrated.push(manualNode));
    }

    if (pkgChanged) {
      hydrated.forEach((n) => {
        if (!n.sazumi_edited) n.sazumi_calibrated = false;
      });
    }

    sazumi_freeze_state.sazumi_nodes = hydrated;
    sazumi_el.scan_status.classList.toggle("sazumi_hidden", Boolean(sessionObj.sazumi_inspection_ready));

    const ocrBlob = hydrated.map((n) => (n.sazumi_text || "").toLowerCase()).join(" ");
    const isOsHiddenFrame =
      sessionObj.sazumi_capture_method !== "gallery_import" &&
      Boolean(sessionObj.sazumi_inspection_ready) &&
      (ocrBlob.includes("disembunyikan dari berbagi layar") ||
        ocrBlob.includes("hidden from screen sharing") ||
        ocrBlob.includes("sensitive content") ||
        ocrBlob.includes("konten aplikasi disembunyikan") ||
        ocrBlob.includes("konten sensitif"));
    if (sazumi_el.protected_anchor) {
      sazumi_el.protected_anchor.classList.toggle("sazumi_sheet_dismissed", !isOsHiddenFrame);
    }

    const loadedFonts = await window.sazumi_inpaint_engine.sazumi_register_extracted_fonts(
      sessionObj.sazumi_extracted_fonts || []
    );

    const appName = sessionObj.sazumi_app_name || "App Font";
    sazumi_el.app_font_btn_label.textContent = appName.length > 12 ? appName.slice(0, 12) : appName;

    if (sazumi_freeze_state.sazumi_image_loaded_id !== sessionObj.sazumi_session_id) {
      sazumi_load_session_image(sessionObj);
    } else {
      window.sazumi_inpaint_engine.sazumi_index_screen_glyph_bank(sazumi_freeze_state.sazumi_nodes);
      if (loadedFonts.length > 0 && sazumi_freeze_state.sazumi_selected_id) {
        const sel = sazumi_get_selected_node();
        if (sel) {
          sel.sazumi_calibrated = false;
          window.sazumi_inpaint_engine.sazumi_match_node_font(sel);
          sazumi_sync_editor_controls(sel);
        }
      }
      sazumi_redraw_canvas();
      sazumi_render_reticles();
    }
  }

  function sazumi_load_session_image(sessionObj) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      sazumi_freeze_state.sazumi_image_loaded_id = sessionObj.sazumi_session_id;
      window.sazumi_inpaint_engine.sazumi_sync_source_bitmap(
        img,
        sessionObj.sazumi_width || img.naturalWidth,
        sessionObj.sazumi_height || img.naturalHeight
      );
      window.sazumi_inpaint_engine.sazumi_index_screen_glyph_bank(sazumi_freeze_state.sazumi_nodes);
      sazumi_redraw_canvas();
      sazumi_render_reticles();
    };
    img.src = sessionObj.sazumi_image_url;
  }

  function sazumi_get_canvas_viewport_rect() {
    const canvas = sazumi_el.mirage_canvas;
    const stageRect = sazumi_el.canvas_stage.getBoundingClientRect();
    const cw = canvas.width || 1080;
    const ch = canvas.height || 2400;
    const scale = Math.min(stageRect.width / cw, stageRect.height / ch);
    const drawW = cw * scale;
    const drawH = ch * scale;
    const offsetX = (stageRect.width - drawW) * 0.5;
    const offsetY = (stageRect.height - drawH) * 0.5;
    return { offsetX, offsetY, drawW, drawH, scale, cw, ch, stageRect };
  }

  function sazumi_pan_canvas_for_node(node) {
    if (!node) {
      sazumi_el.canvas_stage.style.transform = "translate3d(0, 0, 0)";
      return;
    }
    const vh = window.innerHeight || 800;
    const canvas = sazumi_el.mirage_canvas;
    const cw = canvas.width || 1080;
    const ch = canvas.height || 2400;
    const scale = Math.min(window.innerWidth / cw, vh / ch);
    const baseOffsetY = (vh - ch * scale) * 0.5;
    const nodeBottomScreen = baseOffsetY + (node.sazumi_ink_bottom ?? node.sazumi_bottom) * scale;
    const safeLimit = vh * 0.42;
    if (nodeBottomScreen > safeLimit) {
      const shift = Math.min(vh * 0.44, nodeBottomScreen - safeLimit + 20);
      sazumi_el.canvas_stage.style.transform = `translate3d(0, ${-Math.round(shift)}px, 0)`;
    } else {
      sazumi_el.canvas_stage.style.transform = "translate3d(0, 0, 0)";
    }
  }

  function sazumi_redraw_canvas() {
    window.sazumi_inpaint_engine.sazumi_render_frame(
      sazumi_el.mirage_canvas,
      sazumi_freeze_state.sazumi_nodes,
      sazumi_freeze_state.sazumi_peek_original
    );
    sazumi_update_hud_counters();
  }

  function sazumi_update_hud_counters() {
    const visible = sazumi_get_filtered_nodes();
    const editedCount = sazumi_freeze_state.sazumi_nodes.filter((n) => n.sazumi_edited).length;
    sazumi_el.hud_node_count.textContent = String(visible.length);
    sazumi_el.export_edits_tag.textContent = `${editedCount} ${editedCount === 1 ? "EDIT" : "EDITS"}`;
    sazumi_el.hud_undo.disabled = sazumi_freeze_state.sazumi_history.length === 0;
  }

  function sazumi_get_filtered_nodes() {
    const mode = sazumi_freeze_state.sazumi_filter_mode;
    if (mode === "clean") return [];
    if (mode === "numbers") {
      return sazumi_freeze_state.sazumi_nodes.filter(
        (n) =>
          n.sazumi_kind === "currency" ||
          n.sazumi_kind === "number" ||
          n.sazumi_kind === "percent"
      );
    }
    return sazumi_freeze_state.sazumi_nodes;
  }

  function sazumi_find_node_at(imgX, imgY) {
    const pad = 12;
    let best = null;
    let bestArea = Infinity;
    for (let i = 0; i < sazumi_freeze_state.sazumi_nodes.length; i++) {
      const n = sazumi_freeze_state.sazumi_nodes[i];
      const l = n.sazumi_ink_left ?? n.sazumi_left;
      const t = n.sazumi_ink_top ?? n.sazumi_top;
      const r = n.sazumi_ink_right ?? n.sazumi_right;
      const b = n.sazumi_ink_bottom ?? n.sazumi_bottom;
      if (imgX >= l - pad && imgX <= r + pad && imgY >= t - pad && imgY <= b + pad) {
        const area = (r - l) * (b - t);
        if (area < bestArea) {
          bestArea = area;
          best = n;
        }
      }
    }
    return best;
  }

  function sazumi_render_reticles() {
    const layer = sazumi_el.reticle_layer;
    layer.innerHTML = "";
    if (sazumi_freeze_state.sazumi_present_mode || sazumi_freeze_state.sazumi_peek_original) {
      sazumi_update_hud_counters();
      return;
    }

    const vp = sazumi_get_canvas_viewport_rect();
    const list = sazumi_get_filtered_nodes();
    const frag = document.createDocumentFragment();

    for (let i = 0; i < list.length; i++) {
      const node = list[i];
      const div = document.createElement("div");
      div.className = "sazumi_reticle_node";
      if (node.sazumi_edited) div.classList.add("sazumi_node_edited");
      if (node.sazumi_id === sazumi_freeze_state.sazumi_selected_id) {
        div.classList.add("sazumi_node_selected");
      }
      div.dataset.sazumiNodeId = node.sazumi_id;
      div.dataset.sazumiKind = node.sazumi_kind;

      const pad = 2;
      const shiftX = window.sazumi_inpaint_engine.sazumi_get_node_shift
        ? window.sazumi_inpaint_engine.sazumi_get_node_shift(node.sazumi_id)
        : 0;
      const l = vp.offsetX + ((node.sazumi_ink_left ?? node.sazumi_left) + shiftX) * vp.scale - pad;
      const t = vp.offsetY + (node.sazumi_ink_top ?? node.sazumi_top) * vp.scale - pad;
      const w = Math.max(
        14,
        ((node.sazumi_ink_right ?? node.sazumi_right) - (node.sazumi_ink_left ?? node.sazumi_left)) * vp.scale + pad * 2
      );
      const h = Math.max(
        14,
        ((node.sazumi_ink_bottom ?? node.sazumi_bottom) - (node.sazumi_ink_top ?? node.sazumi_top)) * vp.scale + pad * 2
      );

      div.style.left = `${l}px`;
      div.style.top = `${t}px`;
      div.style.width = `${w}px`;
      div.style.height = `${h}px`;

      div.addEventListener("click", (ev) => {
        if (sazumi_freeze_state.sazumi_tool_mode !== "select") return;
        ev.stopPropagation();
        sazumi_haptic("light");
        sazumi_select_node(node.sazumi_id);
      });
      frag.appendChild(div);
    }

    layer.appendChild(frag);
    sazumi_update_hud_counters();
  }

  function sazumi_get_selected_node() {
    return sazumi_freeze_state.sazumi_nodes.find(
      (n) => n.sazumi_id === sazumi_freeze_state.sazumi_selected_id
    );
  }

  function sazumi_push_history(node) {
    sazumi_freeze_state.sazumi_history.push({
      sazumi_id: node.sazumi_id,
      sazumi_snapshot: { ...node }
    });
    if (sazumi_freeze_state.sazumi_history.length > 50) {
      sazumi_freeze_state.sazumi_history.shift();
    }
    sazumi_update_hud_counters();
  }

  function sazumi_render_font_chips(node) {
    const host = sazumi_el.font_chips;
    host.innerHTML = "";
    const available = window.sazumi_inpaint_engine.sazumi_get_available_fonts();
    const frag = document.createDocumentFragment();
    for (let i = 0; i < available.length; i++) {
      const f = available[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sazumi_seg_item";
      if (f.sazumi_source === "apk") btn.classList.add("sazumi_chip_apk");
      if (f.sazumi_font_id === node.sazumi_font_id) btn.classList.add("sazumi_seg_active");
      btn.textContent = f.sazumi_display_name;
      btn.addEventListener("click", () => {
        sazumi_haptic("light");
        sazumi_mutate_selected((n) => {
          window.sazumi_inpaint_engine.sazumi_apply_manual_font(n, f.sazumi_font_id);
        }, true);
        const updated = sazumi_get_selected_node();
        if (updated) sazumi_sync_editor_controls(updated);
      });
      frag.appendChild(btn);
    }
    host.appendChild(frag);
  }

  function sazumi_select_node(nodeId) {
    sazumi_freeze_state.sazumi_selected_id = nodeId;
    const node = sazumi_get_selected_node();
    if (!node) return;

    if (!node.sazumi_calibrated) {
      window.sazumi_inpaint_engine.sazumi_match_node_font(node);
    }

    sazumi_el.export_anchor.classList.add("sazumi_sheet_dismissed");
    sazumi_el.app_picker_anchor.classList.add("sazumi_sheet_dismissed");
    sazumi_el.editor_anchor.classList.remove("sazumi_sheet_dismissed");
    sazumi_pan_canvas_for_node(node);

    sazumi_el.node_source_tag.textContent = String(node.sazumi_source).toUpperCase();
    sazumi_el.node_kind_tag.textContent = String(node.sazumi_kind).toUpperCase();
    sazumi_el.node_dims_tag.textContent = `${Math.round(node.sazumi_ink_right - node.sazumi_ink_left)}×${Math.round(node.sazumi_ink_bottom - node.sazumi_ink_top)}`;

    sazumi_el.node_text_input.value = node.sazumi_current_text;
    const isNumeric =
      node.sazumi_kind === "currency" ||
      node.sazumi_kind === "number" ||
      node.sazumi_kind === "percent" ||
      /\d/.test(node.sazumi_current_text);
    sazumi_el.numeric_bar.classList.toggle("sazumi_hidden", !isNumeric);

    sazumi_sync_editor_controls(node);
    sazumi_render_reticles();
  }

  function sazumi_sync_editor_controls(node) {
    const srcLabel = String(node.sazumi_font_source || "system").toUpperCase();
    const appTitle = (sazumi_freeze_state.sazumi_session && sazumi_freeze_state.sazumi_session.sazumi_app_name) || "System";
    const slotTag =
      node.sazumi_glyph_atlas && !node.sazumi_style_dirty
        ? node.sazumi_clone_mode !== "font"
          ? " · DELTA CLONE"
          : " · SURGICAL"
        : "";
    sazumi_el.detected_font_name.textContent = `${appTitle} · ${node.sazumi_font_label || "Native Sans"}`;
    sazumi_el.detected_font_meta.textContent = `${node.sazumi_font_match_pct || 90}% RGB · ${srcLabel} · W${node.sazumi_font_weight || 400} · ${Number(node.sazumi_font_px).toFixed(1)}PX · ${sazumi_normalize_hex(node.sazumi_fg_hex)}${slotTag}`;
    sazumi_render_font_chips(node);

    sazumi_el.slider_size.value = String(node.sazumi_font_px);
    sazumi_el.val_size.textContent = Number(node.sazumi_font_px).toFixed(1);
    sazumi_el.slider_scalex.value = String(node.sazumi_scale_x || 1);
    sazumi_el.val_scalex.textContent = `${Math.round((node.sazumi_scale_x || 1) * 100)}%`;
    sazumi_el.slider_tracking.value = String(node.sazumi_tracking || 0);
    sazumi_el.slider_bleed.value = String(node.sazumi_bleed ?? 2);
    sazumi_el.val_bleed.textContent = `${node.sazumi_bleed ?? 2}px`;
    sazumi_el.slider_grain.value = String(node.sazumi_grain ?? 0);
    sazumi_el.val_grain.textContent = `${node.sazumi_grain ?? 0}%`;
    sazumi_el.slider_ox.value = String(node.sazumi_offset_x || 0);
    sazumi_el.val_ox.textContent = `${node.sazumi_offset_x || 0}px`;
    sazumi_el.slider_oy.value = String(node.sazumi_offset_y || 0);
    sazumi_el.val_oy.textContent = `${node.sazumi_offset_y || 0}px`;
    sazumi_el.val_offset.textContent = `${node.sazumi_offset_x || 0}, ${node.sazumi_offset_y || 0}`;

    sazumi_el.fg_auto_swatch.style.setProperty("--sazumi_dot", node.sazumi_orig_fg_hex);
    sazumi_el.fg_picker.value = sazumi_normalize_hex(node.sazumi_fg_hex);
    sazumi_el.bg_auto_swatch.style.setProperty("--sazumi_dot", node.sazumi_orig_bg_hex);
    sazumi_el.bg_picker.value = sazumi_normalize_hex(node.sazumi_bg_hex);
    sazumi_el.bg_hex_label.textContent = sazumi_normalize_hex(node.sazumi_bg_hex);

    sazumi_el.weight_group.querySelectorAll("[data-sazumi-weight]").forEach((btn) => {
      btn.classList.toggle(
        "sazumi_seg_active",
        Number(btn.dataset.sazumiWeight) === Number(node.sazumi_font_weight)
      );
    });
    sazumi_el.align_group.querySelectorAll("[data-sazumi-align]").forEach((btn) => {
      btn.classList.toggle("sazumi_seg_active", btn.dataset.sazumiAlign === node.sazumi_align);
    });
    sazumi_el.inpaint_mode_group.querySelectorAll("[data-sazumi-inpaint]").forEach((btn) => {
      btn.classList.toggle("sazumi_seg_active", btn.dataset.sazumiInpaint === node.sazumi_inpaint_mode);
    });
    sazumi_el.diff_mode_group.querySelectorAll("[data-sazumi-diff]").forEach((btn) => {
      btn.classList.toggle("sazumi_seg_active", btn.dataset.sazumiDiff === (node.sazumi_diff_mode || "smart"));
    });
    sazumi_el.clone_mode_group.querySelectorAll("[data-sazumi-clone]").forEach((btn) => {
      btn.classList.toggle("sazumi_seg_active", btn.dataset.sazumiClone === (node.sazumi_clone_mode || "hybrid"));
    });
    if (sazumi_el.row_flow_group) {
      sazumi_el.row_flow_group.querySelectorAll("[data-sazumi-flow]").forEach((btn) => {
        btn.classList.toggle("sazumi_seg_active", btn.dataset.sazumiFlow === (node.sazumi_row_flow || "auto"));
      });
    }
    const fgNorm = sazumi_normalize_hex(node.sazumi_fg_hex);
    sazumi_el.fg_auto_swatch.classList.toggle(
      "sazumi_swatch_selected",
      fgNorm === sazumi_normalize_hex(node.sazumi_orig_fg_hex)
    );
    document.querySelectorAll("[data-sazumi-fg]").forEach((dot) => {
      dot.classList.toggle(
        "sazumi_swatch_selected",
        sazumi_normalize_hex(dot.dataset.sazumiFg) === fgNorm
      );
    });
  }

  function sazumi_normalize_hex(hex) {
    if (typeof hex === "string" && /^#[0-9A-Fa-f]{6}$/.test(hex)) return hex.toUpperCase();
    return "#FFFFFF";
  }

  function sazumi_mutate_selected(mutator, recordUndo) {
    const node = sazumi_get_selected_node();
    if (!node) return;
    if (recordUndo) sazumi_push_history(node);
    mutator(node);
    const isIdentity =
      node.sazumi_current_text === node.sazumi_text &&
      !node.sazumi_style_dirty &&
      (Number(node.sazumi_offset_x) || 0) === 0 &&
      (Number(node.sazumi_offset_y) || 0) === 0 &&
      Math.abs((Number(node.sazumi_scale_x) || 1.0) - (Number(node.sazumi_orig_scale_x) || 1.0)) < 0.005;
    node.sazumi_edited = !isIdentity;
    sazumi_redraw_canvas();
    sazumi_render_reticles();
  }

  function sazumi_close_sheets() {
    sazumi_el.editor_anchor.classList.add("sazumi_sheet_dismissed");
    sazumi_el.export_anchor.classList.add("sazumi_sheet_dismissed");
    sazumi_el.app_picker_anchor.classList.add("sazumi_sheet_dismissed");
    if (sazumi_el.protected_anchor) {
      sazumi_el.protected_anchor.classList.add("sazumi_sheet_dismissed");
    }
    sazumi_freeze_state.sazumi_selected_id = null;
    sazumi_pan_canvas_for_node(null);
    sazumi_render_reticles();
  }

  function sazumi_apk_refs(ctx) {
    if (ctx === "hub") {
      return {
        backBtn: sazumi_el.hub_apk_back,
        browseWrap: sazumi_el.hub_app_browse,
        detailWrap: sazumi_el.hub_apk_detail,
        nameEl: sazumi_el.hub_apk_name,
        verEl: sazumi_el.hub_apk_ver,
        pkgEl: sazumi_el.hub_apk_pkg,
        fwEl: sazumi_el.hub_apk_fw,
        apkCntEl: sazumi_el.hub_apk_cnt,
        sysCntEl: sazumi_el.hub_sys_cnt,
        fontsHost: sazumi_el.hub_apk_fonts
      };
    }
    return {
      backBtn: sazumi_el.canvas_apk_back,
      browseWrap: sazumi_el.canvas_app_browse,
      detailWrap: sazumi_el.canvas_apk_detail,
      nameEl: sazumi_el.canvas_apk_name,
      verEl: sazumi_el.canvas_apk_ver,
      pkgEl: sazumi_el.canvas_apk_pkg,
      fwEl: sazumi_el.canvas_apk_fw,
      apkCntEl: sazumi_el.canvas_apk_cnt,
      sysCntEl: sazumi_el.canvas_sys_cnt,
      fontsHost: sazumi_el.canvas_apk_fonts
    };
  }

  function sazumi_show_apk_browse(ctx) {
    const r = sazumi_apk_refs(ctx);
    r.backBtn.classList.add("sazumi_hidden");
    r.detailWrap.classList.add("sazumi_hidden");
    r.browseWrap.classList.remove("sazumi_hidden");
    sazumi_freeze_state.sazumi_apk_inspect_data = null;
  }

  function sazumi_begin_deep_apk_inspect(ctx, app) {
    sazumi_haptic("light");
    sazumi_freeze_state.sazumi_apk_inspect_context = ctx;
    sazumi_freeze_state.sazumi_apk_inspect_data = {
      sazumi_app_name: app.sazumi_app_name,
      sazumi_package: app.sazumi_package
    };
    const r = sazumi_apk_refs(ctx);
    r.backBtn.classList.remove("sazumi_hidden");
    r.browseWrap.classList.add("sazumi_hidden");
    r.detailWrap.classList.remove("sazumi_hidden");
    r.nameEl.textContent = app.sazumi_app_name;
    r.verEl.textContent = "";
    r.pkgEl.textContent = app.sazumi_package;
    r.fwEl.textContent = "SCANNING";
    r.apkCntEl.textContent = "--";
    r.sysCntEl.textContent = "--";
    r.fontsHost.innerHTML = `<div class="sazumi_apk_empty">Scanning base &amp; split APKs for SFNT tables...</div>`;

    if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_inspect_apk_deep) {
      window.sazumi_bridge.sazumi_inspect_apk_deep(app.sazumi_package);
    } else {
      window.sazumi_on_apk_deep_inspect({
        sazumi_app_name: app.sazumi_app_name,
        sazumi_package: app.sazumi_package,
        sazumi_version: "Preview",
        sazumi_framework: "Native Android",
        sazumi_apk_font_count: 0,
        sazumi_sys_font_count: 0,
        sazumi_fonts: []
      });
    }
  }

  async function sazumi_render_deep_apk_result(data) {
    const ctx = sazumi_freeze_state.sazumi_apk_inspect_context || "hub";
    const r = sazumi_apk_refs(ctx);
    sazumi_freeze_state.sazumi_apk_inspect_data = data;

    r.nameEl.textContent = data.sazumi_app_name || "App";
    r.verEl.textContent = data.sazumi_version ? `V${data.sazumi_version}` : "";
    r.pkgEl.textContent = data.sazumi_package || "";
    r.fwEl.textContent = String(data.sazumi_framework || "NATIVE").toUpperCase();
    r.apkCntEl.textContent = String(data.sazumi_apk_font_count || 0).padStart(2, "0");
    r.sysCntEl.textContent = String(data.sazumi_sys_font_count || 0).padStart(2, "0");

    const rawFonts = Array.isArray(data.sazumi_fonts) ? data.sazumi_fonts : [];
    const loaded = await window.sazumi_inpaint_engine.sazumi_register_preview_fonts(rawFonts);
    const cssById = new Map();
    loaded.forEach((lf) => cssById.set(lf.sazumi_font_id, lf));

    r.fontsHost.innerHTML = "";
    if (rawFonts.length === 0) {
      r.fontsHost.innerHTML = `<div class="sazumi_apk_empty">No embedded APK fonts found. Uses system &amp; matched font bank.</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    rawFonts.forEach((f) => {
      const row = document.createElement("div");
      row.className = "sazumi_apk_font_row";

      const meta = document.createElement("div");
      meta.className = "sazumi_apk_font_meta";

      const title = document.createElement("span");
      title.className = "sazumi_apk_font_title";
      title.textContent = f.sazumi_display_name || f.sazumi_family_name || "Font";

      const tag = document.createElement("span");
      tag.className = "sazumi_apk_font_tag sazumi_tabular";
      if (f.sazumi_source === "apk") tag.classList.add("sazumi_tag_apk");
      const wLabel = f.sazumi_is_variable ? "VAR" : `W${f.sazumi_weight || 400}`;
      tag.textContent = `${String(f.sazumi_source || "apk").toUpperCase()} · ${wLabel}`;

      meta.appendChild(title);
      meta.appendChild(tag);

      const specimen = document.createElement("div");
      specimen.className = "sazumi_apk_specimen sazumi_tabular";
      const loadedInfo = cssById.get(f.sazumi_font_id);
      if (loadedInfo) {
        specimen.style.fontFamily = loadedInfo.sazumi_exact_css || loadedInfo.sazumi_css_family;
        specimen.style.fontWeight = String(loadedInfo.sazumi_render_weight || (loadedInfo.sazumi_is_variable ? 500 : 400));
        specimen.style.fontStyle = loadedInfo.sazumi_italic ? "italic" : "normal";
      }
      specimen.textContent = "Aa Bb 0123456789 · $48,920.45";

      row.appendChild(meta);
      row.appendChild(specimen);
      frag.appendChild(row);
    });
    r.fontsHost.appendChild(frag);
  }

  function sazumi_open_hub_target_picker() {
    if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_list_apps) {
      try {
        sazumi_freeze_state.sazumi_installed_apps = JSON.parse(window.sazumi_bridge.sazumi_list_apps());
      } catch (_e) {
        sazumi_freeze_state.sazumi_installed_apps = [];
      }
    } else {
      sazumi_freeze_state.sazumi_installed_apps = [
        { sazumi_app_name: "DANA", sazumi_package: "id.dana" },
        { sazumi_app_name: "Phantom", sazumi_package: "app.phantom" },
        { sazumi_app_name: "Revolut", sazumi_package: "com.revolut.revolut" },
        { sazumi_app_name: "WhatsApp", sazumi_package: "com.whatsapp" }
      ];
    }
    sazumi_show_apk_browse("hub");
    sazumi_el.hub_app_search.value = "";
    sazumi_render_hub_target_list("");
    sazumi_el.hub_app_picker_anchor.classList.remove("sazumi_sheet_dismissed");
  }

  function sazumi_render_hub_target_list(query) {
    const host = sazumi_el.hub_app_list;
    host.innerHTML = "";
    const q = (query || "").trim().toLowerCase();
    const frag = document.createDocumentFragment();

    if (!q || "auto detect".includes(q)) {
      const autoBtn = document.createElement("button");
      autoBtn.type = "button";
      autoBtn.className = "sazumi_export_row";
      autoBtn.innerHTML = `<i class="ph-thin ph-sparkle"></i><div class="sazumi_export_copy"><span class="sazumi_export_title">Auto Detect via OCR</span><span class="sazumi_export_sub">Strict brand match · zero wrong-app bleed</span></div><i class="ph-thin ph-caret-right sazumi_row_arrow"></i>`;
      autoBtn.addEventListener("click", () => {
        sazumi_haptic("confirm");
        if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_set_pinned_app) {
          window.sazumi_bridge.sazumi_set_pinned_app("", "Auto Detect");
        }
        sazumi_freeze_state.sazumi_status.sazumi_pinned_pkg = "";
        sazumi_freeze_state.sazumi_status.sazumi_pinned_app_name = "Auto Detect";
        sazumi_render_hub();
        sazumi_el.hub_app_picker_anchor.classList.add("sazumi_sheet_dismissed");
        sazumi_show_toast("Target app: Auto OCR");
      });
      frag.appendChild(autoBtn);
    }

    const list = sazumi_freeze_state.sazumi_installed_apps.filter(
      (a) =>
        !q ||
        a.sazumi_app_name.toLowerCase().includes(q) ||
        a.sazumi_package.toLowerCase().includes(q)
    );
    list.slice(0, 80).forEach((app) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sazumi_export_row";
      btn.innerHTML = `<i class="ph-thin ph-text-aa"></i><div class="sazumi_export_copy"><span class="sazumi_export_title"></span><span class="sazumi_export_sub"></span></div><i class="ph-thin ph-caret-right sazumi_row_arrow"></i>`;
      btn.querySelector(".sazumi_export_title").textContent = app.sazumi_app_name;
      btn.querySelector(".sazumi_export_sub").textContent = app.sazumi_package;
      btn.addEventListener("click", () => {
        sazumi_begin_deep_apk_inspect("hub", app);
      });
      frag.appendChild(btn);
    });
    host.appendChild(frag);
  }

  function sazumi_open_app_font_picker() {
    sazumi_haptic("light");
    if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_list_apps) {
      try {
        sazumi_freeze_state.sazumi_installed_apps = JSON.parse(window.sazumi_bridge.sazumi_list_apps());
      } catch (_e) {
        sazumi_freeze_state.sazumi_installed_apps = [];
      }
    } else {
      sazumi_freeze_state.sazumi_installed_apps = [
        { sazumi_app_name: "Phantom", sazumi_package: "app.phantom" },
        { sazumi_app_name: "Revolut", sazumi_package: "com.revolut.revolut" },
        { sazumi_app_name: "WhatsApp", sazumi_package: "com.whatsapp" }
      ];
    }
    sazumi_show_apk_browse("canvas");
    sazumi_el.app_search_input.value = "";
    sazumi_render_app_picker_list("");
    sazumi_el.editor_anchor.classList.add("sazumi_sheet_dismissed");
    sazumi_el.app_picker_anchor.classList.remove("sazumi_sheet_dismissed");
  }

  function sazumi_render_app_picker_list(query) {
    const host = sazumi_el.app_list_scroll;
    host.innerHTML = "";
    const q = (query || "").trim().toLowerCase();
    const frag = document.createDocumentFragment();

    const sess = sazumi_freeze_state.sazumi_session;
    if (
      !q &&
      sess &&
      sess.sazumi_package &&
      sess.sazumi_package !== "android.system" &&
      sess.sazumi_package !== "com.sazumi.sandbox" &&
      sess.sazumi_package !== "com.sazumi.preview"
    ) {
      const curBtn = document.createElement("button");
      curBtn.type = "button";
      curBtn.className = "sazumi_export_row";
      curBtn.innerHTML = `<i class="ph-thin ph-sparkle"></i><div class="sazumi_export_copy"><span class="sazumi_export_title"></span><span class="sazumi_export_sub">Inspect current session APK fonts</span></div><i class="ph-thin ph-caret-right sazumi_row_arrow"></i>`;
      curBtn.querySelector(".sazumi_export_title").textContent = `Inspect Active · ${sess.sazumi_app_name || sess.sazumi_package}`;
      curBtn.addEventListener("click", () => {
        sazumi_begin_deep_apk_inspect("canvas", {
          sazumi_app_name: sess.sazumi_app_name || sess.sazumi_package,
          sazumi_package: sess.sazumi_package
        });
      });
      frag.appendChild(curBtn);
    }

    const list = sazumi_freeze_state.sazumi_installed_apps.filter(
      (a) =>
        !q ||
        a.sazumi_app_name.toLowerCase().includes(q) ||
        a.sazumi_package.toLowerCase().includes(q)
    );
    list.slice(0, 80).forEach((app) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sazumi_export_row";
      btn.innerHTML = `<i class="ph-thin ph-text-aa"></i><div class="sazumi_export_copy"><span class="sazumi_export_title"></span><span class="sazumi_export_sub"></span></div><i class="ph-thin ph-caret-right sazumi_row_arrow"></i>`;
      btn.querySelector(".sazumi_export_title").textContent = app.sazumi_app_name;
      btn.querySelector(".sazumi_export_sub").textContent = app.sazumi_package;
      btn.addEventListener("click", () => {
        sazumi_begin_deep_apk_inspect("canvas", app);
      });
      frag.appendChild(btn);
    });
    host.appendChild(frag);
  }

  function sazumi_set_present_mode(enabled) {
    sazumi_freeze_state.sazumi_present_mode = enabled;
    sazumi_el.top_hud.classList.toggle("sazumi_hud_hidden", enabled);
    if (enabled) {
      sazumi_close_sheets();
      sazumi_show_toast("Double-tap to restore HUD");
    }
    if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_set_immersive) {
      window.sazumi_bridge.sazumi_set_immersive(true);
    }
    sazumi_render_reticles();
  }

  function sazumi_export_canvas(mode) {
    sazumi_haptic("confirm");
    sazumi_redraw_canvas();
    const dataUrl = sazumi_el.mirage_canvas.toDataURL("image/png");
    if (!sazumi_has_native_bridge()) {
      if (mode === "gallery" || mode === "share") {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `CatMirage_${Date.now()}.png`;
        a.click();
        sazumi_show_toast("PNG downloaded");
      } else {
        sazumi_set_present_mode(true);
      }
      return;
    }

    const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
    const chunkSize = 200000;
    window.sazumi_bridge.sazumi_export_begin(mode);
    for (let i = 0; i < b64.length; i += chunkSize) {
      window.sazumi_bridge.sazumi_export_chunk(b64.slice(i, i + chunkSize));
    }
    window.sazumi_bridge.sazumi_export_commit();
    sazumi_close_sheets();
  }

  function sazumi_build_desktop_preview_session() {
    const w = 1080;
    const h = 2220;
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const c = off.getContext("2d");

    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0A0C12");
    grad.addColorStop(1, "#060608");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);

    const drawText = (txt, x, y, size, weight, color, align = "left") => {
      c.font = `${weight} ${size}px system-ui, "Roboto", sans-serif`;
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = "middle";
      c.fillText(txt, x, y);
    };

    drawText("09:41", 72, 92, 34, 500, "#ECEFF6");
    drawText("5G  98%", w - 72, 92, 32, 400, "#ECEFF6", "right");
    drawText("TOTAL LIQUIDITY", 72, 260, 30, 500, "#7E8799");
    drawText("$48,920.45", 72, 368, 106, 700, "#FFFFFF");
    drawText("+$3,412.80 (+7.49%)", 72, 464, 38, 400, "#4ADE80");

    const rows = [
      { sym: "SOL", qty: "142.80 SOL", val: "$24,847.20", y: 690 },
      { sym: "ETH", qty: "4.65 ETH", val: "$14,415.00", y: 900 },
      { sym: "USDC", qty: "9,658.25 USDC", val: "$9,658.25", y: 1110 },
      { sym: "BTC", qty: "0.042 BTC", val: "$4,012.50", y: 1320 }
    ];

    c.strokeStyle = "rgba(255,255,255,0.08)";
    c.lineWidth = 2;
    rows.forEach((r) => {
      c.beginPath();
      c.moveTo(72, r.y - 84);
      c.lineTo(w - 72, r.y - 84);
      c.stroke();
      drawText(r.sym, 72, r.y - 16, 44, 500, "#F5F6FA");
      drawText(r.qty, 72, r.y + 38, 32, 400, "#858D9D");
      drawText(r.val, w - 72, r.y + 6, 46, 500, "#FFFFFF", "right");
    });

    const node = (id, text, l, t, r, b, source, kind, fg, bg, fontPx, weight, align) => ({
      sazumi_id: id,
      sazumi_text: text,
      sazumi_left: l,
      sazumi_top: t,
      sazumi_right: r,
      sazumi_bottom: b,
      sazumi_source: source,
      sazumi_kind: kind,
      sazumi_style: {
        sazumi_bg_hex: bg,
        sazumi_bg_top_hex: bg,
        sazumi_bg_bottom_hex: bg,
        sazumi_fg_hex: fg,
        sazumi_font_px: fontPx,
        sazumi_font_weight: weight,
        sazumi_align: align,
        sazumi_is_gradient: true,
        sazumi_ink_left: l,
        sazumi_ink_top: t,
        sazumi_ink_right: r,
        sazumi_ink_bottom: b,
        sazumi_baseline_y: t + fontPx * 0.72,
        sazumi_stroke_px: fontPx * (weight >= 700 ? 0.14 : weight >= 500 ? 0.095 : 0.075),
        sazumi_bg_variance: 1.5
      }
    });

    return {
      sazumi_session_id: "sazumi_preview_" + Date.now(),
      sazumi_timestamp: Date.now(),
      sazumi_width: w,
      sazumi_height: h,
      sazumi_density: 2.625,
      sazumi_package: "com.sazumi.preview",
      sazumi_app_name: "Preview",
      sazumi_capture_method: "desktop_preview",
      sazumi_inspection_ready: true,
      sazumi_extracted_fonts: [],
      sazumi_image_url: off.toDataURL("image/png"),
      sazumi_nodes: [
        node("sazumi_p_time", "09:41", 72, 78, 168, 105, "dual", "time", "#ECEFF6", "#0A0C12", 34, 500, "left"),
        node("sazumi_p_total", "$48,920.45", 72, 326, 650, 405, "dual", "currency", "#FFFFFF", "#090B11", 106, 700, "left"),
        node("sazumi_p_delta", "+$3,412.80 (+7.49%)", 72, 448, 456, 480, "dual", "currency", "#4ADE80", "#090A10", 38, 400, "left"),
        node("sazumi_p_sol", "$24,847.20", 748, 678, w - 72, 713, "dual", "currency", "#FFFFFF", "#080A0F", 46, 500, "right"),
        node("sazumi_p_eth", "$14,415.00", 748, 888, w - 72, 923, "dual", "currency", "#FFFFFF", "#08090E", 46, 500, "right"),
        node("sazumi_p_usdc", "$9,658.25", 772, 1098, w - 72, 1133, "ocr", "currency", "#FFFFFF", "#07080C", 46, 500, "right"),
        node("sazumi_p_btc", "$4,012.50", 784, 1308, w - 72, 1343, "ocr", "currency", "#FFFFFF", "#07070B", 46, 500, "right")
      ]
    };
  }

  function sazumi_bind_hub_events() {
    sazumi_el.disclaimer_accept.addEventListener("click", () => {
      sazumi_haptic("confirm");
      try {
        sessionStorage.setItem("sazumi_disclaimer_ack", "1");
      } catch (_e) {
      }
      sazumi_el.disclaimer_veil.classList.add("sazumi_hidden");
    });

    sazumi_el.modal_credit_btn.addEventListener("click", () => {
      sazumi_open_external("https://sazu.me");
    });

    sazumi_el.credit_link.addEventListener("click", () => {
      sazumi_open_external("https://sazu.me");
    });

    sazumi_el.perm_overlay_btn.addEventListener("click", () => {
      sazumi_haptic("light");
      if (sazumi_has_native_bridge()) {
        window.sazumi_bridge.sazumi_request_overlay();
      } else {
        sazumi_freeze_state.sazumi_status.sazumi_overlay_granted = true;
        sazumi_render_hub();
      }
    });

    sazumi_el.perm_target_btn.addEventListener("click", () => {
      sazumi_haptic("light");
      sazumi_open_hub_target_picker();
    });

    sazumi_el.hub_app_picker_close.addEventListener("click", () => {
      sazumi_show_apk_browse("hub");
      sazumi_el.hub_app_picker_anchor.classList.add("sazumi_sheet_dismissed");
    });

    sazumi_el.hub_apk_back.addEventListener("click", () => {
      sazumi_haptic("light");
      sazumi_show_apk_browse("hub");
    });

    sazumi_el.hub_apk_pin_btn.addEventListener("click", () => {
      const data = sazumi_freeze_state.sazumi_apk_inspect_data;
      if (!data || !data.sazumi_package) return;
      sazumi_haptic("confirm");
      if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_set_pinned_app) {
        window.sazumi_bridge.sazumi_set_pinned_app(data.sazumi_package, data.sazumi_app_name);
      }
      sazumi_freeze_state.sazumi_status.sazumi_pinned_pkg = data.sazumi_package;
      sazumi_freeze_state.sazumi_status.sazumi_pinned_app_name = data.sazumi_app_name;
      sazumi_render_hub();
      sazumi_show_apk_browse("hub");
      sazumi_el.hub_app_picker_anchor.classList.add("sazumi_sheet_dismissed");
      sazumi_show_toast(`Pinned ${data.sazumi_app_name} APK profile`);
    });

    sazumi_el.hub_app_search.addEventListener("input", (ev) => {
      sazumi_render_hub_target_list(ev.target.value);
    });

    sazumi_el.btn_import_img.addEventListener("click", () => {
      sazumi_haptic("confirm");
      if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_import_image) {
        window.sazumi_bridge.sazumi_import_image();
      } else {
        sazumi_apply_mode("canvas");
        sazumi_merge_incoming_session(sazumi_build_desktop_preview_session());
      }
    });

    sazumi_el.perm_a11y_btn.addEventListener("click", () => {
      sazumi_haptic("light");
      if (sazumi_freeze_state.sazumi_status.sazumi_a11y_granted) {
        if (sazumi_has_native_bridge()) {
          window.sazumi_bridge.sazumi_request_accessibility();
        }
        return;
      }
      sazumi_el.a11y_anchor.classList.remove("sazumi_sheet_dismissed");
    });

    sazumi_el.a11y_guide_close.addEventListener("click", () => {
      sazumi_el.a11y_anchor.classList.add("sazumi_sheet_dismissed");
    });

    sazumi_el.btn_open_app_info.addEventListener("click", () => {
      sazumi_haptic("confirm");
      if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_open_app_info) {
        window.sazumi_bridge.sazumi_open_app_info();
      } else {
        sazumi_show_toast("Open App Info > ⋮ > Allow restricted settings");
      }
    });

    sazumi_el.btn_open_a11y_direct.addEventListener("click", () => {
      sazumi_haptic("light");
      sazumi_el.a11y_anchor.classList.add("sazumi_sheet_dismissed");
      if (sazumi_has_native_bridge()) {
        window.sazumi_bridge.sazumi_request_accessibility();
      } else {
        sazumi_freeze_state.sazumi_status.sazumi_a11y_granted = true;
        sazumi_render_hub();
      }
    });

    sazumi_el.perm_projection_btn.addEventListener("click", () => {
      sazumi_haptic("light");
      if (sazumi_has_native_bridge()) {
        window.sazumi_bridge.sazumi_arm_engine(true);
      } else {
        sazumi_freeze_state.sazumi_status.sazumi_projection_active = true;
        sazumi_freeze_state.sazumi_status.sazumi_service_armed = true;
        sazumi_render_hub();
      }
    });

    sazumi_el.perm_stealth_btn.addEventListener("click", () => {
      sazumi_haptic("confirm");
      const st = sazumi_freeze_state.sazumi_status;
      if (sazumi_has_native_bridge()) {
        if (st.sazumi_service_armed && st.sazumi_pill_visible) {
          window.sazumi_bridge.sazumi_toggle_reticle(false);
          sazumi_show_toast("Overlay detached · use CAT. Freeze tile or Share");
        } else if (!st.sazumi_service_armed && window.sazumi_bridge.sazumi_arm_zero_overlay) {
          window.sazumi_bridge.sazumi_arm_zero_overlay();
        } else {
          sazumi_show_toast("Zero-Overlay active · use Quick Tile or Share");
        }
      } else {
        st.sazumi_service_armed = true;
        st.sazumi_projection_active = true;
        st.sazumi_pill_visible = false;
        sazumi_render_hub();
        sazumi_show_toast("Zero-Overlay active");
      }
    });

    sazumi_el.perm_notif_btn.addEventListener("click", () => {
      sazumi_haptic("light");
      if (sazumi_has_native_bridge()) {
        window.sazumi_bridge.sazumi_request_notifications();
      } else {
        sazumi_freeze_state.sazumi_status.sazumi_notif_granted = true;
        sazumi_render_hub();
      }
    });

    sazumi_el.btn_arm_primary.addEventListener("click", () => {
      sazumi_haptic("confirm");
      const st = sazumi_freeze_state.sazumi_status;
      if (sazumi_has_native_bridge()) {
        if (st.sazumi_service_armed) {
          window.sazumi_bridge.sazumi_disarm_engine();
        } else {
          const canUseA11yStandby = st.sazumi_a11y_granted && st.sazumi_supports_a11y_shot;
          window.sazumi_bridge.sazumi_arm_engine(!canUseA11yStandby);
        }
      } else {
        st.sazumi_service_armed = !st.sazumi_service_armed;
        st.sazumi_pill_visible = st.sazumi_service_armed;
        sazumi_render_hub();
      }
    });

    sazumi_el.btn_sandbox.addEventListener("click", () => {
      sazumi_haptic("confirm");
      if (sazumi_has_native_bridge()) {
        sazumi_show_toast("Running Optical OCR...");
        window.sazumi_bridge.sazumi_launch_sandbox_capture();
      } else {
        sazumi_freeze_state.sazumi_status.sazumi_has_session = true;
        sazumi_freeze_state.sazumi_status.sazumi_capture_count += 1;
        sazumi_apply_mode("canvas");
        sazumi_merge_incoming_session(sazumi_build_desktop_preview_session());
      }
    });

    sazumi_el.btn_toggle_pill.addEventListener("click", () => {
      sazumi_haptic("light");
      const next = !sazumi_freeze_state.sazumi_status.sazumi_pill_visible;
      if (sazumi_has_native_bridge()) {
        if (!sazumi_freeze_state.sazumi_status.sazumi_service_armed && next) {
          window.sazumi_bridge.sazumi_arm_engine(false);
        } else {
          window.sazumi_bridge.sazumi_toggle_reticle(next);
        }
      } else {
        sazumi_freeze_state.sazumi_status.sazumi_pill_visible = next;
        sazumi_render_hub();
      }
    });

    sazumi_el.btn_instant_freeze.addEventListener("click", () => {
      sazumi_haptic("confirm");
      if (sazumi_has_native_bridge()) {
        window.sazumi_bridge.sazumi_trigger_freeze();
      } else {
        sazumi_apply_mode("canvas");
        sazumi_merge_incoming_session(sazumi_build_desktop_preview_session());
      }
    });

    sazumi_el.btn_open_last.addEventListener("click", () => {
      sazumi_haptic("light");
      if (sazumi_has_native_bridge()) {
        window.sazumi_bridge.sazumi_open_canvas();
      } else {
        sazumi_apply_mode("canvas");
      }
    });
  }

  function sazumi_bind_canvas_events() {
    sazumi_el.hud_close.addEventListener("click", () => {
      sazumi_haptic("light");
      if (sazumi_has_native_bridge()) {
        window.sazumi_bridge.sazumi_close_canvas();
      } else {
        sazumi_close_sheets();
        sazumi_apply_mode("hub");
        sazumi_render_hub();
      }
    });

    sazumi_el.hud_filter.addEventListener("click", () => {
      sazumi_haptic("light");
      const order = ["all", "numbers", "clean"];
      const labels = { all: "All", numbers: "Nums", clean: "Clean" };
      const idx = (order.indexOf(sazumi_freeze_state.sazumi_filter_mode) + 1) % order.length;
      sazumi_freeze_state.sazumi_filter_mode = order[idx];
      sazumi_el.hud_filter_label.textContent = labels[order[idx]];
      sazumi_render_reticles();
    });

    sazumi_el.hud_lasso.addEventListener("click", () => {
      sazumi_haptic("light");
      const active = sazumi_freeze_state.sazumi_tool_mode === "lasso";
      sazumi_freeze_state.sazumi_tool_mode = active ? "select" : "lasso";
      sazumi_el.hud_lasso.classList.toggle("sazumi_tool_active", !active);
      if (!active) {
        sazumi_close_sheets();
        sazumi_show_toast("Drag box over any text to OCR");
      }
    });

    sazumi_el.hud_undo.addEventListener("click", () => {
      const entry = sazumi_freeze_state.sazumi_history.pop();
      if (!entry) return;
      sazumi_haptic("light");
      const idx = sazumi_freeze_state.sazumi_nodes.findIndex((n) => n.sazumi_id === entry.sazumi_id);
      if (idx >= 0) {
        sazumi_freeze_state.sazumi_nodes[idx] = entry.sazumi_snapshot;
        if (sazumi_freeze_state.sazumi_selected_id === entry.sazumi_id) {
          sazumi_select_node(entry.sazumi_id);
        }
      }
      sazumi_redraw_canvas();
      sazumi_render_reticles();
    });

    const startPeek = () => {
      sazumi_freeze_state.sazumi_peek_original = true;
      sazumi_el.hud_peek.classList.add("sazumi_tool_active");
      sazumi_redraw_canvas();
      sazumi_render_reticles();
    };
    const endPeek = () => {
      if (!sazumi_freeze_state.sazumi_peek_original) return;
      sazumi_freeze_state.sazumi_peek_original = false;
      sazumi_el.hud_peek.classList.remove("sazumi_tool_active");
      sazumi_redraw_canvas();
      sazumi_render_reticles();
    };
    sazumi_el.hud_peek.addEventListener("pointerdown", startPeek);
    sazumi_el.hud_peek.addEventListener("pointerup", endPeek);
    sazumi_el.hud_peek.addEventListener("pointercancel", endPeek);
    sazumi_el.hud_peek.addEventListener("pointerleave", endPeek);

    sazumi_el.hud_export.addEventListener("click", () => {
      sazumi_haptic("light");
      sazumi_el.editor_anchor.classList.add("sazumi_sheet_dismissed");
      sazumi_el.app_picker_anchor.classList.add("sazumi_sheet_dismissed");
      sazumi_freeze_state.sazumi_selected_id = null;
      sazumi_pan_canvas_for_node(null);
      sazumi_el.export_anchor.classList.remove("sazumi_sheet_dismissed");
      sazumi_render_reticles();
    });

    sazumi_el.export_close_btn.addEventListener("click", () => {
      sazumi_el.export_anchor.classList.add("sazumi_sheet_dismissed");
    });

    sazumi_el.btn_pick_app_fonts.addEventListener("click", sazumi_open_app_font_picker);
    sazumi_el.app_picker_close.addEventListener("click", () => {
      sazumi_show_apk_browse("canvas");
      sazumi_el.app_picker_anchor.classList.add("sazumi_sheet_dismissed");
      if (sazumi_freeze_state.sazumi_selected_id) {
        sazumi_el.editor_anchor.classList.remove("sazumi_sheet_dismissed");
      }
    });
    sazumi_el.canvas_apk_back.addEventListener("click", () => {
      sazumi_haptic("light");
      sazumi_show_apk_browse("canvas");
    });
    sazumi_el.canvas_apk_apply_btn.addEventListener("click", () => {
      const data = sazumi_freeze_state.sazumi_apk_inspect_data;
      if (!data || !data.sazumi_package) return;
      sazumi_haptic("confirm");
      sazumi_show_apk_browse("canvas");
      sazumi_el.app_picker_anchor.classList.add("sazumi_sheet_dismissed");
      if (sazumi_freeze_state.sazumi_selected_id) {
        sazumi_el.editor_anchor.classList.remove("sazumi_sheet_dismissed");
      }
      sazumi_show_toast(`Applying ${data.sazumi_app_name} APK fonts...`);
      if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_load_app_fonts) {
        window.sazumi_bridge.sazumi_load_app_fonts(data.sazumi_package);
      }
    });
    sazumi_el.app_search_input.addEventListener("input", (ev) => {
      sazumi_render_app_picker_list(ev.target.value);
    });

    sazumi_el.act_present.addEventListener("click", () => {
      sazumi_haptic("confirm");
      sazumi_set_present_mode(true);
    });

    sazumi_el.act_lock_overlay.addEventListener("click", () => {
      sazumi_export_canvas("overlay_lock");
    });

    sazumi_el.act_save_png.addEventListener("click", () => {
      sazumi_export_canvas("gallery");
    });

    sazumi_el.act_share_png.addEventListener("click", () => {
      sazumi_export_canvas("share");
    });

    sazumi_el.act_reset_all.addEventListener("click", () => {
      sazumi_haptic("confirm");
      sazumi_freeze_state.sazumi_nodes.forEach((n) => {
        sazumi_restore_node_defaults(n);
      });
      sazumi_freeze_state.sazumi_history = [];
      sazumi_close_sheets();
      sazumi_redraw_canvas();
      sazumi_show_toast("All nodes reverted");
    });

    sazumi_el.node_done_btn.addEventListener("click", () => {
      sazumi_haptic("light");
      sazumi_close_sheets();
    });

    sazumi_el.node_reset_btn.addEventListener("click", () => {
      const node = sazumi_get_selected_node();
      if (!node) return;
      sazumi_haptic("light");
      sazumi_push_history(node);
      sazumi_restore_node_defaults(node);
      sazumi_el.node_text_input.value = node.sazumi_current_text;
      sazumi_sync_editor_controls(node);
      sazumi_redraw_canvas();
      sazumi_render_reticles();
    });

    let sazumi_text_undo_armed = true;
    sazumi_el.node_text_input.addEventListener("focus", () => {
      sazumi_text_undo_armed = true;
    });
    sazumi_el.node_text_input.addEventListener("input", (ev) => {
      const val = ev.target.value;
      sazumi_mutate_selected((node) => {
        node.sazumi_current_text = val;
      }, sazumi_text_undo_armed);
      sazumi_text_undo_armed = false;
    });

    sazumi_el.numeric_bar.querySelectorAll("[data-sazumi-math]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const op = btn.dataset.sazumiMath;
        sazumi_haptic("light");
        sazumi_mutate_selected((node) => {
          node.sazumi_current_text = window.sazumi_inpaint_engine.sazumi_transform_numeric_text(
            node.sazumi_current_text,
            op
          );
          sazumi_el.node_text_input.value = node.sazumi_current_text;
        }, true);
      });
    });

    document.querySelectorAll("[data-sazumi-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const key = tab.dataset.sazumiTab;
        document.querySelectorAll("[data-sazumi-tab]").forEach((t) => {
          t.classList.toggle("sazumi_tab_active", t.dataset.sazumiTab === key);
        });
        sazumi_el.panel_type.classList.toggle("sazumi_hidden", key !== "type");
        sazumi_el.panel_inpaint.classList.toggle("sazumi_hidden", key !== "inpaint");
        sazumi_el.panel_position.classList.toggle("sazumi_hidden", key !== "position");
      });
    });

    sazumi_el.slider_size.addEventListener("input", (ev) => {
      const v = parseFloat(ev.target.value);
      sazumi_el.val_size.textContent = v.toFixed(1);
      sazumi_mutate_selected((n) => {
        n.sazumi_font_px = v;
        n.sazumi_style_dirty = true;
      }, false);
    });

    sazumi_el.slider_scalex.addEventListener("input", (ev) => {
      const v = parseFloat(ev.target.value);
      sazumi_el.val_scalex.textContent = `${Math.round(v * 100)}%`;
      sazumi_mutate_selected((n) => {
        n.sazumi_scale_x = v;
        n.sazumi_style_dirty = true;
      }, false);
    });

    sazumi_el.slider_tracking.addEventListener("input", (ev) => {
      const v = parseFloat(ev.target.value);
      sazumi_mutate_selected((n) => {
        n.sazumi_tracking = v;
        n.sazumi_style_dirty = true;
      }, false);
    });

    if (sazumi_el.protected_close) {
      sazumi_el.protected_close.addEventListener("click", () => {
        sazumi_el.protected_anchor.classList.add("sazumi_sheet_dismissed");
      });
    }

    if (sazumi_el.protected_import_btn) {
      sazumi_el.protected_import_btn.addEventListener("click", () => {
        sazumi_haptic("confirm");
        sazumi_el.protected_anchor.classList.add("sazumi_sheet_dismissed");
        if (sazumi_has_native_bridge() && window.sazumi_bridge.sazumi_import_image) {
          window.sazumi_bridge.sazumi_import_image();
        }
      });
    }

    sazumi_el.weight_group.querySelectorAll("[data-sazumi-weight]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sazumi_haptic("light");
        const w = Number(btn.dataset.sazumiWeight);
        sazumi_mutate_selected((n) => {
          const allFonts = window.sazumi_inpaint_engine.sazumi_get_available_fonts();
          const curFont = allFonts.find((f) => f.sazumi_font_id === n.sazumi_font_id);
          const sibling = curFont
            ? allFonts.find(
                (f) =>
                  f.sazumi_family_name === curFont.sazumi_family_name &&
                  f.sazumi_source === curFont.sazumi_source &&
                  !f.sazumi_is_variable &&
                  f.sazumi_weight === w
              )
            : null;
          if (sibling) {
            n.sazumi_font_id = sibling.sazumi_font_id;
            n.sazumi_font_label = sibling.sazumi_display_name;
            n.sazumi_font_css = sibling.sazumi_exact_css || sibling.sazumi_css_family;
            n.sazumi_font_weight = w;
            n.sazumi_render_weight = sibling.sazumi_render_weight || w;
          } else {
            n.sazumi_font_weight = w;
            n.sazumi_render_weight = w;
          }
          n.sazumi_style_dirty = true;
        }, true);
        const node = sazumi_get_selected_node();
        if (node) sazumi_sync_editor_controls(node);
      });
    });

    sazumi_el.align_group.querySelectorAll("[data-sazumi-align]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sazumi_haptic("light");
        const align = btn.dataset.sazumiAlign;
        sazumi_mutate_selected((n) => {
          n.sazumi_align = align;
          n.sazumi_style_dirty = true;
        }, true);
        const node = sazumi_get_selected_node();
        if (node) sazumi_sync_editor_controls(node);
      });
    });

    document.querySelectorAll("[data-sazumi-fg]").forEach((dot) => {
      dot.addEventListener("click", () => {
        const hex = dot.dataset.sazumiFg;
        sazumi_mutate_selected((n) => {
          n.sazumi_fg_hex = hex;
          n.sazumi_style_dirty = true;
        }, true);
        const node = sazumi_get_selected_node();
        if (node) sazumi_sync_editor_controls(node);
      });
    });

    sazumi_el.fg_auto_swatch.addEventListener("click", () => {
      sazumi_mutate_selected((n) => {
        n.sazumi_fg_hex = n.sazumi_orig_fg_hex;
      }, true);
      const node = sazumi_get_selected_node();
      if (node) sazumi_sync_editor_controls(node);
    });

    sazumi_el.fg_picker.addEventListener("input", (ev) => {
      const hex = ev.target.value.toUpperCase();
      sazumi_mutate_selected((n) => {
        n.sazumi_fg_hex = hex;
        n.sazumi_style_dirty = true;
      }, false);
    });

    sazumi_el.bg_auto_swatch.addEventListener("click", () => {
      sazumi_mutate_selected((n) => {
        n.sazumi_bg_hex = n.sazumi_orig_bg_hex;
        n.sazumi_inpaint_mode = "true_bg";
      }, true);
      const node = sazumi_get_selected_node();
      if (node) sazumi_sync_editor_controls(node);
    });

    sazumi_el.bg_picker.addEventListener("input", (ev) => {
      const hex = ev.target.value.toUpperCase();
      sazumi_el.bg_hex_label.textContent = hex;
      sazumi_mutate_selected((n) => {
        n.sazumi_bg_hex = hex;
        n.sazumi_inpaint_mode = "solid";
      }, false);
      const node = sazumi_get_selected_node();
      if (node) sazumi_sync_editor_controls(node);
    });

    sazumi_el.fg_eyedropper.addEventListener("click", () => {
      sazumi_freeze_state.sazumi_tool_mode = "eyedropper";
      sazumi_freeze_state.sazumi_eyedropper_target = "fg";
      sazumi_el.editor_anchor.classList.add("sazumi_sheet_dismissed");
      sazumi_pan_canvas_for_node(null);
      sazumi_show_toast("Drag and release to sample ink");
    });

    sazumi_el.bg_eyedropper.addEventListener("click", () => {
      sazumi_freeze_state.sazumi_tool_mode = "eyedropper";
      sazumi_freeze_state.sazumi_eyedropper_target = "bg";
      sazumi_el.editor_anchor.classList.add("sazumi_sheet_dismissed");
      sazumi_pan_canvas_for_node(null);
      sazumi_show_toast("Drag and release to sample backdrop");
    });

    sazumi_el.inpaint_mode_group.querySelectorAll("[data-sazumi-inpaint]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sazumi_haptic("light");
        const mode = btn.dataset.sazumiInpaint;
        sazumi_mutate_selected((n) => {
          n.sazumi_inpaint_mode = mode;
        }, true);
        const node = sazumi_get_selected_node();
        if (node) sazumi_sync_editor_controls(node);
      });
    });

    sazumi_el.diff_mode_group.querySelectorAll("[data-sazumi-diff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sazumi_haptic("light");
        const dm = btn.dataset.sazumiDiff;
        sazumi_mutate_selected((n) => {
          n.sazumi_diff_mode = dm;
        }, true);
        const node = sazumi_get_selected_node();
        if (node) sazumi_sync_editor_controls(node);
      });
    });

    sazumi_el.clone_mode_group.querySelectorAll("[data-sazumi-clone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sazumi_haptic("light");
        const cm = btn.dataset.sazumiClone;
        sazumi_mutate_selected((n) => {
          n.sazumi_clone_mode = cm;
          if (cm === "hybrid") n.sazumi_style_dirty = false;
        }, true);
        const node = sazumi_get_selected_node();
        if (node) sazumi_sync_editor_controls(node);
      });
    });

    if (sazumi_el.row_flow_group) {
      sazumi_el.row_flow_group.querySelectorAll("[data-sazumi-flow]").forEach((btn) => {
        btn.addEventListener("click", () => {
          sazumi_haptic("light");
          const fl = btn.dataset.sazumiFlow;
          sazumi_mutate_selected((n) => {
            n.sazumi_row_flow = fl;
          }, true);
          const node = sazumi_get_selected_node();
          if (node) sazumi_sync_editor_controls(node);
        });
      });
    }

    sazumi_el.slider_bleed.addEventListener("input", (ev) => {
      const v = Number(ev.target.value);
      sazumi_el.val_bleed.textContent = `${v}px`;
      sazumi_mutate_selected((n) => {
        n.sazumi_bleed = v;
      }, false);
    });

    sazumi_el.slider_grain.addEventListener("input", (ev) => {
      const v = Number(ev.target.value);
      sazumi_el.val_grain.textContent = `${v}%`;
      sazumi_mutate_selected((n) => {
        n.sazumi_grain = v;
      }, false);
    });

    document.querySelectorAll("[data-sazumi-nudge]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [dx, dy] = btn.dataset.sazumiNudge.split(",").map(Number);
        sazumi_haptic("light");
        sazumi_mutate_selected((n) => {
          n.sazumi_offset_x = (n.sazumi_offset_x || 0) + dx;
          n.sazumi_offset_y = (n.sazumi_offset_y || 0) + dy;
        }, true);
        const node = sazumi_get_selected_node();
        if (node) sazumi_sync_editor_controls(node);
      });
    });

    sazumi_el.slider_ox.addEventListener("input", (ev) => {
      const v = Number(ev.target.value);
      sazumi_mutate_selected((n) => {
        n.sazumi_offset_x = v;
      }, false);
      const node = sazumi_get_selected_node();
      if (node) sazumi_sync_editor_controls(node);
    });

    sazumi_el.slider_oy.addEventListener("input", (ev) => {
      const v = Number(ev.target.value);
      sazumi_mutate_selected((n) => {
        n.sazumi_offset_y = v;
      }, false);
      const node = sazumi_get_selected_node();
      if (node) sazumi_sync_editor_controls(node);
    });

    sazumi_bind_stage_gestures();
  }

  function sazumi_restore_node_defaults(node) {
    node.sazumi_current_text = node.sazumi_text;
    node.sazumi_fg_hex = node.sazumi_orig_fg_hex;
    node.sazumi_bg_hex = node.sazumi_orig_bg_hex;
    node.sazumi_font_id = node.sazumi_orig_font_id;
    node.sazumi_font_label = node.sazumi_orig_font_label;
    node.sazumi_font_css = node.sazumi_orig_font_css;
    node.sazumi_font_px = node.sazumi_orig_font_px;
    node.sazumi_font_weight = node.sazumi_orig_font_weight;
    node.sazumi_render_weight = node.sazumi_orig_render_weight || node.sazumi_orig_font_weight;
    node.sazumi_micro_stroke = node.sazumi_orig_micro_stroke || 0;
    node.sazumi_left_bearing = node.sazumi_orig_left_bearing || 0;
    node.sazumi_baseline_y = node.sazumi_orig_baseline_y;
    node.sazumi_sub_dx = node.sazumi_orig_sub_dx || 0;
    node.sazumi_scale_x = node.sazumi_orig_scale_x || 1.0;
    node.sazumi_align = node.sazumi_orig_align;
    node.sazumi_tracking = node.sazumi_orig_tracking || 0;
    node.sazumi_offset_x = 0;
    node.sazumi_offset_y = 0;
    node.sazumi_bleed = 2;
    node.sazumi_grain = 0;
    node.sazumi_inpaint_mode = "true_bg";
    node.sazumi_diff_mode = "smart";
    node.sazumi_clone_mode = "hybrid";
    node.sazumi_row_flow = "auto";
    node.sazumi_style_dirty = false;
    node.sazumi_edited = false;
  }

  function sazumi_update_eyedropper_preview(sx, sy, imgX, imgY) {
    const hex = sazumi_has_native_bridge()
      ? window.sazumi_bridge.sazumi_sample_pixel(Math.round(imgX), Math.round(imgY))
      : window.sazumi_inpaint_engine.sazumi_sample_source_hex(imgX, imgY);
    sazumi_freeze_state.sazumi_eyedropper_hex = hex;
    sazumi_el.eyedropper_ring.classList.remove("sazumi_hidden");
    sazumi_el.eyedropper_ring.style.left = `${sx}px`;
    sazumi_el.eyedropper_ring.style.top = `${sy}px`;
    sazumi_el.eyedropper_ring.style.backgroundColor = hex;
  }

  function sazumi_bind_stage_gestures() {
    const stage = sazumi_el.canvas_stage;

    stage.addEventListener("pointerdown", (ev) => {
      const vp = sazumi_get_canvas_viewport_rect();
      const sx = ev.clientX - vp.stageRect.left;
      const sy = ev.clientY - vp.stageRect.top;
      const imgX = (sx - vp.offsetX) / vp.scale;
      const imgY = (sy - vp.offsetY) / vp.scale;

      if (sazumi_freeze_state.sazumi_present_mode) {
        const now = Date.now();
        if (now - sazumi_freeze_state.sazumi_last_tap_ts < 340) {
          sazumi_set_present_mode(false);
        }
        sazumi_freeze_state.sazumi_last_tap_ts = now;
        return;
      }

      if (sazumi_freeze_state.sazumi_tool_mode === "eyedropper") {
        sazumi_freeze_state.sazumi_eyedropper_active = true;
        sazumi_update_eyedropper_preview(sx, sy, imgX, imgY);
        return;
      }

      if (sazumi_freeze_state.sazumi_tool_mode === "lasso") {
        sazumi_freeze_state.sazumi_lasso_start = { sx, sy, imgX, imgY };
        sazumi_el.lasso_box.classList.remove("sazumi_hidden");
        sazumi_el.lasso_box.style.left = `${sx}px`;
        sazumi_el.lasso_box.style.top = `${sy}px`;
        sazumi_el.lasso_box.style.width = "0px";
        sazumi_el.lasso_box.style.height = "0px";
        return;
      }

      if (ev.target === sazumi_el.mirage_canvas || ev.target === stage) {
        const directHit = sazumi_find_node_at(imgX, imgY);
        if (directHit) {
          sazumi_haptic("light");
          sazumi_select_node(directHit.sazumi_id);
          return;
        }
        const sheetOpen =
          !sazumi_el.editor_anchor.classList.contains("sazumi_sheet_dismissed") ||
          !sazumi_el.export_anchor.classList.contains("sazumi_sheet_dismissed") ||
          !sazumi_el.app_picker_anchor.classList.contains("sazumi_sheet_dismissed");
        if (sheetOpen) {
          sazumi_close_sheets();
        } else if (
          sazumi_has_native_bridge() &&
          window.sazumi_bridge.sazumi_inspect_point &&
          imgX >= 0 &&
          imgY >= 0 &&
          imgX < vp.cw &&
          imgY < vp.ch
        ) {
          sazumi_haptic("light");
          sazumi_show_toast("Inspecting tap target...");
          window.sazumi_bridge.sazumi_inspect_point(Math.round(imgX), Math.round(imgY));
        }
      }
    });

    stage.addEventListener("pointermove", (ev) => {
      const vp = sazumi_get_canvas_viewport_rect();
      const sx = ev.clientX - vp.stageRect.left;
      const sy = ev.clientY - vp.stageRect.top;

      if (sazumi_freeze_state.sazumi_tool_mode === "eyedropper") {
        const imgX = (sx - vp.offsetX) / vp.scale;
        const imgY = (sy - vp.offsetY) / vp.scale;
        sazumi_update_eyedropper_preview(sx, sy, imgX, imgY);
        return;
      }
      if (sazumi_freeze_state.sazumi_tool_mode !== "lasso" || !sazumi_freeze_state.sazumi_lasso_start) {
        return;
      }
      const st = sazumi_freeze_state.sazumi_lasso_start;
      const l = Math.min(st.sx, sx);
      const t = Math.min(st.sy, sy);
      const w = Math.abs(sx - st.sx);
      const h = Math.abs(sy - st.sy);
      sazumi_el.lasso_box.style.left = `${l}px`;
      sazumi_el.lasso_box.style.top = `${t}px`;
      sazumi_el.lasso_box.style.width = `${w}px`;
      sazumi_el.lasso_box.style.height = `${h}px`;
    });

    stage.addEventListener("pointerup", (ev) => {
      if (sazumi_freeze_state.sazumi_tool_mode === "eyedropper" && sazumi_freeze_state.sazumi_eyedropper_active) {
        sazumi_freeze_state.sazumi_eyedropper_active = false;
        const hex = sazumi_freeze_state.sazumi_eyedropper_hex;
        const target = sazumi_freeze_state.sazumi_eyedropper_target;
        sazumi_freeze_state.sazumi_tool_mode = "select";
        sazumi_freeze_state.sazumi_eyedropper_target = null;
        sazumi_el.eyedropper_ring.classList.add("sazumi_hidden");
        sazumi_mutate_selected((n) => {
          if (target === "bg") {
            n.sazumi_bg_hex = hex;
            n.sazumi_inpaint_mode = "solid";
          } else {
            n.sazumi_fg_hex = hex;
          }
        }, true);
        const node = sazumi_get_selected_node();
        if (node) {
          sazumi_sync_editor_controls(node);
          sazumi_el.editor_anchor.classList.remove("sazumi_sheet_dismissed");
          sazumi_pan_canvas_for_node(node);
        }
        sazumi_show_toast(`Sampled ${hex}`);
        return;
      }

      if (sazumi_freeze_state.sazumi_tool_mode !== "lasso" || !sazumi_freeze_state.sazumi_lasso_start) {
        return;
      }
      const vp = sazumi_get_canvas_viewport_rect();
      const sx = ev.clientX - vp.stageRect.left;
      const sy = ev.clientY - vp.stageRect.top;
      const imgX = (sx - vp.offsetX) / vp.scale;
      const imgY = (sy - vp.offsetY) / vp.scale;
      const st = sazumi_freeze_state.sazumi_lasso_start;
      sazumi_freeze_state.sazumi_lasso_start = null;
      sazumi_el.lasso_box.classList.add("sazumi_hidden");
      sazumi_freeze_state.sazumi_tool_mode = "select";
      sazumi_el.hud_lasso.classList.remove("sazumi_tool_active");

      const l = Math.round(Math.min(st.imgX, imgX));
      const t = Math.round(Math.min(st.imgY, imgY));
      const r = Math.round(Math.max(st.imgX, imgX));
      const b = Math.round(Math.max(st.imgY, imgY));
      if (r - l < 12 || b - t < 12) return;

      if (sazumi_has_native_bridge()) {
        sazumi_show_toast("Inspecting region...");
        window.sazumi_bridge.sazumi_inspect_region(l, t, r, b);
      } else {
        const bg = window.sazumi_inpaint_engine.sazumi_sample_source_hex(Math.max(0, l - 2), Math.max(0, t - 2));
        const manual = sazumi_hydrate_node({
          sazumi_id: "sazumi_manual_" + Date.now(),
          sazumi_text: "0.00",
          sazumi_left: l,
          sazumi_top: t,
          sazumi_right: r,
          sazumi_bottom: b,
          sazumi_source: "manual",
          sazumi_kind: "number",
          sazumi_style: {
            sazumi_bg_hex: bg,
            sazumi_bg_top_hex: bg,
            sazumi_bg_bottom_hex: bg,
            sazumi_fg_hex: "#FFFFFF",
            sazumi_font_px: Math.max(16, Math.round((b - t) * 0.78)),
            sazumi_font_weight: 500,
            sazumi_align: "left",
            sazumi_is_gradient: false,
            sazumi_ink_left: l,
            sazumi_ink_top: t,
            sazumi_ink_right: r,
            sazumi_ink_bottom: b
          }
        });
        sazumi_freeze_state.sazumi_nodes.push(manual);
        sazumi_select_node(manual.sazumi_id);
      }
    });
  }

  window.sazumi_on_runtime_update = (jsonStr) => {
    try {
      const parsed = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
      sazumi_freeze_state.sazumi_status = { ...sazumi_freeze_state.sazumi_status, ...parsed };
      sazumi_render_hub();
    } catch (_e) {
    }
  };

  window.sazumi_on_session_update = (jsonStr) => {
    try {
      const parsed = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
      sazumi_merge_incoming_session(parsed);
    } catch (_e) {
    }
  };

  window.sazumi_on_region_node = (jsonStr) => {
    try {
      const raw = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
      const node = sazumi_hydrate_node(raw);
      sazumi_freeze_state.sazumi_nodes.push(node);
      sazumi_select_node(node.sazumi_id);
    } catch (_e) {
    }
  };

  window.sazumi_on_export_done = (jsonStr) => {
    try {
      const res = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
      sazumi_show_toast(res.sazumi_message || (res.sazumi_ok ? "Done" : "Failed"));
    } catch (_e) {
    }
  };

  window.sazumi_on_apk_deep_inspect = (jsonStr) => {
    try {
      const data = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
      sazumi_render_deep_apk_result(data);
    } catch (_e) {
    }
  };

  window.sazumi_handle_back = () => {
    if (sazumi_freeze_state.sazumi_present_mode) {
      sazumi_set_present_mode(false);
      return true;
    }
    if (!sazumi_el.hub_app_picker_anchor.classList.contains("sazumi_sheet_dismissed")) {
      if (!sazumi_el.hub_apk_detail.classList.contains("sazumi_hidden")) {
        sazumi_show_apk_browse("hub");
      } else {
        sazumi_el.hub_app_picker_anchor.classList.add("sazumi_sheet_dismissed");
      }
      return true;
    }
    if (!sazumi_el.app_picker_anchor.classList.contains("sazumi_sheet_dismissed")) {
      if (!sazumi_el.canvas_apk_detail.classList.contains("sazumi_hidden")) {
        sazumi_show_apk_browse("canvas");
      } else {
        sazumi_el.app_picker_anchor.classList.add("sazumi_sheet_dismissed");
        if (sazumi_freeze_state.sazumi_selected_id) {
          sazumi_el.editor_anchor.classList.remove("sazumi_sheet_dismissed");
        }
      }
      return true;
    }
    if (
      !sazumi_el.editor_anchor.classList.contains("sazumi_sheet_dismissed") ||
      !sazumi_el.export_anchor.classList.contains("sazumi_sheet_dismissed")
    ) {
      sazumi_close_sheets();
      return true;
    }
    return false;
  };

  function sazumi_boot() {
    sazumi_cache_elements();
    if (window.sazumi_inpaint_engine && window.sazumi_inpaint_engine.sazumi_preload_bundled_fonts) {
      window.sazumi_inpaint_engine.sazumi_preload_bundled_fonts();
    }
    sazumi_apply_mode(sazumi_freeze_state.sazumi_mode);
    sazumi_bind_hub_events();
    sazumi_bind_canvas_events();
    sazumi_show_launch_disclaimer_if_needed();

    window.addEventListener("resize", () => {
      if (sazumi_freeze_state.sazumi_mode === "canvas") {
        sazumi_render_reticles();
      }
    });

    if (sazumi_has_native_bridge()) {
      window.sazumi_on_runtime_update(window.sazumi_bridge.sazumi_get_status());
      if (sazumi_freeze_state.sazumi_mode === "canvas") {
        window.sazumi_on_session_update(window.sazumi_bridge.sazumi_get_session());
      }
    } else {
      sazumi_render_hub();
      if (sazumi_freeze_state.sazumi_mode === "canvas") {
        sazumi_merge_incoming_session(sazumi_build_desktop_preview_session());
      }
    }
  }

  document.addEventListener("DOMContentLoaded", sazumi_boot);
})();
