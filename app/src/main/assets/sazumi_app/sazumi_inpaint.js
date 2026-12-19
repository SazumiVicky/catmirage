(() => {
  const sazumi_source_canvas = document.createElement("canvas");
  const sazumi_source_ctx = sazumi_source_canvas.getContext("2d", { willReadFrequently: true });
  const sazumi_patch_canvas = document.createElement("canvas");
  const sazumi_patch_ctx = sazumi_patch_canvas.getContext("2d", { willReadFrequently: true });

  function sazumi_clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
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
    const grainAmp = grain * 2.4;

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
        const hWeight = edgeX < edgeY ? 0.38 : 0.18;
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

  function sazumi_draw_text_with_tracking(ctx, text, x, y, align, tracking) {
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

  function sazumi_inpaint_node(ctx, node, canvasW, canvasH) {
    const bleed = node.sazumi_bleed ?? 3;
    const x = sazumi_clamp(node.sazumi_left - bleed, 0, canvasW - 1);
    const y = sazumi_clamp(node.sazumi_top - bleed, 0, canvasH - 1);
    const w = sazumi_clamp(node.sazumi_right - node.sazumi_left + bleed * 2, 2, canvasW - x);
    const h = sazumi_clamp(node.sazumi_bottom - node.sazumi_top + bleed * 2, 2, canvasH - y);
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

    const text = node.sazumi_current_text ?? node.sazumi_text;
    if (!text) return;

    const fontPx = Math.max(8, Number(node.sazumi_font_px) || 24);
    const weight = Number(node.sazumi_font_weight) || 400;
    const align = node.sazumi_align || "left";
    const ox = Number(node.sazumi_offset_x) || 0;
    const oy = Number(node.sazumi_offset_y) || 0;
    const tracking = Number(node.sazumi_tracking) || 0;

    ctx.save();
    ctx.font = `${weight} ${fontPx}px "Roboto", sans-serif`;
    ctx.fillStyle = node.sazumi_fg_hex || "#FFFFFF";
    ctx.textBaseline = "middle";

    let anchorX = node.sazumi_left + ox;
    if (align === "center") anchorX = (node.sazumi_left + node.sazumi_right) * 0.5 + ox;
    if (align === "right") anchorX = node.sazumi_right + ox;
    const anchorY = (node.sazumi_top + node.sazumi_bottom) * 0.5 + oy + fontPx * 0.03;

    sazumi_draw_text_with_tracking(ctx, text, anchorX, anchorY, align, tracking);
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
    sazumi_inpaint_node,
    sazumi_render_frame,
    sazumi_transform_numeric_text
  };
})();
