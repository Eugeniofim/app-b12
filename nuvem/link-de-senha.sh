#!/bin/zsh
# Gera o link de CRIAR SENHA da conta da B12, sem mandar e-mail nenhum.
# O link vale 1 hora e serve UMA vez. Quem abrir define a senha da conta.
# A chave de serviço é usada só na memória e nunca aparece na tela.
set -e
P=uopfqlogjzuqpabptxkb
EMAIL=luistinglin@gmail.com
VOLTA=https://app.estacaob12.com.br

SR=$(curl -s -H "Authorization: Bearer $(cat ~/.supabase-token)" \
  "https://api.supabase.com/v1/projects/$P/api-keys?reveal=true" \
  | python3 -c "
import sys,json
d=json.load(sys.stdin)
for k in (d if isinstance(d,list) else []):
    if k.get('name')=='service_role' or k.get('type')=='secret':
        print(k.get('api_key') or k.get('secret') or ''); break")

[ -z "$SR" ] && { echo 'PAREI: nao consegui a chave de servico do projeto.'; exit 1; }

curl -s -X POST "https://$P.supabase.co/auth/v1/admin/generate_link" \
  -H "apikey: $SR" -H "Authorization: Bearer $SR" -H "Content-Type: application/json" \
  --data-binary "{\"type\":\"recovery\",\"email\":\"$EMAIL\",\"redirect_to\":\"$VOLTA\"}" \
| python3 -c "
import sys,json
d=json.load(sys.stdin)
link=d.get('action_link') or d.get('properties',{}).get('action_link')
if not link:
    print('NAO GEROU. Resposta do servidor:'); print(json.dumps(d)[:500]); raise SystemExit(1)
print()
print('=' * 70)
print('LINK PARA CRIAR A SENHA  —  vale 1 hora, serve uma vez so')
print('=' * 70)
print()
print(link)
print()
print('conta  :', '$EMAIL')
print('depois : volta sozinho para https://app.estacaob12.com.br')
print()
"
