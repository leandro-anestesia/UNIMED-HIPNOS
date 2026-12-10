import { normalizarTexto } from "./texto";

/**
 * O que voltou da leitura da foto: um paciente, ou um mapa cirúrgico?
 *
 * Por que isto existe: o colega não tem de saber o que está segurando. Antes,
 * a tela tinha um botão para guia e outro para mapa, e quem fotografasse o
 * mapa pelo botão da guia não recebia erro — recebia UM paciente, montado da
 * primeira linha de uma folha com vinte, e os outros dezenove desapareciam
 * calados. O prompt da guia mandava reconhecer entre quatro documentos e não
 * tinha saída para "nenhum dos quatro", então o modelo era obrigado a escolher.
 *
 * Agora o mapa é o quinto tipo que a leitura reconhece, e o único cuja resposta
 * não é um paciente: ela diz `{"tipo":"mapa"}` e para de ler. Quem vê isso é
 * esta função, e quem reage é a tela, reenviando o MESMO arquivo para a leitura
 * de mapa — sem pedir foto nova e sem pedir toque.
 *
 * Mora em `lib/` e não dentro da página de propósito: assim dá para prová-la
 * sem gastar chamada ao modelo.
 */
export function ehMapaNaFoto(resposta) {
  if (!resposta || typeof resposta !== "object" || Array.isArray(resposta)) return false;

  if (normalizarTexto(resposta.tipo) === "mapa") return true;

  // Cinto de segurança: se o modelo ignorar o "pare de ler" e devolver as
  // linhas do mapa, isso também é um mapa. `registros` é a chave da leitura de
  // mapa; o formato da guia não tem essa chave, então confundir é impossível.
  //
  // E reenviar continua certo mesmo aqui: estas linhas vieram do prompt da
  // guia, que não conhece os blocos "COMPLEMENTO:" nem as colunas da Vision.
  // Quem lê mapa é a instrução feita para mapa.
  return Array.isArray(resposta.registros);
}

/**
 * As chaves de controle, que não são campo de registro.
 *
 * `tipo` é a resposta do reconhecimento e `data` é a data lida do documento,
 * que entra como data do lançamento. Nenhuma das duas pode se espalhar no
 * rascunho: viraria campo inventado num registro de paciente.
 */
export function camposDaGuia(resposta) {
  const { tipo, data, registros, ...campos } = resposta || {};
  return campos;
}

/**
 * A resposta que a rota de leitura devolve ao app.
 *
 * Mora aqui, e não dentro da rota, porque foi dentro da rota que ela deu
 * errado: a montagem campo a campo listava as sete chaves do paciente, e o
 * veredito `{"tipo":"mapa"}` morria nela. O modelo reconhecia o mapa, a rota
 * jogava o reconhecimento fora, e o app recebia uma guia vazia. A suíte de
 * navegador não pegou porque o dublê intercepta a REDE — ele fica depois deste
 * ponto, e aqui dentro nada era testado.
 *
 * A montagem campo a campo continua, e é de propósito: ela é o que impede o
 * modelo de enfiar chave inventada dentro de um registro de paciente. Por isso
 * o mapa sai por cima, com um objeto que também é montado aqui — nada do que o
 * modelo escreveu atravessa.
 */
export function respostaDaLeitura(parsed, { semOsIgnorados, nomeDoConvenio, semTratamento }) {
  if (ehMapaNaFoto(parsed)) return { tipo: "mapa" };

  return {
    atendimento: (parsed.atendimento || "").toString().trim(),
    paciente: parsed.paciente || "",
    convenio: nomeDoConvenio(parsed.convenio),
    nGuia: parsed.nGuia || "",
    nCarteira: parsed.nCarteira || "",
    cirurgiao: semTratamento(parsed.cirurgiao),
    procedimentos: semOsIgnorados(parsed.procedimentos),
  };
}
