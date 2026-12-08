import { supabase } from "./supabase.js";

// ELEMENTOS DO PAINEL
const adminLayout = document.querySelector(".admin-layout");
const pageTitle = document.getElementById("page-title");

// ESTILO DA TELA DE LOGIN
const loginStyle = document.createElement("style");

loginStyle.textContent = `
  .login-screen {
    min-height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 20px;
    background: #F4EEE5;
    font-family: Montserrat, sans-serif;
  }

  .login-card {
    width: 100%;
    max-width: 420px;
    background: white;
    padding: 38px 30px;
    border-radius: 12px;
    box-shadow: 0 10px 40px rgba(53,12,13,.08);
    text-align: center;
  }

  .login-card h1 {
    color: #350C0D;
    font-family: "Cormorant Garamond", serif;
    font-size: 43px;
    margin-bottom: 5px;
  }

  .login-card p {
    color: #8B7C79;
    font-size: 12px;
    margin-bottom: 25px;
  }

  .login-card label {
    display: block;
    text-align: left;
    font-size: 12px;
    color: #350C0D;
    margin: 15px 0 7px;
  }

  .login-card input {
    width: 100%;
    padding: 13px;
    border: 1px solid #EEE7E1;
    border-radius: 6px;
    outline: none;
  }

  .login-card input:focus {
    border-color: #C6A15B;
  }

  .login-card button {
    width: 100%;
    padding: 14px;
    margin-top: 23px;
    background: #350C0D;
    color: white;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
  }

  .login-message {
    color: #A52A2A;
    font-size: 12px;
    margin-top: 15px;
    line-height: 1.5;
  }

  .logout-button {
    background: #350C0D;
    color: white;
    border: 0;
    padding: 10px 14px;
    border-radius: 5px;
    cursor: pointer;
    font-size: 11px;
  }

  @media(max-width: 500px) {
    .login-card {
      padding: 30px 22px;
    }
  }
`;

document.head.appendChild(loginStyle);

// CRIAR TELA DE LOGIN
const loginScreen = document.createElement("section");

loginScreen.className = "login-screen";

loginScreen.innerHTML = `
  <div class="login-card">
    <h1>Mellya</h1>
    <p>ELEGANCE AND STYLE</p>

    <form id="login-form">
      <label for="login-email">E-mail</label>
      <input
        type="email"
        id="login-email"
        placeholder="Seu e-mail"
        autocomplete="username"
        required
      >

      <label for="login-password">Senha</label>
      <input
        type="password"
        id="login-password"
        placeholder="Sua senha"
        autocomplete="current-password"
        required
      >

      <button type="submit" id="login-button">
        Entrar no painel
      </button>

      <div class="login-message" id="login-message"></div>
    </form>
  </div>
`;

document.body.appendChild(loginScreen);

// ESCONDER PAINEL ATÉ CONFIRMAR O LOGIN
adminLayout.style.display = "none";

// LOGIN
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = document.getElementById("login-button");

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  loginButton.disabled = true;
  loginButton.textContent = "Entrando...";
  loginMessage.textContent = "";

  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    loginMessage.textContent =
      "Não foi possível entrar. Confira seu e-mail e sua senha.";

    loginButton.disabled = false;
    loginButton.textContent = "Entrar no painel";
  }
});

// BOTÃO DE SAIR
function createLogoutButton() {
  if (document.getElementById("logout-button")) return;

  const profile = document.querySelector(".admin-profile");

  if (!profile) return;

  const button = document.createElement("button");

  button.id = "logout-button";
  button.className = "logout-button";
  button.textContent = "Sair";

  button.addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("Não foi possível sair da conta.");
    }
  });

  profile.appendChild(button);
}

// CONTROLAR ACESSO AO PAINEL
function showPanel() {
  loginScreen.style.display = "none";
  adminLayout.style.display = "flex";
  createLogoutButton();
}

let loginNotice = "";
let checkedUser = null;

function showLogin() {
  checkedUser = null;
  adminLayout.style.display = "none";
  loginScreen.style.display = "flex";
  loginForm.reset();
  loginMessage.textContent = loginNotice;
  loginNotice = "";
  loginButton.disabled = false;
  loginButton.textContent = "Entrar no painel";
}

// VERIFICAR SESSÃO E SE A CONTA É DE ADMINISTRADORA
async function handleSession(session) {
  if (!session) {
    showLogin();
    return;
  }

  // Já conferida: não repete
  if (checkedUser === session.user.id) return;

  const { data, error } = await supabase.rpc("is_admin");

  if (error) {
    loginNotice =
      "Não foi possível verificar seu acesso. Rode o arquivo supabase-parte2.sql no Supabase.";
    await supabase.auth.signOut();
    return;
  }

  if (data !== true) {
    loginNotice = "Esta conta não tem acesso ao painel da loja.";
    await supabase.auth.signOut();
    return;
  }

  checkedUser = session.user.id;
  showPanel();
}

async function initializeAuth() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    loginMessage.textContent =
      "Não foi possível verificar seu acesso. Atualize a página.";
    return;
  }

  await handleSession(data.session);

  supabase.auth.onAuthStateChange((event, session) => {
    // adiado para não travar o Supabase dentro do aviso
    setTimeout(() => handleSession(session), 0);
  });
}

initializeAuth();

// NAVEGAÇÃO DO PAINEL
const menuButtons = document.querySelectorAll(".menu-item");
const pages = document.querySelectorAll(".page");

const pageNames = {
  inicio: "Visão geral",
  produtos: "Produtos",
  categorias: "Categorias",
  pedidos: "Pedidos",
  clientes: "Clientes",
  mensagens: "Mensagens",
  avaliacoes: "Avaliações",
  editor: "Personalizar loja",
  celular: "Ver e editar no celular",
  menu: "Menu e botões",
  blocos: "Blocos e mídias",
  cupons: "Cupons e ofertas",
  configuracoes: "Configurações",
  diagnostico: "Testar frete e pagamento"
};

function openPage(pageId) {
  pages.forEach(page => {
    page.classList.toggle("active", page.id === pageId);
  });

  menuButtons.forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  pageTitle.textContent = pageNames[pageId] || "Painel";

  window.scrollTo({ top: 0 });
}

menuButtons.forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

// ATALHOS DA TELA INICIAL
document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.go);
  });
});

// ==========================================
// MÓDULOS DO PAINEL (produtos, pedidos, mensagens, personalização...)
// ==========================================
const moduleErrors = [];

for (const file of ["./produtos-admin.js", "./admin-loja.js", "./admin-extra.js"]) {
  try {
    await import(file);
  } catch (error) {
    console.error("Erro ao carregar", file, error);
    moduleErrors.push(file.replace("./", ""));
  }
}

if (moduleErrors.length > 0) {
  const banner = document.createElement("div");

  banner.style.cssText =
    "position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:12px 18px;background:#A52A2A;" +
    "color:#fff;font:12px/1.6 Montserrat,sans-serif;text-align:center";
  banner.textContent =
    "Alguns arquivos não carregaram: " + moduleErrors.join(", ") +
    ". Confira se estão na mesma pasta do script.js e aperte F12 para ver o erro.";

  document.body.appendChild(banner);
}

document.getElementById("admin-load-error")?.remove();
window.__adminOk = true;
