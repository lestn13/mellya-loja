import { supabase } from "./supabase.js";
import { createPanel, openPanel, closePanel } from "./carrinho.js";
import { h, money, $ } from "./util.js";

const FAV_KEY = "mellya_favoritos";
const CART_KEY = "mellya_sacola";
const PERFIL_KEY = "mellya_perfil";

const STATUS = {
    aguardando_pagamento: "Aguardando pagamento",
    pago: "Pagamento confirmado",
    pronto_retirada: "Pronto para retirada",
    preparando: "Preparando",
    enviado: "Enviado",
    entregue: "Entregue",
    cancelado: "Cancelado"
};

let panel = null;
let session = null;
let profile = null;
let syncTimer = null;
let mergedOnce = false; // junta sacola e favoritos da conta só na primeira vez por visita
let view = "auth";
let authTab = "entrar";

// ==========================================
// ARMAZENAMENTO LOCAL
// ==========================================
function read(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
        return [];
    }
}

function write(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // navegador bloqueou o armazenamento
    }
}

const formatDate = (value) =>
    new Date(value).toLocaleDateString("pt-BR");

// guarda texto simples (o código do cupom)
function saveText(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // navegador bloqueou o armazenamento
    }
}

function getPanel() {
    if (!panel) panel = createPanel("Minha conta", "modal");

    return panel;
}

// ==========================================
// SINCRONIZAR COM A CONTA (favoritos, sacola e dados)
// ==========================================
function savePerfilLocal() {
    if (!session || !profile) return;

    write(PERFIL_KEY, {
        nome: profile.nome || "",
        email: session.user.email || "",
        telefone: profile.telefone || "",
        endereco: profile.endereco || {}
    });
}

async function pushState() {
    if (!session || !profile) return;

    const { error } = await supabase.from("clientes").upsert({
        user_id: session.user.id,
        nome: profile.nome || null,
        telefone: profile.telefone || null,
        endereco: profile.endereco || {},
        favoritos: read(FAV_KEY),
        sacola: read(CART_KEY),
        atualizado_em: new Date().toISOString()
    });

    if (error) console.warn("Não foi possível salvar a conta:", error);
}

function scheduleSync() {
    if (!session || !profile) return;

    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushState, 600);
}

document.addEventListener("favoritos:mudou", scheduleSync);
document.addEventListener("sacola:mudou", scheduleSync);

async function loadProfile() {
    if (!session) return;

    const user = session.user;

    const { data } = await supabase
        .from("clientes")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

    profile = data || {
        user_id: user.id,
        nome: user.user_metadata?.nome || "",
        telefone: user.user_metadata?.telefone || "",
        endereco: {},
        favoritos: [],
        sacola: []
    };

    // Só na PRIMEIRA vez em cada visita: traz da conta o que este aparelho ainda não tem.
    // (Depois disso, o que você tira da sacola ou dos favoritos sai de verdade.)
    if (!mergedOnce) {
        mergedOnce = true;

        // Favoritos: junta os do aparelho com os da conta
        const localFavs = read(FAV_KEY).map(String);
        const remoteFavs = Array.isArray(profile.favoritos) ? profile.favoritos.map(String) : [];
        const mergedFavs = [...new Set([...remoteFavs, ...localFavs])];

        if (mergedFavs.length !== localFavs.length) {
            write(FAV_KEY, mergedFavs);
            document.dispatchEvent(new CustomEvent("favoritos:mudou"));
        }

        // Sacola: se este aparelho está vazio, traz a da conta
        const localCart = read(CART_KEY);
        const remoteCart = Array.isArray(profile.sacola) ? profile.sacola : [];

        if (localCart.length === 0 && remoteCart.length > 0) {
            write(CART_KEY, remoteCart);
            document.dispatchEvent(new CustomEvent("sacola:recarregar"));
        }
    }

    savePerfilLocal();

    if (!data) await pushState();
    else scheduleSync();
}

// ==========================================
// TELAS
// ==========================================
function message(text, ok = false) {
    return h("p", { class: ok ? "co-coupon-msg ok" : "co-error", text });
}

