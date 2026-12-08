/*
 * VIEW (komponenta): ChartView
 * Crta jednostavne, statične grafikone na <canvas> elementu – bez animacija
 * i bez vanjskih biblioteka (linijski, naslagani stubičasti i stubičasti grafikon).
 */
var KK = window.KK || {};
KK.Views = KK.Views || {};

(function (Views) {
    'use strict';

    var FONT = '12px "Segoe UI", Calibri, Arial, sans-serif';
    var AXIS = '#7a7a7a';
    var GRID = '#e3e3e3';
    var TEXT = '#333333';

    function ChartView(formatShort) {
        this.formatShort = formatShort || function (v) { return String(Math.round(v)); };
    }

    // Priprema canvas za oštar prikaz (HiDPI) i bijelu pozadinu
    ChartView.prototype.prepare = function (canvas, height) {
        var dpr = Math.max(window.devicePixelRatio || 1, 2);
        var w = canvas.parentNode.clientWidth || 600;
        canvas.style.width = w + 'px';
        canvas.style.height = height + 'px';
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(height * dpr);
        var ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, height);
        ctx.font = FONT;
        return { ctx: ctx, w: w, h: height };
    };

    function niceMax(v) {
        if (v <= 0) { return 1; }
        var exp = Math.pow(10, Math.floor(Math.log10(v)));
        var f = v / exp;
        var steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
        for (var i = 0; i < steps.length; i++) { if (f <= steps[i] + 1e-9) { return steps[i] * exp; } }
        return 10 * exp;
    }

    ChartView.prototype.drawAxes = function (ctx, area, maxY) {
        var ticks = 5, self = this;
        ctx.strokeStyle = GRID; ctx.lineWidth = 1; ctx.fillStyle = TEXT;
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        for (var i = 0; i <= ticks; i++) {
            var val = maxY * i / ticks;
            var y = area.y + area.h - area.h * i / ticks;
            ctx.beginPath(); ctx.moveTo(area.x, Math.round(y) + 0.5); ctx.lineTo(area.x + area.w, Math.round(y) + 0.5); ctx.stroke();
            ctx.fillText(self.formatShort(val), area.x - 6, y);
        }
        ctx.strokeStyle = AXIS;
        ctx.beginPath();
        ctx.moveTo(area.x + 0.5, area.y); ctx.lineTo(area.x + 0.5, area.y + area.h + 0.5);
        ctx.lineTo(area.x + area.w, area.y + area.h + 0.5);
        ctx.stroke();
    };

    ChartView.prototype.drawLegend = function (ctx, items, x, y) {
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        items.forEach(function (it) {
            ctx.fillStyle = it.color;
            if (it.dashed) {
                ctx.strokeStyle = it.color; ctx.setLineDash([5, 3]); ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y); ctx.stroke(); ctx.setLineDash([]);
            } else {
                ctx.fillRect(x, y - 5, 14, 10);
            }
            ctx.fillStyle = TEXT;
            ctx.fillText(it.label, x + 19, y);
            x += 19 + ctx.measureText(it.label).width + 18;
        });
    };

    function xLabelStep(n, width) {
        var maxLabels = Math.max(2, Math.floor(width / 45));
        var step = Math.ceil(n / maxLabels);
        var nice = [1, 2, 3, 6, 12, 24, 36, 48, 60, 120];
        for (var i = 0; i < nice.length; i++) { if (nice[i] >= step) { return nice[i]; } }
        return step;
    }

    /* Linijski grafikon: series = [{label, color, data:[...], dashed}] ; x = 1..n */
    ChartView.prototype.drawLine = function (canvas, cfg) {
        var c = this.prepare(canvas, 280), ctx = c.ctx;
        var area = { x: 70, y: 34, w: c.w - 90, h: c.h - 70 };
        var n = 0, maxY = 0;
        cfg.series.forEach(function (s) {
            n = Math.max(n, s.data.length);
            s.data.forEach(function (v) { if (v > maxY) { maxY = v; } });
        });
        maxY = niceMax(maxY);
        this.drawAxes(ctx, area, maxY);
        this.drawLegend(ctx, cfg.series, area.x, 14);

        var px = function (i) { return area.x + (n <= 1 ? 0 : area.w * i / (n - 1)); };
        var py = function (v) { return area.y + area.h - area.h * v / maxY; };

        cfg.series.forEach(function (s) {
            ctx.strokeStyle = s.color; ctx.lineWidth = 2;
            ctx.setLineDash(s.dashed ? [6, 4] : []);
            ctx.beginPath();
            s.data.forEach(function (v, i) { if (i === 0) { ctx.moveTo(px(i), py(v)); } else { ctx.lineTo(px(i), py(v)); } });
            ctx.stroke();
            ctx.setLineDash([]);
        });

        // x oznake (mjeseci)
        ctx.fillStyle = TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        var step = xLabelStep(n, area.w);
        var x0 = (cfg.xStart === undefined) ? 1 : cfg.xStart;
        for (var i = 0; i < n; i += step) { ctx.fillText(String(i + x0), px(i), area.y + area.h + 6); }
        ctx.fillText(cfg.xTitle || '', area.x + area.w / 2, area.y + area.h + 22);
    };

    /* Naslagani stubičasti grafikon: labels=[...], series=[{label,color,data}] */
    ChartView.prototype.drawStackedBars = function (canvas, cfg) {
        var c = this.prepare(canvas, 280), ctx = c.ctx;
        var area = { x: 70, y: 34, w: c.w - 90, h: c.h - 70 };
        var n = cfg.labels.length, maxY = 0, i;
        for (i = 0; i < n; i++) {
            var sum = 0;
            cfg.series.forEach(function (s) { sum += s.data[i] || 0; });
            if (sum > maxY) { maxY = sum; }
        }
        maxY = niceMax(maxY);
        this.drawAxes(ctx, area, maxY);
        this.drawLegend(ctx, cfg.series, area.x, 14);

        var slot = area.w / n, bw = Math.max(2, Math.min(40, slot * 0.7));
        var step = Math.ceil(n / Math.max(2, Math.floor(area.w / 40)));
        for (i = 0; i < n; i++) {
            var x = area.x + slot * i + (slot - bw) / 2, base = area.y + area.h;
            cfg.series.forEach(function (s) {
                var hgt = area.h * (s.data[i] || 0) / maxY;
                ctx.fillStyle = s.color;
                ctx.fillRect(x, base - hgt, bw, hgt);
                base -= hgt;
            });
            if (i % step === 0) {
                ctx.fillStyle = TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
                ctx.fillText(cfg.labels[i], x + bw / 2, area.y + area.h + 6);
            }
        }
        ctx.textAlign = 'center';
        ctx.fillText(cfg.xTitle || '', area.x + area.w / 2, area.y + area.h + 22);
    };

    /* Horizontalni stubičasti grafikon: items=[{label, value, color}] */
    ChartView.prototype.drawBars = function (canvas, cfg) {
        var c = this.prepare(canvas, 40 + cfg.items.length * 46), ctx = c.ctx, self = this;
        var vf = cfg.valueFormat || function (v) { return self.formatShort(v, true); };
        var labelW = 150, valueW = 130;
        var area = { x: labelW, y: 16, w: c.w - labelW - valueW, h: cfg.items.length * 46 };
        var maxV = 0;
        cfg.items.forEach(function (it) { if (it.value > maxV) { maxV = it.value; } });
        if (maxV <= 0) { maxV = 1; }
        cfg.items.forEach(function (it, i) {
            var y = area.y + i * 46;
            var w = Math.max(1, area.w * it.value / maxV);
            ctx.fillStyle = TEXT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
            ctx.fillText(it.label, labelW - 10, y + 15);
            ctx.fillStyle = it.color;
            ctx.fillRect(area.x, y + 3, w, 24);
            ctx.fillStyle = TEXT; ctx.textAlign = 'left';
            ctx.fillText(vf(it.value), area.x + w + 8, y + 15);
        });
        ctx.strokeStyle = AXIS;
        ctx.beginPath(); ctx.moveTo(area.x + 0.5, area.y - 4); ctx.lineTo(area.x + 0.5, area.y + area.h - 12); ctx.stroke();
    };

    Views.ChartView = ChartView;
}(KK.Views));
