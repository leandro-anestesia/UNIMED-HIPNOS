/**
 * `ultimoCorteDoLocal`: os três cortes do dia — 07:00, 13:00, 19:00.
 *
 * O que interessa provar é a BORDA: um minuto antes do corte o local ainda
 * vale; no minuto do corte, não vale mais. E a madrugada, que é o caso que
 * não se enxerga de cabeça.
 */
import { HORAS_DE_CONFIRMAR_LOCAL, ultimoCorteDoLocal } from "../../lib/locais.js";
import { ok, fim } from "../ok.mjs";


const em = (dia, h, m = 0) => new Date(2026, 10, dia, h, m, 0, 0); // novembro de 2026
const corte = (d) => new Date(ultimoCorteDoLocal(d));
const mostra = (d) => `dia ${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

ok("os cortes são 07, 13 e 19", JSON.stringify(HORAS_DE_CONFIRMAR_LOCAL) === "[7,13,19]", JSON.stringify(HORAS_DE_CONFIRMAR_LOCAL));

// agora → último corte esperado (dia, hora)
for (const [agora, diaEsperado, horaEsperada] of [
  [em(17, 0, 1),  16, 19], // 00:01 — madrugada: o corte é o 19:00 de ONTEM
  [em(17, 3, 30), 16, 19],
  [em(17, 6, 59), 16, 19], // um minuto antes das 07
  [em(17, 7, 0),  17, 7],  // no minuto do corte da manhã
  [em(17, 7, 1),  17, 7],
  [em(17, 12, 59),17, 7],  // um minuto antes das 13
  [em(17, 13, 0), 17, 13], // depois do almoço
  [em(17, 18, 59),17, 13], // um minuto antes das 19
  [em(17, 19, 0), 17, 19], // noite
  [em(17, 23, 59),17, 19],
]) {
  const c = corte(agora);
  const certo = c.getDate() === diaEsperado && c.getHours() === horaEsperada && c.getMinutes() === 0;
  ok(`${mostra(agora)} → corte ${mostra(c)}`, certo, `esperado dia ${diaEsperado} ${horaEsperada}:00`);
}

// ── O que isto significa na prática ──────────────────────────────────────
const pede = (escolhidoEm, agora) => escolhidoEm.getTime() < ultimoCorteDoLocal(agora);

ok("escolhido 08:00, às 12:00 NÃO pede", !pede(em(17, 8), em(17, 12)));
ok("escolhido 08:00, às 13:00 PEDE (passou o corte do almoço)", pede(em(17, 8), em(17, 13)));
ok("escolhido 14:00, às 18:00 NÃO pede", !pede(em(17, 14), em(17, 18)));
ok("escolhido 14:00, às 19:00 PEDE", pede(em(17, 14), em(17, 19)));
ok("escolhido 20:00, às 23:00 NÃO pede", !pede(em(17, 20), em(17, 23)));
ok("escolhido 20:00, à 01:00 da madrugada NÃO pede (plantão atravessa)",
  !pede(em(17, 20), em(18, 1)));
ok("escolhido 20:00, às 07:00 do dia seguinte PEDE", pede(em(17, 20), em(18, 7)));
ok("escolhido 06:00, às 07:00 PEDE", pede(em(17, 6), em(17, 7)));
ok("escolhido agora mesmo nunca pede", !pede(em(17, 13, 30), em(17, 13, 30)));

// ── A virada do mês, que a aritmética de data costuma errar ──────────────
const primeiroDeDez = new Date(2026, 11, 1, 3, 0, 0, 0); // 01/12 às 03:00
const c = corte(primeiroDeDez);
ok("à 01/12 03:00, o corte é 30/11 19:00",
  c.getMonth() === 10 && c.getDate() === 30 && c.getHours() === 19,
  `${c.getDate()}/${c.getMonth() + 1} ${c.getHours()}:00`);

fim();
