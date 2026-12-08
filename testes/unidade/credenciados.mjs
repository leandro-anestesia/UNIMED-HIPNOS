/**
 * Quem é credenciado na Unimed.
 *
 * Esta lista decide duas coisas em silêncio: quem o app carimba sozinho no
 * campo "Anestesiologista Unimed" e quem aparece na lista desse campo. Um nome
 * sobrando ali não estoura nada — o registro sai carimbado com quem não podia
 * assinar, vai para a planilha e só aparece na cobrança. Por isso a lista fica
 * fixada aqui, nome por nome: entrar ou sair dela tem de ser uma decisão.
 */
import { ANESTESIOLOGISTAS_UNIMED, ehDaUnimed } from "../../lib/campos.js";
import { ok, fim } from "../ok.mjs";

// ── A lista, inteira ─────────────────────────────────────────────────────
const CREDENCIADOS = [
  "ANDRE",
  "FRANCISCO",
  "JEFFERSON",
  "LEANDRO",
  "LUCIANO",
  "MARINA",
  "OTAVIO FERREIRA",
  "RODRIGO",
  "ROGERIO",
];

ok(
  `são ${CREDENCIADOS.length} credenciados`,
  ANESTESIOLOGISTAS_UNIMED.length === CREDENCIADOS.length,
  String(ANESTESIOLOGISTAS_UNIMED.length)
);
ok(
  "a lista é exatamente esta",
  JSON.stringify([...ANESTESIOLOGISTAS_UNIMED].sort()) === JSON.stringify([...CREDENCIADOS].sort()),
  ANESTESIOLOGISTAS_UNIMED.join(", ")
);
for (const nome of CREDENCIADOS) {
  ok(`${nome} é credenciado`, ANESTESIOLOGISTAS_UNIMED.includes(nome));
}

// ── Quem NÃO é ───────────────────────────────────────────────────────────
//
// O Heitor estava na lista e não é credenciado. Fica fixado pelo nome, e não
// só pelo tamanho da lista, porque é este o erro que já aconteceu.
for (const nome of ["HEITOR", "HEITOR DE TAL", "HEITOR ALVES PEREIRA"]) {
  ok(`"${nome}" não é da Unimed`, ehDaUnimed(nome) === false, String(ehDaUnimed(nome)));
}
ok("HEITOR não está na lista", !ANESTESIOLOGISTAS_UNIMED.includes("HEITOR"));

// ── A regra de comparação de nomes ───────────────────────────────────────
//
// O primeiro nome tem de ser o mesmo, e os demais pedaços da chave precisam
// aparecer em algum lugar do nome completo.
ok("nome completo de credenciado é achado", ehDaUnimed("LEANDRO DE TAL SOUZA") === true);
ok("sem caixa e sem acento", ehDaUnimed("andré de tal") === true);
ok("sobrenome não vale como primeiro nome", ehDaUnimed("DE TAL LEANDRO") === false);
ok("quem não está na lista não é achado", ehDaUnimed("BETA DE SOUZA") === false);
ok("vazio não é credenciado", ehDaUnimed("") === false);
ok("nulo não é credenciado", ehDaUnimed(null) === false);

// "OTAVIO FERREIRA" existe na lista com sobrenome justamente para separar dois
// homônimos: o Otávio credenciado é só o Ferreira.
ok("OTAVIO com o sobrenome certo é achado", ehDaUnimed("OTAVIO AUGUSTO FERREIRA LIMA") === true);
ok("outro OTAVIO não é achado", ehDaUnimed("OTAVIO DE TAL SOUZA") === false);

fim();
