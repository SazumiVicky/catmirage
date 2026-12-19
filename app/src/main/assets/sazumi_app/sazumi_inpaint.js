(() => {
  const sazumi_source_canvas = document.createElement("canvas");
  const sazumi_source_ctx = sazumi_source_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_patch_canvas = document.createElement("canvas");
  const sazumi_patch_ctx = sazumi_patch_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_probe_canvas = document.createElement("canvas");
  const sazumi_probe_ctx = sazumi_probe_canvas.getContext("2d", { willReadFrequently: true });

  const sazumi_loaded_font_registry = new Map();
  let sazumi_active_extracted_fonts = [];
  let sazumi_screen_glyph_bank = [];
  let sazumi_bundled_fonts_promise = null;
  let sazumi_last_node_shifts = new Map();

  const sazumi_builtin_fonts = [
    {
      sazumi_font_id: "builtin_sans",
      sazumi_display_name: "Native Sans",
      sazumi_family_name: "Native Sans",
      sazumi_css_family: "sans-serif",
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: true,
      sazumi_italic: false,
      sazumi_source: "system"
    },
    {
      sazumi_font_id: "builtin_sans_light",
      sazumi_display_name: "Native Light",
      sazumi_family_name: "Native Sans",
      sazumi_css_family: '"sans-serif-light", sans-serif',
      sazumi_weight: 300,
      sazumi_render_weight: 400,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "system"
    },
    {
      sazumi_font_id: "builtin_sans_medium",
      sazumi_display_name: "Native Medium",
      sazumi_family_name: "Native Sans",
      sazumi_css_family: '"sans-serif-medium", sans-serif',
      sazumi_weight: 500,
      sazumi_render_weight: 400,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "system"
    },
    {
      sazumi_font_id: "builtin_sans_black",
      sazumi_display_name: "Native Black",
      sazumi_family_name: "Native Sans",
      sazumi_css_family: '"sans-serif-black", sans-serif',
      sazumi_weight: 800,
      sazumi_render_weight: 400,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "system"
    },
    {
      sazumi_font_id: "builtin_system",
      sazumi_display_name: "System UI",
      sazumi_family_name: "System UI",
      sazumi_css_family: 'system-ui, -apple-system, "SazumiMatchRoboto", "Roboto", sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: true,
      sazumi_italic: false,
      sazumi_source: "system"
    },
    {
      sazumi_font_id: "builtin_roboto",
      sazumi_display_name: "Roboto",
      sazumi_family_name: "Roboto",
      sazumi_css_family: '"SazumiMatchRoboto", "Roboto", sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_inter",
      sazumi_display_name: "Inter",
      sazumi_family_name: "Inter",
      sazumi_css_family: '"SazumiMatchInter", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_jakarta",
      sazumi_display_name: "Plus Jakarta Sans",
      sazumi_family_name: "Plus Jakarta Sans",
      sazumi_css_family: '"SazumiMatchJakarta", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_dmsans",
      sazumi_display_name: "DM Sans",
      sazumi_family_name: "DM Sans",
      sazumi_css_family: '"SazumiMatchDMSans", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_poppins",
      sazumi_display_name: "Poppins",
      sazumi_family_name: "Poppins",
      sazumi_css_family: '"SazumiMatchPoppins", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_opensans",
      sazumi_display_name: "Open Sans",
      sazumi_family_name: "Open Sans",
      sazumi_css_family: '"SazumiMatchOpenSans", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_montserrat",
      sazumi_display_name: "Montserrat",
      sazumi_family_name: "Montserrat",
      sazumi_css_family: '"SazumiMatchMontserrat", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_lato",
      sazumi_display_name: "Lato",
      sazumi_family_name: "Lato",
      sazumi_css_family: '"SazumiMatchLato", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_nunito",
      sazumi_display_name: "Nunito Rounded",
      sazumi_family_name: "Nunito",
      sazumi_css_family: '"SazumiMatchNunito", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_outfit",
      sazumi_display_name: "Outfit",
      sazumi_family_name: "Outfit",
      sazumi_css_family: '"SazumiMatchOutfit", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_spacegrotesk",
      sazumi_display_name: "Space Grotesk",
      sazumi_family_name: "Space Grotesk",
      sazumi_css_family: '"SazumiMatchSpaceGrotesk", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_barlowcond",
      sazumi_display_name: "Barlow Condensed",
      sazumi_family_name: "Barlow Condensed",
      sazumi_css_family: '"SazumiMatchBarlowCond", "Roboto Condensed", sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_playfair",
      sazumi_display_name: "Playfair Serif",
      sazumi_family_name: "Playfair Display",
      sazumi_css_family: '"SazumiMatchPlayfair", Georgia, serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_jbmono",
      sazumi_display_name: "JetBrains Mono",
      sazumi_family_name: "JetBrains Mono",
      sazumi_css_family: '"SazumiMatchJBMono", ui-monospace, monospace',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_condensed",
      sazumi_display_name: "Sans Condensed",
      sazumi_family_name: "Sans Condensed",
      sazumi_css_family: '"Roboto Condensed", "sans-serif-condensed", system-ui, sans-serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_mono",
      sazumi_display_name: "Monospace",
      sazumi_family_name: "Monospace",
      sazumi_css_family: 'ui-monospace, "Roboto Mono", monospace',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    },
    {
      sazumi_font_id: "builtin_serif",
      sazumi_display_name: "Serif",
      sazumi_family_name: "Serif",
      sazumi_css_family: 'Georgia, "Noto Serif", serif',
      sazumi_weight: 0,
      sazumi_render_weight: 0,
      sazumi_is_variable: false,
      sazumi_italic: false,
      sazumi_source: "builtin"
    }
  ];

  function sazumi_clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function sazumi_hex_to_rgb(hex) {
    const clean = (hex || "#060608").replace("#", "");
    if (clean.length !== 6) return [6, 6, 8];
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0
    ];
  }

  function sazumi_rgb_to_hex(r, g, b) {
    const h = (n) => sazumi_clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
    return `#${h(r)}${h(g)}${h(b)}`;
  }

  function sazumi_rgb_dist(r1, g1, b1, r2, g2, b2) {
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
  }

  function sazumi_preload_bundled_fonts() {
    if (sazumi_bundled_fonts_promise) return sazumi_bundled_fonts_promise;
    if (!document.fonts || typeof document.fonts.load !== "function") {
      sazumi_bundled_fonts_promise = Promise.resolve();
      return sazumi_bundled_fonts_promise;
    }
    const specs = [
      ["SazumiMatchRoboto", [300, 400, 500, 700]],
      ["SazumiMatchInter", [400, 500, 600, 700]],
      ["SazumiMatchJakarta", [400, 500, 600, 700]],
      ["SazumiMatchDMSans", [400, 500, 700]],
      ["SazumiMatchPoppins", [400, 500, 600, 700]],
      ["SazumiMatchOpenSans", [400, 500, 600, 700]],
      ["SazumiMatchMontserrat", [400, 500, 600, 700]],
      ["SazumiMatchLato", [400, 700]],
      ["SazumiMatchNunito", [400, 600, 700, 800]],
      ["SazumiMatchOutfit", [400, 500, 600, 700]],
      ["SazumiMatchSpaceGrotesk", [400, 500, 700]],
      ["SazumiMatchBarlowCond", [500, 600, 700]],
      ["SazumiMatchPlayfair", [400, 600, 700]],
      ["SazumiMatchJBMono", [400, 500, 700]]
    ];
    const jobs = [];
    for (let i = 0; i < specs.length; i++) {
      const fam = specs[i][0];
      const weights = specs[i][1];
      for (let k = 0; k < weights.length; k++) {
        jobs.push(document.fonts.load(`${weights[k]} 24px "${fam}"`).catch(() => null));
      }
    }
    sazumi_bundled_fonts_promise = Promise.all(jobs).then(() => true);
    return sazumi_bundled_fonts_promise;
  }

  function sazumi_sync_source_bitmap(img, width, height) {
    sazumi_source_canvas.width = width;
    sazumi_source_canvas.height = height;
    sazumi_source_ctx.clearRect(0, 0, width, height);
    sazumi_source_ctx.drawImage(img, 0, 0, width, height);
    sazumi_screen_glyph_bank = [];
    sazumi_last_node_shifts = new Map();
  }

  function sazumi_sample_source_hex(x, y) {
    if (!sazumi_source_canvas.width || !sazumi_source_canvas.height) return "#FFFFFF";
    const cx = sazumi_clamp(Math.round(x), 0, sazumi_source_canvas.width - 1);
    const cy = sazumi_clamp(Math.round(y), 0, sazumi_source_canvas.height - 1);
    const data = sazumi_source_ctx.getImageData(cx, cy, 1, 1).data;
    return sazumi_rgb_to_hex(data[0], data[1], data[2]);
  }

  function sazumi_get_node_shift(nodeId) {
    return sazumi_last_node_shifts.get(nodeId) || 0;
  }

  async function sazumi_load_font_descriptors(fontList) {
    const list = Array.isArray(fontList) ? fontList : [];
    const ready = [];
    if (typeof FontFace !== "function" || !document.fonts) {
      return ready;
    }

    const jobs = list.map(async (item) => {
      const isVar = Boolean(item.sazumi_is_variable);
      const cssName = `SazumiLive_${item.sazumi_font_id}`;
      const styleDesc = item.sazumi_italic ? "italic" : "normal";
      const cacheKey = `${cssName}@${item.sazumi_url}`;
      try {
        if (!sazumi_loaded_font_registry.has(cacheKey)) {
          const face = new FontFace(cssName, `url("${item.sazumi_url}")`, {
            weight: "100 900",
            style: styleDesc
          });
          await face.load();
          document.fonts.add(face);
          sazumi_loaded_font_registry.set(cacheKey, face);
        }
        ready.push({
          sazumi_font_id: item.sazumi_font_id,
          sazumi_display_name: item.sazumi_display_name,
          sazumi_family_name: item.sazumi_family_name || item.sazumi_display_name,
          sazumi_css_family: `"${cssName}", system-ui, "Roboto", sans-serif`,
          sazumi_exact_css: `"${cssName}", system-ui, "Roboto", sans-serif`,
          sazumi_weight: Number(item.sazumi_weight) || 400,
          sazumi_render_weight: isVar ? 0 : 400,
          sazumi_is_variable: isVar,
          sazumi_italic: Boolean(item.sazumi_italic),
          sazumi_source: item.sazumi_source || "apk"
        });
      } catch (_e) {
      }
    });

    await Promise.all(jobs);
    return ready;
  }

  async function sazumi_register_extracted_fonts(fontList) {
    await sazumi_preload_bundled_fonts();
    const ready = await sazumi_load_font_descriptors(fontList);
    sazumi_active_extracted_fonts = ready;
    return ready;
  }

  async function sazumi_register_preview_fonts(fontList) {
    return sazumi_load_font_descriptors(fontList);
  }

  function sazumi_get_available_fonts() {
    return [...sazumi_active_extracted_fonts, ...sazumi_builtin_fonts];
  }

  function sazumi_median_rgb(rgbaList) {
    const n = rgbaList.length;
    if (!n) return [12, 12, 16];
    const rs = new Uint8Array(n);
    const gs = new Uint8Array(n);
    const bs = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      rs[i] = rgbaList[i][0];
      gs[i] = rgbaList[i][1];
      bs[i] = rgbaList[i][2];
    }
    rs.sort();
    gs.sort();
    bs.sort();
    const mid = n >> 1;
    return [rs[mid], gs[mid], bs[mid]];
  }

  function sazumi_measure_stroke_from_mask(mask, w, h, tightT, tightH) {
    const y0 = Math.max(0, Math.floor(tightT + tightH * 0.18));
    const y1 = Math.min(h - 1, Math.ceil(tightT + tightH * 0.82));
    const maxStem = Math.max(3, Math.round(tightH * 0.34));
    const runs = [];
    for (let y = y0; y <= y1; y++) {
      const rowOff = y * w;
      let run = 0;
      for (let x = 0; x < w; x++) {
        if (mask[rowOff + x] >= 0.48) {
          run++;
        } else if (run > 0) {
          if (run <= maxStem) runs.push(run);
          run = 0;
        }
      }
      if (run > 0 && run <= maxStem) runs.push(run);
    }
    if (runs.length < 4) return 0;
    runs.sort((a, b) => a - b);
    return runs[runs.length >> 1];
  }

  function sazumi_measure_stroke_from_rgb(cand, bg, w, h, tightT, tightH, thresh) {
    const y0 = Math.max(0, Math.floor(tightT + tightH * 0.18));
    const y1 = Math.min(h - 1, Math.ceil(tightT + tightH * 0.82));
    const maxStem = Math.max(3, Math.round(tightH * 0.34));
    const runs = [];
    for (let y = y0; y <= y1; y++) {
      const rowOff = y * w;
      let run = 0;
      for (let x = 0; x < w; x++) {
        const p = (rowOff + x) * 4;
        const dr = cand[p] - bg[p];
        const dg = cand[p + 1] - bg[p + 1];
        const db = cand[p + 2] - bg[p + 2];
        const ad = (dr < 0 ? -dr : dr) + (dg < 0 ? -dg : dg) + (db < 0 ? -db : db);
        if (ad >= thresh) {
          run++;
        } else if (run > 0) {
          if (run <= maxStem) runs.push(run);
          run = 0;
        }
      }
      if (run > 0 && run <= maxStem) runs.push(run);
    }
    if (runs.length < 4) return 0;
    runs.sort((a, b) => a - b);
    return runs[runs.length >> 1];
  }

  function sazumi_index_screen_glyph_bank(nodes) {
    sazumi_screen_glyph_bank = [];
    if (!Array.isArray(nodes) || !sazumi_source_canvas.width) return;
    const limit = Math.min(nodes.length, 120);
    for (let i = 0; i < limit; i++) {
      const n = nodes[i];
      if (!n || !n.sazumi_text || n.sazumi_text.length > 36) continue;
      const orig = sazumi_extract_original_patch(n);
      if (!orig) continue;
      const atlas = sazumi_build_node_glyph_atlas(orig, n.sazumi_text);
      if (atlas && atlas.glyphs.size > 0) {
        sazumi_screen_glyph_bank.push({
          nodeId: n.sazumi_id,
          tightH: orig.tightH,
          h: atlas.h,
          tightOffsetY: orig.tightOffsetY,
          fgRgb: orig.peakFgRgb,
          bgRgb: orig.medBgRgb,
          strokePx: orig.measuredStrokePx,
          glyphs: atlas.glyphs
        });
      }
    }
  }

  function sazumi_find_screen_glyph(node, ch, targetTightH) {
    const atlas = node.sazumi_glyph_atlas;
    if (atlas && atlas.glyphs.has(ch)) {
      return { sprite: atlas.glyphs.get(ch), sameNode: true };
    }
    if (!sazumi_screen_glyph_bank.length || !targetTightH) return null;
    const nodeFg = sazumi_hex_to_rgb(node.sazumi_orig_fg_hex || node.sazumi_fg_hex);
    const nodeBg = sazumi_hex_to_rgb(node.sazumi_orig_bg_hex || node.sazumi_bg_hex);
    const nodeStroke = Number(node.sazumi_measured_stroke) || 0;

    let best = null;
    let bestErr = Infinity;
    for (let i = 0; i < sazumi_screen_glyph_bank.length; i++) {
      const b = sazumi_screen_glyph_bank[i];
      if (!b.glyphs.has(ch)) continue;
      const hErr = Math.abs(b.tightH - targetTightH) / Math.max(1, targetTightH);
      if (hErr > 0.05) continue;
      const fgErr = sazumi_rgb_dist(nodeFg[0], nodeFg[1], nodeFg[2], b.fgRgb[0], b.fgRgb[1], b.fgRgb[2]);
      if (fgErr > 22) continue;
      const bgErr = sazumi_rgb_dist(nodeBg[0], nodeBg[1], nodeBg[2], b.bgRgb[0], b.bgRgb[1], b.bgRgb[2]);
      if (bgErr > 34) continue;
      if (nodeStroke > 1 && b.strokePx > 1 && Math.abs(b.strokePx - nodeStroke) > Math.max(1.2, nodeStroke * 0.24)) continue;
      const score = hErr * 140 + fgErr * 0.25 + bgErr * 0.12;
      if (score < bestErr) {
        bestErr = score;
        best = { sprite: b.glyphs.get(ch), sameNode: false };
      }
    }
    return best;
  }

  function sazumi_measure_tracked(text, cssFamily, renderWeight, italic, fontPx, tracking) {
    const stylePrefix = italic ? "italic " : "";
    sazumi_probe_ctx.font = `${stylePrefix}${renderWeight} ${fontPx}px ${cssFamily}`;
    sazumi_probe_ctx.textAlign = "left";
    sazumi_probe_ctx.textBaseline = "alphabetic";

    if (!tracking || Math.abs(tracking) < 0.03 || text.length <= 1) {
      const m = sazumi_probe_ctx.measureText(text);
      const lb = m.actualBoundingBoxLeft || 0;
      const rb = m.actualBoundingBoxRight || m.width || 0;
      const asc = m.actualBoundingBoxAscent || fontPx * 0.72;
      const desc = m.actualBoundingBoxDescent || 0;
      return {
        fontPx,
        ascent: asc,
        descent: desc,
        renderedH: asc + desc,
        leftBearing: lb,
        width: lb + rb || m.width || fontPx,
        advanceW: m.width || lb + rb || fontPx
      };
    }

    const chars = Array.from(text);
    let cursor = 0;
    let maxAsc = 0;
    let maxDesc = 0;
    let firstLb = 0;
    let maxRight = 0;

    for (let i = 0; i < chars.length; i++) {
      const cm = sazumi_probe_ctx.measureText(chars[i]);
      if (i === 0) firstLb = cm.actualBoundingBoxLeft || 0;
      const asc = cm.actualBoundingBoxAscent || 0;
      const desc = cm.actualBoundingBoxDescent || 0;
      if (asc > maxAsc) maxAsc = asc;
      if (desc > maxDesc) maxDesc = desc;
      const rEdge = cursor + (cm.actualBoundingBoxRight || cm.width);
      if (rEdge > maxRight) maxRight = rEdge;
      cursor += cm.width + (i < chars.length - 1 ? tracking : 0);
    }

    const asc = maxAsc || fontPx * 0.72;
    return {
      fontPx,
      ascent: asc,
      descent: maxDesc,
      renderedH: asc + maxDesc,
      leftBearing: firstLb,
      width: Math.max(1, firstLb + maxRight),
      advanceW: Math.max(1, cursor)
    };
  }

  function sazumi_solve_exact_font_size(text, cssFamily, renderWeight, italic, targetH) {
    let fontPx = sazumi_clamp(targetH / 0.72, 9, targetH * 1.9);
    for (let iter = 0; iter < 3; iter++) {
      const m = sazumi_measure_tracked(text, cssFamily, renderWeight, italic, fontPx, 0);
      if (m.renderedH > 2) {
        const nextPx = sazumi_clamp(fontPx * (targetH / m.renderedH), 9, targetH * 1.95);
        if (Math.abs(nextPx - fontPx) < 0.1) {
          fontPx = nextPx;
          break;
        }
        fontPx = nextPx;
      } else {
        break;
      }
    }
    const rounded = Math.round(fontPx * 10) / 10;
    return sazumi_measure_tracked(text, cssFamily, renderWeight, italic, rounded, 0);
  }

  function sazumi_extract_original_patch(node) {
    const sw = sazumi_source_canvas.width;
    const sh = sazumi_source_canvas.height;
    if (!sw || !sh) return null;

    const inkL = sazumi_clamp(Math.floor(node.sazumi_ink_left ?? node.sazumi_left), 0, sw - 2);
    const inkT = sazumi_clamp(Math.floor(node.sazumi_ink_top ?? node.sazumi_top), 0, sh - 2);
    const inkR = sazumi_clamp(Math.ceil(node.sazumi_ink_right ?? node.sazumi_right), inkL + 2, sw);
    const inkB = sazumi_clamp(Math.ceil(node.sazumi_ink_bottom ?? node.sazumi_bottom), inkT + 2, sh);
    const w = inkR - inkL;
    const h = inkB - inkT;
    if (w < 4 || h < 6 || w * h > 240000) return null;

    const raw = sazumi_source_ctx.getImageData(inkL, inkT, w, h).data;
    const topSampleY = sazumi_clamp(inkT - 3, 0, sh - 1);
    const botSampleY = sazumi_clamp(inkB + 2, 0, sh - 1);
    const topStrip = sazumi_source_ctx.getImageData(inkL, topSampleY, w, 1).data;
    const botStrip = sazumi_source_ctx.getImageData(inkL, botSampleY, w, 1).data;

    const topSamples = [];
    const botSamples = [];
    for (let x = 0; x < w; x++) {
      const p = x * 4;
      topSamples.push([topStrip[p], topStrip[p + 1], topStrip[p + 2]]);
      botSamples.push([botStrip[p], botStrip[p + 1], botStrip[p + 2]]);
    }
    const topRgb = topSamples.length
      ? sazumi_median_rgb(topSamples)
      : sazumi_hex_to_rgb(node.sazumi_bg_top_hex || node.sazumi_bg_hex);
    const botRgb = botSamples.length
      ? sazumi_median_rgb(botSamples)
      : sazumi_hex_to_rgb(node.sazumi_bg_bottom_hex || node.sazumi_bg_hex);
    const medBgRgb = [
      Math.round((topRgb[0] + botRgb[0]) * 0.5),
      Math.round((topRgb[1] + botRgb[1]) * 0.5),
      Math.round((topRgb[2] + botRgb[2]) * 0.5)
    ];

    const topColR = new Float32Array(w);
    const topColG = new Float32Array(w);
    const topColB = new Float32Array(w);
    const botColR = new Float32Array(w);
    const botColG = new Float32Array(w);
    const botColB = new Float32Array(w);

    for (let x = 0; x < w; x++) {
      const p = x * 4;
      const dTop = sazumi_rgb_dist(topStrip[p], topStrip[p + 1], topStrip[p + 2], topRgb[0], topRgb[1], topRgb[2]);
      if (dTop <= 28) {
        topColR[x] = topStrip[p];
        topColG[x] = topStrip[p + 1];
        topColB[x] = topStrip[p + 2];
      } else {
        topColR[x] = topRgb[0];
        topColG[x] = topRgb[1];
        topColB[x] = topRgb[2];
      }

      const dBot = sazumi_rgb_dist(botStrip[p], botStrip[p + 1], botStrip[p + 2], botRgb[0], botRgb[1], botRgb[2]);
      if (dBot <= 28) {
        botColR[x] = botStrip[p];
        botColG[x] = botStrip[p + 1];
        botColB[x] = botStrip[p + 2];
      } else {
        botColR[x] = botRgb[0];
        botColG[x] = botRgb[1];
        botColB[x] = botRgb[2];
      }
    }

    const cleanBg = new Uint8ClampedArray(w * h * 4);
    const dists = new Float32Array(w * h);
    let maxD = 1;
    let origEnergy = 0;

    for (let y = 0; y < h; y++) {
      const ty = h > 1 ? y / (h - 1) : 0.5;
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const bgR = topColR[x] + (botColR[x] - topColR[x]) * ty;
        const bgG = topColG[x] + (botColG[x] - topColG[x]) * ty;
        const bgB = topColB[x] + (botColB[x] - topColB[x]) * ty;
        const idx = rowOff + x;
        const p = idx * 4;
        cleanBg[p] = Math.round(bgR);
        cleanBg[p + 1] = Math.round(bgG);
        cleanBg[p + 2] = Math.round(bgB);
        cleanBg[p + 3] = 255;
        const d = sazumi_rgb_dist(raw[p], raw[p + 1], raw[p + 2], bgR, bgG, bgB);
        dists[idx] = d;
        if (d > maxD) maxD = d;
        origEnergy += Math.abs(raw[p] - cleanBg[p]) + Math.abs(raw[p + 1] - cleanBg[p + 1]) + Math.abs(raw[p + 2] - cleanBg[p + 2]);
      }
    }

    const cleanBgImg = new ImageData(cleanBg, w, h);

    const coreHalf = maxD * 0.28;
    let tightT = h;
    let tightB = 0;
    let tightL = w;
    let tightR = 0;
    const peakSamples = [];
    const peakCut = maxD * 0.78;

    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + x;
        const d = dists[idx];
        if (d >= coreHalf) {
          if (y < tightT) tightT = y;
          if (y > tightB) tightB = y;
          if (x < tightL) tightL = x;
          if (x > tightR) tightR = x;
        }
        if (d >= peakCut) {
          const p = idx * 4;
          peakSamples.push([raw[p], raw[p + 1], raw[p + 2]]);
        }
      }
    }

    const tightH = tightB >= tightT ? tightB - tightT + 1 : h;
    const tightW = tightR >= tightL ? tightR - tightL + 1 : w;
    const tightOffsetX = tightR >= tightL ? tightL : 0;
    const tightOffsetY = tightB >= tightT ? tightT : 0;
    const peakFgRgb = peakSamples.length >= 4
      ? sazumi_median_rgb(peakSamples)
      : sazumi_hex_to_rgb(node.sazumi_orig_fg_hex || node.sazumi_fg_hex || "#FFFFFF");
    const peakFgHex = sazumi_rgb_to_hex(peakFgRgb[0], peakFgRgb[1], peakFgRgb[2]);

    const floorD = Math.min(12, maxD * 0.09);
    const span = Math.max(12, maxD - floorD);
    const mask = new Float32Array(w * h);
    let sumOrig = 0;
    for (let i = 0; i < dists.length; i++) {
      const v = sazumi_clamp((dists[i] - floorD) / span, 0, 1);
      mask[i] = v;
      sumOrig += v;
    }

    const fgBgRgbSum =
      Math.abs(peakFgRgb[0] - medBgRgb[0]) +
      Math.abs(peakFgRgb[1] - medBgRgb[1]) +
      Math.abs(peakFgRgb[2] - medBgRgb[2]);
    const measuredStrokePx = sazumi_measure_stroke_from_mask(mask, w, h, tightOffsetY, tightH);

    return {
      mask,
      raw,
      cleanBg,
      cleanBgImg,
      origEnergy: origEnergy || 1,
      topRgb,
      botRgb,
      medBgRgb,
      peakFgRgb,
      peakFgHex,
      fgBgRgbSum: Math.max(40, fgBgRgbSum),
      measuredStrokePx,
      sumOrig: sumOrig || 1,
      w,
      h,
      tightW,
      tightH,
      tightOffsetX,
      tightOffsetY,
      inkL,
      inkT,
      inkR,
      inkB
    };
  }

  function sazumi_capture_delta_sprite(orig, tx0, tx1, cellX0, cellX1) {
    const w = orig.w;
    const h = orig.h;
    const gw = tx1 - tx0 + 1;
    const dr = new Float32Array(gw * h);
    const dg = new Float32Array(gw * h);
    const db = new Float32Array(gw * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < gw; x++) {
        const si = y * w + (tx0 + x);
        const k = y * gw + x;
        if (orig.mask[si] >= 0.03) {
          const sp = si * 4;
          dr[k] = orig.raw[sp] - orig.cleanBg[sp];
          dg[k] = orig.raw[sp + 1] - orig.cleanBg[sp + 1];
          db[k] = orig.raw[sp + 2] - orig.cleanBg[sp + 2];
        }
      }
    }
    return {
      w: gw,
      h,
      dr,
      dg,
      db,
      tightH: orig.tightH,
      tightOffsetY: orig.tightOffsetY,
      cellW: Math.max(gw, Math.round(cellX1 - cellX0 + 1)),
      inkOffsetX: tx0 - cellX0
    };
  }

  function sazumi_build_node_glyph_atlas(orig, text) {
    if (!orig || !text) return null;
    const chars = Array.from(text);
    const nonSpaceChars = chars.filter((c) => !/\s/.test(c));
    if (nonSpaceChars.length < 1) return null;

    const w = orig.w;
    const h = orig.h;
    const colPeak = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      let peak = 0;
      for (let y = 0; y < h; y++) {
        const a = orig.mask[y * w + x];
        if (a > peak) peak = a;
      }
      colPeak[x] = peak;
    }

    const segments = [];
    let inSeg = false;
    let segStart = 0;
    for (let x = 0; x < w; x++) {
      if (colPeak[x] >= 0.14) {
        if (!inSeg) {
          inSeg = true;
          segStart = x;
        }
      } else if (inSeg) {
        segments.push({ x0: segStart, x1: x - 1 });
        inSeg = false;
      }
    }
    if (inSeg) segments.push({ x0: segStart, x1: w - 1 });

    if (segments.length !== nonSpaceChars.length) {
      return null;
    }

    const slots = new Array(chars.length);
    const charGaps = [];
    const spaceGaps = [];
    let nonSpaceIdx = 0;
    let prevSegIdx = -1;
    let sawSpace = false;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (/\s/.test(ch)) {
        sawSpace = true;
        const sx0 = prevSegIdx >= 0 ? segments[prevSegIdx].x1 + 1 : 0;
        slots[i] = { isSpace: true, ch, x0: sx0, x1: sx0, cellX0: sx0, cellX1: sx0 };
        continue;
      }
      const seg = segments[nonSpaceIdx];
      slots[i] = {
        isSpace: false,
        ch,
        x0: seg.x0,
        x1: seg.x1,
        cellX0: seg.x0,
        cellX1: seg.x1
      };

      if (sawSpace && i > 0 && slots[i - 1] && slots[i - 1].isSpace) {
        slots[i - 1].x1 = Math.max(slots[i - 1].x0, seg.x0 - 1);
        slots[i - 1].cellX1 = slots[i - 1].x1;
      }

      if (prevSegIdx >= 0) {
        const gap = Math.max(0, seg.x0 - segments[prevSegIdx].x1 - 1);
        if (sawSpace) {
          spaceGaps.push(gap);
        } else {
          charGaps.push(gap);
        }
      }
      sawSpace = false;
      prevSegIdx = nonSpaceIdx;
      nonSpaceIdx++;
    }

    charGaps.sort((a, b) => a - b);
    spaceGaps.sort((a, b) => a - b);
    const avgGap = charGaps.length ? charGaps[charGaps.length >> 1] : Math.max(1, Math.round(h * 0.08));
    const spaceW = spaceGaps.length ? spaceGaps[spaceGaps.length >> 1] : Math.max(4, Math.round(h * 0.28));

    const glyphs = new Map();
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s || s.isSpace) continue;
      let leftMid = Math.max(0, s.x0 - avgGap * 0.5);
      let rightMid = Math.min(w - 1, s.x1 + avgGap * 0.5);
      if (i > 0 && slots[i - 1] && !slots[i - 1].isSpace) {
        leftMid = (slots[i - 1].x1 + s.x0) * 0.5;
      }
      if (i + 1 < slots.length && slots[i + 1] && !slots[i + 1].isSpace) {
        rightMid = (s.x1 + slots[i + 1].x0) * 0.5;
      }
      s.cellX0 = leftMid;
      s.cellX1 = rightMid;

      const gw = s.x1 - s.x0 + 1;
      if (!glyphs.has(s.ch) && gw >= 1 && gw <= h * 1.45) {
        glyphs.set(s.ch, sazumi_capture_delta_sprite(orig, s.x0, s.x1, leftMid, rightMid));
      }
    }

    return {
      mode: "pixel",
      glyphs,
      slots,
      h,
      tightH: orig.tightH,
      tightOffsetY: orig.tightOffsetY,
      inkL: orig.inkL,
      inkT: orig.inkT,
      avgGap,
      spaceW
    };
  }

  function sazumi_build_font_guided_slots(orig, text, winner) {
    if (!orig || !text || !winner) return null;
    const chars = Array.from(text);
    if (chars.length < 2 || chars.length * 2 > orig.w) return null;

    const w = orig.w;
    const h = orig.h;
    const colSum = new Float32Array(w);
    const colPeak = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      let s = 0;
      let pk = 0;
      for (let y = 0; y < h; y++) {
        const a = orig.mask[y * w + x];
        s += a;
        if (a > pk) pk = a;
      }
      colSum[x] = s;
      colPeak[x] = pk;
    }

    const stylePrefix = winner.cand.italic ? "italic " : "";
    const tracking = winner.tracking || 0;
    const rw = winner.cand.renderWeight || winner.cand.weight;
    sazumi_probe_ctx.font = `${stylePrefix}${rw} ${winner.solved.fontPx}px ${winner.cand.css}`;
    sazumi_probe_ctx.textAlign = "left";
    sazumi_probe_ctx.textBaseline = "alphabetic";

    const rawEdges = new Array(chars.length + 1);
    rawEdges[0] = 0;
    if (Math.abs(tracking) < 0.03) {
      for (let k = 1; k <= chars.length; k++) {
        rawEdges[k] = sazumi_probe_ctx.measureText(chars.slice(0, k).join("")).width;
      }
    } else {
      let cur = 0;
      for (let k = 0; k < chars.length; k++) {
        cur += sazumi_probe_ctx.measureText(chars[k]).width;
        if (k < chars.length - 1) cur += tracking;
        rawEdges[k + 1] = cur;
      }
    }

    const totalAdv = Math.max(1, rawEdges[chars.length]);
    const scaleToOrig = orig.tightW / totalAdv;
    const startOff = orig.tightOffsetX || 0;
    const cuts = new Array(chars.length + 1);
    cuts[0] = startOff;
    cuts[chars.length] = Math.min(w, startOff + orig.tightW);

    for (let k = 1; k < chars.length; k++) {
      const est = startOff + rawEdges[k] * scaleToOrig;
      const minX = Math.max(Math.round(cuts[k - 1]) + 1, Math.floor(est) - 3);
      const maxX = Math.min(w - 1, Math.ceil(est) + 3);
      let bestX = sazumi_clamp(Math.round(est), minX, Math.max(minX, maxX));
      let bestCost = Infinity;
      for (let x = minX; x <= maxX; x++) {
        const cost = colSum[x] + Math.abs(x - est) * 0.09;
        if (cost < bestCost) {
          bestCost = cost;
          bestX = x;
        }
      }
      cuts[k] = bestX;
    }

    const glyphs = new Map();
    const slots = new Array(chars.length);

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const cellX0 = cuts[i];
      const cellX1 = Math.max(cellX0, cuts[i + 1] - 1);
      if (/\s/.test(ch)) {
        slots[i] = { isSpace: true, ch, x0: cellX0, x1: cellX1, cellX0, cellX1 };
        continue;
      }
      let tx0 = cellX0;
      let tx1 = cellX1;
      while (tx0 < tx1 && colPeak[tx0] < 0.12) tx0++;
      while (tx1 > tx0 && colPeak[tx1] < 0.12) tx1--;
      slots[i] = { isSpace: false, ch, x0: tx0, x1: tx1, cellX0, cellX1 };

      const leftClean = tx0 === 0 || colPeak[Math.max(0, tx0 - 1)] < 0.40;
      const rightClean = tx1 >= w - 1 || colPeak[Math.min(w - 1, tx1 + 1)] < 0.40;
      const gw = tx1 - tx0 + 1;
      if (leftClean && rightClean && !glyphs.has(ch) && gw >= 1 && gw <= h * 1.45) {
        glyphs.set(ch, sazumi_capture_delta_sprite(orig, tx0, tx1, cellX0, cellX1));
      }
    }

    return {
      mode: "guided",
      glyphs,
      slots,
      h,
      tightH: orig.tightH,
      tightOffsetY: orig.tightOffsetY,
      inkL: orig.inkL,
      inkT: orig.inkT,
      avgGap: Math.max(1, Math.round(h * 0.07)),
      spaceW: Math.max(4, Math.round(h * 0.28))
    };
  }

  function sazumi_stamp_delta_glyph(ctx, sprite, destX, destY, canvasW, canvasH) {
    const rx = Math.round(destX);
    const ry = Math.round(destY);
    const sx = rx < 0 ? -rx : 0;
    const sy = ry < 0 ? -ry : 0;
    const cx = Math.max(0, rx);
    const cy = Math.max(0, ry);
    const cw = Math.min(sprite.w - sx, canvasW - cx);
    const ch = Math.min(sprite.h - sy, canvasH - cy);
    if (cw <= 0 || ch <= 0) return;

    const imgData = ctx.getImageData(cx, cy, cw, ch);
    const dst = imgData.data;
    const sw = sprite.w;

    for (let y = 0; y < ch; y++) {
      const sRow = (y + sy) * sw + sx;
      const dRow = y * cw;
      for (let x = 0; x < cw; x++) {
        const k = sRow + x;
        const dr = sprite.dr[k];
        const dg = sprite.dg[k];
        const db = sprite.db[k];
        if (dr === 0 && dg === 0 && db === 0) continue;
        const p = (dRow + x) * 4;
        dst[p] = sazumi_clamp(Math.round(dst[p] + dr), 0, 255);
        dst[p + 1] = sazumi_clamp(Math.round(dst[p + 1] + dg), 0, 255);
        dst[p + 2] = sazumi_clamp(Math.round(dst[p + 2] + db), 0, 255);
        dst[p + 3] = 255;
      }
    }
    ctx.putImageData(imgData, cx, cy);
  }

  function sazumi_fill_with_micro_stroke(ctx, text, x, y, microStroke) {
    if (microStroke && microStroke >= 0.25) {
      ctx.save();
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = microStroke;
      ctx.lineJoin = "round";
      ctx.strokeText(text, x, y);
      ctx.restore();
    }
    ctx.fillText(text, x, y);
  }

  function sazumi_render_probe_text(text, cssFamily, renderWeight, italic, fontPx, x, y, tracking, fillHex, scaleX, microStroke) {
    const stylePrefix = italic ? "italic " : "";
    sazumi_probe_ctx.font = `${stylePrefix}${renderWeight} ${fontPx}px ${cssFamily}`;
    sazumi_probe_ctx.fillStyle = fillHex || "#FFFFFF";
    sazumi_probe_ctx.textAlign = "left";
    sazumi_probe_ctx.textBaseline = "alphabetic";
    const sx = scaleX || 1.0;

    if (Math.abs(sx - 1.0) > 0.002) {
      sazumi_probe_ctx.save();
      sazumi_probe_ctx.translate(x, y);
      sazumi_probe_ctx.scale(sx, 1);
      if (!tracking || Math.abs(tracking) < 0.03) {
        sazumi_fill_with_micro_stroke(sazumi_probe_ctx, text, 0, 0, microStroke);
      } else {
        const chars = Array.from(text);
        let cx = 0;
        const scaledTr = tracking / sx;
        for (let i = 0; i < chars.length; i++) {
          sazumi_fill_with_micro_stroke(sazumi_probe_ctx, chars[i], cx, 0, microStroke);
          cx += sazumi_probe_ctx.measureText(chars[i]).width + scaledTr;
        }
      }
      sazumi_probe_ctx.restore();
      return;
    }

    if (!tracking || Math.abs(tracking) < 0.03) {
      sazumi_fill_with_micro_stroke(sazumi_probe_ctx, text, x, y, microStroke);
      return;
    }
    const chars = Array.from(text);
    let cx = x;
    for (let i = 0; i < chars.length; i++) {
      sazumi_fill_with_micro_stroke(sazumi_probe_ctx, chars[i], cx, y, microStroke);
      cx += sazumi_probe_ctx.measureText(chars[i]).width + tracking;
    }
  }

  function sazumi_score_candidate_rgb(orig, text, cssFamily, renderWeight, italic, solved, tracking, fgHex, searchMode, scaleX, microStroke) {
    const pw = orig.w;
    const ph = orig.h;
    const sx = scaleX || 1.0;
    const widthRatio = (solved.width * sx) / Math.max(1, orig.tightW || pw);
    if (widthRatio < 0.76 || widthRatio > 1.30) {
      return { score: 0, bestDy: 0, bestDx: 0, candStroke: 0 };
    }

    if (sazumi_probe_canvas.width !== pw || sazumi_probe_canvas.height !== ph) {
      sazumi_probe_canvas.width = pw;
      sazumi_probe_canvas.height = ph;
    }

    const dxList = searchMode === 2 ? [-1, -0.5, 0, 0.5, 1] : [0];
    const dyList = searchMode === 2 ? [-1, -0.5, 0, 0.5, 1] : searchMode === 1 ? [-1, 0, 1] : [0];
    const raw = orig.raw;
    const bg = orig.cleanBg;
    const byteLen = raw.length;
    const widthFactor = 1 - Math.min(0.36, Math.abs(1 - widthRatio) * 0.65);
    const strokeThresh = Math.max(30, orig.fgBgRgbSum * 0.48);

    let bestScore = -1;
    let bestDy = 0;
    let bestDx = 0;
    let cachedStrokeFactor = null;
    let measuredCandStroke = 0;

    for (let yi = 0; yi < dyList.length; yi++) {
      const dy = dyList[yi];
      for (let xi = 0; xi < dxList.length; xi++) {
        const dx = dxList[xi];
        sazumi_probe_ctx.putImageData(orig.cleanBgImg, 0, 0);
        sazumi_render_probe_text(
          text,
          cssFamily,
          renderWeight,
          italic,
          solved.fontPx,
          (orig.tightOffsetX || 0) + solved.leftBearing * sx + dx,
          orig.tightOffsetY + solved.ascent + dy,
          tracking,
          fgHex,
          sx,
          microStroke
        );

        const cand = sazumi_probe_ctx.getImageData(0, 0, pw, ph).data;
        let rgbDiff = 0;
        let candEnergy = 0;
        for (let p = 0; p < byteLen; p += 4) {
          const dr = raw[p] - cand[p];
          const dg = raw[p + 1] - cand[p + 1];
          const db = raw[p + 2] - cand[p + 2];
          rgbDiff += (dr < 0 ? -dr : dr) + (dg < 0 ? -dg : dg) + (db < 0 ? -db : db);

          const cr = cand[p] - bg[p];
          const cg = cand[p + 1] - bg[p + 1];
          const cb = cand[p + 2] - bg[p + 2];
          candEnergy += (cr < 0 ? -cr : cr) + (cg < 0 ? -cg : cg) + (cb < 0 ? -cb : cb);
        }

        if (cachedStrokeFactor === null && dx === 0 && dy === 0) {
          if (orig.measuredStrokePx >= 1.2) {
            measuredCandStroke = sazumi_measure_stroke_from_rgb(
              cand,
              bg,
              pw,
              ph,
              orig.tightOffsetY,
              orig.tightH,
              strokeThresh
            );
            if (measuredCandStroke >= 1.0) {
              const strokeErr = Math.abs(measuredCandStroke - orig.measuredStrokePx) / Math.max(1.5, orig.measuredStrokePx);
              cachedStrokeFactor = 1 - Math.min(0.52, strokeErr * 0.85);
            } else {
              cachedStrokeFactor = 0.72;
            }
          } else {
            cachedStrokeFactor = 1.0;
          }
        }

        const rgbSim = Math.max(0, 1 - rgbDiff / (orig.origEnergy + candEnergy + 1));
        const energyRatio = candEnergy / (orig.origEnergy + 1);
        const energyFactor = 1 - Math.min(0.38, Math.abs(1 - energyRatio) * 0.70);
        const total = rgbSim * energyFactor * widthFactor;
        if (total > bestScore) {
          bestScore = total;
          bestDy = dy;
          bestDx = dx;
        }
      }
    }

    const sf = cachedStrokeFactor !== null ? cachedStrokeFactor : 1.0;
    return { score: bestScore * sf, bestDy, bestDx, candStroke: measuredCandStroke };
  }

  function sazumi_extract_core_fg_hex(orig, text, cssFamily, renderWeight, italic, fontPx, x, y, tracking, scaleX, fallbackHex) {
    const pw = orig.w;
    const ph = orig.h;
    sazumi_probe_canvas.width = pw;
    sazumi_probe_canvas.height = ph;
    sazumi_probe_ctx.clearRect(0, 0, pw, ph);
    sazumi_render_probe_text(text, cssFamily, renderWeight, italic, fontPx, x, y, tracking, "#FFFFFF", scaleX, 0);
    const data = sazumi_probe_ctx.getImageData(0, 0, pw, ph).data;
    const rs = [];
    const gs = [];
    const bs = [];

    for (let i = 0; i < orig.mask.length; i++) {
      if (data[i * 4 + 3] >= 245 && orig.mask[i] >= 0.68) {
        const p = i * 4;
        rs.push(orig.raw[p]);
        gs.push(orig.raw[p + 1]);
        bs.push(orig.raw[p + 2]);
      }
    }

    if (rs.length < 5) {
      for (let i = 0; i < orig.mask.length; i++) {
        if (data[i * 4 + 3] >= 200 && orig.mask[i] >= 0.48) {
          const p = i * 4;
          rs.push(orig.raw[p]);
          gs.push(orig.raw[p + 1]);
          bs.push(orig.raw[p + 2]);
        }
      }
    }

    if (rs.length < 4) return fallbackHex;
    rs.sort((a, b) => a - b);
    gs.sort((a, b) => a - b);
    bs.sort((a, b) => a - b);
    const mid = rs.length >> 1;
    return sazumi_rgb_to_hex(rs[mid], gs[mid], bs[mid]);
  }

  function sazumi_compute_natural_tracking(origW, solvedW, text) {
    const chars = Array.from(text);
    if (chars.length < 2) return 0;
    const isAllCapsLabel = /[A-Z]/.test(text) && !/[a-z]/.test(text);
    const maxPos = isAllCapsLabel ? 2.0 : 0.75;
    const rawTr = (origW - solvedW) / (chars.length - 1);
    return Math.round(sazumi_clamp(rawTr, -0.45, maxPos) * 100) / 100;
  }

  function sazumi_match_node_font(node) {
    if (!node || !node.sazumi_text) return node;
    const orig = sazumi_extract_original_patch(node);
    const estW = Number(node.sazumi_font_weight) || 400;
    const targetH = Math.max(6, (node.sazumi_ink_bottom ?? node.sazumi_bottom) - (node.sazumi_ink_top ?? node.sazumi_top));

    if (!orig) {
      const solved = sazumi_solve_exact_font_size(
        node.sazumi_text,
        sazumi_builtin_fonts[0].sazumi_css_family,
        estW,
        false,
        targetH
      );
      node.sazumi_font_id = "builtin_sans";
      node.sazumi_font_label = "Native Sans";
      node.sazumi_font_css = sazumi_builtin_fonts[0].sazumi_css_family;
      node.sazumi_font_source = "system";
      node.sazumi_font_match_pct = 86;
      node.sazumi_font_px = solved.fontPx;
      node.sazumi_orig_font_px = solved.fontPx;
      node.sazumi_render_weight = estW;
      node.sazumi_orig_render_weight = estW;
      node.sazumi_micro_stroke = 0;
      node.sazumi_orig_micro_stroke = 0;
      node.sazumi_left_bearing = solved.leftBearing;
      node.sazumi_orig_left_bearing = solved.leftBearing;
      node.sazumi_orig_advance_w = solved.advanceW;
      node.sazumi_scale_x = 1.0;
      node.sazumi_orig_scale_x = 1.0;
      node.sazumi_baseline_y = Math.round(((node.sazumi_ink_top ?? node.sazumi_top) + solved.ascent) * 10) / 10;
      node.sazumi_orig_baseline_y = node.sazumi_baseline_y;
      node.sazumi_glyph_atlas = null;
      node.sazumi_calibrated = true;
      return node;
    }

    const text = node.sazumi_text;
    const charCount = Array.from(text).length;
    const probeWeights = [300, 400, 500, 600, 700, 800];
    const candidates = [];

    for (let i = 0; i < sazumi_active_extracted_fonts.length; i++) {
      const f = sazumi_active_extracted_fonts[i];
      const tieBonus = f.sazumi_source === "apk" ? 0.004 : 0.002;
      if (f.sazumi_is_variable) {
        for (let k = 0; k < probeWeights.length; k++) {
          candidates.push({
            id: f.sazumi_font_id,
            label: f.sazumi_display_name,
            css: f.sazumi_exact_css || f.sazumi_css_family,
            weight: probeWeights[k],
            renderWeight: probeWeights[k],
            italic: f.sazumi_italic,
            source: f.sazumi_source,
            bonus: tieBonus
          });
        }
      } else {
        candidates.push({
          id: f.sazumi_font_id,
          label: f.sazumi_display_name,
          css: f.sazumi_exact_css || f.sazumi_css_family,
          weight: f.sazumi_weight,
          renderWeight: 400,
          italic: f.sazumi_italic,
          source: f.sazumi_source,
          bonus: tieBonus
        });
      }
    }

    const aliasBuiltins = [
      { id: "builtin_sans_light", weight: 300, renderWeight: 400, source: "system", bonus: 0.001 },
      { id: "builtin_sans_medium", weight: 500, renderWeight: 400, source: "system", bonus: 0.001 },
      { id: "builtin_sans_black", weight: 800, renderWeight: 400, source: "system", bonus: 0.001 }
    ];
    for (let a = 0; a < aliasBuiltins.length; a++) {
      const ab = aliasBuiltins[a];
      const bf = sazumi_builtin_fonts.find((f) => f.sazumi_font_id === ab.id);
      if (!bf) continue;
      candidates.push({
        id: bf.sazumi_font_id,
        label: bf.sazumi_display_name,
        css: bf.sazumi_css_family,
        weight: ab.weight,
        renderWeight: ab.renderWeight,
        italic: false,
        source: ab.source,
        bonus: ab.bonus
      });
    }

    const bankSpecs = [
      { id: "builtin_sans", weights: [400, 700], source: "system", bonus: 0.001 },
      { id: "builtin_system", weights: [300, 400, 500, 600, 700, 800], source: "system", bonus: 0.001 },
      { id: "builtin_roboto", weights: [300, 400, 500, 700], source: "bank", bonus: 0 },
      { id: "builtin_inter", weights: [400, 500, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_jakarta", weights: [400, 500, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_dmsans", weights: [400, 500, 700], source: "bank", bonus: 0 },
      { id: "builtin_poppins", weights: [400, 500, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_opensans", weights: [400, 500, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_montserrat", weights: [400, 500, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_lato", weights: [400, 700], source: "bank", bonus: 0 },
      { id: "builtin_nunito", weights: [400, 600, 700, 800], source: "bank", bonus: 0 },
      { id: "builtin_outfit", weights: [400, 500, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_spacegrotesk", weights: [400, 500, 700], source: "bank", bonus: 0 },
      { id: "builtin_barlowcond", weights: [500, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_playfair", weights: [400, 600, 700], source: "bank", bonus: 0 },
      { id: "builtin_jbmono", weights: [400, 500, 700], source: "bank", bonus: 0 },
      { id: "builtin_condensed", weights: [400, 700], source: "bank", bonus: 0 },
      { id: "builtin_mono", weights: [400, 700], source: "bank", bonus: 0 },
      { id: "builtin_serif", weights: [400, 700], source: "bank", bonus: 0 }
    ];

    for (let b = 0; b < bankSpecs.length; b++) {
      const spec = bankSpecs[b];
      const bf = sazumi_builtin_fonts.find((f) => f.sazumi_font_id === spec.id);
      if (!bf) continue;
      for (let wi = 0; wi < spec.weights.length; wi++) {
        const wv = spec.weights[wi];
        candidates.push({
          id: bf.sazumi_font_id,
          label: bf.sazumi_display_name,
          css: bf.sazumi_css_family,
          weight: wv,
          renderWeight: wv,
          italic: false,
          source: spec.source,
          bonus: spec.bonus
        });
      }
    }

    const stage1Fg = orig.peakFgHex || node.sazumi_orig_fg_hex || node.sazumi_fg_hex || "#FFFFFF";
    const scored = [];

    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const solved0 = sazumi_solve_exact_font_size(text, cand.css, cand.renderWeight, cand.italic, orig.tightH);
      const ev0 = sazumi_score_candidate_rgb(orig, text, cand.css, cand.renderWeight, cand.italic, solved0, 0, stage1Fg, 1, 1.0, 0);
      let bestEntry = { cand, solved: solved0, evalRes: ev0, tracking: 0, scaleX: 1.0, microStroke: 0, ranked: ev0.score + cand.bonus };

      if (charCount >= 2 && /[A-Z]/.test(text) && !/[a-z]/.test(text)) {
        const natTr = sazumi_compute_natural_tracking(orig.tightW, solved0.width, text);
        if (Math.abs(natTr) >= 0.25) {
          const solvedTr = sazumi_measure_tracked(text, cand.css, cand.renderWeight, cand.italic, solved0.fontPx, natTr);
          const evTr = sazumi_score_candidate_rgb(orig, text, cand.css, cand.renderWeight, cand.italic, solvedTr, natTr, stage1Fg, 1, 1.0, 0);
          const trPenalty = Math.min(0.02, Math.abs(natTr) * 0.012);
          const rankedTr = evTr.score + cand.bonus - trPenalty;
          if (rankedTr > bestEntry.ranked) {
            bestEntry = { cand, solved: solvedTr, evalRes: evTr, tracking: natTr, scaleX: 1.0, microStroke: 0, ranked: rankedTr };
          }
        }
      }
      scored.push(bestEntry);
    }

    scored.sort((a, b) => b.ranked - a.ranked);
    const topPool = scored.slice(0, 6);

    let lockedFg = stage1Fg;
    if (topPool[0]) {
      const lead = topPool[0];
      lockedFg = sazumi_extract_core_fg_hex(
        orig,
        text,
        lead.cand.css,
        lead.cand.renderWeight,
        lead.cand.italic,
        lead.solved.fontPx,
        (orig.tightOffsetX || 0) + lead.solved.leftBearing,
        orig.tightOffsetY + lead.solved.ascent + lead.evalRes.bestDy,
        lead.tracking,
        1.0,
        stage1Fg
      );
    }

    const sizeMultipliers = [0.90, 0.94, 0.97, 1.0, 1.03, 1.06, 1.10, 1.14];
    const stage2Candidates = [];

    for (let i = 0; i < topPool.length; i++) {
      const entry = topPool[i];
      let bestForEntry = null;
      for (let mIdx = 0; mIdx < sizeMultipliers.length; mIdx++) {
        const testPx = Math.round(entry.solved.fontPx * sizeMultipliers[mIdx] * 10) / 10;
        const solved0 = sazumi_measure_tracked(text, entry.cand.css, entry.cand.renderWeight, entry.cand.italic, testPx, 0);
        const ev0 = sazumi_score_candidate_rgb(orig, text, entry.cand.css, entry.cand.renderWeight, entry.cand.italic, solved0, 0, lockedFg, 1, 1.0, 0);
        const r0 = ev0.score + entry.cand.bonus;
        if (!bestForEntry || r0 > bestForEntry.ranked) {
          bestForEntry = { cand: entry.cand, solved: solved0, evalRes: ev0, tracking: 0, scaleX: 1.0, microStroke: 0, ranked: r0 };
        }

        if (charCount >= 2 && /[A-Z]/.test(text) && !/[a-z]/.test(text)) {
          const natTr = sazumi_compute_natural_tracking(orig.tightW, solved0.width, text);
          if (Math.abs(natTr) >= 0.25) {
            const solvedTr = sazumi_measure_tracked(text, entry.cand.css, entry.cand.renderWeight, entry.cand.italic, testPx, natTr);
            const evTr = sazumi_score_candidate_rgb(orig, text, entry.cand.css, entry.cand.renderWeight, entry.cand.italic, solvedTr, natTr, lockedFg, 1, 1.0, 0);
            const trPenalty = Math.min(0.02, Math.abs(natTr) * 0.012);
            const rTr = evTr.score + entry.cand.bonus - trPenalty;
            if (rTr > bestForEntry.ranked) {
              bestForEntry = { cand: entry.cand, solved: solvedTr, evalRes: evTr, tracking: natTr, scaleX: 1.0, microStroke: 0, ranked: rTr };
            }
          }
        }
      }
      if (bestForEntry) stage2Candidates.push(bestForEntry);
    }

    stage2Candidates.sort((a, b) => b.ranked - a.ranked);
    const finePool = stage2Candidates.slice(0, 3);
    const microMults = [0.985, 1.0, 1.015];
    let winner = finePool[0] || topPool[0] || null;

    for (let i = 0; i < finePool.length; i++) {
      const entry = finePool[i];
      for (let mi = 0; mi < microMults.length; mi++) {
        const testPx = Math.round(entry.solved.fontPx * microMults[mi] * 10) / 10;
        const testSolved = sazumi_measure_tracked(
          text,
          entry.cand.css,
          entry.cand.renderWeight,
          entry.cand.italic,
          testPx,
          entry.tracking
        );
        const ev = sazumi_score_candidate_rgb(
          orig,
          text,
          entry.cand.css,
          entry.cand.renderWeight,
          entry.cand.italic,
          testSolved,
          entry.tracking,
          lockedFg,
          2,
          1.0,
          0
        );
        const trPenalty = Math.min(0.02, Math.abs(entry.tracking) * 0.012);
        const ranked = ev.score + entry.cand.bonus - trPenalty;
        if (!winner || ranked > winner.ranked) {
          winner = { cand: entry.cand, solved: testSolved, evalRes: ev, tracking: entry.tracking, scaleX: 1.0, microStroke: 0, ranked };
        }
      }
    }

    if (winner && winner.evalRes.score < 0.93) {
      const widthGap = Math.abs(orig.tightW / Math.max(1, winner.solved.width) - 1);
      if (widthGap >= 0.03) {
        const fitSx = Math.round(sazumi_clamp(orig.tightW / Math.max(1, winner.solved.width), 0.94, 1.06) * 100) / 100;
        if (Math.abs(fitSx - 1.0) >= 0.02) {
          const evSx = sazumi_score_candidate_rgb(
            orig,
            text,
            winner.cand.css,
            winner.cand.renderWeight,
            winner.cand.italic,
            winner.solved,
            winner.tracking,
            lockedFg,
            2,
            fitSx,
            0
          );
          if (evSx.score >= winner.evalRes.score + 0.025) {
            winner = {
              cand: winner.cand,
              solved: winner.solved,
              evalRes: evSx,
              tracking: winner.tracking,
              scaleX: fitSx,
              microStroke: 0,
              ranked: evSx.score + winner.cand.bonus
            };
          }
        }
      }
    }

    if (winner && orig.measuredStrokePx >= 2.0 && winner.evalRes.candStroke >= 1.0) {
      const strokeDeficit = orig.measuredStrokePx - winner.evalRes.candStroke;
      if (strokeDeficit >= 0.55) {
        const testStroke = Math.round(sazumi_clamp(strokeDeficit * 0.85, 0.35, 1.7) * 10) / 10;
        const evMs = sazumi_score_candidate_rgb(
          orig,
          text,
          winner.cand.css,
          winner.cand.renderWeight,
          winner.cand.italic,
          winner.solved,
          winner.tracking,
          lockedFg,
          2,
          winner.scaleX,
          testStroke
        );
        if (evMs.score >= winner.evalRes.score + 0.015) {
          winner = {
            cand: winner.cand,
            solved: winner.solved,
            evalRes: evMs,
            tracking: winner.tracking,
            scaleX: winner.scaleX,
            microStroke: testStroke,
            ranked: evMs.score + winner.cand.bonus
          };
        }
      }
    }

    if (winner) {
      const pct = Math.round(sazumi_clamp(winner.evalRes.score * 100, 60, 99));
      const sx = winner.scaleX || 1.0;
      const matchedFg = sazumi_extract_core_fg_hex(
        orig,
        text,
        winner.cand.css,
        winner.cand.renderWeight,
        winner.cand.italic,
        winner.solved.fontPx,
        (orig.tightOffsetX || 0) + winner.solved.leftBearing * sx + winner.evalRes.bestDx,
        orig.tightOffsetY + winner.solved.ascent + winner.evalRes.bestDy,
        winner.tracking,
        sx,
        lockedFg
      );

      node.sazumi_fg_hex = matchedFg;
      node.sazumi_orig_fg_hex = matchedFg;
      node.sazumi_font_id = winner.cand.id;
      node.sazumi_orig_font_id = winner.cand.id;
      node.sazumi_font_label = winner.cand.label;
      node.sazumi_orig_font_label = winner.cand.label;
      node.sazumi_font_css = winner.cand.css;
      node.sazumi_orig_font_css = winner.cand.css;
      node.sazumi_font_source = winner.cand.source;
      node.sazumi_font_italic = winner.cand.italic;
      node.sazumi_font_match_pct = pct;
      node.sazumi_font_weight = winner.cand.weight;
      node.sazumi_orig_font_weight = winner.cand.weight;
      node.sazumi_render_weight = winner.cand.renderWeight;
      node.sazumi_orig_render_weight = winner.cand.renderWeight;
      node.sazumi_micro_stroke = winner.microStroke || 0;
      node.sazumi_orig_micro_stroke = winner.microStroke || 0;
      node.sazumi_font_px = winner.solved.fontPx;
      node.sazumi_orig_font_px = winner.solved.fontPx;
      node.sazumi_left_bearing = Math.round(((orig.tightOffsetX || 0) + winner.solved.leftBearing * sx) * 10) / 10;
      node.sazumi_orig_left_bearing = node.sazumi_left_bearing;
      node.sazumi_orig_advance_w = Math.round(winner.solved.advanceW * sx * 10) / 10;
      node.sazumi_baseline_y =
        Math.round((orig.inkT + orig.tightOffsetY + winner.solved.ascent + winner.evalRes.bestDy) * 10) / 10;
      node.sazumi_orig_baseline_y = node.sazumi_baseline_y;
      node.sazumi_sub_dx = winner.evalRes.bestDx;
      node.sazumi_orig_sub_dx = winner.evalRes.bestDx;
      node.sazumi_scale_x = sx;
      node.sazumi_orig_scale_x = sx;
      node.sazumi_tracking = winner.tracking;
      node.sazumi_orig_tracking = winner.tracking;
      node.sazumi_tight_h = orig.tightH;
      node.sazumi_measured_stroke = orig.measuredStrokePx;
      node.sazumi_style_dirty = false;
      node.sazumi_glyph_atlas =
        sazumi_build_node_glyph_atlas(orig, text) ||
        sazumi_build_font_guided_slots(orig, text, winner);
      node.sazumi_calibrated = true;
    }

    return node;
  }

  function sazumi_apply_manual_font(node, fontId) {
    const all = sazumi_get_available_fonts();
    const found = all.find((f) => f.sazumi_font_id === fontId);
    if (!found) return node;
    const orig = sazumi_extract_original_patch(node);
    const targetH = orig
      ? orig.tightH
      : Math.max(6, (node.sazumi_ink_bottom ?? node.sazumi_bottom) - (node.sazumi_ink_top ?? node.sazumi_top));
    const displayWeight = found.sazumi_is_variable || found.sazumi_weight === 0
      ? (node.sazumi_font_weight || 400)
      : found.sazumi_weight;
    const renderWeight = found.sazumi_render_weight || displayWeight;
    const italic = Boolean(found.sazumi_italic);
    const css = found.sazumi_exact_css || found.sazumi_css_family;
    const solved = sazumi_solve_exact_font_size(node.sazumi_text, css, renderWeight, italic, targetH);

    node.sazumi_font_id = found.sazumi_font_id;
    node.sazumi_font_label = found.sazumi_display_name;
    node.sazumi_font_css = css;
    node.sazumi_font_source = found.sazumi_source;
    node.sazumi_font_weight = displayWeight;
    node.sazumi_render_weight = renderWeight;
    node.sazumi_micro_stroke = 0;
    node.sazumi_font_italic = italic;
    node.sazumi_font_px = solved.fontPx;
    node.sazumi_left_bearing = Math.round(solved.leftBearing * 10) / 10;
    node.sazumi_orig_advance_w = Math.round(solved.advanceW * 10) / 10;
    node.sazumi_scale_x = 1.0;
    node.sazumi_baseline_y = Math.round(((node.sazumi_ink_top ?? node.sazumi_top) + solved.ascent) * 10) / 10;
    node.sazumi_style_dirty = true;

    if (orig) {
      const fgHex = node.sazumi_orig_fg_hex || orig.peakFgHex || "#FFFFFF";
      const ev = sazumi_score_candidate_rgb(orig, node.sazumi_text, css, renderWeight, italic, solved, 0, fgHex, 2, 1.0, 0);
      node.sazumi_font_match_pct = Math.round(sazumi_clamp(ev.score * 100, 40, 99));
      node.sazumi_left_bearing = Math.round(((orig.tightOffsetX || 0) + solved.leftBearing) * 10) / 10;
      node.sazumi_baseline_y = Math.round((orig.inkT + orig.tightOffsetY + solved.ascent + ev.bestDy) * 10) / 10;
      node.sazumi_sub_dx = ev.bestDx;
    }
    return node;
  }

  function sazumi_restore_true_background(x, y, w, h, grain, node, tightSeam) {
    const sw = sazumi_source_canvas.width;
    const sh = sazumi_source_canvas.height;
    const reqL = sazumi_clamp(Math.floor(x), 0, sw - 1);
    const reqT = sazumi_clamp(Math.floor(y), 0, sh - 1);
    const reqR = sazumi_clamp(Math.ceil(x + w), reqL + 1, sw);
    const reqB = sazumi_clamp(Math.ceil(y + h), reqT + 1, sh);

    const pad = 3;
    const bx = sazumi_clamp(reqL - pad, 0, sw - 1);
    const by = sazumi_clamp(reqT - pad, 0, sh - 1);
    const rx = sazumi_clamp(reqR + pad, bx + 2, sw);
    const ry = sazumi_clamp(reqB + pad, by + 2, sh);
    const bw = rx - bx;
    const bh = ry - by;

    const srcData = sazumi_source_ctx.getImageData(bx, by, bw, bh).data;
    const total = bw * bh;

    const topBorder = [];
    const botBorder = [];
    for (let col = 0; col < bw; col++) {
      const pTop = col * 4;
      const pBot = ((bh - 1) * bw + col) * 4;
      topBorder.push([srcData[pTop], srcData[pTop + 1], srcData[pTop + 2]]);
      botBorder.push([srcData[pBot], srcData[pBot + 1], srcData[pBot + 2]]);
    }
    const topMed = sazumi_median_rgb(topBorder);
    const botMed = sazumi_median_rgb(botBorder);
    const medBg = [
      (topMed[0] + botMed[0]) * 0.5,
      (topMed[1] + botMed[1]) * 0.5,
      (topMed[2] + botMed[2]) * 0.5
    ];

    const fgRgb = sazumi_hex_to_rgb((node && (node.sazumi_orig_fg_hex || node.sazumi_fg_hex)) || "#FFFFFF");
    const fgBgDist = Math.max(32, sazumi_rgb_dist(fgRgb[0], fgRgb[1], fgRgb[2], medBg[0], medBg[1], medBg[2]));
    const inkDistThreshold = Math.max(7, fgBgDist * 0.065);

    const innerL = reqL - bx;
    const innerR = reqR - bx - 1;
    const innerT = reqT - by;
    const innerB = reqB - by - 1;

    const rawInk = new Uint8Array(total);
    for (let row = 0; row < bh; row++) {
      const ty = bh > 1 ? row / (bh - 1) : 0.5;
      const bgR = topMed[0] + (botMed[0] - topMed[0]) * ty;
      const bgG = topMed[1] + (botMed[1] - topMed[1]) * ty;
      const bgB = topMed[2] + (botMed[2] - topMed[2]) * ty;
      const rOff = row * bw;
      for (let col = 0; col < bw; col++) {
        const idx = rOff + col;
        const p = idx * 4;
        const dBg = sazumi_rgb_dist(srcData[p], srcData[p + 1], srcData[p + 2], bgR, bgG, bgB);
        if (dBg >= inkDistThreshold) {
          rawInk[idx] = 1;
        }
      }
    }

    const mask1 = new Uint8Array(total);
    for (let row = Math.max(1, innerT); row <= Math.min(bh - 2, innerB); row++) {
      const rOff = row * bw;
      for (let col = Math.max(1, innerL); col <= Math.min(bw - 2, innerR); col++) {
        const idx = rOff + col;
        if (
          rawInk[idx] ||
          rawInk[idx - 1] ||
          rawInk[idx + 1] ||
          rawInk[idx - bw] ||
          rawInk[idx + bw] ||
          rawInk[idx - bw - 1] ||
          rawInk[idx - bw + 1] ||
          rawInk[idx + bw - 1] ||
          rawInk[idx + bw + 1]
        ) {
          mask1[idx] = 1;
        }
      }
    }

    const mask = tightSeam ? mask1 : new Uint8Array(total);
    if (!tightSeam) {
      for (let row = Math.max(1, innerT); row <= Math.min(bh - 2, innerB); row++) {
        const rOff = row * bw;
        for (let col = Math.max(1, innerL); col <= Math.min(bw - 2, innerR); col++) {
          const idx = rOff + col;
          if (
            mask1[idx] ||
            mask1[idx - 1] ||
            mask1[idx + 1] ||
            mask1[idx - bw] ||
            mask1[idx + bw]
          ) {
            mask[idx] = 1;
          }
        }
      }
    }

    const feather = new Uint8Array(total);
    for (let row = Math.max(1, innerT); row <= Math.min(bh - 2, innerB); row++) {
      const rOff = row * bw;
      for (let col = Math.max(1, innerL); col <= Math.min(bw - 2, innerR); col++) {
        const idx = rOff + col;
        if (mask[idx] || rawInk[idx]) continue;
        if (mask[idx - 1] || mask[idx + 1] || mask[idx - bw] || mask[idx + bw]) {
          feather[idx] = 1;
        }
      }
    }

    const R = new Float32Array(total);
    const G = new Float32Array(total);
    const B = new Float32Array(total);
    const known = new Uint8Array(total);
    let unknownCount = 0;

    for (let row = 0; row < bh; row++) {
      const ty = bh > 1 ? row / (bh - 1) : 0.5;
      const bgR = topMed[0] + (botMed[0] - topMed[0]) * ty;
      const bgG = topMed[1] + (botMed[1] - topMed[1]) * ty;
      const bgB = topMed[2] + (botMed[2] - topMed[2]) * ty;
      const rOff = row * bw;
      for (let col = 0; col < bw; col++) {
        const idx = rOff + col;
        const p = idx * 4;
        if (!mask[idx]) {
          if (rawInk[idx]) {
            R[idx] = bgR;
            G[idx] = bgG;
            B[idx] = bgB;
          } else {
            R[idx] = srcData[p];
            G[idx] = srcData[p + 1];
            B[idx] = srcData[p + 2];
          }
          known[idx] = 1;
        } else {
          R[idx] = bgR;
          G[idx] = bgG;
          B[idx] = bgB;
          unknownCount++;
        }
      }
    }

    const nextKnown = new Uint8Array(total);
    const tmpR = new Float32Array(total);
    const tmpG = new Float32Array(total);
    const tmpB = new Float32Array(total);

    for (let wave = 0; wave < 24 && unknownCount > 0; wave++) {
      nextKnown.set(known);
      let filledThisWave = 0;
      for (let row = 1; row < bh - 1; row++) {
        const rOff = row * bw;
        for (let col = 1; col < bw - 1; col++) {
          const idx = rOff + col;
          if (known[idx]) continue;
          let sr = 0;
          let sg = 0;
          let sb = 0;
          let cnt = 0;
          const nbs = [
            idx - 1, idx + 1, idx - bw, idx + bw,
            idx - bw - 1, idx - bw + 1, idx + bw - 1, idx + bw + 1
          ];
          for (let k = 0; k < 8; k++) {
            const ni = nbs[k];
            if (known[ni]) {
              const wt = k < 4 ? 2 : 1;
              sr += R[ni] * wt;
              sg += G[ni] * wt;
              sb += B[ni] * wt;
              cnt += wt;
            }
          }
          if (cnt > 0) {
            tmpR[idx] = sr / cnt;
            tmpG[idx] = sg / cnt;
            tmpB[idx] = sb / cnt;
            nextKnown[idx] = 1;
            filledThisWave++;
          }
        }
      }
      if (filledThisWave === 0) break;
      for (let i = 0; i < total; i++) {
        if (!known[i] && nextKnown[i]) {
          R[i] = tmpR[i];
          G[i] = tmpG[i];
          B[i] = tmpB[i];
          known[i] = 1;
        }
      }
      unknownCount -= filledThisWave;
    }

    for (let pass = 0; pass < 14; pass++) {
      for (let row = 1; row < bh - 1; row++) {
        const rOff = row * bw;
        for (let col = 1; col < bw - 1; col++) {
          const idx = rOff + col;
          if (!mask[idx] && !feather[idx]) continue;
          R[idx] = (R[idx - 1] + R[idx + 1] + R[idx - bw] + R[idx + bw]) * 0.25;
          G[idx] = (G[idx - 1] + G[idx + 1] + G[idx - bw] + G[idx + bw]) * 0.25;
          B[idx] = (B[idx - 1] + B[idx + 1] + B[idx - bw] + B[idx + bw]) * 0.25;
        }
      }
    }

    sazumi_patch_canvas.width = bw;
    sazumi_patch_canvas.height = bh;
    const out = sazumi_patch_ctx.createImageData(bw, bh);
    const dst = out.data;
    let seed = ((bx * 73856093) ^ (by * 19349663) ^ (bw * 83492791)) >>> 0;
    const grainAmp = grain * 1.6;

    for (let i = 0; i < total; i++) {
      const p = i * 4;
      if (!mask[i] && !feather[i]) {
        dst[p] = 0;
        dst[p + 1] = 0;
        dst[p + 2] = 0;
        dst[p + 3] = 0;
      } else {
        let r = R[i];
        let g = G[i];
        let b = B[i];
        if (grainAmp > 0) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n = ((seed & 255) / 127.5 - 1) * grainAmp;
          r = sazumi_clamp(r + n, 0, 255);
          g = sazumi_clamp(g + n, 0, 255);
          b = sazumi_clamp(b + n, 0, 255);
        }
        dst[p] = r;
        dst[p + 1] = g;
        dst[p + 2] = b;
        dst[p + 3] = mask[i] ? 255 : 128;
      }
    }

    sazumi_patch_ctx.putImageData(out, 0, 0);
    return { canvas: sazumi_patch_canvas, x: bx, y: by, w: bw, h: bh };
  }

  function sazumi_build_fallback_patch(x, y, w, h, forceMode, node) {
    const sw = sazumi_source_canvas.width;
    const sh = sazumi_source_canvas.height;
    const bx = sazumi_clamp(Math.floor(x), 0, sw - 1);
    const by = sazumi_clamp(Math.floor(y), 0, sh - 1);
    const bw = sazumi_clamp(Math.ceil(w), 1, sw - bx);
    const bh = sazumi_clamp(Math.ceil(h), 1, sh - by);

    sazumi_patch_canvas.width = bw;
    sazumi_patch_canvas.height = bh;
    if (forceMode === "gradient") {
      const grad = sazumi_patch_ctx.createLinearGradient(0, 0, 0, bh);
      grad.addColorStop(0, node.sazumi_bg_top_hex || node.sazumi_bg_hex || "#060608");
      grad.addColorStop(1, node.sazumi_bg_bottom_hex || node.sazumi_bg_hex || "#060608");
      sazumi_patch_ctx.fillStyle = grad;
    } else {
      sazumi_patch_ctx.fillStyle = node.sazumi_bg_hex || "#060608";
    }
    sazumi_patch_ctx.fillRect(0, 0, bw, bh);
    return { canvas: sazumi_patch_canvas, x: bx, y: by, w: bw, h: bh };
  }

  function sazumi_erase_region(ctx, x, y, w, h, mode, grain, node, tightSeam) {
    ctx.save();
    const patch =
      mode === "solid" || mode === "gradient"
        ? sazumi_build_fallback_patch(x, y, w, h, mode, node)
        : sazumi_restore_true_background(x, y, w, h, grain, node, Boolean(tightSeam));
    ctx.drawImage(patch.canvas, patch.x, patch.y);
    ctx.restore();
  }

  function sazumi_draw_glyphs(ctx, text, x, y, align, tracking, microStroke) {
    if (!tracking || Math.abs(tracking) < 0.03) {
      ctx.textAlign = align;
      sazumi_fill_with_micro_stroke(ctx, text, x, y, microStroke);
      return;
    }

    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
    let cursor = x;
    if (align === "center") cursor = x - totalW * 0.5;
    if (align === "right") cursor = x - totalW;
    ctx.textAlign = "left";
    for (let i = 0; i < chars.length; i++) {
      sazumi_fill_with_micro_stroke(ctx, chars[i], cursor, y, microStroke);
      cursor += widths[i] + tracking;
    }
  }

  function sazumi_plan_hybrid_text(ctx, node, renderText, tracking, scaleX, fontPx) {
    const atlas = node.sazumi_glyph_atlas;
    const chars = Array.from(renderText);
    const safeTrack = tracking < 0 ? Math.max(tracking, -0.35) : tracking;
    const plan = new Array(chars.length);
    let totalW = 0;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (/\s/.test(ch)) {
        const spW = Math.max((atlas && atlas.spaceW) || Math.round(fontPx * 0.28), ctx.measureText(" ").width * scaleX);
        plan[i] = { ch, isSpace: true, sprite: null, step: spW };
        totalW += spW;
        continue;
      }
      const hit = atlas ? sazumi_find_screen_glyph(node, ch, atlas.tightH) : null;
      if (hit && hit.sprite) {
        const sp = hit.sprite;
        const step = Math.max(sp.cellW, sp.w + Math.max(1, atlas.avgGap));
        plan[i] = { ch, isSpace: false, sprite: sp, step };
        totalW += step;
      } else {
        const rawW = ctx.measureText(ch).width * scaleX;
        const isNarrow = /[ilI1.,:;!|'"()\[\]]/.test(ch);
        const step = Math.max(rawW, fontPx * (isNarrow ? 0.22 : 0.42));
        plan[i] = { ch, isSpace: false, sprite: null, step };
        totalW += step;
      }
    }
    totalW += safeTrack * Math.max(0, chars.length - 1);
    return { plan, totalW, safeTrack };
  }

  function sazumi_draw_hybrid_text(ctx, node, renderText, anchorX, anchorY, align, tracking, scaleX, fontPx, microStroke, canvasW, canvasH) {
    const atlas = node.sazumi_glyph_atlas;
    const { plan, totalW, safeTrack } = sazumi_plan_hybrid_text(ctx, node, renderText, tracking, scaleX, fontPx);

    let cursor = anchorX;
    if (align === "center") cursor = anchorX - totalW * 0.5;
    if (align === "right") cursor = anchorX - totalW;

    for (let i = 0; i < plan.length; i++) {
      const item = plan[i];
      if (!item.isSpace) {
        if (item.sprite && atlas) {
          const sp = item.sprite;
          const destX = cursor + Math.max(0, (item.step - sp.w) * 0.5);
          const destY = atlas.inkT + (atlas.tightOffsetY - sp.tightOffsetY);
          sazumi_stamp_delta_glyph(ctx, sp, destX, destY, canvasW, canvasH);
        } else {
          ctx.save();
          ctx.translate(cursor, anchorY);
          if (Math.abs(scaleX - 1.0) > 0.004) ctx.scale(scaleX, 1);
          ctx.textAlign = "left";
          sazumi_fill_with_micro_stroke(ctx, item.ch, 0, 0, microStroke);
          ctx.restore();
        }
      }
      cursor += item.step + safeTrack;
    }
  }

  function sazumi_common_prefix_len(a, b) {
    const n = Math.min(a.length, b.length);
    let i = 0;
    while (i < n && a[i] === b[i]) i++;
    return i;
  }

  function sazumi_common_suffix_len(a, b) {
    let i = 0;
    const n = Math.min(a.length, b.length);
    while (i < n && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
    return i;
  }

  function sazumi_find_prev_non_space_slot(slots, idx) {
    for (let i = idx - 1; i >= 0; i--) {
      if (slots[i] && !slots[i].isSpace) return slots[i];
    }
    return null;
  }

  function sazumi_find_next_non_space_slot(slots, idx) {
    for (let i = idx + 1; i < slots.length; i++) {
      if (slots[i] && !slots[i].isSpace) return slots[i];
    }
    return null;
  }

  function sazumi_can_fit_surgical_slots(ctx, node, origChars, newChars, atlas, scaleX, useDeltaClone) {
    if (!atlas || atlas.mode !== "pixel" || !Array.isArray(atlas.slots) || atlas.slots.length !== origChars.length) {
      return false;
    }
    for (let i = 0; i < newChars.length; i++) {
      if (newChars[i] === origChars[i]) continue;
      const slot = atlas.slots[i];
      if (!slot) return false;
      const ch = newChars[i];
      if (/\s/.test(ch)) continue;
      const slotW = Math.max(2, (slot.cellX1 !== undefined ? slot.cellX1 : slot.x1) - (slot.cellX0 !== undefined ? slot.cellX0 : slot.x0) + 1);
      const hit = useDeltaClone ? sazumi_find_screen_glyph(node, ch, atlas.tightH) : null;
      const newW = hit && hit.sprite ? hit.sprite.w : ctx.measureText(ch).width * scaleX;
      if (newW > slotW + 1.5 || newW < slotW * 0.50) {
        return false;
      }
    }
    return true;
  }

  function sazumi_compute_node_plan(ctx, node, extraOffsetX) {
    if (!node.sazumi_calibrated) {
      sazumi_match_node_font(node);
    }

    const bleed = node.sazumi_bleed ?? 2;
    const inkL = node.sazumi_ink_left ?? node.sazumi_left;
    const inkT = node.sazumi_ink_top ?? node.sazumi_top;
    const inkR = node.sazumi_ink_right ?? node.sazumi_right;
    const inkB = node.sazumi_ink_bottom ?? node.sazumi_bottom;

    const origText = node.sazumi_text || "";
    const text = node.sazumi_current_text ?? origText;
    const fontPx = Math.max(8, Number(node.sazumi_font_px) || 24);
    const renderWeight = Number(node.sazumi_render_weight || node.sazumi_font_weight) || 400;
    const isItalic = Boolean(node.sazumi_font_italic);
    const italicPrefix = isItalic ? "italic " : "";
    const fontCss = node.sazumi_font_css || sazumi_builtin_fonts[0].sazumi_css_family;
    const align = node.sazumi_align || "left";
    const userOx = (Number(node.sazumi_offset_x) || 0) + (extraOffsetX || 0);
    const subDx = Number(node.sazumi_sub_dx) || 0;
    const leftBearing = Number(node.sazumi_left_bearing) || 0;
    const oy = Number(node.sazumi_offset_y) || 0;
    const tracking = Number(node.sazumi_tracking) || 0;
    const scaleX = sazumi_clamp(Number(node.sazumi_scale_x) || 1.0, 0.80, 1.25);
    const microStroke = Number(node.sazumi_micro_stroke) || 0;
    const mode = node.sazumi_inpaint_mode || "true_bg";
    const grain = node.sazumi_grain ?? 0;
    const fgHex = node.sazumi_fg_hex || "#FFFFFF";
    const anchorY = (node.sazumi_baseline_y || inkT + fontPx * 0.72) + oy;
    const atlas = node.sazumi_glyph_atlas;

    const xOrigin = inkL + leftBearing + subDx;
    const origAdvanceW =
      Number(node.sazumi_orig_advance_w) ||
      sazumi_measure_tracked(origText, fontCss, renderWeight, isItalic, fontPx, tracking).advanceW * scaleX;

    const origChars = Array.from(origText);
    const newChars = Array.from(text);

    if (
      text === origText &&
      !node.sazumi_style_dirty &&
      userOx === 0 &&
      oy === 0 &&
      Math.abs(scaleX - (Number(node.sazumi_orig_scale_x) || 1.0)) < 0.005
    ) {
      return { noop: true, deltaL: 0, deltaR: 0, inkL, inkT, inkR, inkB };
    }

    const useDeltaClone =
      node.sazumi_clone_mode !== "font" &&
      !node.sazumi_style_dirty &&
      oy === 0 &&
      userOx === 0 &&
      atlas &&
      atlas.glyphs &&
      atlas.glyphs.size > 0;

    ctx.save();
    ctx.font = `${italicPrefix}${renderWeight} ${fontPx}px ${fontCss}`;
    const canSurgicalSlot =
      node.sazumi_diff_mode !== "full" &&
      !node.sazumi_style_dirty &&
      userOx === 0 &&
      oy === 0 &&
      newChars.length === origChars.length &&
      text !== origText &&
      sazumi_can_fit_surgical_slots(ctx, node, origChars, newChars, atlas, scaleX, useDeltaClone);

    if (canSurgicalSlot) {
      ctx.restore();
      return {
        noop: false,
        kind: "surgical",
        deltaL: 0,
        deltaR: 0,
        bleed,
        inkL,
        inkT,
        inkR,
        inkB,
        origChars,
        newChars,
        fontPx,
        renderWeight,
        italicPrefix,
        fontCss,
        align,
        scaleX,
        microStroke,
        mode,
        grain,
        fgHex,
        anchorY,
        atlas,
        useDeltaClone
      };
    }

    let eraseL = inkL - bleed;
    let eraseR = inkR + bleed;
    let skipErase = false;
    let tightSeam = false;
    let renderText = text;
    let renderAlign = align;
    let anchorX = xOrigin + userOx;
    if (align === "center") anchorX = xOrigin + origAdvanceW * 0.5 + userOx;
    if (align === "right") anchorX = xOrigin + origAdvanceW + userOx;

    let preservedLeftEnd = null;
    let preservedRightStart = null;

    const canSeamlessPreservation =
      node.sazumi_diff_mode !== "full" &&
      !node.sazumi_style_dirty &&
      userOx === 0 &&
      oy === 0 &&
      origText !== text &&
      text.length > 0;

    if (canSeamlessPreservation) {
      const preLen = sazumi_common_prefix_len(origChars, newChars);
      const sufLen = sazumi_common_suffix_len(origChars, newChars);
      const naturalGap = atlas ? Math.max(1, atlas.avgGap) : Math.max(1, Math.round(fontPx * 0.06));

      if ((align === "left" || align === "center") && preLen === origChars.length && newChars.length > origChars.length) {
        const lastSlot = atlas && Array.isArray(atlas.slots)
          ? sazumi_find_prev_non_space_slot(atlas.slots, origChars.length)
          : null;
        const lastRight = lastSlot ? inkL + lastSlot.x1 + 1 : inkR;
        skipErase = true;
        anchorX = lastRight + (/\s/.test(newChars[preLen]) ? 0 : naturalGap);
        renderText = newChars.slice(preLen).join("");
        renderAlign = "left";
      } else if (align === "right" && sufLen === origChars.length && newChars.length > origChars.length) {
        const firstSlot = atlas && Array.isArray(atlas.slots)
          ? sazumi_find_next_non_space_slot(atlas.slots, -1)
          : null;
        const firstLeft = firstSlot ? inkL + firstSlot.x0 : inkL;
        skipErase = true;
        anchorX = firstLeft - (/\s/.test(newChars[newChars.length - sufLen - 1]) ? 0 : naturalGap);
        renderText = newChars.slice(0, newChars.length - sufLen).join("");
        renderAlign = "right";
      } else if (atlas && Array.isArray(atlas.slots) && atlas.slots.length === origChars.length) {
        if ((align === "left" || (align === "center" && preLen >= Math.max(2, origChars.length - 2))) &&
            preLen >= 1 && preLen < origChars.length && atlas.slots[preLen]) {
          const prevSlot = sazumi_find_prev_non_space_slot(atlas.slots, preLen);
          const seamX = inkL + atlas.slots[preLen].x0;
          const safeCutL = prevSlot ? Math.max(inkL + prevSlot.x1 + 1, seamX - 1) : seamX - 1;
          if (safeCutL > inkL + 1 && safeCutL < inkR) {
            eraseL = safeCutL;
            tightSeam = true;
            anchorX = Math.max(safeCutL, seamX);
            preservedLeftEnd = prevSlot ? inkL + prevSlot.x1 + 1 : safeCutL;
            renderText = newChars.slice(preLen).join("");
            renderAlign = "left";
          }
        } else if (align === "right" && sufLen >= 1) {
          const cutIdx = origChars.length - sufLen - 1;
          if (cutIdx >= 0 && atlas.slots[cutIdx]) {
            const nextSlot = sazumi_find_next_non_space_slot(atlas.slots, cutIdx);
            const seamX = inkL + atlas.slots[cutIdx].x1 + 1;
            const safeCutR = nextSlot ? Math.min(inkL + nextSlot.x0 - 1, seamX + 1) : seamX + 1;
            if (safeCutR > inkL && safeCutR < inkR - 1) {
              eraseR = safeCutR;
              tightSeam = true;
              anchorX = Math.min(safeCutR, seamX);
              preservedRightStart = nextSlot ? inkL + nextSlot.x0 : safeCutR;
              renderText = newChars.slice(0, newChars.length - sufLen).join("");
              renderAlign = "right";
            }
          }
        }
      }
    }

    let renderedW = 0;
    if (renderText) {
      if (useDeltaClone) {
        renderedW = sazumi_plan_hybrid_text(ctx, node, renderText, tracking, scaleX, fontPx).totalW;
      } else {
        renderedW = sazumi_measure_tracked(renderText, fontCss, renderWeight, isItalic, fontPx, tracking / scaleX).width * scaleX;
      }
    }
    ctx.restore();

    let deltaL = 0;
    let deltaR = 0;
    if (renderAlign === "left") {
      const newEndR = renderText ? anchorX + renderedW : (preservedLeftEnd !== null ? preservedLeftEnd : inkL);
      deltaR = Math.round(newEndR - inkR);
    } else if (renderAlign === "right") {
      const newStartL = renderText ? anchorX - renderedW : (preservedRightStart !== null ? preservedRightStart : inkR);
      deltaL = Math.round(newStartL - inkL);
    } else if (renderAlign === "center") {
      const half = renderedW * 0.5;
      deltaL = Math.round((anchorX - half) - inkL);
      deltaR = Math.round((anchorX + half) - inkR);
    }

    return {
      noop: false,
      kind: "standard",
      deltaL,
      deltaR,
      bleed,
      inkL,
      inkT,
      inkR,
      inkB,
      eraseL,
      eraseR,
      skipErase,
      tightSeam,
      renderText,
      renderAlign,
      anchorX,
      anchorY,
      fontPx,
      renderWeight,
      italicPrefix,
      fontCss,
      tracking,
      scaleX,
      microStroke,
      mode,
      grain,
      fgHex,
      atlas,
      useDeltaClone
    };
  }

  function sazumi_execute_node_plan(ctx, node, plan, canvasW, canvasH) {
    if (!plan || plan.noop) return;

    ctx.save();
    ctx.font = `${plan.italicPrefix}${plan.renderWeight} ${plan.fontPx}px ${plan.fontCss}`;
    ctx.fillStyle = plan.fgHex;
    ctx.textBaseline = "alphabetic";

    if (plan.kind === "surgical") {
      const atlas = plan.atlas;
      for (let i = 0; i < plan.newChars.length; i++) {
        if (plan.newChars[i] === plan.origChars[i]) continue;
        const slot = atlas.slots[i];
        if (!slot) continue;
        const prevSlot = sazumi_find_prev_non_space_slot(atlas.slots, i);
        const nextSlot = sazumi_find_next_non_space_slot(atlas.slots, i);

        const rawL = plan.inkL + slot.x0 - 1;
        const rawR = plan.inkL + Math.max(slot.x0 + 1, slot.x1) + 1;
        const safeL = prevSlot ? Math.max(rawL, plan.inkL + prevSlot.x1 + 1) : rawL;
        const safeR = nextSlot ? Math.min(rawR, plan.inkL + nextSlot.x0 - 1) : rawR;
        const eraseW = Math.max(2, safeR - safeL + 1);

        const cellCenterX =
          plan.inkL + ((slot.cellX0 !== undefined ? slot.cellX0 : slot.x0) + (slot.cellX1 !== undefined ? slot.cellX1 : slot.x1)) * 0.5;

        sazumi_erase_region(
          ctx,
          safeL,
          plan.inkT - 2,
          eraseW,
          plan.inkB - plan.inkT + 4,
          plan.mode,
          plan.grain,
          node,
          true
        );

        const ch = plan.newChars[i];
        if (/\s/.test(ch)) continue;
        const hit = plan.useDeltaClone ? sazumi_find_screen_glyph(node, ch, atlas.tightH) : null;
        if (hit && hit.sprite) {
          const sp = hit.sprite;
          const destY = atlas.inkT + (atlas.tightOffsetY - sp.tightOffsetY);
          sazumi_stamp_delta_glyph(ctx, sp, cellCenterX - sp.w * 0.5, destY, canvasW, canvasH);
        } else {
          ctx.save();
          ctx.translate(cellCenterX, plan.anchorY);
          if (Math.abs(plan.scaleX - 1.0) > 0.004) ctx.scale(plan.scaleX, 1);
          ctx.textAlign = "center";
          sazumi_fill_with_micro_stroke(ctx, ch, 0, 0, plan.microStroke);
          ctx.restore();
        }
      }
      ctx.restore();
      return;
    }

    if (!plan.skipErase) {
      const x = sazumi_clamp(plan.eraseL, 0, canvasW - 1);
      const y = sazumi_clamp(plan.inkT - plan.bleed, 0, canvasH - 1);
      const w = sazumi_clamp(plan.eraseR - x, 2, canvasW - x);
      const h = sazumi_clamp(plan.inkB - plan.inkT + plan.bleed * 2, 2, canvasH - y);
      sazumi_erase_region(ctx, x, y, w, h, plan.mode, plan.grain, node, plan.tightSeam);
    }

    if (!plan.renderText) {
      ctx.restore();
      return;
    }

    if (plan.useDeltaClone) {
      sazumi_draw_hybrid_text(
        ctx,
        node,
        plan.renderText,
        plan.anchorX,
        plan.anchorY,
        plan.renderAlign,
        plan.tracking,
        plan.scaleX,
        plan.fontPx,
        plan.microStroke,
        canvasW,
        canvasH
      );
    } else {
      ctx.translate(plan.anchorX, plan.anchorY);
      if (Math.abs(plan.scaleX - 1.0) > 0.004) {
        ctx.scale(plan.scaleX, 1);
      }
      sazumi_draw_glyphs(ctx, plan.renderText, 0, 0, plan.renderAlign, plan.tracking / plan.scaleX, plan.microStroke);
    }
    ctx.restore();
  }

  function sazumi_capture_companion_sprite(box, topRgb, botRgb, bandT, bandH) {
    const sw = sazumi_source_canvas.width;
    const sh = sazumi_source_canvas.height;
    const x0 = sazumi_clamp(box.l - 1, 0, sw - 2);
    const y0 = sazumi_clamp(box.t - 1, 0, sh - 2);
    const x1 = sazumi_clamp(box.r + 1, x0 + 2, sw);
    const y1 = sazumi_clamp(box.b + 1, y0 + 2, sh);
    const w = x1 - x0;
    const h = y1 - y0;
    const raw = sazumi_source_ctx.getImageData(x0, y0, w, h).data;

    const srcBg = new Uint8ClampedArray(w * h * 3);
    const dr = new Float32Array(w * h);
    const dg = new Float32Array(w * h);
    const db = new Float32Array(w * h);
    const alpha = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const ty = sazumi_clamp((y0 + y - bandT) / Math.max(1, bandH - 1), 0, 1);
      const bgR = topRgb[0] + (botRgb[0] - topRgb[0]) * ty;
      const bgG = topRgb[1] + (botRgb[1] - topRgb[1]) * ty;
      const bgB = topRgb[2] + (botRgb[2] - topRgb[2]) * ty;
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const k = rowOff + x;
        const p = k * 4;
        const bp = k * 3;
        srcBg[bp] = Math.round(bgR);
        srcBg[bp + 1] = Math.round(bgG);
        srcBg[bp + 2] = Math.round(bgB);
        const d = sazumi_rgb_dist(raw[p], raw[p + 1], raw[p + 2], bgR, bgG, bgB);
        if (d >= 7) {
          dr[k] = raw[p] - bgR;
          dg[k] = raw[p + 1] - bgG;
          db[k] = raw[p + 2] - bgB;
          alpha[k] = sazumi_clamp((d - 6) / 28, 0, 1);
        }
      }
    }

    return { x0, y0, w, h, raw, srcBg, dr, dg, db, alpha };
  }

  function sazumi_stamp_companion_sprite(ctx, sp, destX, destY, canvasW, canvasH) {
    const rx = Math.round(destX);
    const ry = Math.round(destY);
    const sx = rx < 0 ? -rx : 0;
    const sy = ry < 0 ? -ry : 0;
    const cx = Math.max(0, rx);
    const cy = Math.max(0, ry);
    const cw = Math.min(sp.w - sx, canvasW - cx);
    const ch = Math.min(sp.h - sy, canvasH - cy);
    if (cw <= 0 || ch <= 0) return;

    const imgData = ctx.getImageData(cx, cy, cw, ch);
    const dst = imgData.data;

    for (let y = 0; y < ch; y++) {
      const sRow = (y + sy) * sp.w + sx;
      const dRow = y * cw;
      for (let x = 0; x < cw; x++) {
        const k = sRow + x;
        const a = sp.alpha[k];
        if (a <= 0) continue;
        const p = (dRow + x) * 4;
        const bp = k * 3;
        const bgShift = sazumi_rgb_dist(dst[p], dst[p + 1], dst[p + 2], sp.srcBg[bp], sp.srcBg[bp + 1], sp.srcBg[bp + 2]);
        if (bgShift <= 26) {
          dst[p] = sazumi_clamp(Math.round(dst[p] + sp.dr[k]), 0, 255);
          dst[p + 1] = sazumi_clamp(Math.round(dst[p + 1] + sp.dg[k]), 0, 255);
          dst[p + 2] = sazumi_clamp(Math.round(dst[p + 2] + sp.db[k]), 0, 255);
        } else {
          const rp = k * 4;
          dst[p] = Math.round(sp.raw[rp] * a + dst[p] * (1 - a));
          dst[p + 1] = Math.round(sp.raw[rp + 1] * a + dst[p + 1] * (1 - a));
          dst[p + 2] = Math.round(sp.raw[rp + 2] * a + dst[p + 2] * (1 - a));
        }
        dst[p + 3] = 255;
      }
    }
    ctx.putImageData(imgData, cx, cy);
  }

  function sazumi_scan_row_companions(node, side, delta, allNodes) {
    if (node.sazumi_row_flow === "lock" || Math.abs(delta) < 2) return [];
    const sw = sazumi_source_canvas.width;
    const sh = sazumi_source_canvas.height;
    if (!sw || !sh) return [];

    const inkL = node.sazumi_ink_left ?? node.sazumi_left;
    const inkT = node.sazumi_ink_top ?? node.sazumi_top;
    const inkR = node.sazumi_ink_right ?? node.sazumi_right;
    const inkB = node.sazumi_ink_bottom ?? node.sazumi_bottom;
    const rowH = Math.max(10, inkB - inkT);
    const padY = Math.max(8, Math.round(rowH * 0.55));
    const bandT = sazumi_clamp(inkT - padY, 0, sh - 2);
    const bandB = sazumi_clamp(inkB + padY, bandT + 4, sh);
    const bandH = bandB - bandT;

    const topRgb = sazumi_hex_to_rgb(node.sazumi_bg_top_hex || node.sazumi_bg_hex);
    const botRgb = sazumi_hex_to_rgb(node.sazumi_bg_bottom_hex || node.sazumi_bg_hex);

    const scanStart = side === "right" ? Math.min(sw - 1, inkR + 2) : Math.max(0, inkL - 2);
    const maxScanDist = Math.max(Math.round(sw * 0.48), 380);
    const scanEnd = side === "right"
      ? Math.min(sw - 3, scanStart + maxScanDist)
      : Math.max(3, scanStart - maxScanDist);
    const stripL = Math.min(scanStart, scanEnd);
    const stripR = Math.max(scanStart, scanEnd);
    const stripW = stripR - stripL + 1;
    if (stripW < 8) return [];

    const stripData = sazumi_source_ctx.getImageData(stripL, bandT, stripW, bandH).data;
    const sampleSpan = Math.min(stripW, 64);
    const sampleOffset = side === "right" ? 0 : stripW - sampleSpan;
    const topBandSamples = [];
    const botBandSamples = [];
    for (let sx = 0; sx < sampleSpan; sx++) {
      const pTop = (sampleOffset + sx) * 4;
      const pBot = ((bandH - 1) * stripW + sampleOffset + sx) * 4;
      topBandSamples.push([stripData[pTop], stripData[pTop + 1], stripData[pTop + 2]]);
      botBandSamples.push([stripData[pBot], stripData[pBot + 1], stripData[pBot + 2]]);
    }
    const localTopRgb = topBandSamples.length >= 6 ? sazumi_median_rgb(topBandSamples) : topRgb;
    const localBotRgb = botBandSamples.length >= 6 ? sazumi_median_rgb(botBandSamples) : botRgb;

    const colFg = new Int32Array(stripW);
    const colMinY = new Int32Array(stripW);
    const colMaxY = new Int32Array(stripW);
    const colBgMatch = new Int32Array(stripW);

    for (let x = 0; x < stripW; x++) {
      let fgCnt = 0;
      let bgCnt = 0;
      let mnY = bandH;
      let mxY = -1;
      for (let y = 0; y < bandH; y++) {
        const ty = bandH > 1 ? y / (bandH - 1) : 0.5;
        const bgR = localTopRgb[0] + (localBotRgb[0] - localTopRgb[0]) * ty;
        const bgG = localTopRgb[1] + (localBotRgb[1] - localTopRgb[1]) * ty;
        const bgB = localTopRgb[2] + (localBotRgb[2] - localTopRgb[2]) * ty;
        const p = (y * stripW + x) * 4;
        const d = sazumi_rgb_dist(stripData[p], stripData[p + 1], stripData[p + 2], bgR, bgG, bgB);
        if (d <= 24) {
          bgCnt++;
        } else {
          fgCnt++;
          if (y < mnY) mnY = y;
          if (y > mxY) mxY = y;
        }
      }
      colFg[x] = fgCnt;
      colBgMatch[x] = bgCnt;
      colMinY[x] = mnY;
      colMaxY[x] = mxY;
    }

    const step = side === "right" ? 1 : -1;
    let wallX = side === "right" ? stripR : stripL;
    let solidNonBgRun = 0;
    const startLocal = side === "right" ? 0 : stripW - 1;
    const endLocal = side === "right" ? stripW : -1;

    for (let lx = startLocal; lx !== endLocal; lx += step) {
      if (colBgMatch[lx] < bandH * 0.14) {
        solidNonBgRun++;
        if (solidNonBgRun >= 6) {
          wallX = stripL + lx - step * 6;
          break;
        }
      } else {
        solidNonBgRun = 0;
      }
    }

    const rawClusters = [];
    let inCluster = false;
    let cStart = 0;
    let cEnd = 0;
    let cTop = bandH;
    let cBot = 0;
    let gapRun = 0;
    const bridgeGap = Math.max(4, Math.round(rowH * 0.18));

    const flushCluster = () => {
      const l = Math.min(cStart, cEnd);
      const r = Math.max(cStart, cEnd);
      const cw = r - l + 1;
      const ch = cBot - cTop + 1;
      const bleedsBoth = cTop <= 0 && cBot >= bandH - 1;
      const isThinDivider = cw <= 3 && ch > bandH * 0.80;
      if (cw >= 3 && ch >= 4 && !bleedsBoth && !isThinDivider && cw <= sw * 0.62) {
        rawClusters.push({ l: stripL + l, r: stripL + r + 1, t: bandT + cTop, b: bandT + cBot + 1 });
      }
    };

    const wallLocal = wallX - stripL;
    for (let lx = startLocal; lx !== endLocal; lx += step) {
      if (side === "right" && lx > wallLocal) break;
      if (side === "left" && lx < wallLocal) break;
      const isDividerCol = colFg[lx] > bandH * 0.86 && colMinY[lx] === 0 && colMaxY[lx] === bandH - 1;
      const hasInk = colFg[lx] >= 2 && !isDividerCol;
      if (hasInk) {
        if (!inCluster) {
          inCluster = true;
          cStart = lx;
          cEnd = lx;
          cTop = colMinY[lx];
          cBot = colMaxY[lx];
        } else {
          cEnd = lx;
          if (colMinY[lx] < cTop) cTop = colMinY[lx];
          if (colMaxY[lx] > cBot) cBot = colMaxY[lx];
        }
        gapRun = 0;
      } else if (inCluster) {
        gapRun++;
        if (gapRun > bridgeGap) {
          flushCluster();
          inCluster = false;
          gapRun = 0;
        }
      }
    }
    if (inCluster) flushCluster();

    if (!rawClusters.length) return [];

    const maxFirstGap = Math.max(Math.round(rowH * 2.8), 88);
    const maxChainGap = Math.max(Math.round(rowH * 2.4), 72);
    const minSafeGap = Math.max(8, Math.round(rowH * 0.35));
    const selected = [];
    let prevOrigEdge = side === "right" ? inkR : inkL;
    let prevNewEdge = prevOrigEdge + delta;
    let chainActive = true;

    for (let i = 0; i < rawClusters.length; i++) {
      const cl = rawClusters[i];
      const gap = side === "right" ? cl.l - prevOrigEdge : prevOrigEdge - cl.r;
      const gapLimit = i === 0 ? maxFirstGap : maxChainGap;
      let shift = 0;

      if (chainActive && gap >= 0 && gap <= gapLimit) {
        shift = delta;
      } else {
        chainActive = false;
        if (side === "right" && delta > 0 && cl.l < prevNewEdge + minSafeGap) {
          shift = Math.round(prevNewEdge + minSafeGap - cl.l);
        } else if (side === "left" && delta < 0 && cl.r > prevNewEdge - minSafeGap) {
          shift = Math.round(prevNewEdge - minSafeGap - cl.r);
        }
      }

      if (Math.abs(shift) >= 2) {
        if (side === "right") {
          const maxShift = Math.max(0, wallX - 4 - cl.r);
          if (shift > maxShift) shift = maxShift;
        } else {
          const minShift = Math.min(0, (wallX + 4) - cl.l);
          if (shift < minShift) shift = minShift;
        }
        if (Math.abs(shift) >= 2) {
          selected.push({ box: cl, shift });
          prevOrigEdge = side === "right" ? cl.r : cl.l;
          prevNewEdge = prevOrigEdge + shift;
        }
      }
    }

    if (!selected.length) return [];

    const results = [];
    for (let i = 0; i < selected.length; i++) {
      const item = selected[i];
      const cl = item.box;
      let matchedNode = null;
      if (Array.isArray(allNodes)) {
        const cMidY = (cl.t + cl.b) * 0.5;
        for (let k = 0; k < allNodes.length; k++) {
          const other = allNodes[k];
          if (!other || other.sazumi_id === node.sazumi_id) continue;
          const ol = other.sazumi_ink_left ?? other.sazumi_left;
          const or = other.sazumi_ink_right ?? other.sazumi_right;
          const ot = other.sazumi_ink_top ?? other.sazumi_top;
          const ob = other.sazumi_ink_bottom ?? other.sazumi_bottom;
          const oMidY = (ot + ob) * 0.5;
          if (Math.abs(oMidY - cMidY) > rowH * 0.85) continue;
          const inter = Math.min(cl.r, or) - Math.max(cl.l, ol);
          if (inter > Math.min(cl.r - cl.l, or - ol) * 0.45) {
            matchedNode = other;
            break;
          }
        }
      }

      results.push({
        box: cl,
        shift: item.shift,
        matchedNode,
        sourceNode: node,
        sprite: matchedNode && matchedNode.sazumi_edited
          ? null
          : sazumi_capture_companion_sprite(cl, localTopRgb, localBotRgb, bandT, bandH)
      });
    }

    return results;
  }

  function sazumi_inpaint_node(ctx, node, canvasW, canvasH, extraOffsetX) {
    const plan = sazumi_compute_node_plan(ctx, node, extraOffsetX || 0);
    sazumi_execute_node_plan(ctx, node, plan, canvasW, canvasH);
    return plan;
  }

  function sazumi_render_frame(targetCanvas, nodes, showOriginal) {
    const w = sazumi_source_canvas.width;
    const h = sazumi_source_canvas.height;
    if (!w || !h) return;
    if (targetCanvas.width !== w || targetCanvas.height !== h) {
      targetCanvas.width = w;
      targetCanvas.height = h;
    }
    const ctx = targetCanvas.getContext("2d", { willReadFrequently: true });
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sazumi_source_canvas, 0, 0, w, h);
    sazumi_last_node_shifts = new Map();
    if (showOriginal) return;

    const editedNodes = [];
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i] && nodes[i].sazumi_edited) {
        editedNodes.push(nodes[i]);
      }
    }
    if (!editedNodes.length) return;

    editedNodes.sort((a, b) => (a.sazumi_ink_left ?? a.sazumi_left) - (b.sazumi_ink_left ?? b.sazumi_left));

    const plans = [];
    const companionActions = [];
    const claimedBoxes = [];

    for (let i = 0; i < editedNodes.length; i++) {
      const node = editedNodes[i];
      const inheritedShift = sazumi_last_node_shifts.get(node.sazumi_id) || 0;
      const plan = sazumi_compute_node_plan(ctx, node, inheritedShift);
      plans.push({ node, plan });
      if (plan.noop) continue;

      if (Math.abs(plan.deltaR) >= 2) {
        const rightComps = sazumi_scan_row_companions(node, "right", plan.deltaR, nodes);
        for (let c = 0; c < rightComps.length; c++) {
          const comp = rightComps[c];
          const dup = claimedBoxes.some((b) => Math.abs(b.l - comp.box.l) < 6 && Math.abs(b.t - comp.box.t) < 6);
          if (dup) continue;
          claimedBoxes.push(comp.box);
          if (comp.matchedNode) {
            sazumi_last_node_shifts.set(comp.matchedNode.sazumi_id, comp.shift);
          }
          if (comp.sprite) {
            companionActions.push(comp);
          }
        }
      }

      if (Math.abs(plan.deltaL) >= 2) {
        const leftComps = sazumi_scan_row_companions(node, "left", plan.deltaL, nodes);
        for (let c = 0; c < leftComps.length; c++) {
          const comp = leftComps[c];
          const dup = claimedBoxes.some((b) => Math.abs(b.l - comp.box.l) < 6 && Math.abs(b.t - comp.box.t) < 6);
          if (dup) continue;
          claimedBoxes.push(comp.box);
          if (comp.matchedNode) {
            sazumi_last_node_shifts.set(comp.matchedNode.sazumi_id, comp.shift);
          }
          if (comp.sprite) {
            companionActions.push(comp);
          }
        }
      }
    }

    for (let i = 0; i < companionActions.length; i++) {
      const comp = companionActions[i];
      const b = comp.box;
      sazumi_erase_region(
        ctx,
        b.l - 2,
        b.t - 2,
        b.r - b.l + 4,
        b.b - b.t + 4,
        comp.sourceNode.sazumi_inpaint_mode || "true_bg",
        comp.sourceNode.sazumi_grain ?? 0,
        comp.sourceNode,
        false
      );
    }

    for (let i = 0; i < plans.length; i++) {
      sazumi_execute_node_plan(ctx, plans[i].node, plans[i].plan, w, h);
    }

    for (let i = 0; i < companionActions.length; i++) {
      const comp = companionActions[i];
      sazumi_stamp_companion_sprite(
        ctx,
        comp.sprite,
        comp.sprite.x0 + comp.shift,
        comp.sprite.y0,
        w,
        h
      );
    }
  }

  function sazumi_transform_numeric_text(raw, action) {
    const match = raw.match(/([+-]?)(\d[\d,.\s]*\d|\d)/);
    if (!match) return raw;

    const fullNum = match[0];
    const startIdx = match.index;
    const signStr = match[1];
    const bodyStr = match[2];
    const prefix = raw.slice(0, startIdx);
    const suffix = raw.slice(startIdx + fullNum.length);

    const hasComma = bodyStr.includes(",");
    const hasDot = bodyStr.includes(".");
    let decimalSep = ".";
    let thousandSep = ",";

    if (hasComma && hasDot) {
      decimalSep = bodyStr.lastIndexOf(",") > bodyStr.lastIndexOf(".") ? "," : ".";
      thousandSep = decimalSep === "." ? "," : ".";
    } else if (hasComma && !hasDot) {
      const tailLen = bodyStr.length - bodyStr.lastIndexOf(",") - 1;
      if (tailLen === 3 && bodyStr.split(",").length >= 2) {
        thousandSep = ",";
        decimalSep = ".";
      } else {
        decimalSep = ",";
        thousandSep = ".";
      }
    } else if (!hasComma && hasDot) {
      const tailLen = bodyStr.length - bodyStr.lastIndexOf(".") - 1;
      if (tailLen === 3 && (bodyStr.split(".").length > 2 || /Rp\.?\s*$/i.test(prefix))) {
        thousandSep = ".";
        decimalSep = ",";
      }
    }

    const parts = bodyStr.split(decimalSep);
    const decimals = parts.length > 1 ? parts[1].replace(/\D/g, "").length : 0;
    const cleanNumberStr = bodyStr
      .split(thousandSep)
      .join("")
      .replace(/\s+/g, "")
      .replace(decimalSep, ".");

    let num = parseFloat(cleanNumberStr);
    if (!Number.isFinite(num)) return raw;
    if (signStr === "-") num = -num;

    const [op, valStr] = action.split(":");
    const val = parseFloat(valStr);

    if (op === "pct") {
      num = num * (1 + val / 100);
    } else if (op === "mul") {
      num = num * val;
    } else if (op === "sign") {
      num = -num;
    } else if (op === "rand") {
      const factor = 0.65 + Math.random() * 1.85;
      num = num * factor;
    }

    const outSign = num < 0 ? "-" : signStr === "+" ? "+" : "";
    const absFixed = Math.abs(num).toFixed(decimals);
    const [intPart, decPart] = absFixed.split(".");
    const useThousands = bodyStr.includes(thousandSep) || intPart.length >= 5;
    const formattedInt = useThousands
      ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep)
      : intPart;
    const formatted = decimals > 0 ? `${formattedInt}${decimalSep}${decPart}` : formattedInt;

    return `${prefix}${outSign}${formatted}${suffix}`;
  }

  window.sazumi_inpaint_engine = {
    sazumi_preload_bundled_fonts,
    sazumi_sync_source_bitmap,
    sazumi_index_screen_glyph_bank,
    sazumi_sample_source_hex,
    sazumi_get_node_shift,
    sazumi_register_extracted_fonts,
    sazumi_register_preview_fonts,
    sazumi_get_available_fonts,
    sazumi_match_node_font,
    sazumi_apply_manual_font,
    sazumi_inpaint_node,
    sazumi_render_frame,
    sazumi_transform_numeric_text
  };
})();
