/**
 * O aceite da Guia Complementar é GRAVADO.
 *
 * O defeito que isto fixa: lançar um paciente com complementar, confirmar a
 * guia, e ao reabrir o registro para corrigir qualquer coisa o app pedia a
 * confirmação de novo. A guia não tinha mudado; o app é que não lembrava.
 *
 * E o contrário também tem de valer: MUDOU a lista, pergunta de novo — senão
 * a confirmação de ontem passaria a cobrir uma guia que ninguém preencheu.
 */
import { abrir, abrirManual, preencher, quantosRegistros } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const { browser, p } = await abrir({ aoErrar: (e) => ok("erro de página", false, e) });

const salvar = () => p.getByRole("button", { name: /Adicionar ao controle|Salvar alterações/ });
const caixaDoAceite = () =>
  p.locator("label", { hasText: /Confirmo que preenchi a Guia Complementar/ }).locator('input[type="checkbox"]');
const jaConfirmada = () => p.getByText(/Guia Complementar já confirmada/);
const linha = () => p.locator('input[placeholder="Código e descrição do procedimento"]');
const complementar = (nome) =>
  p.locator("label", { hasText: nome }).locator('input[type="checkbox"]');

/**
 * O lápis mora dentro do cartão ABERTO: primeiro toca-se no cartão.
 *
 * O toque ALTERNA. Se o cartão já estiver aberto de uma vez anterior, o
 * primeiro toque o fecha — por isso tenta-se duas vezes, em vez de supor o
 * estado em que a tela ficou.
 */
async function editarRegistro(nome) {
  await p.locator("nav button").filter({ hasText: "Procedimentos" }).click();
  await p.waitForTimeout(1800);
  const lapis = p.getByRole("button", { name: "Editar registro" });
  for (let tentativa = 0; tentativa < 2 && (await lapis.count()) === 0; tentativa++) {
    await p.getByText(nome, { exact: true }).first().click();
    await p.waitForTimeout(900);
  }
  if ((await lapis.count()) === 0) throw new Error(`cartão de "${nome}" não abriu`);
  await lapis.first().click();
  await p.waitForTimeout(1600);
}

async function escrever(texto) {
  if ((await linha().count()) === 0) {
    await p.getByRole("button", { name: /Acrescentar procedimento/ }).click();
    await p.waitForTimeout(600);
  }
  await linha().first().fill(texto);
  await p.waitForTimeout(700);
}

// ── Lançar com complementar e confirmar a guia ───────────────────────────
await abrirManual(p);
await escrever("HERNIORRAFIA INGUINAL");
await preencher(p, "Paciente", "FULANA DE TAL");
await preencher(p, "Convênio", "SULAMÉRICA");
await preencher(p, "Anestesiologista que fez o procedimento", "JULIANA CRUZERA");
await complementar(/Bloqueio anestésico de plexo/).first().check();
await p.waitForTimeout(700);

ok("com complementar, o aceite é pedido", (await caixaDoAceite().count()) === 1);
ok("  e o Salvar fica travado", await salvar().isDisabled());
await caixaDoAceite().first().check();
await p.waitForTimeout(400);
ok("  marcado, o Salvar libera", !(await salvar().isDisabled()));

const antes = await quantosRegistros(p);
await salvar().click();
await p.waitForTimeout(3000);
ok("o registro salva", (await quantosRegistros(p)) === antes + 1, `${antes} → ${await quantosRegistros(p)}`);

// A assinatura ficou gravada no registro — é o que faz a confirmação durar.
const gravado = (await p.request.get("/api/entries").then((r) => r.json())).find((e) => e.paciente === "FULANA DE TAL");
ok("  e a confirmação fica GRAVADA no registro",
  !!gravado && typeof gravado.guiaComplementarAceita === "string" && gravado.guiaComplementarAceita.includes("31602339"),
  JSON.stringify(gravado && gravado.guiaComplementarAceita));

// ── Reabrir para editar: NÃO pede de novo ────────────────────────────────
await editarRegistro("FULANA DE TAL");

ok("reabrindo, o aceite NÃO é pedido de novo", (await caixaDoAceite().count()) === 0);
ok("  e a tela diz que já está confirmada", (await jaConfirmada().count()) === 1);
ok("  e o Salvar não fica travado", !(await salvar().isDisabled()));

// Corrigir um nome e salvar continua funcionando, sem pedir nada.
await preencher(p, "Paciente", "FULANA DE TAL CORRIGIDA");
await p.waitForTimeout(400);
{
  const n = await quantosRegistros(p);
  await salvar().click();
  await p.waitForTimeout(3000);
  ok("  e a correção salva sem pedir confirmação", (await quantosRegistros(p)) === n, `${n} → ${await quantosRegistros(p)}`);
  const depois = (await p.request.get("/api/entries").then((r) => r.json())).find((e) => e.paciente === "FULANA DE TAL CORRIGIDA");
  ok("  com o nome corrigido", !!depois);
}

// ── Mudar a lista: aí SIM pede de novo ───────────────────────────────────
await editarRegistro("FULANA DE TAL CORRIGIDA");
ok("antes de mexer, segue confirmada", (await jaConfirmada().count()) === 1);

await complementar(/Cateterismo de artéria radial/).first().check();
await p.waitForTimeout(800);
ok("acrescentado outro complementar, o aceite volta a ser pedido", (await caixaDoAceite().count()) === 1);
ok("  e o Salvar trava de novo", await salvar().isDisabled());

// Desmarcar o que foi acrescentado devolve a lista de antes — e a
// confirmação gravada volta a cobrir.
await complementar(/Cateterismo de artéria radial/).first().uncheck();
await p.waitForTimeout(800);
ok("desfeita a mudança, a confirmação gravada volta a valer", (await jaConfirmada().count()) === 1);
ok("  e o Salvar destrava", !(await salvar().isDisabled()));

// ── Trocar as HORAS também é outra guia ──────────────────────────────────
await complementar(/Assistência ao trabalho de parto/).first().check();
await p.waitForTimeout(700);
ok("marcada a assistência, pede confirmação", (await caixaDoAceite().count()) === 1);
await caixaDoAceite().first().check();
await p.waitForTimeout(300);
await salvar().click();
await p.waitForTimeout(3000);

await editarRegistro("FULANA DE TAL CORRIGIDA");
ok("salva com a assistência, segue confirmada", (await jaConfirmada().count()) === 1);
const horas = p.locator("select").filter({ hasText: /hora/ }).first();
if (await horas.count()) {
  await horas.selectOption("3");
  await p.waitForTimeout(800);
  ok("trocadas as horas, o aceite volta a ser pedido", (await caixaDoAceite().count()) === 1);
} else {
  ok("trocadas as horas, o aceite volta a ser pedido", false, "seletor de horas não encontrado");
}

await browser.close();
fim();
