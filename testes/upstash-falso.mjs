/**
 * Um Redis de mentira que fala o REST da Upstash, para os testes.
 *
 * Não há credenciais do banco de produção nesta máquina — e não deve haver.
 * Mas sem banco nenhum não dá para testar o que mais importa: que o SERVIDOR
 * recusa de verdade, e não só a tela esconde. Então o app roda contra este,
 * que guarda tudo na memória e entende os dez comandos que ele usa:
 *
 *   del  expire  get  incr  mget  sadd  set  smembers  srem  ttl
 *
 * Some ao fim do processo, de propósito: cada suíte parte de banco vazio, e o
 * que uma deixa para trás derrubaria a seguinte.
 */
import http from "node:http";

const dados = new Map(); // chave -> string | Set
const prazos = new Map(); // chave -> instante (ms) em que vence
const PORTA = Number(process.env.PORTA || 7777);

function venceu(chave) {
  const em = prazos.get(chave);
  if (em !== undefined && Date.now() > em) {
    dados.delete(chave);
    prazos.delete(chave);
    return true;
  }
  return false;
}

function pegar(chave) {
  if (venceu(chave)) return null;
  const v = dados.get(chave);
  return v === undefined ? null : v;
}

/** Um comando, no formato ["SET", "chave", "valor", ...]. */
function executar(partes) {
  const [bruto, ...resto] = partes;
  const cmd = String(bruto || "").toUpperCase();
  const chave = resto[0];

  switch (cmd) {
    case "GET":
      return pegar(chave);

    case "SET": {
      dados.set(chave, String(resto[1]));
      prazos.delete(chave);
      // SET k v EX 60 | PX 60000
      for (let i = 2; i < resto.length - 1; i++) {
        const opcao = String(resto[i]).toUpperCase();
        if (opcao === "EX") prazos.set(chave, Date.now() + Number(resto[i + 1]) * 1000);
        if (opcao === "PX") prazos.set(chave, Date.now() + Number(resto[i + 1]));
      }
      return "OK";
    }

    case "DEL": {
      let n = 0;
      for (const k of resto) {
        if (pegar(k) !== null) n++;
        dados.delete(k);
        prazos.delete(k);
      }
      return n;
    }

    case "MGET":
      return resto.map((k) => pegar(k));

    case "INCR": {
      const atual = Number(pegar(chave) || 0) + 1;
      dados.set(chave, String(atual));
      return atual;
    }

    case "EXPIRE":
      if (pegar(chave) === null) return 0;
      prazos.set(chave, Date.now() + Number(resto[1]) * 1000);
      return 1;

    case "TTL": {
      if (pegar(chave) === null) return -2; // não existe
      const em = prazos.get(chave);
      if (em === undefined) return -1; // existe e não vence
      return Math.max(0, Math.ceil((em - Date.now()) / 1000));
    }

    case "SADD": {
      const conjunto = pegar(chave) instanceof Set ? pegar(chave) : new Set();
      let novos = 0;
      for (const m of resto.slice(1)) {
        const s = String(m);
        if (!conjunto.has(s)) novos++;
        conjunto.add(s);
      }
      dados.set(chave, conjunto);
      return novos;
    }

    case "SREM": {
      const conjunto = pegar(chave);
      if (!(conjunto instanceof Set)) return 0;
      let tirados = 0;
      for (const m of resto.slice(1)) if (conjunto.delete(String(m))) tirados++;
      return tirados;
    }

    case "SMEMBERS": {
      const conjunto = pegar(chave);
      return conjunto instanceof Set ? [...conjunto] : [];
    }

    // Um comando que eu não implementei tem de FALHAR ALTO. Devolver null em
    // silêncio faria o teste passar por um caminho que em produção não existe.
    default:
      return { erroDeComandoDesconhecido: cmd };
  }
}

function responder(res, corpo) {
  const texto = JSON.stringify(corpo);
  res.writeHead(200, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(texto) });
  res.end(texto);
}

http
  .createServer((req, res) => {
    let corpo = "";
    req.on("data", (p) => (corpo += p));
    req.on("end", () => {
      let pedido;
      try {
        pedido = JSON.parse(corpo || "[]");
      } catch {
        return responder(res, { error: "corpo não é JSON" });
      }

      // Pipeline: uma lista de comandos, cada um uma lista.
      const ehPipeline = Array.isArray(pedido) && Array.isArray(pedido[0]);
      const comandos = ehPipeline ? pedido : [pedido];
      const saidas = comandos.map((c) => {
        const r = executar(c);
        if (r && r.erroDeComandoDesconhecido) {
          console.error(`[upstash-falso] comando não implementado: ${r.erroDeComandoDesconhecido}`);
          return { error: `comando não implementado no Redis de mentira: ${r.erroDeComandoDesconhecido}` };
        }
        return { result: r };
      });

      responder(res, ehPipeline ? saidas : saidas[0]);
    });
  })
  .listen(PORTA, () => console.log(`upstash-falso na porta ${PORTA}`));