function renderAuth() {
    view = "auth";

    const { body, title } = getPanel();

    title.textContent = "Minha conta";
    body.innerHTML = "";

    const tabs = h(
        "div",
        { class: "acc-tabs" },
        h("button", {
            type: "button",
            class: authTab === "entrar" ? "active" : "",
            text: "Entrar",
            onclick: () => { authTab = "entrar"; renderAuth(); }
        }),
        h("button", {
            type: "button",
            class: authTab === "criar" ? "active" : "",
            text: "Criar conta",
            onclick: () => { authTab = "criar"; renderAuth(); }
        })
    );

    body.append(
        h("p", {
            class: "track-intro",
            text: "Com a sua conta, seus dados, favoritos, sacola e pedidos ficam salvos para a próxima compra."
        }),
        tabs
    );

    const feedback = h("div", {});

    if (authTab === "entrar") {
        const form = h("form", { class: "co-form" });

        form.innerHTML = `
            <label class="fld">E-mail
                <input id="ac-email" type="email" required autocomplete="username">
            </label>
            <label class="fld">Senha
                <input id="ac-senha" type="password" required autocomplete="current-password">
            </label>
            <button type="submit" class="btn-primary btn-block">Entrar</button>
            <button type="button" id="ac-esqueci" class="acc-link">Esqueci minha senha</button>
        `;

        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            feedback.innerHTML = "";

            const { error } = await supabase.auth.signInWithPassword({
                email: $("#ac-email", form).value.trim(),
                password: $("#ac-senha", form).value
            });

            if (error) {
                feedback.append(message("E-mail ou senha incorretos."));
            }
        });

        $("#ac-esqueci", form).addEventListener("click", async () => {
            feedback.innerHTML = "";

            const email = $("#ac-email", form).value.trim();

            if (!email) {
                feedback.append(message("Digite seu e-mail acima e clique de novo."));
                return;
            }

            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: location.origin + location.pathname
            });

            feedback.append(
                error
                    ? message("Não foi possível enviar o e-mail agora. Tente de novo em instantes.")
                    : message("Enviamos um link para você criar uma nova senha. Confira seu e-mail.", true)
            );
        });

        body.append(form, feedback);
        return;
    }

    const form = h("form", { class: "co-form" });

    form.innerHTML = `
        <label class="fld">Nome completo
            <input id="ac-nome" required autocomplete="name">
        </label>
        <label class="fld">WhatsApp / telefone
            <input id="ac-tel" type="tel" required autocomplete="tel">
        </label>
        <label class="fld">E-mail
            <input id="ac-email" type="email" required autocomplete="email">
        </label>
        <label class="fld">Crie uma senha (mínimo 6 caracteres)
            <input id="ac-senha" type="password" minlength="6" required autocomplete="new-password">
        </label>
        <button type="submit" class="btn-primary btn-block">Criar minha conta</button>
    `;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        feedback.innerHTML = "";

        const { data, error } = await supabase.auth.signUp({
            email: $("#ac-email", form).value.trim(),
            password: $("#ac-senha", form).value,
            options: {
                data: {
                    nome: $("#ac-nome", form).value.trim(),
                    telefone: $("#ac-tel", form).value.trim()
                }
            }
        });

        if (error) {
            const already = /registered|already/i.test(error.message || "");

            feedback.append(
                message(already
                    ? "Já existe uma conta com esse e-mail. Use a aba Entrar."
                    : "Não foi possível criar a conta. Confira os dados e tente de novo.")
            );
            return;
        }

        if (!data.session) {
            feedback.append(
                message("Enviamos um link de confirmação para o seu e-mail. Clique nele e depois entre aqui.", true)
            );
        }
    });

    body.append(form, feedback);
}

