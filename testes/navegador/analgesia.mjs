/**
 * "Realizou Analgesia?" — a pergunta que o parto no principal abre, e a
 * assistência que o "Sim" passa a exigir. Mais o aceite da guia complementar.
 *
 * O que importa provar, em ordem de consequência: que o Salvar é BARRADO.
 * Pintar a caixa de vermelho não cobra hora nenhuma.
 */
import { abrir, abrirManual, preencher, quantosRegistros } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const { browser, p } = await abrir({ aoErrar: (e) => ok("erro de página", false, e) });

const caixa = () => p.getByText(/^Realizou Analgesia\?/);
// A classe importa: o formulário JÁ tem botões "Sim" e "Não" (Executado e PC
// Executado), e procurar pelo texto pegaria o errado.
const botaoSim = () => p.locator("button.analgesia-botao", { hasText: /^Sim$/ });
const botaoNao = () => p.locator("button.analgesia-botao", { hasText: /^Não$/ });
const salvar = () => p.getByRole("button", { name: /Adicionar ao controle|Salvar alterações/ });
const linha = () => p.locator('input[placeholder="Código e descrição do procedimento"]');

async function escrever(texto) {
  if ((await linha().count()) === 0) {
    await p.getByRole("button", { name: /Acrescentar procedimento/ }).click();
    await p.waitForTimeout(600);
  }
  await linha().first().fill(texto);
  await p.waitForTimeout(700);
}
// SULAMÉRICA e não Unimed: a Unimed tem a regra do dígito do nº da guia, que
// barraria antes e por outro motivo.
async function oResto(paciente) {
  await preencher(p, "Paciente", paciente);
  await preencher(p, "Convênio", "SULAMÉRICA");
  await preencher(p, "Anestesiologista que fez o procedimento", "JULIANA CRUZERA");
  await p.waitForTimeout(400);
}

await abrirManual(p);

await escrever("FACO + LIO OE CLAREON T3");
ok("sem parto, a pergunta não aparece", (await caixa().count()) === 0);

for (const termo of ["CESARIANA", "CESÁREA", "31309127 - PARTO (VIA VAGINAL)", "PARTO NORMAL"]) {
  await escrever(termo);
  ok(`"${termo}" abre a pergunta`, (await caixa().count()) === 1);
}

await escrever("ASSISTENCIA AO TRABALHO DE PARTO");
ok("a própria assistência não abre a pergunta", (await caixa().count()) === 0);

await escrever("31309135 - PARTO CESARIANO");
ok("tem os dois botões", (await botaoSim().count()) === 1 && (await botaoNao().count()) === 1);
const alvo = await botaoSim().boundingBox();
ok("  com 44px de alvo", alvo && alvo.height >= 44, `${Math.round((alvo || {}).height || 0)}px`);
ok("  nenhum aceso antes de responder", (await p.locator("button.analgesia-botao.aceso").count()) === 0);
ok("  e o título leva asterisco", (await p.getByText(/Realizou Analgesia\? \*/).count()) === 1);

// ── Sem responder, o registro NÃO sai ────────────────────────────────────
await oResto("FULANA DE TAL");
{
  const antes = await quantosRegistros(p);
  await salvar().click();
  await p.waitForTimeout(2500);
  ok("sem responder, o Salvar é barrado", (await quantosRegistros(p)) === antes, `${antes} → ${await quantosRegistros(p)}`);
  ok("  e o motivo é a pergunta", (await p.getByText(/Responda se houve analgesia/i).count()) >= 1);
  ok("  e a caixa fica vermelha", (await p.locator(".pergunta-analgesia.falta").count()) === 1);
}

// ── "Não" responde, e o registro sai ─────────────────────────────────────
{
  await preencher(p, "Paciente", "BETA DE SOUZA");
  await botaoNao().click();
  await p.waitForTimeout(500);
  ok('"Não" fica aceso', (await botaoNao().getAttribute("class")).includes("aceso"));
  const antes = await quantosRegistros(p);
  await salvar().click();
  await p.waitForTimeout(3000);
  ok('respondido "Não", o registro salva', (await quantosRegistros(p)) === antes + 1, `${antes} → ${await quantosRegistros(p)}`);
}

