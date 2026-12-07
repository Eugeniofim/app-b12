#!/bin/zsh
# Gera o link de CRIAR SENHA da conta da B12, sem mandar e-mail nenhum.
# O link vale 1 hora e serve UMA vez. Quem abrir define a senha da conta.
# A chave de serviço é usada só na memória e nunca aparece na tela.
set -e
P=uopfqlogjzuqpabptxkb
EMAIL=luistinglin@gmail.com
# A BARRA NO FIM IMPORTA. A lista de endereços permitidos do projeto tem
# 'https://app.estacaob12.com.br/**', e esse padrão NAO casa com o endereço
# sem barra. Sem casar, o Supabase ignora em silencio e manda pro Site URL
# padrao do projeto (os.eugeniofim.com, o app do estudio). 05/12/2026.
VOLTA=https://app.estacaob12.com.br/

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
import sys,json,subprocess,os,segno
d=json.load(sys.stdin)
link=d.get('action_link') or d.get('properties',{}).get('action_link')
if not link:
    print('NAO GEROU. Resposta do servidor:'); print(json.dumps(d)[:500]); raise SystemExit(1)

# 1) vai direto para a area de transferencia: so colar
try:
    subprocess.run(['pbcopy'], input=link.encode('utf-8'), check=True)
    copiado = True
except Exception:
    copiado = False

# 2) e vira um QR na tela: o celular dele aponta a camera e pronto.
#    Resolve a parte chata de copiar link comprido para outro aparelho, e
#    evita o navegador interno do WhatsApp, que e uma caixa separada do app.
qr_arq = os.path.expanduser('~/Desktop/B12/link-da-senha-APAGAR-DEPOIS.png')
try:
    os.makedirs(os.path.dirname(qr_arq), exist_ok=True)
    segno.make(link, error='m').save(qr_arq, scale=9, border=3)
    subprocess.Popen(['open', qr_arq])
    tem_qr = True
except Exception:
    tem_qr = False
print()
print('=' * 70)
print('LINK PARA CRIAR A SENHA  —  vale 1 hora, serve uma vez so')
print('=' * 70)
print()
print(link)
print()
if tem_qr:
    print('>>> ABRIU UM QR NA TELA. O celular dele aponta a camera e cai direto')
    print('    na tela de criar a senha. Nao precisa copiar nada.')
if copiado:
    print('>>> O link tambem ja esta na area de transferencia (Cmd+V).')
print()
print('conta  :', '$EMAIL')
print('depois : volta para', '$VOLTA')
print()
print('CONFIRA no link acima: redirect_to tem de ser app.estacaob12.com.br')
print('Se aparecer os.eugeniofim.com, NAO use e me chame.')
print()
print('DEPOIS DE USAR, apague a imagem do QR:')
print('   rm ~/Desktop/B12/link-da-senha-APAGAR-DEPOIS.png')
print()
"