async function renderAccount() {
    view = "account";

    const { body, title } = getPanel();

    title.textContent = "Minha conta";
    body.innerHTML = "";

    if (!session) {
        renderAuth();
        return;
    }

    if (!profile) await loadProfile();

    const address = profile.endereco || {};
    const firstName = (profile.nome || "").split(" ")[0] || "";

    body.append(
        h(
            "div",
            { class: "acc-hello" },
            h("h3", { text: firstName ? `Olá, ${firstName}!` : "Olá!" }),
            h("small", { text: session.user.email })
        )
    );

    // ----- Meus dados -----
    const form = h("form", { class: "co-form" });

    form.innerHTML = `
        <h3>Meus dados</h3>
        <label class="fld">Nome completo
            <input id="ac-nome" autocomplete="name">
        </label>
        <label class="fld">WhatsApp / telefone
            <input id="ac-tel" type="tel" autocomplete="tel">
        </label>
        <div class="fld-row">
            <label class="fld">CEP
                <input id="ac-cep" inputmode="numeric" maxlength="9" autocomplete="postal-code">
            </label>
            <label class="fld">Número
                <input id="ac-numero">
            </label>
        </div>
        <label class="fld">Rua
            <input id="ac-rua" autocomplete="address-line1">
        </label>
        <div class="fld-row">
            <label class="fld">Complemento
                <input id="ac-comp">
            </label>
            <label class="fld">Bairro
                <input id="ac-bairro">
            </label>
        </div>
        <div class="fld-row fld-row-city">
            <label class="fld">Cidade
                <input id="ac-cidade">
            </label>
            <label class="fld">UF
                <input id="ac-uf" maxlength="2">
            </label>
        </div>
        <button type="submit" class="btn-primary btn-block">Salvar meus dados</button>
    `;

    const set = (id, value) => { $(id, form).value = value || ""; };

    set("#ac-nome", profile.nome);
    set("#ac-tel", profile.telefone);
    set("#ac-cep", address.cep);
    set("#ac-numero", address.numero);
    set("#ac-rua", address.rua);
    set("#ac-comp", address.complemento);
    set("#ac-bairro", address.bairro);
    set("#ac-cidade", address.cidade);
    set("#ac-uf", address.uf);

    const feedback = h("div", {});

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        profile.nome = $("#ac-nome", form).value.trim();
        profile.telefone = $("#ac-tel", form).value.trim();
        profile.endereco = {
            cep: $("#ac-cep", form).value.trim(),
            numero: $("#ac-numero", form).value.trim(),
            rua: $("#ac-rua", form).value.trim(),
            complemento: $("#ac-comp", form).value.trim(),
            bairro: $("#ac-bairro", form).value.trim(),
            cidade: $("#ac-cidade", form).value.trim(),
            uf: $("#ac-uf", form).value.trim().toUpperCase()
        };

        feedback.innerHTML = "";

        await pushState();
        savePerfilLocal();

        feedback.append(message("Dados salvos! Eles já aparecem prontos no seu próximo pedido.", true));
    });

    body.append(form, feedback);

    // ----- Meus pedidos -----
    const orders = h("div", { class: "acc-orders" }, h("h3", { text: "Meus pedidos" }));

    body.append(orders);

    const { data: list, error } = await supabase
        .from("pedidos")
        .select("numero,criado_em,total,status,cliente_email")
        .eq("user_id", session.user.id)
        .order("criado_em", { ascending: false });

    if (error || !list || list.length === 0) {
        orders.append(h("p", { class: "track-intro", text: "Você ainda não fez pedidos por esta conta." }));
    } else {
        list.forEach(order => {
            orders.append(
                h(
                    "div",
                    { class: "acc-order" },
                    h(
                        "div",
                        {},
                        h("strong", { text: `#${order.numero}` }),
                        h("small", { text: formatDate(order.criado_em) })
                    ),
                    h("span", { text: money(order.total) }),
                    h("span", { class: "acc-status", text: STATUS[order.status] || order.status }),
                    h("button", {
                        class: "btn-outline btn-small",
                        type: "button",
                        text: "Acompanhar",
                        onclick: () => {
                            closePanel(getPanel().overlay);
                            document.dispatchEvent(
                                new CustomEvent("mellya:rastrear", {
                                    detail: { numero: order.numero, email: order.cliente_email }
                                })
                            );
                        }
                    })
                )
            );
        });
    }

    // ----- Meus cupons -----
    const couponsBox = h("div", { class: "acc-orders" }, h("h3", { text: "Meus cupons" }));

    body.append(couponsBox);

    const { data: myCoupons } = await supabase.rpc("meus_cupons");

    if (!Array.isArray(myCoupons) || myCoupons.length === 0) {
        couponsBox.append(
            h("p", {
                class: "track-intro",
                text: "Quando você ganhar um cupom (por exemplo, avaliando uma peça), ele aparece aqui."
            })
        );
    } else {
        myCoupons.forEach(coupon => {
            const use = h("button", {
                class: "btn-outline btn-small",
                type: "button",
                text: "Usar no pagamento"
            });

            use.addEventListener("click", () => {
                saveText("mellya_cupom", coupon.codigo);
                use.textContent = "Guardado ✓ (aplica no pagamento)";
                use.disabled = true;
            });

            couponsBox.append(
                h(
                    "div",
                    { class: "acc-coupon" },
                    h("strong", { text: coupon.titulo }),
                    coupon.descricao ? h("p", { text: coupon.descricao }) : null,
                    h("code", { text: coupon.codigo }),
                    coupon.validade
                        ? h("small", { text: `Vale até ${new Date(coupon.validade + "T12:00:00").toLocaleDateString("pt-BR")}` })
                        : null,
                    use
                )
            );
        });
    }

    body.append(
        h("button", {
            class: "acc-link acc-logout",
            type: "button",
            text: "Sair da conta",
            onclick: async () => {
                await supabase.auth.signOut();
            }
        })
    );
}