// ── "Sim" sem a assistência barra; marcada, destrava ─────────────────────
await abrirManual(p);
await escrever("31309135 - PARTO CESARIANO");
await oResto("GAMA DE TAL");
await botaoSim().click();
await p.waitForTimeout(500);
ok('"Sim" fica aceso', (await botaoSim().getAttribute("class")).includes("aceso"));
ok("  e o recado aparece na hora", (await p.getByText(/Marque .*Assistência ao trabalho de parto/i).count()) >= 1);
{
  const antes = await quantosRegistros(p);
  await salvar().click();
  await p.waitForTimeout(2500);
  ok("o Salvar é barrado", (await quantosRegistros(p)) === antes, `${antes} → ${await quantosRegistros(p)}`);
  ok("  e o motivo aparece", (await p.getByText(/Houve analgesia/i).count()) >= 1);

  const assistencia = p.locator("label", { hasText: /Assistência ao trabalho de parto/ }).locator('input[type="checkbox"]');
  await assistencia.first().check();
  await p.waitForTimeout(800);
  ok("marcada, a caixa sai do vermelho", (await p.locator(".pergunta-analgesia.falta").count()) === 0);

  // ── O aceite da guia complementar ──────────────────────────────────────
  ok("com complementar, o Salvar fica desabilitado", await salvar().isDisabled());
  ok("  e o aviso não pisca mais", (await p.getByText(/NÃO ESQUEÇA DE PREENCHER/).count()) === 0);
  const aceite = p.locator("label", { hasText: /Confirmo que preenchi a Guia Complementar/ }).locator('input[type="checkbox"]');
  ok("  e o aceite existe", (await aceite.count()) === 1);
  await aceite.first().check();
  await p.waitForTimeout(500);
  ok("  aceito, o Salvar libera", !(await salvar().isDisabled()));

  await salvar().click();
  await p.waitForTimeout(3000);
  ok("e o registro salva", (await quantosRegistros(p)) === antes + 1, `${antes} → ${await quantosRegistros(p)}`);
  const todos = await p.request.get("/api/entries").then((r) => r.json());
  const gravado = todos.find((e) => e.paciente === "GAMA DE TAL");
  ok("  com a assistência gravada",
    !!gravado && (gravado.procedimentoComplementar || []).some((c) => c.startsWith("31309038")),
    JSON.stringify(gravado && gravado.procedimentoComplementar));
}

// ── Tirar o parto tira a pergunta E a trava ──────────────────────────────
await abrirManual(p);
await escrever("CESARIANA");
await oResto("DELTA DE TAL");
await botaoSim().click();
await p.waitForTimeout(400);
await escrever("HERNIORRAFIA INGUINAL");
ok("saiu o parto, a pergunta sai", (await caixa().count()) === 0);
{
  const antes = await quantosRegistros(p);
  await salvar().click();
  await p.waitForTimeout(3000);
  ok('  e o "Sim" esquecido não prende o registro', (await quantosRegistros(p)) === antes + 1, `${antes} → ${await quantosRegistros(p)}`);
}

// ── No particular, a pergunta não aparece ────────────────────────────────
// Lá o bloco de complementar está escondido: perguntar seria pedir resposta
// cuja única consequência não existe, e um "Sim" travaria o Salvar sem campo
// nenhum para destravá-lo.
await abrirManual(p);
await escrever("31309135 - PARTO CESARIANO");
await preencher(p, "Paciente", "EPSILON DE TAL");
await preencher(p, "Anestesiologista que fez o procedimento", "JULIANA CRUZERA");
await preencher(p, "Convênio", "PARTICULAR");
await p.waitForTimeout(900);
ok("no particular a pergunta não aparece", (await caixa().count()) === 0);
await preencher(p, "Convênio", "SULAMÉRICA");
await p.waitForTimeout(900);
ok("trocando para convênio, a pergunta volta", (await caixa().count()) === 1);

await browser.close();
fim();
