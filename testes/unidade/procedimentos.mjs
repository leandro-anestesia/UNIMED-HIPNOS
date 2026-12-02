/**
 * O que abre a pergunta da analgesia, e sobretudo o que NÃO abre.
 *
 * O caso que mais importa é a própria "ASSISTÊNCIA AO TRABALHO DE PARTO": se
 * ela abrisse a pergunta, o app perguntaria sobre a analgesia justamente na
 * linha que É a analgesia.
 */
import { ehParto, temParto, temAssistenciaAoParto, soComoComplementar } from "../../lib/procedimentos.js";
import { ok, fim } from "../ok.mjs";

for (const linha of [
  "31309127 - PARTO (VIA VAGINAL)",
  "PARTO VAGINAL",
  "parto normal",
  "Parto Normal",
  "CESARIANA",
  "CESÁREA",
  "31309135 - PARTO CESARIANO",
  "CESARIANA COM LAQUEADURA",
  "PARTO CESÁREO",
]) ok(`abre: "${linha}"`, ehParto(linha));

for (const linha of [
  "31309038 - Assistência ao trabalho de parto, por hora (até o limite de 6 horas)",
  "ASSISTENCIA AO TRABALHO DE PARTO",
  "CURETAGEM POS-PARTO",
  "31602339 - Bloqueio anestésico de plexo",
  "FACOEMULSIFICACAO COM LIO",
  "HISTERECTOMIA",
  "",
  null,
  undefined,
]) ok(`não abre: "${String(linha).slice(0, 44)}"`, !ehParto(linha));

ok("lista com um parto abre", temParto(["FACO", "31309135 - PARTO CESARIANO"]));
ok("lista sem parto não abre", !temParto(["FACO", "HERNIORRAFIA"]));
ok("lista vazia não abre", !temParto([]));
ok("lista nula não estoura", !temParto(null));

ok("acha a assistência pelo código, com as horas",
  temAssistenciaAoParto(["31309038 - Assistência ao trabalho de parto, por hora (até o limite de 6 horas) — 3h"]));
ok("e sem as horas",
  temAssistenciaAoParto(["31309038 - Assistência ao trabalho de parto, por hora (até o limite de 6 horas)"]));
ok("outro complementar não serve", !temAssistenciaAoParto(["31602339 - Bloqueio anestésico de plexo"]));
ok("nenhum complementar não serve", !temAssistenciaAoParto([]));

// A regra irmã, que já existia: a assistência não pode ser o PRINCIPAL.
ok("a assistência é recusada no campo principal",
  !!soComoComplementar("31309038 - ASSISTENCIA AO TRABALHO DE PARTO"));
ok("  e pelo texto, sem o código",
  !!soComoComplementar("ASSISTENCIA AO TRABALHO DE PARTO"));
ok("uma cesariana não é recusada", !soComoComplementar("31309135 - PARTO CESARIANO"));

fim();
