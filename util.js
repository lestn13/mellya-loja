// Cria um elemento HTML de forma segura (textos entram como texto, nunca como HTML)
export function h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);

    for (const [key, value] of Object.entries(props || {})) {
        if (value === false || value == null) continue;

        if (key === "class") el.className = value;
        else if (key === "text") el.textContent = value;
        else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
        else if (value === true) el.setAttribute(key, "");
        else el.setAttribute(key, value);
    }

    kids.flat().forEach(kid => {
        if (kid != null && kid !== false) el.append(kid);
    });

    return el;
}

export function money(value) {
    return Number(value || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

export const $ = (selector, root = document) => root.querySelector(selector);

// Detecta se o endereço é de um vídeo
export const isVideo = (url) =>
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(url || ""));

// Aceita só links seguros (nunca "javascript:")
export function safeUrl(url) {
    const value = String(url || "").trim();

    if (!value) return "";

    if (/^(https?:\/\/|mailto:|tel:|#|\/|\.\/|\.\.\/)/i.test(value)) return value;

    if (/^[a-z0-9_\-./]+(\?[^\s]*)?(#[^\s]*)?$/i.test(value)) return value;

    return "";
}

// Aceita só cores no formato #RRGGBB
export const safeColor = (value, fallback = "") =>
    /^#[0-9a-f]{3,8}$/i.test(String(value || "").trim()) ? value.trim() : fallback;

// Cria <img> ou <video> conforme o arquivo
export function mediaEl(url, { alt = "", controls = false, autoplay = false } = {}) {
    if (isVideo(url)) {
        const video = document.createElement("video");

        video.src = url;
        video.playsInline = true;
        video.preload = "metadata";

        if (controls) video.controls = true;

        if (autoplay) {
            video.autoplay = true;
            video.muted = true;
            video.loop = true;
        }

        return video;
    }

    const img = document.createElement("img");

    img.src = url;
    img.alt = alt;
    img.loading = "lazy";

    return img;
}
