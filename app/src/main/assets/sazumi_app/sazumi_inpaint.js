(() => {
  const sazumi_source_canvas = document.createElement("canvas");
  const sazumi_source_ctx = sazumi_source_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_patch_canvas = document.createElement("canvas");
  const sazumi_patch_ctx = sazumi_patch_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_probe_canvas = document.createElement("canvas");
  const sazumi_probe_ctx = sazumi_probe_canvas.getContext("2d", { willReadFrequently: true });

  const sazumi_font_stacks = {
    system: 'system-ui, -apple-system, "Roboto", sans-serif',
    roboto: '"Roboto", sans-serif',
    condensed: '"Roboto Condensed", "sans-serif-condensed", system-ui, "Roboto", sans-serif',
    mono: 'ui-monospace, "Roboto Mono", monospace',
    serif: 'Georgia, "Noto Serif", serif'
  };

  function sazumi_clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function sazumi_get_font_stack(familyKey) {
    return sazumi_font_stacks[familyKey] || sazumi_font_stacks.system;
  }

  function sazumi_sync_source_bitmap(img, width, height) {
    sazumi_source_canvas.width = width;
    sazumi_source_canvas.height = height;
    sazumi_source_ctx.clearRect(0, 0, width, height);
    sazumi_source_ctx.drawImage(img, 0, 0, width, height);
  }

  function sazumi_sample_source_hex(x, y) {
    if (!sazumi_source_canvas.width || !sazumi_source_canvas.height) return "#FFFFFF";
    const cx = sazumi_clamp(Math.round(x), 0, sazumi_source_canvas.width - 1);
    const cy = sazumi_clamp(Math.round(y), 0, sazumi_source_canvas.height - 1);
    const data = sazumi_source_ctx.getImageData(cx, cy, 1, 1).data;
    const h = (n) => n.toString(16).padStart(2, "0").toUpperCase();
    return `#${h(data[0])}${h(data[1])}${h(data[2])}`;
  }

  function sazumi_measure_rendered_stroke(text, fontStr, fontPx) {
    const sample = (text || "8H").slice(0, 6);
    const pw = Math.min(260, Math.max(48, Math.ceil(fontPx * sample.length * 0.9)));
    const ph = Math.min(180, Math.max(32, Math.ceil(fontPx * 1.6)));
    sazumi_probe_canvas.width = pw;
    sazumi_probe_canvas.height = ph;
    sazumi_probe_ctx.clearRect(0, 0, pw, ph);
    sazumi_probe_ctx.font = fontStr;
    sazumi_probe_ctx.fillStyle = "#FFFFFF";
    sazumi_probe_ctx.textAlign = "left";
    sazumi_probe_ctx.textBaseline = "alphabetic";
    sazumi_probe_ctx.fillText(sample, 4, Math.round(ph * 0.74));
    const data = sazumi_probe_ctx.getImageData(0, 0, pw, ph).data;

    const runs = [];
    const maxRun = Math.max(2, Math.round(fontPx * 0.34));
    const startY = Math.floor(ph * 0.16);
    const endY = Math.ceil(ph * 0.84);
    for (let y = startY; y < endY; y++) {
      let run = 0;
      const row = y * pw;
      for (let x = 0; x < pw; x++) {
        if (data[(row + x) * 4 + 3] >= 120) {
          run++;
        } else if (run > 0) {
          if (run <= maxRun) runs.push(run);
          run = 0;
        }
      }
      if (run > 0 && run <= maxRun) runs.push(run);
    }
    if (!runs.length) return 0;
    runs.sort((a, b) => a - b);
    return runs[Math.floor(runs.length * 0.5)];
  }

  function sazumi_calibrate_node_typography(node) {
    if (!sazumi_probe_ctx || !node || !node.sazumi_text) return node;
    const text = node.sazumi_text;
    const inkL = node.sazumi_ink_left ?? node.sazumi_left;
    const inkT = node.sazumi_ink_top ?? node.sazumi_top;
    const inkR = node.sazumi_ink_right ?? node.sazumi_right;
    const inkB = node.sazumi_ink_bottom ?? node.sazumi_bottom;
    const targetH = Math.max(6, inkB - inkT);
    const targetW = Math.max(6, inkR - inkL);

    const family = node.sazumi_font_family || "system";
    const fontStack = sazumi_get_font_stack(family);
    const weight = Number(node.sazumi_font_weight) || 400;
    let fontPx = Math.max(9, Number(node.sazumi_font_px) || targetH / 0.72);

    let lastMetrics = null;
    sazumi_probe_ctx.textAlign = "left";
    sazumi_probe_ctx.textBaseline = "alphabetic";
    for (let iter = 0; iter < 3; iter++) {
      sazumi_probe_ctx.font = `${weight} ${fontPx}px ${fontStack}`;
      const m = sazumi_probe_ctx.measureText(text);
      lastMetrics = m;
      const asc = m.actualBoundingBoxAscent || 0;
      const desc = m.actualBoundingBoxDescent || 0;
      const renderedH = asc + desc;
      if (renderedH > 2) {
        const nextPx = sazumi_clamp(fontPx * (targetH / renderedH), 9, targetH * 2.1);
        if (Math.abs(nextPx - fontPx) < 0.15) {
          fontPx = nextPx;
          break;
        }
        fontPx = nextPx;
      } else {
        break;
      }
    }

    sazumi_probe_ctx.font = `${weight} ${fontPx}px ${fontStack}`;
    lastMetrics = sazumi_probe_ctx.measureText(text);
    const asc = lastMetrics.actualBoundingBoxAscent || fontPx * 0.72;
    const baselineY = inkT + asc;

    const measuredW =
      (lastMetrics.actualBoundingBoxLeft || 0) + (lastMetrics.actualBoundingBoxRight || 0) ||
      lastMetrics.width ||
      targetW;

    let scaleX = 1.0;
    let tracking = 0;
    if (measuredW > 4 && text.length >= 2) {
      const ratio = targetW / measuredW;
      if (ratio >= 0.80 && ratio <= 1.24) {
        scaleX = sazumi_clamp(ratio, 0.90, 1.12);
        const residualW = targetW - measuredW * scaleX;
        tracking = sazumi_clamp(residualW / Math.max(1, text.length - 1), -2.0, 3.0);
      }
    }

    let strokeDelta = 0;
    const targetStroke = Number(node.sazumi_stroke_px) || 0;
    if (targetStroke > 0.8) {
      const renderedStroke = sazumi_measure_rendered_stroke(
        text,
        `${weight} ${fontPx}px ${fontStack}`,
        fontPx
      );
      if (renderedStroke > 0 && targetStroke - renderedStroke > 0.35) {
        strokeDelta = sazumi_clamp((targetStroke - renderedStroke) * 0.65, 0, 1.6);
      }
    }

    const round1 = (v) => Math.round(v * 10) / 10;
    const round2 = (v) => Math.round(v * 100) / 100;

    node.sazumi_font_px = round1(fontPx);
    node.sazumi_orig_font_px = node.sazumi_font_px;
    node.sazumi_baseline_y = round1(baselineY);
    node.sazumi_orig_baseline_y = node.sazumi_baseline_y;
    node.sazumi_scale_x = round2(scaleX);
    node.sazumi_orig_scale_x = node.sazumi_scale_x;
    node.sazumi_tracking = round1(tracking);
    node.sazumi_orig_tracking = node.sazumi_tracking;
    node.sazumi_stroke_delta = round2(strokeDelta);
    node.sazumi_orig_stroke_delta = node.sazumi_stroke_delta;
    node.sazumi_calibrated = true;
    return node;
  }

  function sazumi_build_seamless_patch(x, y, w, h, grain) {
    const sw = sazumi_source_canvas.width;
    const sh = sazumi_source_canvas.height;
    const bx = sazumi_clamp(Math.floor(x), 0, sw - 1);
    const by = sazumi_clamp(Math.floor(y), 0, sh - 1);
    const bw = sazumi_clamp(Math.ceil(w), 1, sw - bx);
    const bh = sazumi_clamp(Math.ceil(h), 1, sh - by);

    const topY = sazumi_clamp(by - 2, 0, sh - 1);
    const botY = sazumi_clamp(by + bh + 1, 0, sh - 1);
    const leftX = sazumi_clamp(bx - 2, 0, sw - 1);
    const rightX = sazumi_clamp(bx + bw + 1, 0, sw - 1);

    const topRow = sazumi_source_ctx.getImageData(bx, topY, bw, 1).data;
    const botRow = sazumi_source_ctx.getImageData(bx, botY, bw, 1).data;
    const leftCol = sazumi_source_ctx.getImageData(leftX, by, 1, bh).data;
    const rightCol = sazumi_source_ctx.getImageData(rightX, by, 1, bh).data;

    sazumi_patch_canvas.width = bw;
    sazumi_patch_canvas.height = bh;
    const out = sazumi_patch_ctx.createImageData(bw, bh);
    const dst = out.data;

    let seed = ((bx * 73856093) ^ (by * 19349663) ^ (bw * 83492791)) >>> 0;
    const grainAmp = grain * 2.2;

    for (let row = 0; row < bh; row++) {
      const ty = bh > 1 ? row / (bh - 1) : 0.5;
      const ity = 1 - ty;
      const lIdx = row * 4;
      const lr = leftCol[lIdx];
      const lg = leftCol[lIdx + 1];
      const lb = leftCol[lIdx + 2];
      const rr = rightCol[lIdx];
      const rg = rightCol[lIdx + 1];
      const rb = rightCol[lIdx + 2];

      for (let col = 0; col < bw; col++) {
        const tx = bw > 1 ? col / (bw - 1) : 0.5;
        const itx = 1 - tx;
        const tIdx = col * 4;

        const vr = topRow[tIdx] * ity + botRow[tIdx] * ty;
        const vg = topRow[tIdx + 1] * ity + botRow[tIdx + 1] * ty;
        const vb = topRow[tIdx + 2] * ity + botRow[tIdx + 2] * ty;

        const hr = lr * itx + rr * tx;
        const hg = lg * itx + rg * tx;
        const hb = lb * itx + rb * tx;

        const edgeX = Math.min(tx, itx);
        const edgeY = Math.min(ty, ity);
        const hWeight = edgeX < edgeY ? 0.36 : 0.16;
        const vWeight = 1 - hWeight;

        let r = vr * vWeight + hr * hWeight;
        let g = vg * vWeight + hg * hWeight;
        let b = vb * vWeight + hb * hWeight;

        if (grainAmp > 0) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          const n = ((seed & 255) / 127.5 - 1) * grainAmp;
          r = sazumi_clamp(r + n, 0, 255);
          g = sazumi_clamp(g + n, 0, 255);
          b = sazumi_clamp(b + n, 0, 255);
        }

        const p = (row * bw + col) * 4;
        dst[p] = r;
        dst[p + 1] = g;
        dst[p + 2] = b;
        dst[p + 3] = 255;
      }
    }

    sazumi_patch_ctx.putImageData(out, 0, 0);
    return { canvas: sazumi_patch_canvas, x: bx, y: by, w: bw, h: bh };
  }

  function sazumi_measure_tracked_width(ctx, text, tracking) {
    if (!tracking || Math.abs(tracking) < 0.05) {
      return ctx.measureText(text).width;
    }
    const chars = Array.from(text);
    let total = 0;
    for (let i = 0; i < chars.length; i++) {
      total += ctx.measureText(chars[i]).width;
    }
    return total + tracking * Math.max(0, chars.length - 1);
  }

  function sazumi_draw_glyphs(ctx, text, x, y, align, tracking, strokeDelta) {
    const drawSingle = (str, px, py) => {
      if (strokeDelta > 0.04) {
        ctx.lineWidth = strokeDelta;
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.strokeText(str, px, py);
      }
      ctx.fillText(str, px, py);
    };

    if (!tracking || Math.abs(tracking) < 0.05) {
      ctx.textAlign = align;
      drawSingle(text, x, y);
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
      drawSingle(chars[i], cursor, y);
      cursor += widths[i] + tracking;
    }
  }

  function sazumi_inpaint_node(ctx, node, canvasW, canvasH) {
    if (!node.sazumi_calibrated) {
      sazumi_calibrate_node_typography(node);
    }

    const bleed = node.sazumi_bleed ?? 3;
    const inkL = node.sazumi_ink_left ?? node.sazumi_left;
    const inkT = node.sazumi_ink_top ?? node.sazumi_top;
    const inkR = node.sazumi_ink_right ?? node.sazumi_right;
    const inkB = node.sazumi_ink_bottom ?? node.sazumi_bottom;

    const text = node.sazumi_current_text ?? node.sazumi_text;
    const fontPx = Math.max(8, Number(node.sazumi_font_px) || 24);
    const weight = Number(node.sazumi_font_weight) || 400;
    const fontStack = sazumi_get_font_stack(node.sazumi_font_family || "system");
    const align = node.sazumi_align || "left";
    const ox = Number(node.sazumi_offset_x) || 0;
    const oy = Number(node.sazumi_offset_y) || 0;
    const tracking = Number(node.sazumi_tracking) || 0;
    const scaleX = sazumi_clamp(Number(node.sazumi_scale_x) || 1.0, 0.75, 1.35);
    const strokeDelta = Math.max(0, Number(node.sazumi_stroke_delta) || 0);

    const eraseLeft = Math.min(node.sazumi_left, inkL) - bleed;
    const eraseTop = Math.min(node.sazumi_top, inkT) - bleed;
    const eraseRight = Math.max(node.sazumi_right, inkR) + bleed;
    const eraseBottom = Math.max(node.sazumi_bottom, inkB) + bleed;

    const x = sazumi_clamp(eraseLeft, 0, canvasW - 1);
    const y = sazumi_clamp(eraseTop, 0, canvasH - 1);
    const w = sazumi_clamp(eraseRight - x, 2, canvasW - x);
    const h = sazumi_clamp(eraseBottom - y, 2, canvasH - y);
    const mode = node.sazumi_inpaint_mode || "seamless";
    const grain = node.sazumi_grain ?? 1;

    ctx.save();
    if (mode === "seamless") {
      const patch = sazumi_build_seamless_patch(x, y, w, h, grain);
      ctx.drawImage(patch.canvas, patch.x, patch.y);
    } else if (mode === "gradient") {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, node.sazumi_bg_top_hex || node.sazumi_bg_hex);
      grad.addColorStop(1, node.sazumi_bg_bottom_hex || node.sazumi_bg_hex);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    } else if (mode === "feather") {
      const patch = sazumi_build_seamless_patch(x, y, w, h, grain);
      ctx.filter = "blur(2.5px)";
      ctx.drawImage(patch.canvas, patch.x - 1, patch.y - 1, patch.w + 2, patch.h + 2);
      ctx.filter = "none";
    } else {
      ctx.fillStyle = node.sazumi_bg_hex || "#060608";
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();

    if (!text) return;

    ctx.save();
    ctx.font = `${weight} ${fontPx}px ${fontStack}`;
    ctx.fillStyle = node.sazumi_fg_hex || "#FFFFFF";
    ctx.textBaseline = "alphabetic";

    let anchorX = inkL + ox;
    if (align === "center") anchorX = (inkL + inkR) * 0.5 + ox;
    if (align === "right") anchorX = inkR + ox;
    const anchorY = (node.sazumi_baseline_y || inkT + fontPx * 0.72) + oy;

    ctx.translate(anchorX, anchorY);
    if (Math.abs(scaleX - 1.0) > 0.005) {
      ctx.scale(scaleX, 1);
    }
    sazumi_draw_glyphs(ctx, text, 0, 0, align, tracking / scaleX, strokeDelta);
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
    sazumi_sample_source_hex,
    sazumi_calibrate_node_typography,
    sazumi_inpaint_node,
    sazumi_render_frame,
    sazumi_transform_numeric_text,
    sazumi_measure_tracked_width
  };
})();
