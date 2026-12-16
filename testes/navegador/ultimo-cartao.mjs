/**
 * O último paciente da lista não pode ficar debaixo da barra de abas.
 *
 * O defeito: a barra de abas é uma ilha `position: fixed` sobre o conteúdo, e
 * quem dá espaço para ela é o `padding-bottom` da página. Esse padding era
 * montado assim:
 *
 *     `calc(${ALTURA_DA_BARRA + ESPACO[4]}px + env(safe-area-inset-bottom))`
 *
 * `ESPACO[4]` não é 16: é o TEXTO "var(--espaco-4)". Somar número com texto em
 * JavaScript concatena, então o navegador recebia
 * `calc(76var(--espaco-4)px + env(...))` — CSS inválido, descartado inteiro, e
 * a página ficava SEM padding nenhum. O último cartão sumia atrás da barra, e
 * ninguém conseguia abri-lo.
 *
 * Esta suíte não olha pixel de imagem: ela MEDE. O fundo do último cartão tem
 * de ficar acima do topo da barra, e é isso que ela compara.
 */
import { abrir, escolherLocal } from "./app.mjs";
import { ok, fim } from "../ok.mjs";

const erros = [];
const { browser, p } = await abrir({ aoErrar: (e) => erros.push(e) });
await escolherLocal(p, "HOSPITAL RENASCENÇA");

// Pacientes inventados, o bastante para a lista passar da altura da tela.
const quantos = 14;
const criados = await p.evaluate(async (n) => {
  const hoje = new Date().toISOString().slice(0, 10);
  let ok = 0;
  let erro = "";
  for (let i = 0; i < n; i++) {
    const r = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        local: "HOSPITAL RENASCENÇA",
        dataCirurgia: hoje,
        paciente: `PACIENTE DE TESTE ${String(i + 1).padStart(2, "0")}`,
        convenio: "SULAMERICA",
        cirurgiao: "JULIANA CRUZERA",
        anestesista: "LEANDRO MARQUES CORREA",
        procedimentos: ["31602339 - BLOQUEIO ANESTESICO DE PLEXO"],
      }),
    });
    if (r.ok) ok++;
    else if (!erro) erro = `${r.status} ${(await r.text()).slice(0, 200)}`;
  }
  return { ok, erro };
}, quantos);
ok(
  `os ${quantos} pacientes de teste entraram`,
  criados.ok === quantos,
  `${criados.ok} entraram${criados.erro ? ` — o servidor disse: ${criados.erro}` : ""}`
);

await p.reload({ waitUntil: "networkidle" });
await p.waitForTimeout(2500);
await p.locator("nav button").filter({ hasText: "Procedimentos" }).click();
await p.waitForTimeout(2000);

// Rolar até o fim é a situação do defeito: com a página no topo, o último
// cartão nem está na tela e nada parece errado.
await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await p.waitForTimeout(1200);

const medida = await p.evaluate(() => {
  const barra = document.querySelector("nav");
  // Os cartões são os que têm a caixa de "conferido" ou o nome do paciente;
  // pegamos pelo texto que a suíte mesma criou.
  const cartoes = [...document.querySelectorAll("div")].filter((d) =>
    /^PACIENTE DE TESTE \d\d$/.test((d.textContent || "").trim())
  );
  const ultimo = cartoes[cartoes.length - 1];
  if (!barra || !ultimo) return null;
  const b = barra.getBoundingClientRect();
  const u = ultimo.getBoundingClientRect();
  return {
    fundoDoCartao: Math.round(u.bottom),
    topoDaBarra: Math.round(b.top),
    coberto: u.bottom > b.top,
    // O container da página: o app teste o marca com `.app`, o oficial não —
    // daí o segundo seletor. Medir o `body` por engano daria sempre 0 e faria
    // esta conferência acusar defeito que não existe.
    paddingDaPagina: getComputedStyle(
      document.querySelector(".app") || document.querySelector("#__next > div")
    ).paddingBottom,
    alturaDaBarra: Math.round(b.height),
  };
});

ok("achei o último cartão e a barra", medida !== null, JSON.stringify(medida));

// O coração da coisa: o último cartão não pode invadir a barra.
ok(
  "o último paciente não fica debaixo da barra",
  medida && !medida.coberto,
  medida && `fundo do cartão ${medida.fundoDoCartao} vs topo da barra ${medida.topoDaBarra}`
);

// E a causa: sem padding válido, o navegador descarta a regra e sobra 0px.
ok(
  "a página reserva espaço para a barra",
  medida && parseFloat(medida.paddingDaPagina) >= medida.alturaDaBarra,
  medida && `padding ${medida.paddingDaPagina}, barra ${medida.alturaDaBarra}px`
);

ok("nenhum erro de página", erros.length === 0, erros.join(" | "));

await browser.close();
fim();
