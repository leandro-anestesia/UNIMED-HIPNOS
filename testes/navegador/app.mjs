/**
 * O que toda suíte de navegador precisa: abrir o app já logado.
 *
 * O acesso é por PIN, e o banco de cada suíte começa vazio — então a primeira
 * tela é a de criar o mestre. Quem já rodou antes cai na entrada normal.
 */
import { chromium, devices } from "/opt/node22/lib/node_modules/playwright/index.mjs";

export const BASE = `http://localhost:${process.env.PORTA || 3140}`;
export const PIN = "111111";

export async function abrir({ aparelho = "iPhone 15", aoErrar } = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    ...devices[aparelho],
    baseURL: BASE,
    // Sem isto o Chromium recusa downloads e o evento nunca chega:
    // a suíte `exportar` precisa dele para ver o .xlsx sair.
    acceptDownloads: true,
  });
  const p = await ctx.newPage();
  if (aoErrar) p.on("pageerror", (e) => aoErrar(String(e)));

  const digitar = async (pin) => {
    for (const d of pin) await p.getByRole("button", { name: new RegExp(`^${d}$`) }).click();
  };

  await p.goto("/entrar", { waitUntil: "networkidle" });
  await p.waitForTimeout(1200);
  if (await p.getByText(/Primeiro acesso/).count()) {
    await p.locator('input[placeholder="NOME COMPLETO"]').fill("LEANDRO MARQUES CORREA");
    await digitar(PIN);
    await p.waitForTimeout(400);
    await digitar(PIN);
  } else {
    await p.locator('input[autocomplete="username"]').fill("admin.admin");
    await digitar(PIN);
  }
  await p.waitForURL((u) => new URL(u).pathname === "/", { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2200);
  return { browser, ctx, p };
}

/** Escolhe o local na folha que substituiu o <select>. */
export async function escolherLocal(p, nome) {
  await p.locator("button.inicio-local").click();
  await p.waitForTimeout(500);
  await p.getByRole("option", { name: nome, exact: true }).first().click();
  await p.waitForTimeout(700);
}

/** Abre o formulário manual, com o local já escolhido. */
export async function abrirManual(p, local = "HOSPITAL RENASCENÇA") {
  await escolherLocal(p, local);
  await p.getByRole("button", { name: /^Manual$/ }).click();
  await p.waitForTimeout(1600);
}

/** Os campos do formulário não têm placeholder nem aria-label em todo app:
 *  quem os identifica é o rótulo ao lado. */
export async function preencher(p, rotulo, valor) {
  const porPlaceholder = p.locator(`input[placeholder="${rotulo}"]`);
  if (await porPlaceholder.count()) return porPlaceholder.first().fill(valor);

  const i = await p.evaluate((alvo) => {
    const rotuloDe = (el) => {
      let n = el;
      while (n && n !== document.body) {
        const r = [...n.children].find(
          (c) => c !== el && /^(SPAN|LABEL)$/.test(c.tagName) && (c.textContent || "").trim()
        );
        if (r) return r.textContent.trim();
        n = n.parentElement;
      }
      return "";
    };
    return [...document.querySelectorAll("input:not([type=checkbox]):not([type=file])")].findIndex((x) =>
      rotuloDe(x).startsWith(alvo)
    );
  }, rotulo);
  if (i < 0) throw new Error(`campo não encontrado pelo rótulo: ${rotulo}`);
  return p.locator("input:not([type=checkbox]):not([type=file])").nth(i).fill(valor);
}

export const quantosRegistros = async (p) =>
  (await p.request.get("/api/entries").then((r) => r.json())).length;
