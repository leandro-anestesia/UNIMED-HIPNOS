#!/bin/bash
# As suítes deste app.
#
#   ./testes/rodar.sh                 todas
#   ./testes/rodar.sh cortes analgesia   só essas
#
# As de unidade não precisam de nada. As de navegador precisam do app no ar
# em :3140 e de um Redis de mentira em :7777, REINICIADO a cada suíte — o que
# uma deixa para trás derruba a seguinte.
cd "$(dirname "$0")"
NODE=${NODE:-/opt/node22/bin/node}
PORTA_APP=${PORTA:-3140}
alvos=("$@")
falhou=0

rodar() {
  local nome="$1" caminho="$2" precisaDeBanco="$3"
  if [ ${#alvos[@]} -gt 0 ] && [[ ! " ${alvos[*]} " =~ " ${nome} " ]]; then return; fi
  if [ "$precisaDeBanco" = "sim" ]; then
    pkill -f "node .*upstash-falso.mjs" 2>/dev/null; sleep 1
    PORTA=7777 "$NODE" upstash-falso.mjs > /dev/null 2>&1 &
    sleep 2
  fi
  echo "=== $nome"
  if PORTA=$PORTA_APP timeout 900 "$NODE" --import ./registrar.mjs "$caminho"; then :; else falhou=1; fi
  echo
}

for f in unidade/*.mjs; do rodar "$(basename "$f" .mjs)" "$f" "nao"; done
for f in navegador/*.mjs; do
  [ "$(basename "$f")" = "app.mjs" ] && continue
  rodar "$(basename "$f" .mjs)" "$f" "sim"
done

pkill -f "node .*upstash-falso.mjs" 2>/dev/null
exit $falhou
