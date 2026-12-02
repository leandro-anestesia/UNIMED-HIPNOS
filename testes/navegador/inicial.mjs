/**
 * A tela inicial: cabeçalho, folha de locais, memória do aparelho e os cortes
 * de confirmação.
 */
import { abrir, escolherLocal } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const { browser, p } = await abrir({ aoErrar: (e) => ok(`erro de página`, false, e) });

// ── O cabeçalho ───────────────────────────────────────────────────────────
const texto = await p.locator("body").innerText();
ok("o título é o deste app", /Controle de Cirurgias/.test(texto));
ok("  e não o do app de teste", !/Registro de Cirurgias/.test(texto));
ok("o cabeçalho traz a saudação", /Bom dia|Boa tarde|Boa noite/.test(texto), texto.slice(0, 60));
ok("  com o nome de quem está logado", /Leandro/.test(texto));
ok("  e a data de hoje por extenso",
  new RegExp(`\\b${new Date().getDate()} (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\\b`).test(texto));
ok("e NÃO traz a contagem de registros", !/registros? ·|compartilhado|carregando…/.test(texto), texto.slice(0, 110));

// ── A folha de locais ─────────────────────────────────────────────────────
ok("a folha substituiu o <select>",
  (await p.locator("select").count()) === 0 && (await p.locator("button.inicio-local").count()) === 1);
ok("o ícone do local desenha", (await p.locator("button.inicio-local svg").count()) > 0);
await p.locator("button.inicio-local").click();
await p.waitForTimeout(600);
ok("a folha abre com busca", (await p.locator('input[type="search"]').count()) === 1);
await p.locator('input[type="search"]').fill("renas");
await p.waitForTimeout(500);
const achados = await p.locator('[role="option"]').allTextContents();
ok("  e a busca filtra", achados.length >= 1 && achados.every((t) => /renas/i.test(t)), achados.join(" | "));
await p.getByRole("option", { name: "HOSPITAL RENASCENÇA", exact: true }).first().click();
await p.waitForTimeout(800);
ok("escolhido, o nome aparece no lugar", (await p.getByText("HOSPITAL RENASCENÇA").count()) >= 1);

// ── A barra de abas dentro da tela ───────────────────────────────────────
const barra = await p.evaluate(() => {
  const r = document.querySelector("nav").getBoundingClientRect();
  return { base: Math.round(r.bottom), tela: window.innerHeight };
});
ok("a barra de abas cabe na tela", barra.base <= barra.tela, `${barra.base} de ${barra.tela}`);

// ── "Hoje" ────────────────────────────────────────────────────────────────
ok("o bloco Hoje aparece", (await p.getByText(/^Hoje$/).count()) >= 1);
ok("  e diz que nada foi lançado", (await p.getByText(/não lançou nada hoje/i).count()) === 1);

// ── A memória do aparelho ────────────────────────────────────────────────
await p.reload({ waitUntil: "networkidle" });
await p.waitForTimeout(2300);
ok("recarregando, o local é lembrado", (await p.getByText("HOSPITAL RENASCENÇA").count()) >= 1);
ok("  e não pede confirmação (escolhido agora)", (await p.getByText(/Novo dia\. Ainda está em/).count()) === 0);

// ── Os cortes: 07:00, 13:00, 19:00 ───────────────────────────────────────
//
// Escolha de 48h atrás está antes de qualquer corte, seja qual for a hora em
// que o teste rode — por isso o valor fixo, e não uma hora do dia, que faria
// a suíte passar ou falhar conforme o relógio.
await p.evaluate(() =>
  window.localStorage.setItem("hipnos_local_confirmado_em", String(Date.now() - 48 * 3600 * 1000))
);
await p.reload({ waitUntil: "networkidle" });
await p.waitForTimeout(2300);
ok("escolha velha pede confirmação", (await p.getByText(/Novo dia\. Ainda está em/).count()) === 1);
const fotografar = p.getByRole("button", { name: /Fotografar guia ou etiqueta/ });
ok("  e os lançamentos esperam", await fotografar.isDisabled());
await p.getByRole("button", { name: /^Confirmar$/ }).click();
await p.waitForTimeout(700);
ok("  confirmado, os lançamentos liberam", !(await fotografar.isDisabled()));

// E a confirmação ficou gravada no aparelho, senão ela se perderia ao
// recarregar e a pergunta voltaria em looping.
const gravado = await p.evaluate(() => Number(window.localStorage.getItem("hipnos_local_confirmado_em")));
ok("  e a confirmação fica gravada", Number.isFinite(gravado) && Date.now() - gravado < 60000, String(gravado));

await browser.close();
fim();
