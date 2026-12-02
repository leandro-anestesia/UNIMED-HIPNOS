/** O mínimo que toda suíte precisa: contar e dizer o que falhou. */
let falhas = 0;
export const ok = (nome, condicao, extra = "") => {
  if (!condicao) falhas++;
  console.log(`${condicao ? "ok  " : "FALHA"} ${nome}${extra ? ` → ${extra}` : ""}`);
};
export function fim() {
  console.log(falhas === 0 ? "\nTUDO OK" : `\n${falhas} FALHA(S)`);
  process.exit(falhas === 0 ? 0 : 1);
}
