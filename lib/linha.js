import { randomUUID } from "crypto";
import {
  COLUNAS_OUTROS,
  COLUNA_EXECUTADO,
  COLUNAS_PARTICULAR,
  COLUNAS_UNIMED,
  SEPARADOR_PROCEDIMENTOS,
  valorDaColuna,
} from "./campos";
import { estadoDoTexto } from "./estados";
import { conjuntoDeColunas } from "./modelos";
import { normalizarRegistro } from "./registro";
import { normalizarTexto } from "./texto";
import { dataDoTexto } from "./tempo";

/**
 * A tradução entre a linha da planilha e o registro do app, nos dois sentidos.
 *
 * Está fora de sheets.js de propósito: aqui não há Google nenhum, só texto
 * virando registro e registro virando texto. É a parte que pode sobrescrever o
 * dado de um paciente, e por isso a que precisa poder ser testada sozinha.
 *
 * São três jogos de colunas, um por planilha, com colunas e ordens próprias.
 * Por isso tudo aqui recebe o `modelo`: a mesma tradução, aplicada ao conjunto
 * de cada um.
 */

const COLUNAS_DO_CONJUNTO = {
  unimed: COLUNAS_UNIMED,
  outros: COLUNAS_OUTROS,
  particular: COLUNAS_PARTICULAR,
};

function tipoDaColuna(c) {
  if (c.derivada) return "derivada";
  if (c.lista) return "lista";
  if (c.escolha) return "escolha";
  if (c.moeda) return "moeda";
  if (c.data) return "data";
  if (c.horaLancamento) return "horaLancamento";
  if (c.hora) return "hora";
  return "texto";
}

/**
 * As colunas da planilha deste modelo, na ordem, com o que cada uma guarda e
 * como.
 *
 * Uma lista só para os dois sentidos: é dela que sai a linha escrita e é por
 * ela que a linha é lida de volta. Em duas listas, uma coluna nova entraria na
 * escrita e ficaria faltando na leitura — e a edição feita na planilha se
 * perderia justamente ali.
 */
function montar(modelo) {
  return [
    // Primeira coluna nas três: é a caixa que se escolhe ao conferir o mês, e
    // conferir é percorrer a planilha de cima a baixo marcando — no fim da
    // linha ela obrigava a atravessar a largura toda em cada paciente.
    ...[COLUNA_EXECUTADO, ...COLUNAS_DO_CONJUNTO[conjuntoDeColunas(modelo)]].map((c) => ({
      label: c.label,
      key: c.key,
      tipo: tipoDaColuna(c),
      digitos: c.digitos === true,
      escolha: c.escolha,
      coluna: c,
    })),
    // Coluna técnica (oculta): casa a linha da planilha com o registro do app.
    { label: "ID", key: "id", tipo: "texto" },
  ];
}

// Montada uma vez por modelo: `pullDaPlanilha` chama isto uma vez por linha da
// planilha, e remontar a lista a cada linha seria trabalho jogado fora.
const montadas = {};
export function camposDaLinha(modelo = "convenio") {
  if (!montadas[modelo]) montadas[modelo] = montar(modelo);
  return montadas[modelo];
}

export function cabecalhos(modelo) {
  return camposDaLinha(modelo).map((c) => c.label);
}

/**
 * Onde cada coluna esperada está na planilha, segundo o cabeçalho dela.
 *
 * A leitura de volta era por posição, e posição muda: bastou "Procedimento
 * complementar" mudar de lugar para a planilha antiga — a que ainda está no
 * Drive, com a ordem de ontem — passar a ser lida uma casa fora, e o cirurgião
 * viraria procedimento complementar na volta.
 *
 * Aqui a coluna é achada pelo nome, como as larguras em `lib/sheets.js` já são.
 * Devolve `null` quando falta uma coluna que é lida: aí é planilha que não dá
 * para interpretar, e não ler é melhor do que ler errado — a reescrita da
 * sincronização repõe o cabeçalho e a leitura volta a funcionar no ciclo
 * seguinte.
 *
 * Coluna derivada que falta não impede nada: ela é conta do app, nunca é lida
 * de volta. Isso é o que deixa a planilha continuar sendo lida na primeira
 * sincronização depois de uma coluna dessas ser criada — e sem isso, estrear a
 * coluna Local custaria um ciclo de edições não lidas.
 */
export function ordemDoCabecalho(cabecalhoNaPlanilha, modelo = "convenio") {
  const naPlanilha = (cabecalhoNaPlanilha || []).map((t) => normalizarTexto(t));
  const campos = camposDaLinha(modelo);
  const indices = campos.map((c) => naPlanilha.indexOf(normalizarTexto(c.label)));
  const faltaUmaQueImporta = indices.some((i, n) => i < 0 && campos[n].tipo !== "derivada");
  return faltaUmaQueImporta ? null : indices;
}

