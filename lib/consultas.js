import { normalizarTexto } from "./texto";

/**
 * As regras da consulta pré-anestésica, num lugar só.
 *
 * Nos locais marcados com `consulta` em `lib/locais.js` o que se lança não é
 * cirurgia: é a consulta que vem ANTES dela. Não há guia, não há carteira, não
 * há cirurgião e não há procedimento escolhido — o que se sabe do paciente é a
 * hora, o nome e por quem a consulta é paga.
 *
 * Este arquivo existe para que essas três decisões morem juntas, e não
 * espalhadas entre o formulário, a leitura do mapa e a gravação.
 */

/**
 * O procedimento que toda consulta grava.
 *
 * O servidor recusa registro sem procedimento (`pages/api/entries.js`), e com
 * razão: linha sem procedimento é linha que não vira conta. Uma consulta tem um
 * procedimento só, sempre o mesmo, então quem o escreve é o app — e não a
 * pessoa, dez vezes por tarde.
 *
 * Gravado de verdade, e não contornado com uma exceção no servidor: assim a
 * planilha, a conferência e a busca continuam funcionando sem saber que
 * consulta existe.
 */
export const PROCEDIMENTO_DA_CONSULTA = "CONSULTA";

/** A lista pronta para o campo de procedimentos de um registro. */
export function procedimentoDaConsulta() {
  return [{ descricao: PROCEDIMENTO_DA_CONSULTA, incluido: true }];
}

/**
 * Por quem a consulta é paga.
 *
 * Lista fechada de três, e não o autocompletar de convênios do resto do app. Na
 * consulta a conta é uma destas três, e deixar o campo aberto aqui só criaria
 * grafia nova para a mesma coisa — que é o que a lista fechada dos locais já
 * resolveu uma vez.
 *
 * A ordem é a de quem lança: particular primeiro, porque é o caso que muda o
 * resto do registro.
 */
export const CONVENIOS_DA_CONSULTA = ["PARTICULAR", "UNIMED", "OUTROS"];

/**
 * O que a agenda escreveu, reduzido a um dos três.
 *
 * A agenda do HRC escreve "UNIMED" e "OUTROS" na coluna Convênio, e nas
 * observações repete o convênio às vezes como "UNIMED (PART)". Esse "(PART)" é
 * anotação da clínica e NÃO muda quem paga: continua Unimed.
 *
 * Em branco devolve "" — e não "OUTROS" —, porque campo vazio é omissão, não
 * afirmação. Vazio o app mostra o campo aberto na linha, para ser preenchido
 * antes de lançar.
 */
export function convenioDaConsulta(texto) {
  const nome = normalizarTexto(texto || "");
  if (!nome) return "";

  // Unimed antes de particular, de propósito: "UNIMED (PART)" tem as duas
  // palavras, e nela quem paga é a Unimed.
  if (nome === "unimed" || nome.startsWith("unimed")) return "UNIMED";
  if (nome.startsWith("particular") || nome.startsWith("part")) return "PARTICULAR";
  return "OUTROS";
}
