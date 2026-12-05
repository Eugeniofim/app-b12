/* ============================================================================
   A VERSÃO VALENDO, E SÓ ELA — 05/12/2026

   Véspera da entrega. O Dhalsin e a equipe abriram o link e viram movimento
   inventado na tela. Entenderam que era "a versão antiga" e mandaram mensagem
   atrás da certa. Não era versão nenhuma: era o MODO DEMONSTRAÇÃO, que nasce
   ligado e se recria todo dia.

   O Eugênio: "deixa a versão valendo somente".

   Duas metades, e uma só não resolve:

   1. `B12.DEMO_DE_FABRICA = false` no config → aparelho NOVO abre limpo.
   2. A limpeza automática no `carregar()` → aparelho que JÁ TINHA a
      demonstração gravada se limpa sozinho na primeira abertura depois da
      atualização. Sem isso, os três celulares continuariam sujos para sempre,
      porque atualização de código não encosta em dado guardado no aparelho.

   E a trava que importa: a limpeza só pode tirar o que é demonstração.
   Se um dia ela encostar num registro de verdade, o teste cai.
   ========================================================================== */
'use strict';
let ok = 0, falhou = 0;
function eh(nome, cond, extra) {
  if (cond) { ok++; console.log('  ok   ' + nome); }
  else { falhou++; console.log('  FALHOU ' + nome + (extra ? '  →  ' + extra : '')); }
}
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
const config = fs.readFileSync(path.join(raiz, 'config.js'), 'utf8');
const nucleo = fs.readFileSync(path.join(raiz, 'nucleo.js'), 'utf8');
const dados  = fs.readFileSync(path.join(raiz, 'dados.js'), 'utf8');  /* o núcleo lê TABELA, TAXAS, SOBRE… daqui */

/* ---- 1. a chave existe e está desligada neste app ---- */
eh('config.js declara B12.DEMO_DE_FABRICA', /B12\.DEMO_DE_FABRICA\s*=/.test(config));
eh('e ela está FALSE (este app é o sistema da B12, não vitrine)',
   /B12\.DEMO_DE_FABRICA\s*=\s*false\s*;/.test(config));

/* ---- 2. o núcleo obedece a chave, e sem ela nada muda ---- */
eh('o núcleo lê a chave em vez de ligar a demo na marra',
   /A\.demo === undefined\) A\.demo = \(B12\.DEMO_DE_FABRICA !== false\)/.test(nucleo));
eh('sem a chave, o padrão antigo continua (cópia de demonstração não muda)',
   nucleo.includes('B12.DEMO_DE_FABRICA !== false'));

/* ---- 3. a limpeza automática existe ---- */
eh('aparelho que já tinha demonstração limpa sozinho',
   /DEMO_DE_FABRICA === false && A\.demo !== false/.test(nucleo) && /B12\.sairDaDemo\(\)/.test(nucleo));

/* ---- 4. COMPORTAMENTO DE VERDADE: rodar o núcleo e ver o que acontece ---- */
function appFalso(demoDeFabrica, estadoGuardado) {
  const guarda = {};
  const janela = {
    localStorage: {
      getItem: (k) => {
        const v = (k in guarda ? guarda[k] : null);
        return (v === undefined || v === 'undefined') ? null : v;
      },
      setItem: (k, v) => { if (v !== undefined) guarda[k] = String(v); },
      removeItem: (k) => { delete guarda[k]; }
    },
    navigator: { onLine: true, serviceWorker: undefined },
    document: { addEventListener() {}, querySelector: () => null },
    addEventListener() {}, setTimeout() {}, setInterval() {}, clearTimeout() {},
    fetch: () => Promise.reject(new Error('sem rede no teste')),
    console: { log() {}, warn() {}, error() {} }
  };
  janela.window = janela;
  janela.self = janela;
  janela.globalThis = janela;
  if (estadoGuardado) guarda['b12_dados_v1'] = JSON.stringify(estadoGuardado);
  const vm = require('vm');
  const ctx = vm.createContext(janela);
  vm.runInContext('var B12 = {};', ctx);
  vm.runInContext(dados, ctx);
  if (demoDeFabrica === false) vm.runInContext('B12.DEMO_DE_FABRICA = false;', ctx);
  vm.runInContext(nucleo, ctx);
  return { ctx, vm, guarda };
}

let rodou = false, limpoNovo = null, limpouVelho = null, guardouReal = null;
try {
  /* aparelho NOVO, com a chave desligada */
  let a = appFalso(false, null);
  a.vm.runInContext('B12.carregar();', a.ctx);
  limpoNovo = a.vm.runInContext('B12.DB.ajustes.demo === false && (B12.DB.reservas||[]).length === 0', a.ctx);

  /* aparelho que JÁ TINHA demonstração guardada, e um registro DE VERDADE junto */
  const sujo = {
    ajustes: { demo: true },
    semeado: true,
    reservas: [
      { id: 'rs-demo-9', nome: 'Inventado', demo: true },
      { id: 'rs-real-1', nome: 'Cliente de verdade' }
    ],
    clientes: [], lancamentos: [], contas: [], saidas: [], patio: [],
    manutencoes: [], tarefas: [], marinheiros: []
  };
  let b = appFalso(false, sujo);
  b.vm.runInContext('B12.carregar();', b.ctx);
  limpouVelho = b.vm.runInContext(
    '(B12.DB.reservas||[]).filter(function(r){return r.id==="rs-demo-9"}).length === 0', b.ctx);
  guardouReal = b.vm.runInContext(
    '(B12.DB.reservas||[]).filter(function(r){return r.id==="rs-real-1"}).length === 1', b.ctx);
  rodou = true;
} catch (e) {
  console.log('  (não deu para rodar o núcleo no teste: ' + e.message + ')');
  if (process.env.PILHA) console.log(e.stack);
}

if (rodou) {
  eh('aparelho NOVO abre sem demonstração nenhuma', limpoNovo === true);
  eh('aparelho que já tinha demonstração limpa sozinho ao abrir', limpouVelho === true);
  eh('E NÃO ENCOSTA no registro de verdade', guardouReal === true);
} else {
  eh('o núcleo roda num ambiente de teste', false,
     'sem isso o comportamento não está provado, só o texto do arquivo');
}

console.log((falhou ? '✗ ' : '✓ ') + ok + ' passaram, ' + falhou + ' falharam');
process.exit(falhou ? 1 : 0);
