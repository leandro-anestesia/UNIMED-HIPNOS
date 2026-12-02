/**
 * "UNI" sozinho é Unimed — e o que NÃO pode virar Unimed junto.
 *
 * O risco desta regra não é deixar de pegar o "UNI"; é pegar o que não devia.
 * A maior parte das conferências abaixo é disso.
 */
import { nomeCurtoDoConvenio, semCodigoNaFrente } from "../../lib/convenios.js";
import { ok, fim } from "../ok.mjs";

const curto = (v) => nomeCurtoDoConvenio(semCodigoNaFrente(v));

for (const entrada of ["UNI", "uni", "  UNI  ", "Uni", "UNI.", "0110 - UNI", "UNI SAÚDE", "UNI LTDA", "UNI - SAUDE"])
  ok(`"${entrada}" → UNIMED`, curto(entrada) === "UNIMED", curto(entrada));

for (const entrada of ["UNIMED", "UNIMED CAMPINAS COOPERATIVA DE TRABALHO MEDICO", "0110 - UNIMED CAMPINAS"])
  ok(`"${entrada.slice(0, 32)}" → UNIMED`, curto(entrada) === "UNIMED", curto(entrada));

// UNIPAR é como a guia identifica quem paga do próprio bolso.
ok('"UNIPAR" continua PARTICULAR', curto("UNIPAR") === "PARTICULAR", curto("UNIPAR"));
ok('"UNIPAR SAUDE" continua PARTICULAR', curto("UNIPAR SAUDE") === "PARTICULAR", curto("UNIPAR SAUDE"));
ok('"UNI PARTICULAR" não vira UNIMED', curto("UNI PARTICULAR") !== "UNIMED", curto("UNI PARTICULAR"));
for (const entrada of ["UNIFESP", "UNIMAIS", "UNIAO", "UNIVERSAL", "UNIMEDICA", "UNICAMP"])
  ok(`"${entrada}" não vira UNIMED`, curto(entrada) !== "UNIMED", curto(entrada));

for (const [entrada, esperado] of [
  ["SUL AMERICA COMPANHIA DE SEGURO SAUDE", "SULAMÉRICA"],
  ["SUL-AMERICA", "SULAMÉRICA"],
  ["BRADESCO SAUDE S.A.", "BRADESCO"],
  ["AMIL ASSISTENCIA MEDICA LTDA", "AMIL"],
  ["PARTICULAR", "PARTICULAR"],
  ["NOTRE DAME INTERMEDICA", "NOTREDAME"],
  ["", ""],
]) ok(`"${entrada.slice(0, 30)}" → ${esperado || "(vazio)"}`, curto(entrada) === esperado, curto(entrada));

fim();