/** A linha da planilha reordenada para a ordem que o resto daqui espera. */
export function linhaNaOrdem(linha, ordem) {
  return ordem.map((i) => linha[i]);
}

export function indiceDoId(modelo) {
  return camposDaLinha(modelo).findIndex((c) => c.key === "id");
}

export function indiceDoExecutado(modelo) {
  return camposDaLinha(modelo).findIndex((c) => c.key === "executado");
}

/**
 * A linha que vai para a planilha do Google, com o dinheiro como NÚMERO.
 *
 * `linhaDoRegistro` devolve tudo em texto, que é o que a comparação, a
 * exportação em Excel e a tela precisam. Mas a planilha escrita em modo RAW
 * guarda texto como texto: um "400" fica uma célula de texto, que o formato
 * de moeda não transforma em número e que SOMA e SUBTOTAL ignoram — a coluna
 * parecia dinheiro e não somava nada.
 *
 * Só as colunas de dinheiro mudam; o resto sai idêntico ao texto de sempre.
 * Valor vazio continua vazio: virar 0 faria "sem valor combinado" parecer
 * "combinou zero", e o total mentiria sobre uma coisa que ninguém decidiu.
 */
export function linhaParaPlanilha(entry, modelo = "convenio") {
  const campos = camposDaLinha(modelo);
  return linhaDoRegistro(entry, modelo).map((celula, i) => {
    if (campos[i].tipo !== "moeda") return celula;
    const numero = valorEmMoeda(celula);
    return typeof numero === "number" ? numero : celula;
  });
}

/** O registro como uma linha da planilha deste modelo. */
export function linhaDoRegistro(entry, modelo = "convenio") {
  return camposDaLinha(modelo).map((campo) =>
    // A coluna de ID não é coluna de dado: não passa por `valorDaColuna`.
    campo.coluna ? valorDaColuna(entry, campo.coluna) : entry[campo.key] || ""
  );
}

/**
 * O caminho de volta: o que a célula diz, no formato do registro.
 *
 * Devolve `null` quando a célula não dá para interpretar. Quem chama trata
 * isso como "não entendi", e o valor que está no app fica — o contrário seria
 * apagar dado bom por causa de uma célula digitada torto.
 */
function valorDaCelula(campo, texto) {
  const limpo = (texto || "").toString().trim();

  if (campo.tipo === "data") return dataDoTexto(limpo) || null;
  // A hora do lançamento não pode ser esvaziada: em branco, ela volta a ser
  // derivada do instante de criação, e a planilha discordaria dela para sempre.
  if (campo.tipo === "horaLancamento") return /^\d{1,2}:\d{2}$/.test(limpo) ? limpo : null;
  // Início e término, ao contrário, podem ser apagados: cirurgia sem término
  // anotado é caso normal, enquanto ela não acabou.
  if (campo.tipo === "hora") {
    if (!limpo) return "";
    return /^\d{1,2}:\d{2}$/.test(limpo) ? limpo : null;
  }
  if (campo.tipo === "lista") {
    return limpo ? limpo.split(SEPARADOR_PROCEDIMENTOS).map((t) => t.trim()).filter(Boolean) : [];
  }
  // Célula que não é nenhuma das opções volta `null` e é recusada, em vez de
  // virar o padrão e dar a cirurgia por não feita.
  if (campo.tipo === "escolha") return estadoDoTexto(campo.escolha, limpo);
  if (campo.tipo === "moeda") return valorEmMoeda(limpo);
  return limpo;
}

/**
 * O que a célula de dinheiro diz, como número.
 *
 * Aceita os dois jeitos que aparecem na prática: o que o app escreve
 * ("1200.5") e o que uma pessoa digita na planilha ("R$ 1.200,50"). Devolve
 * "" para célula vazia — cirurgia sem valor combinado é caso normal — e `null`
 * para o que não for número, que então é recusado em vez de virar zero.
 */
function valorEmMoeda(texto) {
  const limpo = (texto || "").toString().trim();
  if (!limpo) return "";

  const so = limpo.replace(/[R$\s]/gi, "");
  // Vírgula é separador decimal; ponto, de milhar — mas só quando há vírgula.
  const normalizado = so.includes(",") ? so.replace(/\./g, "").replace(",", ".") : so;
  if (!/^-?\d+(\.\d+)?$/.test(normalizado)) return null;

  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}

/**
 * A célula parece um número estragado pela planilha?
 *
 * Planilha guarda número como número: uma carteira de 17 dígitos redigitada na
 * mão volta como "2,76147E+16", e um prontuário com zero na frente volta sem
 * ele. Aceitar isso apagaria o número certo que está no app.
 */
function numeroEstragado(campo, texto, valorNoApp) {
  if (!campo.digitos) return false;

  const novo = (texto || "").toString().trim();
  const antigo = (valorNoApp || "").toString().trim();
  if (!novo || !antigo) return false;

  if (/[^0-9]/.test(novo)) return true; // notação científica, ponto, vírgula
  return antigo !== novo && antigo.startsWith("0") && antigo.endsWith(novo);
}