function renderRecovery() {
    view = "recovery";

    const { body, title } = getPanel();

    title.textContent = "Nova senha";
    body.innerHTML = "";

    const form = h("form", { class: "co-form" });

    form.innerHTML = `
        <p class="track-intro">Escolha uma nova senha para a sua conta.</p>
        <label class="fld">Nova senha (mínimo 6 caracteres)
            <input id="ac-nova" type="password" minlength="6" required autocomplete="new-password">
        </label>
        <button type="submit" class="btn-primary btn-block">Salvar nova senha</button>
    `;

    const feedback = h("div", {});

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        feedback.innerHTML = "";

        const { error } = await supabase.auth.updateUser({
            password: $("#ac-nova", form).value
        });

        if (error) {
            feedback.append(message("Não foi possível trocar a senha. Peça um novo link e tente de novo."));
            return;
        }

        feedback.append(message("Senha alterada com sucesso!", true));

        setTimeout(() => renderAccount(), 1200);
    });

    body.append(form, feedback);
}

function refreshPanel() {
    if (!panel || panel.overlay.hidden) return;

    if (view === "recovery") return;

    if (session) renderAccount();
    else renderAuth();
}

// ==========================================
// EVENTOS
// ==========================================
supabase.auth.onAuthStateChange((event, newSession) => {
    session = newSession;

    // (adiado para não travar o Supabase dentro do aviso)
    setTimeout(async () => {
        if (event === "PASSWORD_RECOVERY") {
            openPanel(getPanel());
            renderRecovery();
            return;
        }

        if (newSession) {
            await loadProfile();
        } else if (event === "SIGNED_OUT") {
            profile = null;
            mergedOnce = false;

            try {
                localStorage.removeItem(PERFIL_KEY);
                localStorage.removeItem(FAV_KEY);
                localStorage.removeItem(CART_KEY);
            } catch {
                // ignora
            }

            document.dispatchEvent(new CustomEvent("favoritos:mudou"));
            document.dispatchEvent(new CustomEvent("sacola:recarregar"));
        }

        refreshPanel();
    }, 0);
});

document.addEventListener("mellya:acao", async (event) => {
    if (event.detail?.acao !== "abrir-conta") return;

    const { data } = await supabase.auth.getSession();

    session = data.session;

    openPanel(getPanel());

    if (session) renderAccount();
    else renderAuth();
});
