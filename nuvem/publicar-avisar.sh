#!/bin/zsh
# Publica a função `avisar` da B12 no Supabase do estúdio.
# A fonte de verdade é UMA só: nuvem/funcoes/avisar/index.ts.
# Este script monta uma pasta temporária com a estrutura que o CLI espera,
# guarda o que está no ar antes de trocar, e publica. SECO=1 faz tudo menos publicar.
set -e
P=uopfqlogjzuqpabptxkb
RAIZ=~/Desktop/CODIGO/app-b12/nuvem
FONTE="$RAIZ/funcoes/avisar/index.ts"
D=$(mktemp -d /tmp/b12-avisar-pub.XXXXXX)
cd "$D"
echo "1/4 baixando o que está no ar…"
SUPABASE_ACCESS_TOKEN="$(cat ~/.supabase-token)" npx -y supabase@latest functions download avisar --project-ref $P --use-api >/dev/null 2>&1 \
  || { echo "PAREI: não consegui baixar a função do ar. Nada foi publicado."; exit 1; }
echo "2/4 guardando a cópia de segurança…"
mkdir -p "$RAIZ/volta"; [ -f "$RAIZ/volta/.gitignore" ] || echo '*' > "$RAIZ/volta/.gitignore"
cp supabase/functions/avisar/index.ts "$RAIZ/volta/avisar-no-ar-antes-$(date +%Y%m%d-%H%M).ts"
echo "3/4 pondo a versão de verdade no lugar…"
cp "$FONTE" supabase/functions/avisar/index.ts
diff -q "$FONTE" supabase/functions/avisar/index.ts >/dev/null || { echo "PAREI: a cópia não ficou igual à fonte."; exit 1; }
if [ "$SECO" = "1" ]; then echo "SECO=1: parei antes de publicar. Pasta: $D"; exit 0; fi
echo "4/4 publicando (o CLI vai pedir confirmação)…"
SUPABASE_ACCESS_TOKEN="$(cat ~/.supabase-token)" npx -y supabase@latest functions deploy avisar --project-ref $P --use-api
echo "pronto. Confira com:  diff <(…download…) $FONTE"