/**
 * Compara a linha da planilha com a linha que o app escreveria para este
 * registro. Célula diferente é edição de gente, e só ela é trazida.
 *
 * Comparar com o que seria escrito, e não com o campo cru, é o que impede
 * confundir formato com alteração: a data sai em dd/mm/aaaa e a hora de um
 * registro antigo é derivada do instante de criação.
 *
 * Devolve { registro, campos, recusadas, emBranco }: o registro já com as
 * alterações, os rótulos do que mudou, o que não deu para aceitar e se a linha
 * estava vazia.
 */
export function lerLinha(entry, linha, modelo = "convenio") {
  const registro = { ...entry };
  const esperado = linhaDoRegistro(entry, modelo);
  const campos = [];
  const recusadas = [];

  // Linha com ID e mais nada não é edição: é linha esvaziada à mão.
  //
  // Acontece de verdade — uma planilha duplicada para servir de base, com as
  // linhas antigas limpas: a coluna de ID é oculta, escapa da limpeza e fica
  // apontando para pacientes que estão vivos no app. Lida célula a célula, cada
  // uma dessas linhas apagaria o nome, o convênio, a guia e os procedimentos do
  // paciente, sem ninguém ter pedido.
  //
  // Vale a mesma regra da linha removida: apagar paciente é decisão do app, onde
  // há confirmação. A sincronização repõe a linha.
  const soTemId = camposDaLinha(modelo).every(
    (campo, coluna) => campo.key === "id" || !(linha[coluna] || "").toString().trim()
  );
  if (soTemId) return { registro: entry, campos: [], recusadas: [], emBranco: true };

  camposDaLinha(modelo).forEach((campo, coluna) => {
    // A coluna derivada é conta do app, não dado: escrever nela não vale nada,
    // e comparar cairia em falso positivo toda vez.
    if (campo.key === "id" || campo.tipo === "derivada") return;

    const naPlanilha = (linha[coluna] || "").toString().trim();
    if (naPlanilha === (esperado[coluna] || "").toString().trim()) return;

    // Dinheiro: a célula guarda o número, e quem escreve "R$ 400,00" é o
    // formato — que é o que a leitura devolve. Comparar o TEXTO daria
    // "diferente" em todo valor, a cada sincronização, e cada um viraria uma
    // edição de gente que ninguém fez. O que importa é se o NÚMERO mudou.
    if (campo.tipo === "moeda") {
      const lido = valorEmMoeda(naPlanilha);
      if (lido !== null && lido === valorEmMoeda(esperado[coluna])) return;
    }

    if (numeroEstragado(campo, naPlanilha, entry[campo.key])) {
      recusadas.push({
        paciente: entry.paciente || "",
        coluna: campo.label,
        motivo: "a planilha converteu em número e o valor perdeu dígitos",
      });
      return;
    }

    const valor = valorDaCelula(campo, naPlanilha);
    if (valor === null) {
      recusadas.push({
        paciente: entry.paciente || "",
        coluna: campo.label,
        motivo: `não entendi "${naPlanilha}"`,
      });
      return;
    }

    registro[campo.key] = valor;
    campos.push(campo.label);
  });

  return {
    registro: campos.length > 0 ? normalizarRegistro(registro) : entry,
    campos,
    recusadas,
    emBranco: false,
  };
}

/**
 * Uma linha sem ID é lançamento digitado direto na planilha: vira registro.
 *
 * Exige data e paciente. Sem isso não dá para dizer se é lançamento ou
 * rascunho, e uma anotação solta numa célula viraria paciente fantasma.
 *
 * Na planilha particular não existe coluna de convênio — é ela que diz que o
 * registro é particular. Sem preencher aqui, a linha digitada à mão nasceria
 * sem convênio e migraria sozinha para a planilha de convênio na sincronização
 * seguinte.
 */
export function registroDaLinha(linha, modelo = "convenio") {
  const bruto = {};
  camposDaLinha(modelo).forEach((campo, coluna) => {
    if (campo.key === "id" || campo.tipo === "derivada") return;
    const valor = valorDaCelula(campo, linha[coluna]);
    if (valor !== null) bruto[campo.key] = valor;
  });

  if (!bruto.dataCirurgia || !(bruto.paciente || "").trim()) return null;

  return normalizarRegistro({
    ...bruto,
    // A planilha particular não tem coluna de convênio — é o arquivo que diz.
    // Sem preencher aqui, a linha digitada à mão nasceria sem convênio e
    // migraria sozinha para a planilha da Unimed na sincronização seguinte.
    ...(modelo === "particular" ? { convenio: "PARTICULAR" } : {}),
    id: randomUUID(),
    criadoEm: new Date().toISOString(),
  });
}
