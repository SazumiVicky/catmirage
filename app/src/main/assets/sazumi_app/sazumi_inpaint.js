(() => {
  const sazumi_source_canvas = document.createElement("canvas");
  const sazumi_source_ctx = sazumi_source_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_patch_canvas = document.createElement("canvas");
  const sazumi_patch_ctx = sazumi_patch_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_probe_canvas = document.createElement("canvas");
  const sazumi_probe_ctx = sazumi_probe_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_stamp_canvas = document.createElement("canvas");
  const sazumi_stamp_ctx = sazumi_stamp_canvas.getContext("2d");

  const sazumi_loaded_font_registry = new Map();
  let sazumi_active_extracted_fonts = [];
  let sazumi_screen_glyph_bank = [];

  const sazumi_builtin_fonts = [
    {
      sazumi_font_id: "builtin_system",
      sazumi_display_name: "System UI",
      sazumi_family_name: "System UI",
      sazumi_css_family: 'system-ui, -apple-system, "SazumiMatchRoboto", "Roboto", sans-serif',
      sazumi_weight: 0,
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

  function sazumi_sanitize_css_key(name) {
    return String(name || "font").replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 28);
  }

  function sazumi_sync_source_bitmap(img, width, height) {
    sazumi_source_canvas.width = width;
    sazumi_source_canvas.height = height;
    sazumi_source_ctx.clearRect(0, 0, width, height);
    sazumi_source_ctx.drawImage(img, 0, 0, width, height);
    sazumi_screen_glyph_bank = [];
  }

  function sazumi_sample_source_hex(x, y) {
    if (!sazumi_source_canvas.width || !sazumi_source_canvas.height) return "#FFFFFF";
    const cx = sazumi_clamp(Math.round(x), 0, sazumi_source_canvas.width - 1);
    const cy = sazumi_clamp(Math.round(y), 0, sazumi_source_canvas.height - 1);
    const data = sazumi_source_ctx.getImageData(cx, cy, 1, 1).data;
    return sazumi_rgb_to_hex(data[0], data[1], data[2]);
  }

  async function sazumi_register_extracted_fonts(fontList) {
    const list = Array.isArray(fontList) ? fontList : [];
    const ready = [];
    if (typeof FontFace !== "function" || !document.fonts) {
      sazumi_active_extracted_fonts = [];
      return ready;
    }

    const jobs = list.map(async (item) => {
      const isVar = Boolean(item.sazumi_is_variable);
      const cssName = `SazumiLive_${item.sazumi_font_id}`;
      const famGroup = `SazumiFam_${sazumi_sanitize_css_key(item.sazumi_family_name || item.sazumi_display_name)}_${item.sazumi_source || "apk"}`;
      const weightDesc = isVar ? "100 900" : String(item.sazumi_weight || 400);
      const styleDesc = item.sazumi_italic ? "italic" : "normal";
      const cacheKey = `${cssName}@${item.sazumi_url}`;
      try {
        if (!sazumi_loaded_font_registry.has(cacheKey)) {
          const face = new FontFace(cssName, `url("${item.sazumi_url}")`, {
            weight: weightDesc,
            style: styleDesc
          });
          await face.load();
          document.fonts.add(face);
          sazumi_loaded_font_registry.set(cacheKey, face);

          const groupFace = new FontFace(famGroup, `url("${item.sazumi_url}")`, {
            weight: weightDesc,
            style: styleDesc
          });
          await groupFace.load();
          document.fonts.add(groupFace);
        }
        ready.push({
          sazumi_font_id: item.sazumi_font_id,
          sazumi_display_name: item.sazumi_display_name,
          sazumi_family_name: item.sazumi_family_name || item.sazumi_display_name,
          sazumi_css_family: isVar
            ? `"${cssName}", system-ui, "Roboto", sans-serif`
            : `"${famGroup}", "${cssName}", system-ui, "Roboto", sans-serif`,
          sazumi_exact_css: `"${cssName}", system-ui, "Roboto", sans-serif`,
          sazumi_weight: Number(item.sazumi_weight) || 400,
          sazumi_is_variable: isVar,
          sazumi_italic: Boolean(item.sazumi_italic),
          sazumi_source: item.sazumi_source || "apk"
        });
      } catch (_e) {
      }
    });

    await Promise.all(jobs);
    sazumi_active_extracted_fonts = ready;
    return ready;
  }

  function sazumi_get_available_fonts() {
    return [...sazumi_active_extracted_fonts, ...sazumi_builtin_fonts];
  }

  function sazumi_index_screen_glyph_bank(nodes) {
    sazumi_screen_glyph_bank = [];
    if (!Array.isArray(nodes) || !sazumi_source_canvas.width) return;
    const limit = Math.min(nodes.length, 48);
    for (let i = 0; i < limit; i++) {
      const n = nodes[i];
      if (!n || !n.sazumi_text || n.sazumi_text.length > 32) continue;
      const orig = sazumi_extract_original_mask(n);
      if (!orig) continue;
      const atlas = sazumi_build_node_glyph_atlas(orig, n.sazumi_text);
      if (atlas && atlas.glyphs.size > 0) {
        sazumi_screen_glyph_bank.push({
          nodeId: n.sazumi_id,
          tightH: orig.tightH,
          h: atlas.h,
          fgHex: n.sazumi_orig_fg_hex || n.sazumi_fg_hex || "#FFFFFF",
          glyphs: atlas.glyphs
        });
      }
    }
  }

  function sazumi_find_screen_glyph(node, ch, targetTightH) {
    if (node.sazumi_glyph_atlas && node.sazumi_glyph_atlas.glyphs.has(ch)) {
      return node.sazumi_glyph_atlas.glyphs.get(ch);
    }
    if (!sazumi_screen_glyph_bank.length || !targetTightH) return null;
    const nodeFg = sazumi_hex_to_rgb(node.sazumi_orig_fg_hex || node.sazumi_fg_hex);
    let best = null;
    let bestErr = Infinity;
    for (let i = 0; i < sazumi_screen_glyph_bank.length; i++) {
      const b = sazumi_screen_glyph_bank[i];
      if (!b.glyphs.has(ch)) continue;
      const hErr = Math.abs(b.tightH - targetTightH) / Math.max(1, targetTightH);
      if (hErr > 0.085) continue;
      const bFg = sazumi_hex_to_rgb(b.fgHex);
      const colorErr = sazumi_rgb_dist(nodeFg[0], nodeFg[1], nodeFg[2], bFg[0], bFg[1], bFg[2]);
      const score = hErr * 100 + colorErr * 0.05;
      if (score < bestErr) {
        bestErr = score;
        best = b.glyphs.get(ch);
      }
    }
    return best;
  }

  function sazumi_solve_exact_font_size(text, cssFamily, weight, italic, targetH) {
    const stylePrefix = italic ? "italic " : "";
    let fontPx = sazumi_clamp(targetH / 0.72, 9, targetH * 1.9);
    sazumi_probe_ctx.textAlign = "left";
    sazumi_probe_ctx.textBaseline = "alphabetic";

    let metrics = null;
    for (let iter = 0; iter < 3; iter++) {
      sazumi_probe_ctx.font = `${stylePrefix}${weight} ${fontPx}px ${cssFamily}`;
      metrics = sazumi_probe_ctx.measureText(text);
      const asc = metrics.actualBoundingBoxAscent || 0;
      const desc = metrics.actualBoundingBoxDescent || 0;
      const renderedH = asc + desc;
      if (renderedH > 2) {
        const nextPx = sazumi_clamp(fontPx * (targetH / renderedH), 9, targetH * 1.95);
        if (Math.abs(nextPx - fontPx) < 0.1) {
          fontPx = nextPx;
          break;
        }
        fontPx = nextPx;
      } else {
        break;
      }
    }

    sazumi_probe_ctx.font = `${stylePrefix}${weight} ${fontPx}px ${cssFamily}`;
    metrics = sazumi_probe_ctx.measureText(text);
    const asc = metrics.actualBoundingBoxAscent || fontPx * 0.72;
    const width =
      (metrics.actualBoundingBoxLeft || 0) + (metrics.actualBoundingBoxRight || 0) ||
      metrics.width ||
      targetH;
    return {
      fontPx: Math.round(fontPx * 10) / 10,
      ascent: asc,
      leftBearing: metrics.actualBoundingBoxLeft || 0,
      width
    };
  }

  function sazumi_extract_original_mask(node) {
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
    const topRgb = sazumi_hex_to_rgb(node.sazumi_bg_top_hex || node.sazumi_bg_hex);
    const botRgb = sazumi_hex_to_rgb(node.sazumi_bg_bottom_hex || node.sazumi_bg_hex);

    const dists = new Float32Array(w * h);
    let maxD = 1;
    for (let y = 0; y < h; y++) {
      const ty = h > 1 ? y / (h - 1) : 0.5;
      const bgR = topRgb[0] + (botRgb[0] - topRgb[0]) * ty;
      const bgG = topRgb[1] + (botRgb[1] - topRgb[1]) * ty;
      const bgB = topRgb[2] + (botRgb[2] - topRgb[2]) * ty;
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const p = (rowOff + x) * 4;
        const d = sazumi_rgb_dist(raw[p], raw[p + 1], raw[p + 2], bgR, bgG, bgB);
        dists[rowOff + x] = d;
        if (d > maxD) maxD = d;
      }
    }

    const coreHalf = maxD * 0.42;
    let tightT = h;
    let tightB = 0;
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        if (dists[rowOff + x] >= coreHalf) {
          if (y < tightT) tightT = y;
          if (y > tightB) tightB = y;
        }
      }
    }
    const tightH = tightB >= tightT ? tightB - tightT + 1 : h;

    const floorD = Math.min(18, maxD * 0.14);
    const span = Math.max(12, maxD - floorD);
    const mask = new Float32Array(w * h);
    let sumOrig = 0;
    for (let i = 0; i < dists.length; i++) {
      const v = sazumi_clamp((dists[i] - floorD) / span, 0, 1);
      mask[i] = v;
      sumOrig += v;
    }

    return {
      mask,
      raw,
      sumOrig: sumOrig || 1,
      w,
      h,
      tightH,
      tightOffsetY: tightB >= tightT ? tightT : 0,
      inkL,
      inkT,
      inkR,
      inkB
    };
  }

  function sazumi_build_node_glyph_atlas(orig, text) {
    if (!orig || !text) return null;
    const chars = Array.from(text);
    const nonSpaceChars = chars.filter((c) => !/\s/.test(c));
    if (nonSpaceChars.length < 2) return null;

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
      if (colPeak[x] >= 0.15) {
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

    const glyphs = new Map();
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
        slots[i] = { isSpace: true, x0: prevSegIdx >= 0 ? segments[prevSegIdx].x1 + 1 : 0, x1: 0 };
        continue;
      }
      const seg = segments[nonSpaceIdx];
      slots[i] = { isSpace: false, ch, x0: seg.x0, x1: seg.x1 };

      if (sawSpace && i > 0 && slots[i - 1] && slots[i - 1].isSpace) {
        slots[i - 1].x1 = Math.max(slots[i - 1].x0, seg.x0 - 1);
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

      const gw = seg.x1 - seg.x0 + 1;
      if (!glyphs.has(ch) && gw >= 1 && gw <= h * 1.45) {
        const alpha = new Float32Array(gw * h);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < gw; x++) {
            alpha[y * gw + x] = orig.mask[y * w + (seg.x0 + x)];
          }
        }
        glyphs.set(ch, { w: gw, h, alpha });
      }
      nonSpaceIdx++;
    }

    charGaps.sort((a, b) => a - b);
    spaceGaps.sort((a, b) => a - b);
    const avgGap = charGaps.length ? charGaps[charGaps.length >> 1] : Math.max(1, Math.round(h * 0.08));
    const spaceW = spaceGaps.length ? spaceGaps[spaceGaps.length >> 1] : Math.max(4, Math.round(h * 0.28));

    return {
      glyphs,
      slots,
      h,
      tightH: orig.tightH,
      inkL: orig.inkL,
      inkT: orig.inkT,
      avgGap,
      spaceW
    };
  }

  function sazumi_stamp_pixel_glyph(ctx, sprite, x, y, fgHex) {
    const rgb = sazumi_hex_to_rgb(fgHex);
    sazumi_stamp_canvas.width = sprite.w;
    sazumi_stamp_canvas.height = sprite.h;
    const imgData = sazumi_stamp_ctx.createImageData(sprite.w, sprite.h);
    const dst = imgData.data;
    for (let i = 0; i < sprite.alpha.length; i++) {
      const a = sprite.alpha[i];
      const p = i * 4;
      dst[p] = rgb[0];
      dst[p + 1] = rgb[1];
      dst[p + 2] = rgb[2];
      dst[p + 3] = Math.round(sazumi_clamp(a * 255, 0, 255));
    }
    sazumi_stamp_ctx.putImageData(imgData, 0, 0);
    ctx.drawImage(sazumi_stamp_canvas, Math.round(x), Math.round(y));
  }

  function sazumi_render_probe_text(text, cssFamily, weight, italic, fontPx, x, y, tracking) {
    const stylePrefix = italic ? "italic " : "";
    sazumi_probe_ctx.font = `${stylePrefix}${weight} ${fontPx}px ${cssFamily}`;
    sazumi_probe_ctx.fillStyle = "#FFFFFF";
    sazumi_probe_ctx.textAlign = "left";
    sazumi_probe_ctx.textBaseline = "alphabetic";
    if (!tracking || Math.abs(tracking) < 0.04) {
      sazumi_probe_ctx.fillText(text, x, y);
      return;
    }
    const chars = Array.from(text);
    let cx = x;
    for (let i = 0; i < chars.length; i++) {
      sazumi_probe_ctx.fillText(chars[i], cx, y);
      cx += sazumi_probe_ctx.measureText(chars[i]).width + tracking;
    }
  }

  function sazumi_score_candidate_mask(orig, text, cssFamily, weight, italic, solved, tracking) {
    const pw = orig.w;
    const ph = orig.h;
    const effectiveW = solved.width + (tracking || 0) * Math.max(0, text.length - 1);
    const widthRatio = effectiveW / Math.max(1, pw);
    if (widthRatio < 0.74 || widthRatio > 1.32) {
      return { score: 0, bestDy: 0, bestDx: 0 };
    }

    sazumi_probe_canvas.width = pw;
    sazumi_probe_canvas.height = ph;

    let bestScore = -1;
    let bestDy = 0;
    let bestDx = 0;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        sazumi_probe_ctx.clearRect(0, 0, pw, ph);
        sazumi_render_probe_text(
          text,
          cssFamily,
          weight,
          italic,
          solved.fontPx,
          solved.leftBearing + dx,
          orig.tightOffsetY + solved.ascent + dy,
          tracking
        );

        const data = sazumi_probe_ctx.getImageData(0, 0, pw, ph).data;
        let inter = 0;
        let sumCand = 0;
        const len = orig.mask.length;
        for (let i = 0; i < len; i++) {
          const ca = data[i * 4 + 3] / 255;
          const oa = orig.mask[i];
          sumCand += ca;
          inter += oa < ca ? oa : ca;
        }
        const softDice = (2 * inter) / (orig.sumOrig + sumCand + 0.001);
        const widthPenalty = 1 - Math.min(0.42, Math.abs(1 - widthRatio) * 0.88);
        const total = softDice * widthPenalty;
        if (total > bestScore) {
          bestScore = total;
          bestDy = dy;
          bestDx = dx;
        }
      }
    }

    return { score: bestScore, bestDy, bestDx };
  }

  function sazumi_extract_core_fg_hex(orig, text, cssFamily, weight, italic, fontPx, x, y, tracking, fallbackHex) {
    const pw = orig.w;
    const ph = orig.h;
    sazumi_probe_canvas.width = pw;
    sazumi_probe_canvas.height = ph;
    sazumi_probe_ctx.clearRect(0, 0, pw, ph);
    sazumi_render_probe_text(text, cssFamily, weight, italic, fontPx, x, y, tracking);
    const data = sazumi_probe_ctx.getImageData(0, 0, pw, ph).data;
    const rs = [];
    const gs = [];
    const bs = [];

    for (let i = 0; i < orig.mask.length; i++) {
      if (data[i * 4 + 3] >= 220 && orig.mask[i] >= 0.55) {
        const p = i * 4;
        rs.push(orig.raw[p]);
        gs.push(orig.raw[p + 1]);
        bs.push(orig.raw[p + 2]);
      }
    }

    if (rs.length < 6) {
      for (let i = 0; i < orig.mask.length; i++) {
        if (data[i * 4 + 3] >= 170 && orig.mask[i] >= 0.40) {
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

  function sazumi_match_node_font(node) {
    if (!node || !node.sazumi_text) return node;
    const orig = sazumi_extract_original_mask(node);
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
      node.sazumi_font_id = "builtin_system";
      node.sazumi_font_label = "System UI";
      node.sazumi_font_css = sazumi_builtin_fonts[0].sazumi_css_family;
      node.sazumi_font_source = "system";
      node.sazumi_font_match_pct = 86;
      node.sazumi_font_px = solved.fontPx;
      node.sazumi_orig_font_px = solved.fontPx;
      node.sazumi_baseline_y = Math.round(((node.sazumi_ink_top ?? node.sazumi_top) + solved.ascent) * 10) / 10;
      node.sazumi_orig_baseline_y = node.sazumi_baseline_y;
      node.sazumi_glyph_atlas = null;
      node.sazumi_calibrated = true;
      return node;
    }

    node.sazumi_glyph_atlas = sazumi_build_node_glyph_atlas(orig, node.sazumi_text);

    const probeWeights = [300, 400, 500, 600, 700, 800];
    const candidates = [];

    for (let i = 0; i < sazumi_active_extracted_fonts.length; i++) {
      const f = sazumi_active_extracted_fonts[i];
      if (f.sazumi_is_variable) {
        for (let k = 0; k < probeWeights.length; k++) {
          candidates.push({
            id: f.sazumi_font_id,
            label: f.sazumi_display_name,
            css: f.sazumi_exact_css || f.sazumi_css_family,
            weight: probeWeights[k],
            italic: f.sazumi_italic,
            source: f.sazumi_source,
            bonus: f.sazumi_source === "apk" ? 0.022 : 0.012
          });
        }
      } else {
        candidates.push({
          id: f.sazumi_font_id,
          label: f.sazumi_display_name,
          css: f.sazumi_exact_css || f.sazumi_css_family,
          weight: f.sazumi_weight,
          italic: f.sazumi_italic,
          source: f.sazumi_source,
          bonus: f.sazumi_source === "apk" ? 0.022 : 0.012
        });
      }
    }

    for (let i = 0; i < probeWeights.length; i++) {
      candidates.push({
        id: "builtin_system",
        label: "System UI",
        css: sazumi_builtin_fonts[0].sazumi_css_family,
        weight: probeWeights[i],
        italic: false,
        source: "system",
        bonus: 0.008
      });
    }

    const bankSpecs = [
      { idx: 1, weights: [300, 400, 500, 600, 700] },
      { idx: 2, weights: [400, 500, 600, 700] },
      { idx: 3, weights: [400, 500, 600, 700] },
      { idx: 4, weights: [400, 500, 700] }
    ];
    for (let b = 0; b < bankSpecs.length; b++) {
      const bf = sazumi_builtin_fonts[bankSpecs[b].idx];
      const ws = bankSpecs[b].weights;
      for (let wi = 0; wi < ws.length; wi++) {
        candidates.push({
          id: bf.sazumi_font_id,
          label: bf.sazumi_display_name,
          css: bf.sazumi_css_family,
          weight: ws[wi],
          italic: false,
          source: "bank",
          bonus: 0.003
        });
      }
    }

    const scored = [];
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const solved = sazumi_solve_exact_font_size(
        node.sazumi_text,
        cand.css,
        cand.weight,
        cand.italic,
        orig.tightH
      );
      const evalRes = sazumi_score_candidate_mask(
        orig,
        node.sazumi_text,
        cand.css,
        cand.weight,
        cand.italic,
        solved,
        0
      );
      scored.push({ cand, solved, evalRes, tracking: 0, ranked: evalRes.score + cand.bonus });
    }

    scored.sort((a, b) => b.ranked - a.ranked);
    const topPool = scored.slice(0, 4);
    let winner = topPool[0] || null;

    const sizeMultipliers = [0.92, 0.95, 0.975, 1.0, 1.025, 1.05];
    const trackSteps = [-0.4, 0, 0.4];

    for (let i = 0; i < topPool.length; i++) {
      const entry = topPool[i];
      for (let mIdx = 0; mIdx < sizeMultipliers.length; mIdx++) {
        const mult = sizeMultipliers[mIdx];
        const testPx = Math.round(entry.solved.fontPx * mult * 10) / 10;
        const stylePrefix = entry.cand.italic ? "italic " : "";
        sazumi_probe_ctx.font = `${stylePrefix}${entry.cand.weight} ${testPx}px ${entry.cand.css}`;
        sazumi_probe_ctx.textAlign = "left";
        sazumi_probe_ctx.textBaseline = "alphabetic";
        const tm = sazumi_probe_ctx.measureText(node.sazumi_text);
        const testSolved = {
          fontPx: testPx,
          ascent: tm.actualBoundingBoxAscent || testPx * 0.72,
          leftBearing: tm.actualBoundingBoxLeft || 0,
          width: (tm.actualBoundingBoxLeft || 0) + (tm.actualBoundingBoxRight || 0) || tm.width
        };

        for (let tIdx = 0; tIdx < trackSteps.length; tIdx++) {
          const tr = trackSteps[tIdx];
          const ev = sazumi_score_candidate_mask(
            orig,
            node.sazumi_text,
            entry.cand.css,
            entry.cand.weight,
            entry.cand.italic,
            testSolved,
            tr
          );
          const trPenalty = Math.abs(tr) > 0.05 ? 0.008 : 0;
          const ranked = ev.score + entry.cand.bonus - trPenalty;
          if (!winner || ranked > winner.ranked) {
            winner = { cand: entry.cand, solved: testSolved, evalRes: ev, tracking: tr, ranked };
          }
        }
      }
    }

    if (winner) {
      const pct = Math.round(sazumi_clamp(winner.evalRes.score * 100, 58, 99));
      const matchedFg = sazumi_extract_core_fg_hex(
        orig,
        node.sazumi_text,
        winner.cand.css,
        winner.cand.weight,
        winner.cand.italic,
        winner.solved.fontPx,
        winner.solved.leftBearing + winner.evalRes.bestDx,
        orig.tightOffsetY + winner.solved.ascent + winner.evalRes.bestDy,
        winner.tracking,
        node.sazumi_orig_fg_hex || node.sazumi_fg_hex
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
      node.sazumi_font_px = winner.solved.fontPx;
      node.sazumi_orig_font_px = winner.solved.fontPx;
      node.sazumi_baseline_y =
        Math.round((orig.inkT + orig.tightOffsetY + winner.solved.ascent + winner.evalRes.bestDy) * 10) / 10;
      node.sazumi_orig_baseline_y = node.sazumi_baseline_y;
      node.sazumi_sub_dx = winner.evalRes.bestDx;
      node.sazumi_orig_sub_dx = winner.evalRes.bestDx;
      node.sazumi_scale_x = 1.0;
      node.sazumi_orig_scale_x = 1.0;
      node.sazumi_tracking = winner.tracking;
      node.sazumi_orig_tracking = winner.tracking;
      node.sazumi_tight_h = orig.tightH;
      node.sazumi_style_dirty = false;
      node.sazumi_calibrated = true;
    }

    return node;
  }

  function sazumi_apply_manual_font(node, fontId) {
    const all = sazumi_get_available_fonts();
    const found = all.find((f) => f.sazumi_font_id === fontId);
    if (!found) return node;
    const orig = sazumi_extract_original_mask(node);
    const targetH = orig
      ? orig.tightH
      : Math.max(6, (node.sazumi_ink_bottom ?? node.sazumi_bottom) - (node.sazumi_ink_top ?? node.sazumi_top));
    const weight = found.sazumi_is_variable || found.sazumi_weight === 0
      ? (node.sazumi_font_weight || 400)
      : found.sazumi_weight;
    const italic = Boolean(found.sazumi_italic);
    const css = found.sazumi_exact_css || found.sazumi_css_family;
    const solved = sazumi_solve_exact_font_size(node.sazumi_text, css, weight, italic, targetH);

    node.sazumi_font_id = found.sazumi_font_id;
    node.sazumi_font_label = found.sazumi_display_name;
    node.sazumi_font_css = found.sazumi_css_family;
    node.sazumi_font_source = found.sazumi_source;
    node.sazumi_font_weight = weight;
    node.sazumi_font_italic = italic;
    node.sazumi_font_px = solved.fontPx;
    node.sazumi_baseline_y = Math.round(((node.sazumi_ink_top ?? node.sazumi_top) + solved.ascent) * 10) / 10;
    node.sazumi_style_dirty = true;

    if (orig) {
      const ev = sazumi_score_candidate_mask(orig, node.sazumi_text, css, weight, italic, solved, 0);
      node.sazumi_font_match_pct = Math.round(sazumi_clamp(ev.score * 100, 40, 99));
      node.sazumi_baseline_y = Math.round((orig.inkT + orig.tightOffsetY + solved.ascent + ev.bestDy) * 10) / 10;
      node.sazumi_sub_dx = ev.bestDx;
    }
    return node;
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

  function sazumi_restore_true_background(x, y, w, h, grain, node) {
    const sw = sazumi_source_canvas.width;
    const sh = sazumi_source_canvas.height;
    const pad = 2;
    const bx = sazumi_clamp(Math.floor(x) - pad, 0, sw - 1);
    const by = sazumi_clamp(Math.floor(y) - pad, 0, sh - 1);
    const rx = sazumi_clamp(Math.ceil(x + w) + pad, bx + 2, sw);
    const ry = sazumi_clamp(Math.ceil(y + h) + pad, by + 2, sh);
    const bw = rx - bx;
    const bh = ry - by;

    const srcData = sazumi_source_ctx.getImageData(bx, by, bw, bh).data;
    const total = bw * bh;

    const borderSamples = [];
    for (let col = 0; col < bw; col++) {
      const pTop = col * 4;
      const pBot = ((bh - 1) * bw + col) * 4;
      borderSamples.push([srcData[pTop], srcData[pTop + 1], srcData[pTop + 2]]);
      borderSamples.push([srcData[pBot], srcData[pBot + 1], srcData[pBot + 2]]);
    }
    for (let row = 1; row < bh - 1; row++) {
      const pL = row * bw * 4;
      const pR = (row * bw + (bw - 1)) * 4;
      borderSamples.push([srcData[pL], srcData[pL + 1], srcData[pL + 2]]);
      borderSamples.push([srcData[pR], srcData[pR + 1], srcData[pR + 2]]);
    }
    const medBg = sazumi_median_rgb(borderSamples);
    const fgRgb = sazumi_hex_to_rgb(node.sazumi_orig_fg_hex || node.sazumi_fg_hex || "#FFFFFF");
    const fgBgDist = sazumi_rgb_dist(fgRgb[0], fgRgb[1], fgRgb[2], medBg[0], medBg[1], medBg[2]);
    const inkDistThreshold = Math.max(16, fgBgDist * 0.17);

    const rawInk = new Uint8Array(total);
    for (let row = 1; row < bh - 1; row++) {
      const rOff = row * bw;
      for (let col = 1; col < bw - 1; col++) {
        const idx = rOff + col;
        const p = idx * 4;
        const r = srcData[p];
        const g = srcData[p + 1];
        const b = srcData[p + 2];
        const dBg = sazumi_rgb_dist(r, g, b, medBg[0], medBg[1], medBg[2]);
        const dFg = sazumi_rgb_dist(r, g, b, fgRgb[0], fgRgb[1], fgRgb[2]);
        if (dBg >= inkDistThreshold && dFg <= fgBgDist * 0.92) {
          rawInk[idx] = 1;
        }
      }
    }

    const mask = new Uint8Array(total);
    for (let row = 1; row < bh - 1; row++) {
      const rOff = row * bw;
      for (let col = 1; col < bw - 1; col++) {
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
          mask[idx] = 1;
        }
      }
    }

    const R = new Float32Array(total);
    const G = new Float32Array(total);
    const B = new Float32Array(total);
    const known = new Uint8Array(total);
    let unknownCount = 0;

    for (let i = 0; i < total; i++) {
      const p = i * 4;
      R[i] = srcData[p];
      G[i] = srcData[p + 1];
      B[i] = srcData[p + 2];
      if (!mask[i]) {
        known[i] = 1;
      } else {
        unknownCount++;
      }
    }

    const nextKnown = new Uint8Array(total);
    const tmpR = new Float32Array(total);
    const tmpG = new Float32Array(total);
    const tmpB = new Float32Array(total);

    for (let wave = 0; wave < 14 && unknownCount > 0; wave++) {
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

    if (unknownCount > 0) {
      for (let i = 0; i < total; i++) {
        if (!known[i]) {
          R[i] = medBg[0];
          G[i] = medBg[1];
          B[i] = medBg[2];
        }
      }
    }

    for (let pass = 0; pass < 8; pass++) {
      for (let row = 1; row < bh - 1; row++) {
        const rOff = row * bw;
        for (let col = 1; col < bw - 1; col++) {
          const idx = rOff + col;
          if (!mask[idx]) continue;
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
      if (!mask[i]) {
        dst[p] = srcData[p];
        dst[p + 1] = srcData[p + 1];
        dst[p + 2] = srcData[p + 2];
        dst[p + 3] = 255;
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
        dst[p + 3] = 255;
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

  function sazumi_erase_region(ctx, x, y, w, h, mode, grain, node) {
    ctx.save();
    const patch =
      mode === "solid" || mode === "gradient"
        ? sazumi_build_fallback_patch(x, y, w, h, mode, node)
        : sazumi_restore_true_background(x, y, w, h, grain, node);
    ctx.drawImage(patch.canvas, patch.x, patch.y);
    ctx.restore();
  }

  function sazumi_draw_glyphs(ctx, text, x, y, align, tracking) {
    if (!tracking || Math.abs(tracking) < 0.05) {
      ctx.textAlign = align;
      ctx.fillText(text, x, y);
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
      ctx.fillText(chars[i], cursor, y);
      cursor += widths[i] + tracking;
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

  function sazumi_inpaint_node(ctx, node, canvasW, canvasH) {
    if (!node.sazumi_calibrated) {
      sazumi_match_node_font(node);
    }

    const bleed = node.sazumi_bleed ?? 1;
    const inkL = node.sazumi_ink_left ?? node.sazumi_left;
    const inkT = node.sazumi_ink_top ?? node.sazumi_top;
    const inkR = node.sazumi_ink_right ?? node.sazumi_right;
    const inkB = node.sazumi_ink_bottom ?? node.sazumi_bottom;

    const origText = node.sazumi_text || "";
    const text = node.sazumi_current_text ?? origText;
    const fontPx = Math.max(8, Number(node.sazumi_font_px) || 24);
    const weight = Number(node.sazumi_font_weight) || 400;
    const italicPrefix = node.sazumi_font_italic ? "italic " : "";
    const fontCss = node.sazumi_font_css || sazumi_builtin_fonts[0].sazumi_css_family;
    const align = node.sazumi_align || "left";
    const ox = (Number(node.sazumi_offset_x) || 0) + (Number(node.sazumi_sub_dx) || 0);
    const oy = Number(node.sazumi_offset_y) || 0;
    const tracking = Number(node.sazumi_tracking) || 0;
    const scaleX = sazumi_clamp(Number(node.sazumi_scale_x) || 1.0, 0.80, 1.25);
    const mode = node.sazumi_inpaint_mode || "true_bg";
    const grain = node.sazumi_grain ?? 0;
    const fgHex = node.sazumi_fg_hex || "#FFFFFF";
    const anchorY = (node.sazumi_baseline_y || inkT + fontPx * 0.72) + oy;
    const atlas = node.sazumi_glyph_atlas;

    const canSurgicalSlot =
      node.sazumi_diff_mode !== "full" &&
      !node.sazumi_style_dirty &&
      Math.abs(scaleX - 1.0) < 0.005 &&
      (Number(node.sazumi_offset_x) || 0) === 0 &&
      oy === 0 &&
      atlas &&
      Array.isArray(atlas.slots) &&
      atlas.slots.length === origText.length &&
      text.length === origText.length &&
      text !== origText;

    if (canSurgicalSlot) {
      const origChars = Array.from(origText);
      const newChars = Array.from(text);
      const useClone = node.sazumi_clone_mode !== "font";

      ctx.save();
      ctx.font = `${italicPrefix}${weight} ${fontPx}px ${fontCss}`;
      ctx.fillStyle = fgHex;
      ctx.textBaseline = "alphabetic";

      for (let i = 0; i < newChars.length; i++) {
        if (newChars[i] === origChars[i]) continue;
        const slot = atlas.slots[i];
        if (!slot) continue;
        const sx0 = inkL + slot.x0;
        const sx1 = inkL + Math.max(slot.x0 + 1, slot.x1);
        const slotW = sx1 - sx0 + 1;
        const slotCenterX = sx0 + slotW * 0.5;

        sazumi_erase_region(
          ctx,
          sx0 - 1,
          inkT - 1,
          slotW + 2,
          inkB - inkT + 2,
          mode,
          grain,
          node
        );

        const ch = newChars[i];
        if (/\s/.test(ch)) continue;
        const sprite = useClone ? sazumi_find_screen_glyph(node, ch, atlas.tightH) : null;
        if (sprite && sprite.h === atlas.h) {
          sazumi_stamp_pixel_glyph(ctx, sprite, slotCenterX - sprite.w * 0.5, atlas.inkT, fgHex);
        } else {
          ctx.textAlign = "center";
          ctx.fillText(ch, slotCenterX, anchorY);
        }
      }
      ctx.restore();
      return;
    }

    let eraseL = inkL - bleed;
    let eraseR = inkR + bleed;
    let renderText = text;
    let renderAlign = align;
    let anchorX = inkL + ox;
    if (align === "center") anchorX = (inkL + inkR) * 0.5 + ox;
    if (align === "right") anchorX = inkR + ox;

    const canPixelSeamDiff =
      node.sazumi_diff_mode !== "full" &&
      !node.sazumi_style_dirty &&
      Math.abs(scaleX - 1.0) < 0.005 &&
      (Number(node.sazumi_offset_x) || 0) === 0 &&
      oy === 0 &&
      atlas &&
      Array.isArray(atlas.slots) &&
      atlas.slots.length === origText.length &&
      origText !== text &&
      text.length > 0;

    if (canPixelSeamDiff) {
      if (align === "left") {
        const preLen = sazumi_common_prefix_len(origText, text);
        if (preLen >= 1 && preLen < origText.length && atlas.slots[preLen]) {
          const seamX = inkL + atlas.slots[preLen].x0;
          if (seamX > inkL + 2 && seamX < inkR - 1) {
            eraseL = seamX - 1;
            anchorX = seamX;
            renderText = text.slice(preLen);
            renderAlign = "left";
          }
        }
      } else if (align === "right") {
        const sufLen = sazumi_common_suffix_len(origText, text);
        const cutIdx = origText.length - sufLen - 1;
        if (sufLen >= 1 && cutIdx >= 0 && atlas.slots[cutIdx]) {
          const seamX = inkL + atlas.slots[cutIdx].x1 + 1;
          if (seamX > inkL + 1 && seamX < inkR - 2) {
            eraseR = seamX + 1;
            anchorX = seamX;
            renderText = text.slice(0, text.length - sufLen);
            renderAlign = "right";
          }
        }
      }
    }

    const x = sazumi_clamp(eraseL, 0, canvasW - 1);
    const y = sazumi_clamp(inkT - bleed, 0, canvasH - 1);
    const w = sazumi_clamp(eraseR - x, 2, canvasW - x);
    const h = sazumi_clamp(inkB - inkT + bleed * 2, 2, canvasH - y);

    sazumi_erase_region(ctx, x, y, w, h, mode, grain, node);

    if (!renderText) return;

    ctx.save();
    ctx.font = `${italicPrefix}${weight} ${fontPx}px ${fontCss}`;
    ctx.fillStyle = fgHex;
    ctx.textBaseline = "alphabetic";
    ctx.translate(anchorX, anchorY);
    if (Math.abs(scaleX - 1.0) > 0.004) {
      ctx.scale(scaleX, 1);
    }
    sazumi_draw_glyphs(ctx, renderText, 0, 0, renderAlign, tracking / scaleX);
    ctx.restore();
  }

  function sazumi_render_frame(targetCanvas, nodes, showOriginal) {
    const w = sazumi_source_canvas.width;
    const h = sazumi_source_canvas.height;
    if (!w || !h) return;
    if (targetCanvas.width !== w || targetCanvas.height !== h) {
      targetCanvas.width = w;
      targetCanvas.height = h;
    }
    const ctx = targetCanvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sazumi_source_canvas, 0, 0, w, h);
    if (showOriginal) return;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.sazumi_edited) {
        sazumi_inpaint_node(ctx, node, w, h);
      }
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
    sazumi_sync_source_bitmap,
    sazumi_index_screen_glyph_bank,
    sazumi_sample_source_hex,
    sazumi_register_extracted_fonts,
    sazumi_get_available_fonts,
    sazumi_match_node_font,
    sazumi_apply_manual_font,
    sazumi_inpaint_node,
    sazumi_render_frame,
    sazumi_transform_numeric_text
  };
})();
