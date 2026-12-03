/**
 * A tabela de valores da Vision.
 *
 * Preço errado não estoura: ele passa, vai para a planilha e só aparece no
 * fechamento. Por isso os quatro ficam fixados aqui, um a um — mudar qualquer
 * um deles tem de ser uma decisão, não um descuido.
 */
import {
  VALORES_DO_FACO,
  VALOR_DA_BLEFARO_SIMPLES,
  VALOR_DA_BLEFARO_COMPLETA,
  valorDaVision,
} from "../../lib/vision.js";
import { ok, fim } from "../ok.mjs";

// ── Os quatro preços do FACO ─────────────────────────────────────────────
const porNome = Object.fromEntries(VALORES_DO_FACO.map((c) => [c.nome, c.valor]));
for (const [nome, esperado] of [
  ["UNIMED", 280],
  ["POUPE SAÚDE", 300],
  ["DOCTOR PRIME", 300],
  ["PARTICULAR", 400],
]) ok(`FACO ${nome} = ${esperado}`, porNome[nome] === esperado, String(porNome[nome]));

ok("são quatro convênios na tabela", VALORES_DO_FACO.length === 4, String(VALORES_DO_FACO.length));

// ── Pelo caminho que o app usa de verdade ────────────────────────────────
//
// O valor sai do convênio REAL escrito no mapa, e não do "PARTICULAR" que o
// registro acaba recebendo: na Vision tudo vira particular, e é o convênio de
// origem que explica o preço.
const faco = "FACO + LIO OD";
ok("mapa escrito PARTICULAR → 400", valorDaVision(faco, "PARTICULAR") === 400, String(valorDaVision(faco, "PARTICULAR")));
ok("mapa escrito UNIMED → 280", valorDaVision(faco, "UNIMED") === 280, String(valorDaVision(faco, "UNIMED")));
ok("mapa escrito POUPE SAUDE → 300", valorDaVision(faco, "POUPE SAUDE") === 300, String(valorDaVision(faco, "POUPE SAUDE")));
ok("mapa escrito DOCTOR PRIME → 300", valorDaVision(faco, "DOCTOR PRIME") === 300, String(valorDaVision(faco, "DOCTOR PRIME")));

// Convênio fora da tabela fica SEM valor, para alguém preencher à mão —
// chutar um preço seria pior do que deixar em branco.
ok("convênio fora da tabela fica sem valor", valorDaVision(faco, "SULAMÉRICA") === "", JSON.stringify(valorDaVision(faco, "SULAMÉRICA")));
ok("sem convênio, idem", valorDaVision(faco, "") === "", JSON.stringify(valorDaVision(faco, "")));

// ── A blefaroplastia não segue a tabela: tem preço próprio ───────────────
ok("blefaro simples = 1200", VALOR_DA_BLEFARO_SIMPLES === 1200, String(VALOR_DA_BLEFARO_SIMPLES));
ok("blefaro completa = 1500", VALOR_DA_BLEFARO_COMPLETA === 1500, String(VALOR_DA_BLEFARO_COMPLETA));
ok("e não depende do convênio",
  valorDaVision("BLEFAROPLASTIA", "PARTICULAR") === valorDaVision("BLEFAROPLASTIA", "UNIMED"),
  `${valorDaVision("BLEFAROPLASTIA", "PARTICULAR")} vs ${valorDaVision("BLEFAROPLASTIA", "UNIMED")}`);

fim();
